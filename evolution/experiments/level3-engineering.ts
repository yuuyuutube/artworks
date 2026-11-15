/** Engineering stability/restore check; does not redefine evolutionary experiments. */
import { writeFileSync } from 'node:fs';
import { Simulation, morphConfig } from '../src/sim';
const rows = [];
for (const seed of [6,17,29]) {
  const s = new Simulation(morphConfig({seed,width:300,height:200,founders:{count:60}}));
  const start=performance.now(); s.step(50000);
  const restored=Simulation.restore(JSON.parse(JSON.stringify(s.snapshot())));
  s.step(1000); restored.step(1000);
  const finite=s.orgs.every(o=>[o.x,o.y,o.heading,o.energy,o.speed,o.ph.fn!.drag,o.ph.fn!.vmax].every(Number.isFinite));
  const error=Math.abs(s.totalEnergy()-s.expectedEnergy())/Math.max(1,s.totalEnergy());
  const row={seed,tick:s.tick,population:s.orgs.length,births:s.totalBirths,lineage:s.lineage.nodes.size,finite,ledgerRelativeError:error,restoredIdentically:s.stateHash()===restored.stateHash(),ms:performance.now()-start,hash:s.stateHash()};
  rows.push(row); console.log(JSON.stringify(row));
  if(!finite||error>1e-9||!row.restoredIdentically) throw new Error('Engineering stability check failed');
}
writeFileSync('docs/LEVEL3_ENGINEERING_STABILITY.json',JSON.stringify({node:process.version,arena:'300x200, 60 founders, default model 4 rules',rows},null,2));
