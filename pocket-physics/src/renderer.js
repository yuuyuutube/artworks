import { ink } from './config.js';
import { HALF_HEIGHT, RADIUS, widthAt } from './simulation.js';

const PALETTE = [ink.pink, '#e74198', '#f661ad', ink.pink, '#fb8bc7'];

function glassPath(ctx, offset = 0) {
  ctx.beginPath();
  ctx.moveTo(-widthAt(-HALF_HEIGHT) - offset, -HALF_HEIGHT);
  for (let y = -HALF_HEIGHT; y <= HALF_HEIGHT; y += 2) ctx.lineTo(-widthAt(y) - offset, y);
  ctx.lineTo(widthAt(HALF_HEIGHT) + offset, HALF_HEIGHT);
  for (let y = HALF_HEIGHT; y >= -HALF_HEIGHT; y -= 2) ctx.lineTo(widthAt(y) + offset, y);
  ctx.closePath();
}

export class HourglassRenderer {
  constructor(canvas, simulation) {
    this.canvas = canvas;
    this.sim = simulation;
    this.ctx = canvas.getContext('2d', { alpha: true });
    if (!this.ctx) throw new Error('Canvas 2D is unavailable');
    this.width = 0;
    this.height = 0;
    this.scale = 1;
    this.center = { x: 0, y: 0 };
  }

  resize(width, height) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = width; this.height = height; this.dpr = dpr;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.scale = Math.min((height - 50) / 500, (width - 52) / 490, 1.32);
    this.center = { x: width * .5, y: height * .48 };
    if (window.innerWidth <= 800) {
      this.scale = Math.min((height - 36) / 500, (width - 60) / 420, 1.05);
      this.center.y = height * .46;
    }
  }

  render() {
    const c = this.ctx, { width, height, dpr, scale, center, sim } = this;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, width, height);

    c.save();
    c.translate(center.x, center.y + 253 * scale);
    c.scale(scale, scale);
    c.fillStyle = '#24221f12';
    c.beginPath(); c.ellipse(0, 0, 124, 13, 0, 0, Math.PI * 2); c.fill();
    c.restore();

    c.save(); c.translate(center.x, center.y); c.rotate(sim.angle); c.scale(scale, scale);

    // 兩層平塗保留砂粒的輪廓，也讓玻璃看起來像紙上套印。
    c.save(); c.translate(6, 4); glassPath(c, 2);
    c.fillStyle = '#0078bf30'; c.fill(); c.restore();
    glassPath(c, 3); c.fillStyle = ink.paper; c.fill();

    c.save(); glassPath(c, 0); c.clip();
    // Batched grain rendering keeps the model's full resolution on mobile.
    for (let tint = 0; tint < PALETTE.length; tint++) {
      c.fillStyle = PALETTE[tint]; c.beginPath();
      for (let i = 0; i < sim.count; i++) if (sim.tint[i] === tint) {
        c.moveTo(sim.x[i] + RADIUS, sim.y[i]);
        c.arc(sim.x[i], sim.y[i], RADIUS, 0, Math.PI * 2);
      }
      c.fill();
    }
    c.restore();

    for (const y of [-HALF_HEIGHT, HALF_HEIGHT]) {
      c.beginPath(); c.roundRect(-widthAt(y) - 4, y - 5, widthAt(y) * 2 + 8, 10, 2);
      c.fillStyle = ink.blue; c.fill();
    }
    c.restore();
  }

  point(clientX, clientY) {
    const bounds = this.canvas.getBoundingClientRect();
    return { x: (clientX - bounds.left - this.center.x) / this.scale, y: (clientY - bounds.top - this.center.y) / this.scale };
  }
}
