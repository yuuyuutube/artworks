import { ink } from './config.js';
import { rotatePlane, project4, project3, TESSERACT } from './mirror-geometry.js';

const circle = (c, radius) => { c.beginPath(); c.arc(0,0,radius,0,Math.PI*2); };

export class MirrorRenderer {
  constructor(canvas, model) {
    this.canvas = canvas; this.model = model; this.ctx = canvas.getContext('2d');
    if (!this.ctx) throw new Error('Canvas 2D is unavailable');
    this.width = 0; this.height = 0; this.scale = 1; this.center = {x:0,y:0};
  }
  resize(width,height) {
    if (width <= 0 || height <= 0) return;
    this.width = width; this.height = height; this.dpr = Math.min(window.devicePixelRatio || 1,2);
    this.canvas.width = Math.round(width*this.dpr); this.canvas.height = Math.round(height*this.dpr);
    this.scale = Math.min((width-34)/490,(height-32)/500,1.30);
    this.center = {x:width/2,y:height*.47};
  }
  render() {
    const c = this.ctx, {width,height,dpr,scale,center} = this;
    c.setTransform(dpr,0,0,dpr,0,0); c.clearRect(0,0,width,height);
    c.save(); c.translate(center.x,center.y); c.scale(scale,scale);
    c.save(); c.translate(0, 236);
    c.beginPath(); c.ellipse(0, 0, 188, 12, 0, 0, Math.PI * 2);
    c.fillStyle = '#24221f13'; c.fill(); c.restore();

    c.save(); c.translate(7, 6);
    circle(c, 216); c.fillStyle = ink.pink; c.fill(); c.restore();
    circle(c, 216); c.fillStyle = ink.blue; c.fill();
    circle(c, 205); c.fillStyle = ink.paper; c.fill();
    c.save();circle(c,207);c.clip();
    const geometry=this.model.geometry();
    const extent=Math.max(...geometry.screen.map(point=>Math.hypot(point.x,point.y)));
    const zoom=Math.min(93,185/Math.max(extent,.001));
    const points=geometry.screen.map(point=>({...point,x:point.x*zoom,y:point.y*zoom}));

    c.save();
    c.globalCompositeOperation = 'multiply';
    const faces = TESSERACT.faces.map(face => ({
      ...face, z: face.indices.reduce((sum, i) => sum + points[i].z, 0) / 4
    })).sort((a, b) => a.z - b.z);
    for (const face of faces) {
      const vertices = face.indices.map(i => points[i]);
      c.beginPath();
      vertices.forEach(({ x, y }, i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
      c.closePath();
      c.fillStyle = face.axes.includes(3) ? '#0078bf16' : '#ffe80052';
      c.fill();
    }
    for (const edge of TESSERACT.edges) {
      const a = points[edge.a], b = points[edge.b];
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y);
      c.lineWidth = 1.5;
      c.strokeStyle = edge.axis === 3 ? '#0078bf77' : '#80750083';
      c.stroke();
    }
    c.restore();
    this.character(c,true);
    c.restore();

    c.save();c.translate(-164,174);c.scale(.48,.48);this.character(c,false);c.restore();
    c.restore();
  }
  character(c, reflected) {
    const transform=(x,y)=>{
      if(!reflected)return {x,y};
      let p=[-x/100,y/100,0,.25];
      p=rotatePlane(p,0,3,this.model.angles.xw);
      p=rotatePlane(p,1,3,this.model.angles.yw);
      p=rotatePlane(p,2,3,this.model.angles.zw);
      let three=project4(p,this.model.depth);
      three=rotatePlane(three,0,2,this.model.view.yaw);
      three=rotatePlane(three,1,2,this.model.view.pitch);
      three=rotatePlane(three,0,1,this.model.view.roll);
      const q=project3(three);
      return {x:q.x*100,y:q.y*100};
    };
    const shape=(points,fill)=>{
      c.beginPath();points.forEach(([x,y],i)=>{const p=transform(x,y);if(i)c.lineTo(p.x,p.y);else c.moveTo(p.x,p.y);});c.closePath();
      c.fillStyle=fill;c.fill();
    };
    const head=[];for(let i=0;i<64;i++){const a=i*Math.PI/32;head.push([Math.cos(a)*33,-58+Math.sin(a)*53]);}
    shape([[-35,-16],[-54,74],[-29,84],[-18,62],[18,62],[29,84],[54,74],[35,-16]],reflected ? ink.pink : ink.blue);
    shape(head, ink.skin);
    shape([[-54,-72],[-46,-98],[-15,-112],[23,-108],[49,-90],[57,-72]], ink.yellow);
    if(!reflected)return; // The visitor faces the mirror; only the reflection shows a face.
    for(const x of [-12,12]){const eye=[];for(let i=0;i<20;i++){const a=i*Math.PI/10;eye.push([x+Math.cos(a)*3,-61+Math.sin(a)*3]);}shape(eye,ink.black);}
    c.beginPath();for(let i=0;i<=16;i++){const a=i*Math.PI/16;const p=transform(Math.cos(a)*14,-44+Math.sin(a)*8);if(i)c.lineTo(p.x,p.y);else c.moveTo(p.x,p.y);}c.strokeStyle=ink.black;c.lineWidth=2;c.stroke();
  }
}
