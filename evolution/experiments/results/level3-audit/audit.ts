import { Simulation, makeConfig, Rng } from '../../../src/sim/index';
import { think, N_IN, N_OUT } from '../../../src/sim/brain';
import { N_TRAITS, GENOME_LEN } from '../../../src/sim/genome';
import { writeFileSync } from 'node:fs';
const seed = Number(process.argv[2]), TICKS = Number(process.argv[3] ?? 30000);
const mean = (a: number[]) => a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN;
const sd = (a: number[]) => { const m = mean(a); return a.length ? Math.sqrt(mean(a.map(v => (v - m) ** 2))) : NaN; };
const r3 = (v: number) => Math.round(v * 1000) / 1000;
function brainStats(genomes: Float64Array[]) {
  const inp = new Float64Array(N_IN), out = new Float64Array(N_OUT);
  let toward = 0, n = 0; const thrLow: number[] = [], thrHigh: number[] = [], thrHungry: number[] = [], thrFull: number[] = [];
  for (const g of genomes) {
    const set = (l: number, f: number, r: number, own: number, e: number) => { inp.fill(0); inp[0] = l; inp[1] = f; inp[2] = r; inp[6] = own; inp[7] = e; think(g, N_TRAITS, inp, out); };
    set(.9, .3, .1, .2, .5); const tl = out[0]; set(.1, .3, .9, .2, .5); const tr = out[0];
    if (tl < 0) toward++; if (tr > 0) toward++; n += 2; // k=0 ray is at heading - angle
    set(.3, .3, .3, .05, .5); thrLow.push(out[1]); set(.3, .3, .3, .9, .5); thrHigh.push(out[1]);
    set(.3, .3, .3, .3, .1); thrHungry.push(out[1]); set(.3, .3, .3, .3, .9); thrFull.push(out[1]);
  }
  return { n: genomes.length, turnTowardRicherSide: r3(toward / n), thrustOwnCellPoor: r3(mean(thrLow)), thrustOwnCellRich: r3(mean(thrHigh)), thrustHungry: r3(mean(thrHungry)), thrustFull: r3(mean(thrFull)) };
}
const sim = new Simulation(makeConfig({ seed }));
const rows: any[] = [];
const founderBrain = brainStats(sim.orgs.map(o => o.genome));
const snap = () => {
  const row: any = { tick: sim.tick, pop: sim.orgs.length, typePop: sim.typeCounts(), meanGen: r3(mean(sim.orgs.map(o => o.generation))), founderLineages: new Set(sim.orgs.map(o => o.founderId)).size, types: [] };
  for (let t = 0; t < 3; t++) {
    const os = sim.orgs.filter(o => o.type === t); if (!os.length) { row.types.push(null); continue; }
    const tr = (i: number) => os.map(o => o.ph.traits[i]);
    row.types.push({ n: os.length, size: r3(mean(tr(0))), sizeSd: r3(sd(tr(0))), maxSpeedTrait: r3(mean(tr(1))), maxSpeedSd: r3(sd(tr(1))), vmax: r3(mean(os.map(o => o.ph.vmax))), realisedSpeed: r3(mean(os.map(o => o.speed))), realisedSpeedSd: r3(sd(os.map(o => o.speed))), sense: r3(mean(tr(2))), repro: r3(mean(tr(3))), invest: r3(mean(tr(4))), markerA: r3(mean(tr(5))), markerASd: r3(sd(tr(5))), markerB: r3(mean(tr(6))), markerBSd: r3(sd(tr(6))), corners: r3(mean(os.map(o => o.corners))), lobes: r3(mean(os.map(o => o.lobes))) });
  }
  rows.push(row);
};
snap();
const t0 = Date.now();
while (sim.tick < TICKS) { sim.step(2500); snap(); }
const evolvedBrain = brainStats(sim.orgs.map(o => o.genome));
// controller knockout assay: evolved genomes vs same genomes with brain loci permuted, common garden, no mutation
const rng = new Rng(seed + 777);
const pick = sim.orgs.slice().sort((a, b) => a.id - b.id).filter((_, i, a) => i % Math.max(1, Math.floor(a.length / 150)) === 0).slice(0, 150);
const scr = pick.map(o => { const g = Float64Array.from(o.genome); for (let i = GENOME_LEN - 1; i > N_TRAITS; i--) { const j = N_TRAITS + Math.floor(rng.next() * (i - N_TRAITS + 1)); const x = g[i]; g[i] = g[j]; g[j] = x; } return g; });
const kinds = pick.map(o => ({ type: o.type, corners: o.corners || undefined, lobes: o.lobes || undefined }));
const N = pick.length;
const assay = new Simulation(makeConfig({ seed: seed + 100, mutation: { rate: 0 }, morph: { corners: { mutationRate: 0 }, lobes: { mutationRate: 0 } }, founders: { count: 2 * N, genomes: [...pick.map(o => Array.from(o.genome)), ...scr.map(g => Array.from(g))], kinds: [...kinds, ...kinds] } }));
const knockout: any[] = [];
for (const t of [0, 250, 500, 1000, 2000, 4000]) { assay.step(t - assay.tick); let a = 0, b = 0; for (const o of assay.orgs) (o.founderId <= N ? a++ : b++); knockout.push({ tick: t, intact: a, scrambled: b }); }
const out = { seed, node: process.version, ticks: sim.tick, seconds: (Date.now() - t0) / 1000, totalBirths: sim.totalBirths, ledgerErr: Math.abs(sim.totalEnergy() - sim.expectedEnergy()) / Math.max(1, sim.totalEnergy()), founderBrain, evolvedBrain, knockoutN: N, knockout, rows };
writeFileSync(`audit-seed${seed}.json`, JSON.stringify(out, null, 1));
console.log('done', seed, out.seconds);
