import {describe,it,expect} from 'vitest';
import {Simulation,morphConfig,expressPhenotype,T_SENSE,M_SPREAD} from '../src/sim';
import {sensoryInterior,particleCounts} from '../src/app/anatomy';

describe('inherited model 4 internal sensing presentation',()=>{
  const cfg=morphConfig({seed:6,founders:{count:9}});
  const sim=new Simulation(cfg), g=sim.orgs[0].genome;
  const body=(type:number,genes=g)=>({...sim.orgs[0],type,ph:expressPhenotype(genes,cfg,type)});
  it('keeps one filament per polygon corner, changing only length with sensing range',()=>{
    const short=g.slice(),long=g.slice();short[T_SENSE]=-8;long[T_SENSE]=8;
    const a=sensoryInterior(body(1,short)),b=sensoryInterior(body(1,long));
    expect(a.filaments).toHaveLength(5);
    expect(b.filaments.every((p,i)=>Math.hypot(p.x,p.y)>Math.hypot(a.filaments[i].x,a.filaments[i].y))).toBe(true);
    const wide=g.slice();wide[M_SPREAD]=8;
    expect(sensoryInterior(body(1,wide)).filaments).toEqual(sensoryInterior(body(1)).filaments);
    for (const count of [3,4,5,6,7,8]) {
      const f=sensoryInterior(body(1),count).filaments;
      expect(f).toHaveLength(count);
      f.forEach((p,i)=>{
        const angle=i/count*Math.PI*2;
        expect(p.x/Math.hypot(p.x,p.y)).toBeCloseTo(Math.cos(angle),12);
        expect(p.y/Math.hypot(p.x,p.y)).toBeCloseTo(Math.sin(angle),12);
      });
    }
  });
  it('moves particle layout with range and spread while preserving neutral inherited counts and clone identity',()=>{
    const o=body(2), before=sim.stateHash(),a=sensoryInterior(o,4),genes=g.slice();
    genes[T_SENSE]+=3;genes[M_SPREAD]+=3;
    const b=sensoryInterior(body(2,genes),4);
    expect(a.particles.length).toBe(particleCounts({...o,lobes:4}).reduce((n,v)=>n+v,0));
    expect(b.particles.length).toBe(a.particles.length); expect(a.particles.length).toBeGreaterThan(0);
    expect(b.particles.map(p=>[p.x,p.y])).not.toEqual(a.particles.map(p=>[p.x,p.y]));
    expect(sensoryInterior({...o,id:99999} as typeof o,4)).toEqual(a);
    expect(a.particles.every(p=>Number.isFinite(p.phase)&&Math.hypot(p.x,p.y)<1)).toBe(true);
    expect(sim.stateHash()).toBe(before);
  });
  it('uses the effective reference sensor angle in the neutral control',()=>{
    const c=morphConfig({morphology:{functional:false}}),other=g.slice();other[M_SPREAD]+=10;
    const a={...body(2),ph:expressPhenotype(g,c,2)},b={...body(2),ph:expressPhenotype(other,c,2)};
    expect(sensoryInterior(a,4)).toEqual(sensoryInterior(b,4));
  });
});
