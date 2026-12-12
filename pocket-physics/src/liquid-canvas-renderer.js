import { ink, rgb } from './config.js';

export class LiquidCanvasRenderer {
  constructor(canvas,sim){this.canvas=canvas;this.sim=sim;this.ctx=canvas.getContext('2d');if(!this.ctx)throw Error('Canvas unavailable');this.width=0;this.cursor=null;
    const blue = rgb(ink.blue), paper = rgb(ink.paper);
    this.colors = Array.from({ length: 7 }, (_, i) => {
      const tint = i / 7 * .88;
      return `rgb(${blue.map((value, j) => Math.round(value + (paper[j] - value) * tint)).join(',')})`;
    });
  }
  resize(width,height){this.width=width;this.height=height;this.dpr=Math.min(devicePixelRatio||1,2);this.canvas.width=Math.round(width*this.dpr);this.canvas.height=Math.round(height*this.dpr);this.scale=Math.min((width-48)/480,(height-34)/390,1.35);this.center={x:width/2,y:height*.48};}
  project(x,y,h=0){return {x:x*220,y:y*126-h*110};}
  pointFromClient(clientX,clientY){const rect=this.canvas.getBoundingClientRect();return {x:(clientX-rect.left-this.center.x)/(this.scale*220),y:(clientY-rect.top-this.center.y)/(this.scale*126)};}
  render(){
    const c=this.ctx,{width,height,dpr,scale,center,sim}=this;if(!width)return;
    c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,width,height);c.save();c.translate(center.x,center.y);c.scale(scale,scale);
    c.beginPath(); c.ellipse(0, 29, 229, 130, 0, 0, Math.PI * 2);
    c.fillStyle = '#24221f18'; c.fill();
    c.beginPath(); c.ellipse(0, 18, 224, 129, 0, 0, Math.PI * 2);
    c.fillStyle = ink.pink; c.fill();
    c.beginPath(); c.ellipse(0, 0, 224, 129, 0, 0, Math.PI * 2);
    c.fillStyle = ink.blue; c.fill();
    c.save(); c.clip();
    const n=sim.size,h=sim.height,mask=sim.mask;
    const vertices=Array.from({length:n*n},(_,i)=>this.project(sim.coord(i%n),sim.coord(Math.floor(i/n)),h[i]));
    for(let y=0;y<n-1;y++)for(let x=0;x<n-1;x++){
      const i=y*n+x,indices=[i,i+1,i+n+1,i+n];if(!indices.some(j=>mask[j]))continue;
      const pts=indices.map(j=>vertices[j]);const hx=h[i+1]-h[i],hy=h[i+n]-h[i];
      const nx=sim.coord(x),ny=sim.coord(y);
      const ring = .22 * Math.exp(-(((Math.hypot(nx, ny) - .52) * 15) ** 2));
      const band = Math.floor(Math.max(0, Math.min(.99, .22 + ring + hx*9 - hy*12 + h[i]*.9)) * 7);
      c.beginPath();c.moveTo(pts[0].x,pts[0].y);for(let k=1;k<4;k++)c.lineTo(pts[k].x,pts[k].y);c.closePath();
      c.fillStyle=this.colors[band];c.fill();c.strokeStyle=c.fillStyle;c.lineWidth=.65;c.stroke();
    }
    c.restore();
    if(this.cursor){const p=this.project(this.cursor.x,this.cursor.y);c.beginPath();c.ellipse(p.x,p.y,7,4,0,0,Math.PI*2);c.strokeStyle=ink.yellow;c.lineWidth=2;c.stroke();}
    c.restore();
  }
}
