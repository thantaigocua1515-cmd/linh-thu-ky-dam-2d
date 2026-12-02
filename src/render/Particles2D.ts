import type { Vec3 } from '../core/vec';

export interface EmitOpts {
  color?: string; color2?: string; speed?: number; up?: number; life?: number; size?: number;
  gravity?: number; spread?: number; drag?: number; shape?: 0 | 1 | 2; ring?: number; intensity?: number;
}
const hex = (c: string): [number, number, number] => {
  const m = c.replace('#', ''); const v = parseInt(m.length === 3 ? m.split('').map((x) => x + x).join('') : m.slice(0, 6), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
};
/** Pooled additive glow particles in world space (x, y height, z). */
export class Particles {
  readonly max: number; n = 0;
  readonly d: Float32Array; // x y z vx vy vz life life0 size grav drag r g b shape a
  private head = 0;
  static readonly S = 16;
  constructor(max = 4000) { this.max = max; this.d = new Float32Array(max * Particles.S); }
  emit(p: Vec3, n: number, o: EmitOpts = {}): void {
    const c1 = hex(o.color ?? '#ffffff'), c2 = hex(o.color2 ?? o.color ?? '#ffffff');
    const sp = o.speed ?? 2, up = o.up ?? 1, spread = o.spread ?? 0.2, S = Particles.S, d = this.d;
    for (let j = 0; j < n; j++) {
      const i = this.head * S; this.head = (this.head + 1) % this.max;
      const a = Math.random() * Math.PI * 2, r = o.ring ?? Math.random(), sx = Math.cos(a), sz = Math.sin(a);
      const rr = o.ring !== undefined ? 1 : Math.random();
      d[i] = p.x + sx * spread * rr; d[i + 1] = p.y + (Math.random() - 0.5) * spread; d[i + 2] = p.z + sz * spread * rr;
      const s = sp * (0.4 + r * 0.6);
      d[i + 3] = sx * s; d[i + 4] = up * (0.5 + Math.random()); d[i + 5] = sz * s;
      d[i + 6] = d[i + 7] = (o.life ?? 0.8) * (0.6 + Math.random() * 0.6);
      d[i + 8] = (o.size ?? 0.25) * (0.6 + Math.random() * 0.8);
      d[i + 9] = o.gravity ?? 0; d[i + 10] = o.drag ?? 1.5;
      const t = Math.random();
      d[i + 11] = c1[0] + (c2[0] - c1[0]) * t; d[i + 12] = c1[1] + (c2[1] - c1[1]) * t; d[i + 13] = c1[2] + (c2[2] - c1[2]) * t;
      d[i + 14] = o.shape ?? 0; d[i + 15] = Math.min(1, (o.intensity ?? 2) / 2.5);
    }
  }
  update(dt: number): void {
    const S = Particles.S, d = this.d;
    for (let k = 0; k < this.max; k++) {
      const i = k * S; if (d[i + 6] <= 0) continue;
      d[i + 6] -= dt;
      const dr = Math.exp(-d[i + 10] * dt);
      d[i + 3] *= dr; d[i + 5] *= dr; d[i + 4] = d[i + 4] * dr + d[i + 9] * dt;
      d[i] += d[i + 3] * dt; d[i + 1] += d[i + 4] * dt; d[i + 2] += d[i + 5] * dt;
    }
  }
  clear(): void { for (let k = 0; k < this.max; k++) this.d[k * Particles.S + 6] = 0; }
}
