import { ink } from './config.js';

const TAU = Math.PI * 2;

function outline(c, body) {
  c.beginPath();
  const n = body.count;
  c.moveTo((body.x[n - 1] + body.x[0]) / 2, (body.y[n - 1] + body.y[0]) / 2);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    c.quadraticCurveTo(body.x[i], body.y[i], (body.x[i] + body.x[j]) / 2, (body.y[i] + body.y[j]) / 2);
  }
  c.closePath();
}

export class BubbleRenderer {
  constructor(canvas, sim) {
    this.canvas = canvas; this.sim = sim;
    this.ctx = canvas.getContext('2d');
    if (!this.ctx) throw new Error('Canvas 2D is unavailable');
    this.width = 0; this.height = 0; this.center = { x: 0, y: 0 }; this.scale = 1;
  }
  resize(width, height) {
    if (width <= 0 || height <= 0) return;
    this.width = width; this.height = height; this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(width * this.dpr); this.canvas.height = Math.round(height * this.dpr);
    this.scale = Math.min((width - 20) / 560, (height - 34) / 460, 1.34);
    this.center = { x: width / 2, y: height * .48 };
  }
  render() {
    const c = this.ctx, { width, height, dpr, center, scale } = this;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, width, height);
    c.save(); c.translate(center.x, center.y); c.scale(scale, scale);
    c.fillStyle = '#24221f10';
    c.beginPath(); c.ellipse(0, 210, 184, 13, 0, 0, TAU); c.fill();
    const colors = [ink.blue, ink.pink, ink.yellow];
    const bodies = [...this.sim.bubbles].sort((a, b) => b.radius - a.radius);
    bodies.forEach((body, i) => this.bubble(c, body, colors[i % colors.length]));
    for (const grab of this.sim.grabs.values()) {
      const { body, index } = grab;
      c.beginPath(); c.arc(body.x[index], body.y[index], 5, 0, TAU);
      c.fillStyle = ink.black; c.fill();
    }
    c.restore();
  }
  bubble(c, body, color) {
    const center = body.center();
    c.save();
    c.globalCompositeOperation = 'multiply';
    c.globalAlpha = .72;
    outline(c, body);
    c.fillStyle = color;
    c.fill();
    c.restore();

    // 高光取自膜上的節點，泡泡被拉長時會一起移動。
    const i = Math.floor(body.count * .62);
    const x = center.x + (body.x[i] - center.x) * .64;
    const y = center.y + (body.y[i] - center.y) * .64;
    c.beginPath(); c.ellipse(x, y, body.radius * .13, body.radius * .055, -.65, 0, TAU);
    c.fillStyle = ink.paper;
    c.fill();
  }
  point(x, y) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: (x - rect.left - this.center.x) / this.scale, y: (y - rect.top - this.center.y) / this.scale };
  }
}
