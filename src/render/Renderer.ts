import type { Billboard } from './Billboard2D';
import { Particles } from './Particles2D';
import { charInfo, image } from './assets';
import type { Ground, Prop } from '../world/World';
export interface Scene2D { props: Prop[]; groundY(x: number, z: number): number }
import { Vec3 } from '../core/vec';

export interface FxRec {
  kind: 'ring' | 'slash' | 'tele' | 'bubble' | 'bolt' | 'proj' | 'sheet' | 'img'; img?: CanvasImageSource;
  pos: Vec3; t: number; life: number; size: number; color: string;
  pts?: Vec3[]; follow?: { pos: Vec3; height: number }; ang?: number; sheet?: string; frames?: number;
}
export interface Overlay { bb: Billboard; bar?: number; barColor?: string; label?: string; sub?: string; labelColor?: string }

const GROUND_COL: Record<Ground, [number, number, number]> = {
  grass: [104, 168, 72], path: [196, 164, 112], plaza: [176, 168, 150], bamboo: [86, 150, 66], mud: [104, 92, 76],
  ash: [92, 74, 66], rock: [120, 116, 108], water: [64, 140, 200], poison: [128, 70, 170], lava: [240, 110, 40], void: [40, 70, 110],
};
const CH = 16; // chunk size in world units
const TPX = 16; // baked texels per world unit
const CELL = 2; // world units per 32px Wang tile
const WANG_PAIRS = ['ash_lava', 'ash_path', 'ash_rock', 'bamboo_mud', 'grass_ash', 'grass_mud', 'grass_path', 'grass_plaza', 'grass_rock', 'grass_water', 'bamboo_path', 'mud_path', 'mud_poison', 'mud_rock', 'plaza_path', 'plaza_water', 'rock_poison'];
const WANG = new Map<string, { key: string; upper: string }>();
for (const k of WANG_PAIRS) { const [lo, up] = k.split('_'); WANG.set(lo + '|' + up, { key: k, upper: up }); WANG.set(up + '|' + lo, { key: k, upper: up }); }
export const TILE_IMAGES = [...WANG_PAIRS.map((k) => 'tiles/wang_' + k + '.png'), ...['grass', 'path', 'plaza', 'bamboo', 'mud', 'ash', 'rock', 'water', 'poison', 'lava', 'void'].map((k) => 'tiles/' + k + '.png')];

export class Renderer {
  readonly ctx: CanvasRenderingContext2D;
  W = 1; H = 1; dpr = 1; cx = 0; cz = 0; ppu = 32; shakeX = 0; shakeY = 0;
  readonly bbs = new Set<Billboard>();
  readonly particles = new Particles(5000);
  fx: FxRec[] = [];
  overlays: Overlay[] = [];
  world: Scene2D | null = null;
  groundFn: ((x: number, z: number) => Ground) | null = null;
  tint = 'rgba(0,0,0,0)';
  elev: (x: number, z: number) => number = () => 0;
  time = 0;
  target: { x: number; z: number; r: number } | null = null;
  private chunks = new Map<string, HTMLCanvasElement>();
  private bakeBudget = 0;
  constructor(readonly canvas: HTMLCanvasElement) { this.ctx = canvas.getContext('2d', { alpha: false })!; }
  resize(w: number, h: number, dpr: number): void {
    this.W = w; this.H = h; this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
  }
  resetGround(fn: ((x: number, z: number) => Ground) | null): void { this.groundFn = fn; this.chunks.clear(); }
  sx(x: number): number { return (x - this.cx) * this.ppu + this.W / 2 + this.shakeX; }
  sy(z: number, y = 0): number { return (z - this.cz) * this.ppu - y * this.ppu + this.H / 2 + this.shakeY; }
  /** Screen y for an absolute world height; terrain elevation is flattened in 2D. */
  py(x: number, y: number, z: number): number { return this.sy(z, y - this.elev(x, z)); }
  toScreen(p: Vec3, h: number): { x: number; y: number } { return { x: this.sx(p.x), y: this.py(p.x, p.y + h, p.z) }; }
  toWorld(px: number, py: number): Vec3 { return new Vec3((px - this.W / 2) / this.ppu + this.cx, 0, (py - this.H / 2) / this.ppu + this.cz); }

  /** Bake a chunk from PixelLab Wang tilesets: one 32px tile per 2x2 world units, picked by the ground at its 4 corners. */
  private bake(i: number, j: number): HTMLCanvasElement {
    const c = document.createElement('canvas'); c.width = c.height = CH * TPX;
    const g = c.getContext('2d')!, fn = this.groundFn!;
    g.imageSmoothingEnabled = false;
    const n = CH / CELL, P = CELL * TPX, H2 = P / 2, cn: Ground[] = [];
    for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) cn.push(fn(i * CH + a * CELL, j * CH + b * CELL));
    const full = (gnd: Ground, x: number, y: number, sx = 0, sy = 0, w = P) => {
      const im = image('tiles/' + gnd + '.png');
      if (im) g.drawImage(im, sx, sy, w, w, x, y, w, w);
      else { const col = GROUND_COL[gnd]; g.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`; g.fillRect(x, y, w, w); }
    };
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
      const q = [cn[b * (n + 1) + a], cn[b * (n + 1) + a + 1], cn[(b + 1) * (n + 1) + a], cn[(b + 1) * (n + 1) + a + 1]];
      const x = a * P, y = b * P;
      const cnt = new Map<Ground, number>();
      for (const t of q) cnt.set(t, (cnt.get(t) ?? 0) + 1);
      if (cnt.size === 1) { full(q[0], x, y); continue; }
      const kinds = [...cnt.entries()].sort((u, v) => v[1] - u[1]).map((e) => e[0]);
      const A = kinds[0], B = kinds[1], pr = WANG.get(A + '|' + B);
      const sheet = pr && image('tiles/wang_' + pr.key + '.png');
      if (pr && sheet) {
        let m = 0;
        q.forEach((t, k) => { if (t === pr.upper || (t !== A && t !== B && pr.upper === B)) m |= 8 >> k; });
        g.drawImage(sheet, (m % 4) * P, Math.floor(m / 4) * P, P, P, x, y, P, P);
        continue;
      }
      q.forEach((t, k) => full(t, x + (k % 2) * H2, y + (k >> 1) * H2, (k % 2) * H2, (k >> 1) * H2, H2));
    }
    return c;
  }

  private drawGround(): void {
    const g = this.ctx;
    if (!this.groundFn) { g.fillStyle = '#1a1420'; g.fillRect(0, 0, this.W, this.H); return; }
    const x0 = Math.floor((this.cx - this.W / 2 / this.ppu) / CH), x1 = Math.floor((this.cx + this.W / 2 / this.ppu) / CH);
    const z0 = Math.floor((this.cz - this.H / 2 / this.ppu) / CH) - 1, z1 = Math.floor((this.cz + this.H / 2 / this.ppu) / CH) + 1;
    g.imageSmoothingEnabled = false;
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
      const key = i + ',' + j;
      let c = this.chunks.get(key);
      if (!c) { if (this.bakeBudget <= 0) { g.fillStyle = '#4a7a40'; g.fillRect(this.sx(i * CH), this.sy(j * CH), CH * this.ppu + 1, CH * this.ppu + 1); continue; } this.bakeBudget--; c = this.bake(i, j); this.chunks.set(key, c); }
      g.drawImage(c, Math.floor(this.sx(i * CH)), Math.floor(this.sy(j * CH)), Math.ceil(CH * this.ppu) + 1, Math.ceil(CH * this.ppu) + 1);
    }
    if (this.chunks.size > 400) this.chunks.clear();
  }

  private drawProp(p: Prop, h: number): void {
    const g = this.ctx, im = image('props/' + p.key + '.png');
    const x = this.sx(p.x), y = this.sy(p.z, h);
    if (!im) {
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x, y, p.h * this.ppu * 0.3, p.h * this.ppu * 0.1, 0, 0, Math.PI * 2); g.fill();
      return;
    }
    const sc = (p.h * this.ppu) / im.naturalHeight, w = im.naturalWidth * sc, hh = im.naturalHeight * sc;
    const sway = p.sway ? Math.sin(this.time * 1.3 + p.x * 0.7) * 0.02 * p.sway : 0;
    g.save(); g.translate(x, y);
    if (sway) g.transform(1, 0, sway, 1, 0, 0);
    if (p.flip) g.scale(-1, 1);
    if (p.flat) g.drawImage(im, -w / 2, -hh / 2, w, hh); else g.drawImage(im, -w / 2, -hh * 0.96, w, hh);
    g.restore();
  }

  /** Draw a character sprite cell with its foot at world (x, y, z). Returns head height in px. */
  drawChar(bb: Billboard, x: number, y: number, z: number): number {
    const c = charInfo(bb.char); if (!c?.img) return 0;
    const g = this.ctx, ki = c.k[bb.kind] ?? c.k.walk ?? c.k.idle ?? c.k.rot;
    const S = c.s, fps = bb.kind === 'walk' ? 11 : bb.kind === 'attack' ? 14 : bb.kind === 'hit' ? 12 : 7;
    let col: number, row: number;
    if (ki === c.k.rot) { col = bb.dir; row = ki.row; } else { col = Math.floor(bb.animT * fps) % ki.n; row = ki.row + bb.dir; }
    const u = bb.unit * this.ppu, w = S * u;
    const sx = this.sx(x), sy = this.sy(z, y + bb.lift);
    const foot = c.feet?.[row] ?? c.foot, dx = sx - w / 2, dy = sy - foot * u;
    g.save();
    g.globalAlpha = bb.opacity * (1 - bb.u.uDissolve.value);
    if (bb.u.uHue.value) g.filter = `hue-rotate(${Math.round(bb.u.uHue.value * 360)}deg) saturate(1.3)`;
    g.drawImage(c.img, col * S, row * S, S, S, Math.round(dx), Math.round(dy), Math.round(w), Math.round(w));
    g.filter = 'none';
    if (bb.u.uFlash.value > 0.05) {
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, bb.u.uFlash.value) * 0.8;
      g.drawImage(c.img, col * S, row * S, S, S, Math.round(dx), Math.round(dy), Math.round(w), Math.round(w));
    }
    if (bb.u.uShiny.value) {
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.25 + 0.2 * Math.sin(this.time * 4);
      g.drawImage(c.img, col * S, row * S, S, S, Math.round(dx), Math.round(dy), Math.round(w), Math.round(w));
    }
    g.restore();
    return (foot - c.top) * u;
  }
  private shadow(x: number, z: number, y: number, r: number, a: number): void {
    const g = this.ctx; g.fillStyle = `rgba(10,14,20,${a})`;
    g.beginPath(); g.ellipse(this.sx(x), this.sy(z, y), r * this.ppu, r * this.ppu * 0.42, 0, 0, Math.PI * 2); g.fill();
  }

  draw(groundY: (x: number, z: number) => number, rider?: { hero: Billboard; mount: Billboard; seat: number } | null): void {
    const g = this.ctx;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.bakeBudget = 3;
    this.drawGround();
    const vx0 = this.cx - this.W / 2 / this.ppu - 8, vx1 = this.cx + this.W / 2 / this.ppu + 8;
    const vz0 = this.cz - this.H / 2 / this.ppu - 2, vz1 = this.cz + this.H / 2 / this.ppu + 12;
    const list: { z: number; f: () => void }[] = [];
    if (this.world) for (const p of this.world.props) {
      if (p.x < vx0 || p.x > vx1 || p.z < vz0 || p.z > vz1) continue;
      const h = 0;
      if (p.flat) { this.drawProp(p, h); continue; }
      list.push({ z: p.z, f: () => this.drawProp(p, h) });
    }
    if (this.target) {
      const t = this.target, x = this.sx(t.x), y = this.sy(t.z);
      g.save(); g.strokeStyle = '#ff6a4a'; g.globalAlpha = 0.85; g.lineWidth = 2; g.setLineDash([6, 4]); g.lineDashOffset = -this.time * 20;
      g.beginPath(); g.ellipse(x, y, t.r * this.ppu, t.r * this.ppu * 0.5, 0, 0, Math.PI * 2); g.stroke(); g.restore();
    }
    for (const f of this.fx) if (f.kind === 'ring' || f.kind === 'tele') this.drawFx(f, groundY);
    for (const bb of this.bbs) {
      if (!bb.root.visible || !bb.mesh.visible) continue;
      const p = bb.root.position;
      if (p.x < vx0 || p.x > vx1 || p.z < vz0 || p.z > vz1) continue;
      if (rider && bb === rider.hero) continue;
      const isMount = rider && bb === rider.mount;
      const y = p.y - this.elev(p.x, p.z);
      list.push({ z: p.z, f: () => {
        this.shadow(p.x, p.z, y, Math.max(0.35, bb.height * 0.28), bb.lift > 0 ? 0.18 : 0.3);
        if (isMount) {
          const hb = rider!.hero;
          this.drawChar(bb, p.x, y, p.z); this.drawChar(hb, p.x, y + rider!.seat + bb.lift, p.z + 0.02);
        } else this.drawChar(bb, p.x, y, p.z);
      } });
    }
    list.sort((a, b) => a.z - b.z);
    for (const it of list) it.f();
    for (const f of this.fx) if (f.kind !== 'ring' && f.kind !== 'tele') this.drawFx(f, groundY);
    this.drawParticles();
    if (this.tint !== 'rgba(0,0,0,0)') { g.fillStyle = this.tint; g.fillRect(0, 0, this.W, this.H); }
    this.drawOverlays();
  }

  private drawFx(f: FxRec, groundY: (x: number, z: number) => number): void {
    const g = this.ctx, k = Math.min(1, f.t / f.life), P = this.ppu;
    g.save(); g.globalCompositeOperation = 'lighter';
    const gx = this.sx(f.pos.x), gy = this.sy(f.pos.z); void groundY;
    if (f.kind === 'ring') {
      const r = f.size * (0.2 + 0.8 * Math.sqrt(k)) * P;
      g.globalAlpha = 1 - k; g.strokeStyle = f.color; g.lineWidth = Math.max(2, 0.25 * P * (1 - k));
      g.beginPath(); g.ellipse(gx, gy, r, r * 0.55, 0, 0, Math.PI * 2); g.stroke();
    } else if (f.kind === 'tele') {
      const r = f.size * P;
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 0.18 + 0.1 * Math.sin(f.t * 20); g.fillStyle = f.color;
      g.beginPath(); g.ellipse(gx, gy, r, r * 0.55, 0, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 0.5; g.beginPath(); g.ellipse(gx, gy, r * k, r * k * 0.55, 0, 0, Math.PI * 2); g.fill();
    } else if (f.kind === 'slash') {
      const x = this.sx(f.pos.x), y = this.py(f.pos.x, f.pos.y, f.pos.z), r = 0.8 * P * (1 + k * 0.6);
      g.globalAlpha = 1 - k; g.strokeStyle = f.color; g.lineWidth = 0.22 * P * (1 - k) + 2;
      g.beginPath(); g.arc(x, y, r, (f.ang ?? 0) - 1.3, (f.ang ?? 0) + 1.3); g.stroke();
      g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r * 0.92, (f.ang ?? 0) - 1, (f.ang ?? 0) + 1); g.stroke();
    } else if (f.kind === 'bubble' && f.follow) {
      const u = f.follow, x = this.sx(u.pos.x), y = this.sy(u.pos.z, u.height * 0.45), r = f.size * P;
      g.globalAlpha = Math.min(1, (f.life - f.t) * 2) * 0.55;
      const gr = g.createRadialGradient(x, y, r * 0.5, x, y, r); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, f.color);
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = f.color; g.lineWidth = 2; g.globalAlpha *= 1.4; g.stroke();
    } else if (f.kind === 'bolt' && f.pts) {
      g.globalAlpha = 1 - k; g.strokeStyle = f.color; g.lineWidth = 5; g.lineJoin = 'round';
      g.beginPath(); f.pts.forEach((p, i) => (i ? g.lineTo(this.sx(p.x), this.py(p.x, p.y, p.z)) : g.moveTo(this.sx(p.x), this.py(p.x, p.y, p.z)))); g.stroke();
      g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.stroke();
    } else if (f.kind === 'proj') {
      const x = this.sx(f.pos.x), y = this.py(f.pos.x, f.pos.y, f.pos.z), r = 0.45 * P;
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, f.color); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    } else if (f.kind === 'img' && f.img) {
      const x = this.sx(f.pos.x), y = this.py(f.pos.x, f.pos.y, f.pos.z), w = f.size * P * 0.66, h = f.size * P;
      g.globalCompositeOperation = 'source-over'; g.translate(x, y); g.rotate(f.ang ?? 0); g.imageSmoothingEnabled = false;
      g.drawImage(f.img, -w / 2, -h / 2, w, h);
    } else if (f.kind === 'sheet' && f.sheet) {
      const im = image('vfx/' + f.sheet + '.png');
      if (im) {
        const n = f.frames ?? Math.max(1, Math.round(im.naturalWidth / im.naturalHeight)), fw = im.naturalWidth / n, fr = Math.min(n - 1, Math.floor(k * n));
        const s = (f.size * 2 * P) / fw, w = fw * s, h = im.naturalHeight * s;
        g.globalCompositeOperation = 'source-over';
        const x = f.follow ? this.sx(f.follow.pos.x) : gx, y = f.follow ? this.sy(f.follow.pos.z) : gy;
        g.imageSmoothingEnabled = false; g.drawImage(im, fr * fw, 0, fw, im.naturalHeight, x - w / 2, y - h * 0.55, w, h);
      }
    }
    g.restore();
  }
  private drawParticles(): void {
    const g = this.ctx, d = this.particles.d, S = Particles.S, P = this.ppu;
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < this.particles.max; k++) {
      const i = k * S; if (d[i + 6] <= 0) continue;
      const f = d[i + 6] / d[i + 7], x = this.sx(d[i]), y = this.py(d[i], d[i + 1], d[i + 2]);
      if (x < -20 || y < -20 || x > this.W + 20 || y > this.H + 20) continue;
      const r = Math.max(1.5, d[i + 8] * P * (0.4 + f * 0.6));
      g.globalAlpha = Math.min(1, f * 1.4) * d[i + 15];
      g.fillStyle = `rgb(${d[i + 11] | 0},${d[i + 12] | 0},${d[i + 13] | 0})`;
      if (d[i + 14] === 1) { g.fillRect(x - r, y - r * 0.18, r * 2, r * 0.36); g.fillRect(x - r * 0.18, y - r, r * 0.36, r * 2); }
      else { g.fillRect(x - r * 0.5, y - r * 0.5, r, r); g.globalAlpha *= 0.35; g.fillRect(x - r, y - r, r * 2, r * 2); }
    }
    g.restore();
  }
  private drawOverlays(): void {
    const g = this.ctx;
    g.save(); g.textAlign = 'left'; g.textBaseline = 'middle';
    for (const o of this.overlays) {
      const bb = o.bb; if (!bb.root.visible) continue;
      const p = bb.root.position, x = this.sx(p.x), y = this.py(p.x, p.y + bb.height + bb.lift, p.z) - 8;
      if (x < -60 || x > this.W + 60 || y < -40 || y > this.H + 40) continue;
      if (o.bar !== undefined) {
        const w = Math.min(64, 30 + bb.height * 10);
        g.fillStyle = 'rgba(10,8,12,.85)'; g.fillRect(x - w / 2 - 1, y - 3, w + 2, 6);
        g.fillStyle = o.barColor ?? '#5cff8a'; g.fillRect(x - w / 2, y - 2, w * Math.max(0, Math.min(1, o.bar)), 4);
      }
      if (o.label) {
        g.font = 'bold 11px "Be Vietnam Pro", sans-serif';
        const t = (o.sub ? o.sub + ' ' : '') + o.label, w = g.measureText(t).width;
        g.lineWidth = 3; g.strokeStyle = 'rgba(10,12,20,.9)'; g.strokeText(t, x - w / 2, y - 11);
        g.fillStyle = o.labelColor ?? '#fff'; g.fillText(t, x - w / 2, y - 11);
      }
    }
    g.restore();
  }
}
