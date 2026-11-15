/**
 * Model 4 (functional morphology) experiments. See docs/MORPHOLOGY_EXPERIMENTS.md.
 *   npx vite-node experiments/morphology.ts -- evolve <condition> <seed> [ticks]
 *   npx vite-node experiments/morphology.ts -- compete <name> <envCondition> <fileA> <fileB|knockout> <seed>
 *   npx vite-node experiments/morphology.ts -- geometry
 *   npx vite-node experiments/morphology.ts -- perf
 * Conditions and thresholds were fixed before any evolutionary result was inspected.
 */
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import {
  Simulation, morphConfig, makeConfig, Rng, randomGenome, develop, bodyFunction, actuate, morphotypeKey, expressPhenotype,
  DEFAULT_MORPHOLOGY, MORPH_OFFSET, MORPH_GENOME_LEN, N_TRAITS, type ConfigPatch, type SimConfig, type Motion,
} from '../src/sim';

const OUT = 'experiments/results/morphology';
mkdirSync(OUT, { recursive: true });
const args = process.argv.slice(2).filter(a => a !== '--'), command = args[0];

/** Quarter-area arena: ~400 organisms, so 300 generations per run are affordable for many seeds. */
const ARENA: ConfigPatch = { width: 480, height: 320, maxPopulation: 2000, founders: { count: 120 }, metrics: { sampleInterval: 1000, maxSamples: 4096 }, lineageMaxNodes: 6000 };
export const CONDITIONS: Record<string, ConfigPatch> = {
  functional: {},
  neutral: { morphology: { functional: false } },
  // environments (Experiment E)
  sparse: { patchScale: 20, env: { cellCapacity: 6 }, resourceB: { cellCapacity: 6, patchScale: 20 } },
  uniform: { patchiness: 0, env: { cellCapacity: 12 }, resourceB: { cellCapacity: 12, patchiness: 0 } },
  fine: { patchScale: 3, resourceB: { patchScale: 3 } },
  // which genes may change (Experiment F)
  'morph-only': { mutation: { weightSd: 0 } },
  'ctrl-only': { morphology: { mutationSd: 0, duplicationRate: 0 } },
};
function configFor(condition: string, seed: number): SimConfig {
  let cfg = morphConfig({ ...ARENA, seed });
  for (const c of condition.split('+')) { if (!(c in CONDITIONS)) throw new Error(`unknown condition ${c}`); cfg = mergePatch(cfg, CONDITIONS[c]); }
  return cfg;
}
function mergePatch(base: any, patch: any): any {
  const out = JSON.parse(JSON.stringify(base));
  const rec = (b: any, p: any) => { for (const k of Object.keys(p)) { if (p[k] && typeof p[k] === 'object' && !Array.isArray(p[k]) && b[k] && typeof b[k] === 'object') rec(b[k], p[k]); else b[k] = p[k]; } };
  rec(out, patch); return out;
}
const mean = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN);
const ledgerError = (sim: Simulation) => Math.abs(sim.totalEnergy() - sim.expectedEnergy()) / Math.max(1, sim.totalEnergy());

function descriptors(sim: Simulation, genome: Float64Array) {
  const m = develop(genome), f = bodyFunction(m, sim.cfg.morphology!, sim.cfg.maxTurn);
  return { vmax: f.vmax, drag: f.drag, agility: f.agility, tissue: f.tissue, absorb: f.absorb, elong: m.elong, spread: m.sensorSpread, slots: m.appendages.length };
}
/** Parent-offspring regression over the retained genealogy (true parents only: gap = 0). */
function heritability(sim: Simulation) {
  const pairs: { p: any; c: any; changed: boolean }[] = [];
  for (const n of sim.lineage.nodes.values()) {
    const parent = sim.lineage.nodes.get(n.parent);
    if (!parent?.genome || !n.genome || n.gap) continue;
    pairs.push({ p: descriptors(sim, parent.genome), c: descriptors(sim, n.genome), changed: morphotypeKey(develop(n.genome)) !== morphotypeKey(develop(parent.genome)) });
  }
  const out: any = { pairs: pairs.length, structuralChangeFraction: mean(pairs.map(q => +q.changed)) };
  for (const key of ['vmax', 'drag', 'agility', 'tissue', 'absorb', 'elong', 'spread']) {
    const x = pairs.map(q => q.p[key]), y = pairs.map(q => q.c[key]), mx = mean(x), my = mean(y);
    let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
    out[key] = { slope: sxy / sxx, r: sxy / Math.sqrt(sxx * syy) };
  }
  return out;
}

function evolve(condition: string, seed: number, ticks: number) {
  const cfg = configFor(condition, seed), sim = new Simulation(cfg), started = performance.now();
  let updates = 0, maxPop = 0;
  while (sim.tick < ticks && sim.orgs.length) {
    for (let i = 0; i < 250 && sim.tick < ticks; i++) { updates += sim.orgs.length; sim.step(); }
    maxPop = Math.max(maxPop, sim.orgs.length);
    const error = ledgerError(sim);
    if (!(error < 1e-8)) throw new Error(`ledger error ${error} at tick ${sim.tick}`);
  }
  const ms = performance.now() - started;
  const history = sim.history.filter(s => s.tick % 5000 === 0).map(s => ({ tick: s.tick, population: s.population, typePop: s.typePop, meanGeneration: s.meanGeneration, founderLineages: s.founderLineages, meanSpeed: s.meanSpeed, traitMean: s.traitMean, resourceA: s.resourceFrac, resourceB: s.resourceFracB, capHits: s.capHits, morph: s.morph }));
  // up to 150 living organisms per type, evenly spaced by id, for later competition assays
  const sample: { type: number; genome: number[] }[] = [];
  for (let t = 0; t < 3; t++) { const os = sim.orgs.filter(o => o.type === t); const stride = Math.max(1, Math.floor(os.length / 150)); os.filter((_, i) => i % stride === 0).slice(0, 150).forEach(o => sample.push({ type: t, genome: Array.from(o.genome) })); }
  const result = { schema: 1, condition, seed, node: process.version, config: cfg, ticks: sim.tick, hash: sim.stateHash(), ledgerError: ledgerError(sim), totalBirths: sim.totalBirths, extinct: sim.orgs.length === 0,
    performance: { ms, ticksPerSecond: sim.tick * 1000 / ms, organismUpdatesPerSecond: updates * 1000 / ms, maxPopulation: maxPop, lineageNodes: sim.lineage.nodes.size, historySamples: sim.history.length, heapMB: process.memoryUsage().heapUsed / 1e6 },
    heritability: heritability(sim), history, sample };
  const tag = ticks === 200000 ? '' : `-t${ticks}`;
  writeFileSync(`${OUT}/evolve-${condition}-s${seed}${tag}.json`, JSON.stringify(result));
  const last = history[history.length - 1];
  console.log(`${condition} seed ${seed}: t=${sim.tick} pop=${sim.orgs.length} types=${sim.typeCounts().join('/')} gen=${last?.meanGeneration.toFixed(0)} slots=${last?.morph?.slots.toFixed(2)} vmax=${last?.morph?.vmax.toFixed(2)} top=${last?.morph?.top[0]?.join(':')} ${Math.round(result.performance.ticksPerSecond)} ticks/s`);
}

/**
 * Head-to-head competition with all mutation off. Both groups get the same number of founders of
 * the same ecological type; descendants are counted by founder id. `b` may be a knockout of `a`.
 */
function compete(name: string, envCondition: string, fileA: string, modeB: string, seed: number) {
  const A = JSON.parse(readFileSync(fileA, 'utf8')), rng = new Rng(seed + 4242);
  const byType = (s: any[], t: number) => s.filter(o => o.type === t).map(o => o.genome as number[]);
  let type = 0, groupA: number[][], groupB: number[][];
  const knock = (fn: (g: number[]) => number[]) => { const counts = [0, 1, 2].map(t => byType(A.sample, t).length); type = counts.indexOf(Math.max(...counts)); groupA = byType(A.sample, type); groupB = groupA.map(fn); };
  if (modeB === 'knockout-morph') knock(g => { const r = randomGenome(rng, 0, 0, MORPH_GENOME_LEN, DEFAULT_MORPHOLOGY.founderSd); return g.map((v, i) => (i >= MORPH_OFFSET ? r[i] : v)); });
  else if (modeB === 'knockout-ctrl') knock(g => { const h = g.slice(); for (let i = MORPH_OFFSET - 1; i > N_TRAITS; i--) { const j = N_TRAITS + Math.floor(rng.next() * (i - N_TRAITS + 1)); const x = h[i]; h[i] = h[j]; h[j] = x; } return h; });
  else {
    const B = JSON.parse(readFileSync(modeB.replace(/^(chimera-body|chimera-ctrl):/, ''), 'utf8'));
    const shared = [0, 1, 2].map(t => Math.min(byType(A.sample, t).length, byType(B.sample, t).length)); type = shared.indexOf(Math.max(...shared));
    if (shared[type] < 20) { console.log(`${name} seed ${seed}: skipped, no shared type with >= 20 samples`); writeFileSync(`${OUT}/compete-${name}-s${seed}.json`, JSON.stringify({ name, seed, skipped: 'no shared ecological type' })); return; }
    groupA = byType(A.sample, type).slice(0, shared[type]); const other = byType(B.sample, type).slice(0, shared[type]);
    // chimera-body: A's controller and traits carrying B's body; chimera-ctrl: A's body carrying B's controller
    if (modeB.startsWith('chimera-body:')) groupB = groupA.map((g, i) => g.map((v, k) => (k >= MORPH_OFFSET ? other[i][k] : v)));
    else if (modeB.startsWith('chimera-ctrl:')) groupB = groupA.map((g, i) => g.map((v, k) => (k >= N_TRAITS && k < MORPH_OFFSET ? other[i][k] : v)));
    else groupB = other;
  }
  const n = groupA!.length;
  const cfg = mergePatch(configFor(envCondition, seed + 500), { mutation: { rate: 0 }, morphology: { duplicationRate: 0, functional: true }, founders: { count: 2 * n, genomes: [...groupA!, ...groupB!], kinds: [{ type }] } }) as SimConfig;
  const sim = new Simulation(cfg), series: any[] = [];
  for (const t of [0, 500, 1000, 2000, 4000]) { sim.step(t - sim.tick); let a = 0, b = 0; for (const o of sim.orgs) (o.founderId <= n ? a++ : b++); series.push({ tick: t, a, b, shareA: a + b ? a / (a + b) : NaN }); }
  writeFileSync(`${OUT}/compete-${name}-s${seed}.json`, JSON.stringify({ name, envCondition, fileA, modeB, seed, type, n, series, ledgerError: ledgerError(sim) }));
  console.log(`${name} seed ${seed}: type ${type} n=${n} shareA ${series.map(s => s.shareA.toFixed(2)).join(' ')}`);
}

/** Experiment A / D: designed bodies, identical constant controller, closed-form and in-engine performance. */
function geometry() {
  const cfg = morphConfig(), mc = cfg.morphology!, PI = Math.PI;
  const app = (slot: number, len: number, wid: number, thetaDeg: number, axisDeg: number, kind: number) => ({ slot, paired: slot !== 4, len, wid: wid * len, area: 0.7 * len * wid * len / PI, theta: slot === 4 ? PI : thetaDeg * PI / 180, axis: slot === 4 ? PI : axisDeg * PI / 180, kind });
  const bodies: [string, number, any[]][] = [
    ['cilia only, round', 1, []], ['cilia only, slender', 2.5, []],
    ['tail fin short', 1.4, [app(4, .5, .4, 0, 0, 1)]], ['tail fin (reference)', 1.4, [app(4, 1, .4, 0, 0, 1)]], ['tail fin long', 1.4, [app(4, 2, .4, 0, 0, 1)]],
    ['rear fins swept', 1.4, [app(0, 1, .4, 140, 165, 1)]], ['rear fins splayed', 1.4, [app(0, 1, .4, 140, 105, 1)]],
    ['front fins swept', 1.4, [app(0, 1, .4, 40, 165, 1)]], ['mid fins splayed', 1.4, [app(0, 1, .4, 90, 105, 1)]],
    ['tail + two fin pairs', 1.4, [app(4, 1, .4, 0, 0, 1), app(0, 1, .4, 50, 150, 1), app(1, 1, .4, 130, 150, 1)]],
    ['fronds only (2 pairs)', 1.4, [app(0, 1, .5, 60, 110, 0), app(1, 1, .5, 120, 110, 0)]],
    ['tail + fronds', 1.4, [app(4, 1, .4, 0, 0, 1), app(0, 1, .5, 90, 110, 0)]],
    ['maximal: 4 pairs + tail', 1.4, [app(4, 2, .6, 0, 0, 1), app(0, 2, .6, 40, 140, 1), app(1, 2, .6, 80, 140, 1), app(2, 2, .6, 110, 140, 1), app(3, 2, .6, 150, 140, 1)]],
  ];
  const base = expressPhenotype(new Float64Array(MORPH_GENOME_LEN).fill(-9), cfg), m: Motion = { v: 0, turn: 0, cost: 0 };
  const rows = bodies.map(([name, elong, appendages]) => {
    const morph = { elong, sensorSpread: .7, appendages }, f = bodyFunction(morph, mc, cfg.maxTurn);
    actuate(f, mc, cfg.maxTurn, 0, 1, m); const full = { ...m }; actuate(f, mc, cfg.maxTurn, 0, .5, m); const half = { ...m }; actuate(f, mc, cfg.maxTurn, 1, 1, m); const turn = { ...m };
    const total = 1 + mc.tissue * f.tissue;
    return { name, morphotype: morphotypeKey(morph), vmax: full.v, costFull: full.cost, costPerDistanceFull: full.cost / full.v, costPerDistanceHalf: half.cost / half.v, turnRateFullTurn: turn.turn, speedWhileTurning: turn.v, drag: f.drag, rotDrag: f.rotDrag, torqueDiff: f.torqueDiff,
      intakeMultiplier: 1 + mc.absorb * f.absorb, tissueMass: total, fixedCost: cfg.energy.basal * Math.pow(total, .75) + cfg.energy.sensing * base.traits[2] + cfg.energy.brain, buildCost: cfg.energy.birthCostPerMass * total };
  });
  writeFileSync(`${OUT}/geometry.json`, JSON.stringify({ note: 'size = 1 (mass 1); cost is energy per tick; identical constant controller commands', coefficients: mc, rows }, null, 1));
  for (const r of rows) console.log(r.name.padEnd(26), r.morphotype, 'vmax', r.vmax.toFixed(2), 'cost/dist', r.costPerDistanceFull.toFixed(4), 'turn', r.turnRateFullTurn.toFixed(3), 'intake x', r.intakeMultiplier.toFixed(2), 'fixed', r.fixedCost.toFixed(4), 'build', r.buildCost.toFixed(2));
}

function perf() {
  const rows: any[] = [];
  for (const model of [3, 4]) for (const count of [240, 700, 1500]) {
    const sim = new Simulation(model === 4 ? morphConfig({ seed: 123, founders: { count } }) : makeConfig({ seed: 123, founders: { count } }));
    sim.step(100); const startPop = sim.orgs.length, start = performance.now(); let updates = 0;
    for (let i = 0; i < 1000; i++) { updates += sim.orgs.length; sim.step(); }
    const ms = performance.now() - start;
    rows.push({ model, founders: count, startPop, endPop: sim.orgs.length, ms, ticksPerSecond: 1e6 / ms, organismUpdatesPerSecond: updates * 1000 / ms });
    console.log(JSON.stringify(rows[rows.length - 1]));
  }
  writeFileSync(`${OUT}/perf.json`, JSON.stringify({ node: process.version, arena: '960x640 default', rows }, null, 1));
}

if (command === 'evolve') evolve(args[1], Number(args[2]), Number(args[3] ?? 200000));
else if (command === 'compete') compete(args[1], args[2], args[3], args[4], Number(args[5]));
else if (command === 'geometry') geometry();
else if (command === 'perf') perf();
else throw new Error('Use evolve, compete, geometry or perf');
