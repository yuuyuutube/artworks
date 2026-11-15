import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { Simulation, morphConfig, develop, morphotypeKey, SLOT_OFFSET, expressPhenotype } from '../src/sim';
import { morphologyComparison } from '../src/app/morphology-view';
import { observe } from '../src/app/observer-state';
import { ObservationJournal } from '../src/app/observer';
import { makeRecord, openRecord } from '../src/app/world-record';

describe('Level 3 engineering integration', () => {
  const cfg = () => morphConfig({ seed: 6, width: 300, height: 200, founders: { count: 40 } });
  it('reports absent, added and continuously changed slots without claiming adaptation', () => {
    const c = cfg(), a = new Float64Array(102), b = a.slice(); b[SLOT_OFFSET] = 1;
    const first = morphologyComparison(expressPhenotype(a,c),expressPhenotype(b,c));
    expect(first).toContain('----|- → P---|-'); expect(first).toContain('出現');
    const d = b.slice(); d[SLOT_OFFSET+1] = 2;
    expect(morphologyComparison(expressPhenotype(b,c),expressPhenotype(d,c))).toContain('寬');
    expect(morphologyComparison(expressPhenotype(b,c),expressPhenotype(a,c))).toContain('消失');
  });
  it('narrates recorded structural births and skips gaps without modifying state', () => {
    const s = new Simulation(cfg()), a = new Float64Array(102), b = a.slice(); b[SLOT_OFFSET] = 1;
    s.lineage.birth(10001,-1,0,0,0,0,a); s.lineage.birth(10002,10001,5,0,0,0,b); s.tick = 10;
    const hash = s.stateHash(), before = observe(s,0), f = before.features!.find(f=>f.id===10002)!;
    expect(f.structureBefore).toBe(morphotypeKey(develop(a))); expect(f.structureAfter).toBe('P---|-');
    expect(before.corners).toBeNull(); expect(before.lobes).toBeNull();
    const j = new ObservationJournal(); j.begin({...before,tick:0,features:[]},0); j.update(before,10);
    expect(j.entries[j.entries.length-1].text).toContain('P---|-'); expect(j.entries[j.entries.length-1].text).toContain('不表示適應成功');
    expect(s.stateHash()).toBe(hash);
    s.lineage.nodes.get(10002)!.gap = 1; expect(observe(s,0).features!.some(f=>f.id===10002)).toBe(false);
  });
  it('round-trips model 4 world records with favourites, ancestry and samples', () => {
    const s = new Simulation(cfg()); s.step(1800);
    const o = s.orgs[0], r = makeRecord(s,'Level 3',[{id:o.id,name:'測試',type:o.type,birthTick:o.birthTick}]);
    const opened = openRecord(JSON.parse(JSON.stringify(r)));
    expect(opened.favourites).toEqual(r.favourites); expect(opened.sim.history).toEqual(s.history);
    expect(opened.sim.lineage.toJSON()).toEqual(s.lineage.toJSON());
    s.step(500); opened.sim.step(500); expect(opened.sim.stateHash()).toBe(s.stateHash());
  });
  it('rejects corrupted archived genomes before restoring a world', () => {
    const s = new Simulation(cfg()), snap = s.snapshot(); (snap.lineage[0] as any[])[9] = [1,2];
    expect(()=>Simulation.restore(snap)).toThrow('Invalid lineage genome');
  });
  it('migrates historical v1 snapshots without inventing ancestral bodies', () => {
    const raw = JSON.parse(readFileSync(new URL('./fixtures/snapshot-v1.json',import.meta.url),'utf8'));
    const s = Simulation.restore(raw); expect(s.cfg.model).toBe(1);
    expect([...s.lineage.nodes.values()].every(n=>n.genome===null)).toBe(true);
    const b = Simulation.restore(JSON.parse(JSON.stringify(s.snapshot()))); s.step(100); b.step(100);
    expect(b.stateHash()).toBe(s.stateHash());
  });
  it('keeps three original class silhouettes and proportions while preserving functional blades and ignoring the legacy speed gene', async () => {
    const {shapeOf,bladesOf,attachToOutline,BODY_SCALE}=await import('../src/app/creatures');
    const sim=new Simulation(cfg()), g=sim.orgs[0].genome;
    const shapes=[0,1,2].map(type=>{
      const o={...sim.orgs[0],type,corners:0,lobes:0,ph:expressPhenotype(g,sim.cfg,type,0,0)};
      const sh=shapeOf(o);
      expect(sh.blades).toEqual(bladesOf(o.ph.morph!,o.ph.radius*BODY_SCALE).map(bl=>attachToOutline(bl,sh.pts)));
      for (const [i,bl] of sh.blades!.entries()) { const physical=bladesOf(o.ph.morph!,o.ph.radius*BODY_SCALE)[i]; expect(bl.tx-bl.bx).toBeCloseTo(physical.tx-physical.bx,12); expect(bl.ty-bl.by).toBeCloseTo(physical.ty-physical.by,12); expect(bl.c1x-bl.bx).toBeCloseTo(physical.c1x-physical.bx,12); }
      const other=g.slice(); other[1]+=20;
      expect(shapeOf({...o,genome:other,ph:expressPhenotype(other,sim.cfg,type,0,0)})).toEqual(sh);
      return sh;
    });
    expect(shapes[0].a/shapes[0].b).toBeCloseTo(1.25/.925);
    expect(shapes[1].a/shapes[1].b).toBe(1); expect(shapes[2].a/shapes[2].b).toBe(1);
    expect(shapes[0].pts.length).toBe(88); expect(shapes[1].pts.length).toBe(10); expect(shapes[1].polygon).toBe(true);
    expect(shapes[2].pts.length).toBe(192); expect(shapes[2].visualCount).toBe(4);
  });
  it('provides the morphology panel elements required at startup', () => {
    const html = readFileSync(new URL('../index.html',import.meta.url),'utf8');
    for (const id of ['legacy-reading','morph-reading','morph-comparison','morph-functions','c-morph-functions','morph-function-scale']) expect(html).toContain(`id="${id}"`);
  });
});
