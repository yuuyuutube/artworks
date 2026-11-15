import { describe, it, expect } from 'vitest';
import {
  Simulation, morphConfig, makeConfig, Rng, mutate, randomGenome, genomeLength, GENOME_LEN, N_TRAITS, N_HID, N_IN,
  develop, bodyFunction, actuate, morphotypeKey, DEFAULT_MORPHOLOGY, REFERENCE_MORPHOLOGY, MORPH_BOUNDS,
  MORPH_GENOME_LEN, MORPH_OFFSET, SLOT_OFFSET, SLOT_GENES, N_SLOTS, TAIL_SLOT, M_ELONG, G_LEN, G_WID, G_POS, G_AXIS, G_KIND,
  SHAPE_FILL, expressPhenotype, type Morphology, type Motion,
} from '../src/sim';

const C = DEFAULT_MORPHOLOGY, MAX_TURN = 0.5;
const logit = (s: number) => Math.log(s / (1 - s));
/** raw gene for an expressed length in body radii (inverse of the dead-zone map) */
const rawLen = (len: number) => logit((len / 2 + 1) / 2);
const rawLin = (v: number, b: readonly [number, number]) => logit((v - b[0]) / (b[1] - b[0]));
const slot = (g: Float64Array, s: number, len: number, wid = 0.4, pos = Math.PI / 2, axis = (150 * Math.PI) / 180, kind = 0.999) => {
  const o = SLOT_OFFSET + s * SLOT_GENES;
  g[o + G_LEN] = rawLen(len); g[o + G_WID] = rawLin(wid, MORPH_BOUNDS.wid); g[o + G_POS] = rawLin(pos, MORPH_BOUNDS.pos);
  g[o + G_AXIS] = rawLin(axis, MORPH_BOUNDS.axis); g[o + G_KIND] = logit(kind);
};
/** genome with no appendages (all length genes deep in the dead zone) and a silent controller */
const bare = () => { const g = new Float64Array(MORPH_GENOME_LEN); for (let s = 0; s < N_SLOTS; s++) g[SLOT_OFFSET + s * SLOT_GENES + G_LEN] = -5; return g; };
const fnOf = (g: Float64Array) => bodyFunction(develop(g), C, MAX_TURN);
/** constant controller: turn = tanh(tb), thrust = sigmoid(sb), independent of the inputs */
const constantBrain = (g: Float64Array, tb: number, sb: number) => { const k = N_TRAITS + (N_IN + 1) * N_HID; g[k] = tb; g[k + N_HID + 1] = sb; return g; };
const lonely = (genome: Float64Array, patch = {}) => new Simulation(morphConfig({
  seed: 5, width: 4000, height: 4000, cellSize: 100, env: { cellCapacity: 0, influx: 0 }, resourceB: { cellCapacity: 0, influx: 0 },
  life: { baseHazard: 0, gompertzA: 0, maturityAge: 1e6 }, founders: { count: 1, mix: [1, 0, 0], genomes: [Array.from(genome)], energyFrac: 1 }, ...patch,
}));

describe('model 4 genome layout', () => {
  it('appends morphology loci without moving any model 1-3 locus', () => {
    expect(genomeLength(1)).toBe(GENOME_LEN); expect(genomeLength(3)).toBe(75);
    expect(MORPH_OFFSET).toBe(75); expect(genomeLength(4)).toBe(MORPH_GENOME_LEN); expect(MORPH_GENOME_LEN).toBe(102);
  });
  it('models 1-3 mutate and found exactly as before (no extra RNG draws, 75 loci)', () => {
    const a = new Rng(4), b = new Rng(4), p = randomGenome(new Rng(1), .5, 1);
    expect(p.length).toBe(75);
    mutate(p, a, { rate: .05, traitSd: .15, weightSd: .2 }); mutate(p, b, { rate: .05, traitSd: .15, weightSd: .2 }, undefined);
    expect(a.state()).toEqual(b.state());
    expect(() => new Simulation(makeConfig({ morphology: DEFAULT_MORPHOLOGY } as any))).toThrow();
  });
});

describe('development: every genome is a valid body', () => {
  it('keeps 10000 random genomes inside the declared bounds with finite mechanics', () => {
    const rng = new Rng(11);
    for (let i = 0; i < 10000; i++) {
      const m = develop(randomGenome(rng, 3, 1, MORPH_GENOME_LEN, 3)), f = bodyFunction(m, C, MAX_TURN);
      expect(m.elong).toBeGreaterThanOrEqual(1); expect(m.elong).toBeLessThanOrEqual(2.5);
      expect(m.appendages.length).toBeLessThanOrEqual(N_SLOTS);
      for (const a of m.appendages) {
        expect(a.len).toBeGreaterThan(0); expect(a.len).toBeLessThanOrEqual(2);
        expect(a.wid / a.len).toBeGreaterThanOrEqual(.15 - 1e-12); expect(a.wid / a.len).toBeLessThanOrEqual(.6 + 1e-12);
        expect(a.axis).toBeGreaterThanOrEqual(MORPH_BOUNDS.axis[0] - 1e-12); expect(a.axis).toBeLessThanOrEqual(Math.PI + 1e-12);
      }
      for (const v of Object.values(f)) expect(Number.isFinite(v)).toBe(true);
      expect(f.drag).toBeGreaterThan(0); expect(f.rotDrag).toBeGreaterThan(0); expect(f.vmax).toBeGreaterThan(0);
      expect(f.sideFwd).toBeGreaterThanOrEqual(0); expect(f.absorb).toBeGreaterThanOrEqual(0);
    }
  });
  it('an appendage grows continuously out of the dead zone', () => {
    const g = bare(), none = fnOf(g);
    expect(develop(g).appendages.length).toBe(0); expect(morphotypeKey(develop(g))).toBe('----|-');
    g[SLOT_OFFSET + G_LEN] = 0; expect(develop(g).appendages.length).toBe(0);
    g[SLOT_OFFSET + G_LEN] = 1e-6; g[SLOT_OFFSET + G_KIND] = 5;
    const tiny = fnOf(g);
    expect(develop(g).appendages.length).toBe(1); expect(morphotypeKey(develop(g))).toBe('P---|-');
    expect(Math.abs(tiny.vmax - none.vmax)).toBeLessThan(1e-4); expect(Math.abs(tiny.drag - none.drag)).toBeLessThan(1e-4);
  });
});

describe('Experiment A — geometry sets the mechanics (closed forms)', () => {
  it('a tail-only body matches the hand-computed thrust, drag, speed and rudder torque', () => {
    const f = bodyFunction(REFERENCE_MORPHOLOGY, C, MAX_TURN), area = SHAPE_FILL * 1 * 0.4 / Math.PI, se = Math.sqrt(1.4);
    expect(f.tail).toBeCloseTo(area, 12); expect(f.sideFwd).toBe(0);
    expect(f.drag).toBeCloseTo(1 / se + area, 12);
    expect(f.vmax).toBeCloseTo(15 * (0.01 + area) / (1 / se + area), 12);
    expect(f.torqueRudder).toBeCloseTo(area * se, 12);
    expect(f.rotDrag).toBeCloseTo((1.4 + 1 / 1.4) / 2 + 2 * area * (se + 0.5) ** 2, 12);
    expect(f.vmax).toBeCloseTo(1.5915, 3); // hand value recorded in MORPHOLOGY_PHYSICS.md
  });
  it('doubling a tail fin area doubles thrust capacity and actuation cost, not speed', () => {
    const a = bare(), b = bare(); slot(a, TAIL_SLOT, 1, 0.2); slot(b, TAIL_SLOT, 1, 0.4);
    const fa = fnOf(a), fb = fnOf(b), ma: Motion = { v: 0, turn: 0, cost: 0 }, mb: Motion = { v: 0, turn: 0, cost: 0 };
    expect(fb.tail / fa.tail).toBeCloseTo(2, 9);
    actuate(fa, C, MAX_TURN, 0, 1, ma); actuate(fb, C, MAX_TURN, 0, 1, mb);
    expect((mb.cost - C.actuation * C.cilia) / (ma.cost - C.actuation * C.cilia)).toBeCloseTo(2, 9);
    expect(mb.v).toBeGreaterThan(ma.v); expect(mb.v / ma.v).toBeLessThan(2); // more drag and tissue too
  });
  it('swept-back fins cruise, splayed fins cost drag; position sets the lever arm and its sign', () => {
    const swept = bare(), splayed = bare(); slot(swept, 0, 1, .4, Math.PI / 2, 170 * Math.PI / 180); slot(splayed, 0, 1, .4, Math.PI / 2, 100 * Math.PI / 180);
    const fs = fnOf(swept), fp = fnOf(splayed);
    expect(fs.sideFwd).toBeGreaterThan(fp.sideFwd * 3); expect(fs.drag).toBeLessThan(fp.drag); expect(fs.vmax).toBeGreaterThan(fp.vmax * 2);
    const front = bare(), rear = bare(); slot(front, 0, 1, .4, 40 * Math.PI / 180, 120 * Math.PI / 180); slot(rear, 0, 1, .4, 140 * Math.PI / 180, 120 * Math.PI / 180);
    const tf = fnOf(front).torqueDiff - C.ciliaTorque * C.cilia, tr = fnOf(rear).torqueDiff - C.ciliaTorque * C.cilia;
    expect(tf).toBeLessThan(0); expect(tr).toBeGreaterThan(0); // same fin, other side of the centre: opposite torque
    const T = .999 * SHAPE_FILL * .4 / Math.PI, th = 40 * Math.PI / 180, ax = 120 * Math.PI / 180; // elongation gene 0 -> e = sqrt(2.5)
    const se = Math.sqrt(develop(front).elong);
    expect(tf).toBeCloseTo(T * (se * Math.cos(th) * -Math.sin(ax) + Math.sin(th) / se * Math.cos(ax)), 9);
  });
  it('a slender body has less forward drag and more rotational drag', () => {
    const round = bare(), slender = bare(); round[M_ELONG] = -8; slender[M_ELONG] = 8;
    expect(fnOf(slender).drag).toBeLessThan(fnOf(round).drag); expect(fnOf(slender).rotDrag).toBeGreaterThan(fnOf(round).rotDrag);
    expect(fnOf(round).drag).toBeCloseTo(1, 3); expect(fnOf(slender).drag).toBeCloseTo(1 / Math.sqrt(2.5), 3);
  });
  it('turning a propulsive appendage absorptive removes its thrust, adds intake, keeps drag and tissue', () => {
    const p = bare(), a = bare(); slot(p, 1, 1.2, .5, 1.2, 2.4, .999999); slot(a, 1, 1.2, .5, 1.2, 2.4, .000001);
    const fp = fnOf(p), fa = fnOf(a), cfg = morphConfig();
    expect(fa.sideFwd).toBeLessThan(1e-6); expect(fp.absorb).toBeLessThan(1e-6);
    expect(fa.drag).toBeCloseTo(fp.drag, 12); expect(fa.tissue).toBeCloseTo(fp.tissue, 12);
    const php = expressPhenotype(p, cfg), pha = expressPhenotype(a, cfg);
    expect(pha.intakeMax / php.intakeMax).toBeCloseTo((1 + C.absorb * fa.absorb) / (1 + C.absorb * fp.absorb), 9);
    expect(pha.fixedCost).toBeCloseTo(php.fixedCost, 12); expect(pha.buildCost).toBeCloseTo(php.buildCost, 12);
    expect(php.buildCost).toBeGreaterThan(expressPhenotype(bare(), cfg).buildCost); // tissue is paid for
    expect(php.capacity).toBe(expressPhenotype(bare(), cfg).capacity); // appendages store nothing
  });
  it('no thrust means no motion, no rotation and no actuation cost; symmetric drive never turns', () => {
    const g = bare(); slot(g, 0, 1); slot(g, TAIL_SLOT, 1); const f = fnOf(g), m: Motion = { v: 1, turn: 1, cost: 1 };
    actuate(f, C, MAX_TURN, .7, 0, m); expect(m).toEqual({ v: 0, turn: 0, cost: 0 });
    actuate(f, C, MAX_TURN, 0, .6, m); expect(m.turn).toBe(0); expect(m.v).toBeGreaterThan(0);
    actuate(f, C, MAX_TURN, 1, 1, m); const right = m.turn; actuate(f, C, MAX_TURN, -1, 1, m);
    expect(m.turn).toBeCloseTo(-right, 12); expect(Math.abs(right)).toBeLessThanOrEqual(MAX_TURN);
  });
});

describe('Experiment D — the engine moves and charges bodies by their geometry', () => {
  it('displacement and energy over 60 ticks equal the closed-form prediction', () => {
    for (const build of [(g: Float64Array) => slot(g, TAIL_SLOT, 1.5, .5), (g: Float64Array) => { slot(g, 2, 1, .3, 2, 2.8); slot(g, 0, .8, .5, .8, 2, .2); }, () => {}]) {
      const g = constantBrain(bare(), 0, 0.4); build(g);
      const sim = lonely(g), o = sim.orgs[0], x0 = o.x, y0 = o.y, h = o.heading, e0 = o.energy, f = o.ph.fn!;
      const thrust = 1 / (1 + Math.exp(-0.4)), m: Motion = { v: 0, turn: 0, cost: 0 }; actuate(f, C, MAX_TURN, 0, thrust, m);
      sim.step(60);
      expect(o.heading).toBe(h);
      expect(o.x).toBeCloseTo(x0 + 60 * m.v * Math.cos(h), 8); expect(o.y).toBeCloseTo(y0 + 60 * m.v * Math.sin(h), 8);
      expect(e0 - o.energy).toBeCloseTo(60 * (o.ph.fixedCost + m.cost * o.ph.mass), 9);
      expect(Math.abs(sim.totalEnergy() - sim.expectedEnergy())).toBeLessThan(1e-9);
    }
  });
  it('the same controller turns different bodies at different rates', () => {
    const rate = (build: (g: Float64Array) => void) => { const g = constantBrain(bare(), 0.5, 2); build(g); const sim = lonely(g), o = sim.orgs[0], h = o.heading; sim.step(1); return o.heading - h; };
    const tailShort = rate(g => slot(g, TAIL_SLOT, .5)), tailLong = rate(g => slot(g, TAIL_SLOT, 2, .6));
    expect(tailShort).not.toBe(0); expect(Math.abs(tailLong)).not.toBeCloseTo(Math.abs(tailShort), 6);
  });
});

describe('Experiments B / C — inheritance and structural mutation', () => {
  it('without mutation every descendant has exactly its founder body', () => {
    const sim = new Simulation(morphConfig({ seed: 2, width: 300, height: 200, founders: { count: 40 }, mutation: { rate: 0 }, morphology: { duplicationRate: 0 } }));
    const founders = new Map(sim.orgs.map(o => [o.id, JSON.stringify(o.ph.morph)]));
    sim.step(2500);
    expect(sim.totalBirths).toBeGreaterThan(50);
    for (const o of sim.orgs) expect(JSON.stringify(o.ph.morph)).toBe(founders.get(o.founderId));
  });
  it('mutation changes morphology genes by the configured step, and real births record new structures', () => {
    const rng = new Rng(3), p = randomGenome(rng, .5, 1, MORPH_GENOME_LEN, 1); let moved = 0, sq = 0;
    for (let i = 0; i < 4000; i++) { const { genome } = mutate(p, rng, { rate: .05, traitSd: .15, weightSd: .2 }, { ...C, duplicationRate: 0 }); for (let k = MORPH_OFFSET; k < MORPH_GENOME_LEN; k++) if (genome[k] !== p[k]) { moved++; sq += (genome[k] - p[k]) ** 2; } }
    expect(moved / (4000 * 27)).toBeGreaterThan(.045); expect(moved / (4000 * 27)).toBeLessThan(.055);
    expect(Math.sqrt(sq / moved)).toBeGreaterThan(.14); expect(Math.sqrt(sq / moved)).toBeLessThan(.16);
    const sim = new Simulation(morphConfig({ seed: 8, width: 300, height: 200, founders: { count: 40 } })); sim.step(4000);
    let changed = 0, births = 0;
    for (const n of sim.lineage.nodes.values()) { const parent = sim.lineage.nodes.get(n.parent); if (!parent?.genome || !n.genome || n.gap) continue; births++; if (morphotypeKey(develop(n.genome)) !== morphotypeKey(develop(parent.genome))) changed++; }
    expect(births).toBeGreaterThan(100); expect(changed).toBeGreaterThan(0); expect(changed / births).toBeLessThan(.2);
  });
  it('slot duplication copies five genes, and draws no random number when disabled', () => {
    const p = randomGenome(new Rng(9), .5, 1, MORPH_GENOME_LEN, 1); let copies = 0;
    const rng = new Rng(10);
    for (let i = 0; i < 300; i++) {
      const { genome } = mutate(p, rng, { rate: 0, traitSd: .15, weightSd: .2 }, { ...C, duplicationRate: 1 });
      const diff = []; for (let k = 0; k < MORPH_GENOME_LEN; k++) if (genome[k] !== p[k]) diff.push(k);
      if (!diff.length) continue; copies++;
      const dst = Math.floor((diff[0] - SLOT_OFFSET) / SLOT_GENES), block = Array.from(genome.slice(SLOT_OFFSET + dst * SLOT_GENES, SLOT_OFFSET + (dst + 1) * SLOT_GENES));
      expect(diff.every(k => k >= SLOT_OFFSET + dst * SLOT_GENES && k < SLOT_OFFSET + (dst + 1) * SLOT_GENES)).toBe(true);
      expect([0, 1, 2, 3, 4].some(s => s !== dst && block.every((v, k) => v === p[SLOT_OFFSET + s * SLOT_GENES + k]))).toBe(true);
    }
    expect(copies).toBeGreaterThan(200);
    const a = new Rng(1), b = new Rng(1); mutate(p, a, { rate: 0, traitSd: 0, weightSd: 0 }, { ...C, duplicationRate: 0 });
    expect(a.state()).toEqual(b.state());
  });
});

describe('model 4 scientific invariants', () => {
  const small = (patch = {}) => morphConfig({ seed: 6, width: 300, height: 200, founders: { count: 60 }, ...patch });
  it('conserves energy, is deterministic, and chunking does not matter', () => {
    const a = new Simulation(small()), b = new Simulation(small()), c = new Simulation(small({ seed: 7 }));
    a.step(3000); for (let i = 0; i < 30; i++) b.step(100); c.step(3000);
    expect(a.orgs.length).toBeGreaterThan(10);
    expect(Math.abs(a.totalEnergy() - a.expectedEnergy()) / a.totalEnergy()).toBeLessThan(1e-9);
    expect(b.stateHash()).toBe(a.stateHash()); expect(c.stateHash()).not.toBe(a.stateHash());
    expect(a.history[a.history.length - 1].morph!.slotFreq.length).toBe(N_SLOTS);
  });
  it('restore(JSON(snapshot)) continues identically and rejects a model-3 length genome', () => {
    const a = new Simulation(small()); a.step(1200);
    const json = JSON.stringify(a.snapshot()), b = Simulation.restore(JSON.parse(json));
    a.step(900); b.step(900);
    expect(b.stateHash()).toBe(a.stateHash()); expect(b.orgs[0].ph.morph).toEqual(a.orgs[0].ph.morph);
    const bad = JSON.parse(json); bad.orgs[0].genome = bad.orgs[0].genome.slice(0, 75);
    expect(() => Simulation.restore(bad)).toThrow();
    expect(() => a.introduce(new Float64Array(75), 10, 10)).toThrow();
    expect(a.introduce(bare(), 10, 10, .5, { type: 1 }).corners).toBe(0);
  });
  it('neutral control: with functional=false, bodies differ but trajectories do not', () => {
    const rng = new Rng(21), genomes = Array.from({ length: 12 }, () => Array.from(randomGenome(rng, .5, 1, MORPH_GENOME_LEN, 1)));
    const other = genomes.map(g => g.map((v, i) => (i >= MORPH_OFFSET ? -v + 0.7 : v)));
    const run = (gs: number[][]) => { const s = new Simulation(small({ mutation: { rate: 0 }, morphology: { functional: false, duplicationRate: 0 }, founders: { count: 60, genomes: gs } })); s.step(1500); return s; };
    const x = run(genomes), y = run(other);
    expect(x.orgs.length).toBe(y.orgs.length); expect(x.orgs.length).toBeGreaterThan(5);
    expect(x.orgs.map(o => [o.id, o.x, o.y, o.energy])).toEqual(y.orgs.map(o => [o.id, o.x, o.y, o.energy]));
    expect(morphotypeKey(x.orgs[0].ph.morph as Morphology)).not.toBe(morphotypeKey(y.orgs[0].ph.morph as Morphology));
    const fx = new Simulation(small({ mutation: { rate: 0 }, founders: { count: 60, genomes } })), fy = new Simulation(small({ mutation: { rate: 0 }, founders: { count: 60, genomes: other } }));
    fx.step(300); fy.step(300);
    expect(fx.orgs.map(o => o.x)).not.toEqual(fy.orgs.map(o => o.x)); // functional bodies do change the outcome
  });
});

describe('renderer draws the functional geometry', () => {
  it('each drawn blade has the model attachment point, axis, length and area', async () => {
    const { bladesOf, shapeOf } = await import('../src/app/creatures');
    const rng = new Rng(31), R = 6;
    for (let i = 0; i < 200; i++) {
      const m = develop(randomGenome(rng, 1, 1, MORPH_GENOME_LEN, 1.5)), blades = bladesOf(m, R), se = Math.sqrt(m.elong);
      expect(blades.length).toBe(m.appendages.reduce((n, a) => n + (a.paired ? 2 : 1), 0));
      let k = 0;
      for (const a of m.appendages) for (const side of a.paired ? [1, -1] : [1]) {
        const b = blades[k++];
        expect(b.bx).toBeCloseTo(R * se * Math.cos(a.theta), 9); expect(b.by).toBeCloseTo(side * R / se * Math.sin(a.theta), 9);
        expect(Math.hypot(b.tx - b.bx, b.ty - b.by)).toBeCloseTo(a.len * R, 9);
        expect(Math.atan2(side * (b.ty - b.by), b.tx - b.bx)).toBeCloseTo(a.axis, 9);
        // area enclosed by the two quadratic curves (shoelace over a fine polyline)
        const pts: number[][] = [];
        for (const [cx, cy, from, to] of [[b.c1x, b.c1y, [b.bx, b.by], [b.tx, b.ty]], [b.c2x, b.c2y, [b.tx, b.ty], [b.bx, b.by]]] as any[])
          for (let j = 0; j < 400; j++) { const t = j / 400, u = 1 - t; pts.push([u * u * from[0] + 2 * u * t * cx + t * t * to[0], u * u * from[1] + 2 * u * t * cy + t * t * to[1]]); }
        let area = 0; for (let j = 0; j < pts.length; j++) { const q = pts[(j + 1) % pts.length]; area += pts[j][0] * q[1] - q[0] * pts[j][1]; }
        expect(Math.abs(area) / 2 / (Math.PI * R * R)).toBeCloseTo(a.area, 5);
        expect(b.kind).toBe(a.kind);
      }
    }
    const sim = new Simulation(morphConfig({ seed: 3, founders: { count: 30 } })), before = sim.stateHash();
    for (const o of sim.orgs) { const s = shapeOf(o); expect(s.pts.every(Number.isFinite)).toBe(true); expect(s.a / s.b).toBeCloseTo(o.type === 0 ? 1.25 / .925 : 1, 9); expect(s.blades!.length).toBeGreaterThanOrEqual(0); }
    expect(sim.stateHash()).toBe(before); // drawing consumes no simulation state
  });
});
