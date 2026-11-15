import { Simulation, morphConfig } from '../src/sim';
import { Creatures } from '../src/app/creatures';
import { Camera } from '../src/app/camera';
const result = document.getElementById('result')!, button = document.getElementById('run') as HTMLButtonElement;
button.onclick = async () => {
  button.disabled = true;
  try {
    const rows = [];
    for (const count of [240,700,1500]) {
      const sim = new Simulation(morphConfig({seed:123,founders:{count}})), hash = sim.stateHash();
      const cam = new Camera(); cam.resize(960,640,sim.cfg.width,sim.cfg.height); cam.reset(); cam.zoom=1;
      const life = new Creatures(document.getElementById('life') as HTMLCanvasElement); life.sync(sim,false,0);
      const start = performance.now(); life.render(sim,cam,1,0,0,1,-1,-1); const coldMs=performance.now()-start;
      const samples = [];
      for(let i=0;i<120;i++) {
        await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
        const now=performance.now(); life.render(sim,cam,1,i/60,1/60,1,-1,-1); samples.push(performance.now()-now);
      }
      samples.sort((a,b)=>a-b);
      rows.push({count,coldMs,medianMs:samples[60],p95Ms:samples[114],unchanged:sim.stateHash()===hash});
      result.textContent=JSON.stringify({userAgent:navigator.userAgent,rows},null,2);
    }
  } catch(e) {result.textContent=String(e);} finally {button.disabled=false;}
};
