import type { Biome } from '../data/species';
import { makeNoise, rng } from './noise';
import { Vec3, lerp, smoothstep } from '../core/vec';

export const HALF = 150;
export const PLAY_R = 134;
export const TOWN_R = 27;
const N = 301;
export const CENTERS: Record<'bamboo' | 'swamp' | 'volcano', number> = { bamboo: -0.7, swamp: 1.4, volcano: 3.49 };
const polar = (a: number, r: number) => new Vec3(Math.sin(a) * r, 0, -Math.cos(a) * r);
export const PORTALS = { bamboo: polar(-0.7, 120), swamp: polar(1.4, 120), volcano: polar(3.49, 120) };
const CONE = polar(3.05, 82);
const GATES = { bamboo: polar(-0.7, TOWN_R), swamp: polar(1.4, TOWN_R), volcano: polar(3.49, TOWN_R) };
const O = new Vec3(0, 0, 0);
/** Streets inside the town walls: fountain to each gate, plus short lanes to the arena, shop and sanctuary. */
const TOWN_ROADS: [Vec3, Vec3][] = [[O, GATES.bamboo], [O, GATES.swamp], [O, GATES.volcano], [O, new Vec3(0, 0, -11)], [new Vec3(-5, 0, 3), new Vec3(-13, 0, 6)], [new Vec3(5, 0, 3), new Vec3(9, 0, 7)]];
/** Town buildings: centre x, z of the footprint, width, depth. The sprite's front edge sits at z + d/2, facing the street below it. */
const HOUSES: [number, number, number, number, string][] = [
  [-16, -4.5, 5, 4, 'house_inn'], [-9, -17.5, 4.5, 4, 'house_temple'], [15, -10, 5, 4, 'house_tower'], [9, -19.5, 4, 3.6, 'house_a'],
  [-21, 2.5, 4, 3.6, 'house_b'], [3.5, 20, 4.5, 3.6, 'house_c'], [21.5, -10.5, 3.6, 3.4, 'house_forge'], [-18, 15.5, 3.6, 3.2, 'house_a'],
];
export const SPOTS = {
  spawn: new Vec3(0, 0, 7), shop: new Vec3(-13, 0, 5.5), market: new Vec3(-8, 0, 12), sanctuary: new Vec3(12.5, 0, 9),
  elder: new Vec3(7.5, 0, 6), incubator: new Vec3(6, 0, 13), arena: new Vec3(0, 0, -15), arenaNpc: new Vec3(4.5, 0, -10), fountain: new Vec3(0, 0, 0),
};
export const SANCT_BOX = { x0: 7, x1: 19, z0: 5, z1: 13 };

export interface Interact { id: string; pos: Vec3; label: string; r: number }
/** A static world sprite: key into the props atlas, world position, height in world units, optional mirror. */
export interface Prop { key: string; x: number; z: number; h: number; flip?: boolean; glow?: number; sway?: number; flat?: boolean }
interface Circle { x: number; z: number; r: number }
export type Ground = 'grass' | 'path' | 'plaza' | 'bamboo' | 'mud' | 'ash' | 'rock' | 'water' | 'poison' | 'lava' | 'void';

function angDist(a: number, b: number): number {
  const d = Math.abs(a - b) % (Math.PI * 2);
  return d > Math.PI ? Math.PI * 2 - d : d;
}
function segDist(px: number, pz: number, a: Vec3, b: Vec3): number {
  const dx = b.x - a.x, dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - a.x - dx * t, pz - a.z - dz * t);
}

export class World {
  readonly hm = new Float32Array(N * N);
  readonly interacts: Interact[] = [];
  readonly props: Prop[] = [];
  private readonly grid = new Map<number, Circle[]>();
  private readonly noise = makeNoise(7);
  readonly fountainPos = SPOTS.fountain.clone();

  constructor() {
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) this.hm[j * N + i] = this.rawHeight(-HALF + (i * 2 * HALF) / (N - 1), -HALF + (j * 2 * HALF) / (N - 1));
    this.buildTown();
    this.buildWilds();
    this.props.sort((a, b) => a.z - b.z);
  }

  /** Ground material used by the tile renderer. */
  groundAt(x: number, z: number): Ground {
    const r = Math.hypot(x, z);
    if (r > 140) return 'void';
    const liq = this.liquidAt(x, z);
    if (liq) return liq;
    const h = this.heightAt(x, z);
    const b = this.biomeAt(x, z);
    if (b === 'town') {
      if (r < 7.5 || Math.hypot(x - SPOTS.arena.x, z - SPOTS.arena.z) < 5.5) return 'plaza';
      return this.townRoadDist(x, z) < 1.7 || this.roadDist(x, z) < 1.8 ? 'path' : 'grass';
    }
    if (this.roadDist(x, z) < 1.8) return 'path';
    if (h > 5.2) return 'rock';
    if (b === 'swamp') return 'mud';
    if (b === 'volcano') return 'ash';
    return 'grass';
  }

  weights(x: number, z: number): { town: number; bamboo: number; swamp: number; volcano: number } {
    const r = Math.hypot(x, z);
    const a = Math.atan2(x, -z) + this.noise.fbm(x * 0.012, z * 0.012, 2) * 0.9;
    const wb = Math.exp(-((angDist(a, CENTERS.bamboo) / 0.62) ** 2) * 2.2), ws = Math.exp(-((angDist(a, CENTERS.swamp) / 0.62) ** 2) * 2.2), wv = Math.exp(-((angDist(a, CENTERS.volcano) / 0.62) ** 2) * 2.2);
    const sum = wb + ws + wv + 1e-6;
    const sharp = (w: number) => Math.pow(w / sum, 2.2);
    const b = sharp(wb), s = sharp(ws), v = sharp(wv), ss = b + s + v;
    const t = 1 - smoothstep(r, TOWN_R + 1, TOWN_R + 9);
    return { town: t, bamboo: (b / ss) * (1 - t), swamp: (s / ss) * (1 - t), volcano: (v / ss) * (1 - t) };
  }
  biomeAt(x: number, z: number): Biome {
    const w = this.weights(x, z);
    if (w.town > 0.5) return 'town';
    return w.bamboo > w.swamp && w.bamboo > w.volcano ? 'bamboo' : w.swamp > w.volcano ? 'swamp' : 'volcano';
  }
  townRoadDist(x: number, z: number): number {
    let d = 1e9;
    for (const [a, b] of TOWN_ROADS) d = Math.min(d, segDist(x, z, a, b));
    return d;
  }
  /** True when (x, z) keeps margin m clear of every town building footprint. */
  private clearOfHouses(x: number, z: number, m: number): boolean {
    return HOUSES.every(([hx, hz, w, d]) => Math.abs(x - hx) > w / 2 + m || Math.abs(z - hz) > d / 2 + m);
  }
  roadDist(x: number, z: number): number {
    let d = 1e9;
    for (const k of ['bamboo', 'swamp', 'volcano'] as const) d = Math.min(d, segDist(x, z, GATES[k], PORTALS[k]));
    return d;
  }
  private rawHeight(x: number, z: number): number {
    const f = this.noise.fbm, n = this.noise.n2;
    const w = this.weights(x, z);
    const r = Math.hypot(x, z);
    let hb = 0.9 + f(x * 0.03, z * 0.03) * 4 + Math.max(0, f(x * 0.07 + 5, z * 0.07)) * 3;
    if (Math.abs(n(x * 0.018 + 2, z * 0.018)) < 0.05) hb = Math.min(hb, -0.7 + Math.abs(n(x * 0.018 + 2, z * 0.018)) * 10);
    let hs = 0.4 + f(x * 0.05, z * 0.05) * 1.4;
    const pool = f(x * 0.06 + 11, z * 0.06 - 3);
    if (pool > 0.08) hs -= (pool - 0.08) * 9;
    let hv = 1.2 + f(x * 0.035, z * 0.035) * 3.4 + Math.abs(n(x * 0.06, z * 0.06)) * 2;
    const lv = Math.abs(n(x * 0.022 + 3, z * 0.022 - 9));
    if (lv < 0.045) hv = Math.min(hv, -0.6 + lv * 8);
    const dc = Math.hypot(x - CONE.x, z - CONE.z);
    if (dc < 28) hv += dc < 7 ? 13.5 - (7 - dc) * 0.5 : 14 * Math.pow(1 - (dc - 7) / 21, 1.6);
    let ht = 0.32 + f(x * 0.08, z * 0.08) * 0.25;
    const dp = Math.hypot(x - 15, z + 9);
    if (dp < 6) ht -= (1 - dp / 6) * 1.6;
    let h = ht * w.town + hb * w.bamboo + hs * w.swamp + hv * w.volcano;
    const rd = this.roadDist(x, z);
    if (rd < 3.2 && r > TOWN_R - 2) h = lerp(Math.max(0.3, Math.min(h, 2.2)), h, smoothstep(rd, 1.8, 3.2));
    for (const k of ['bamboo', 'swamp', 'volcano'] as const) { const d = Math.hypot(x - PORTALS[k].x, z - PORTALS[k].z); if (d < 9) h = lerp(0.5, h, smoothstep(d, 6, 9)); }
    if (r > 138) h -= ((r - 138) / 5) ** 2 * 14;
    return h;
  }
  heightAt(x: number, z: number): number {
    const fx = ((x + HALF) / (2 * HALF)) * (N - 1), fz = ((z + HALF) / (2 * HALF)) * (N - 1);
    const i = Math.max(0, Math.min(N - 2, Math.floor(fx))), j = Math.max(0, Math.min(N - 2, Math.floor(fz)));
    const u = Math.min(1, Math.max(0, fx - i)), v = Math.min(1, Math.max(0, fz - j));
    const a = this.hm[j * N + i], b = this.hm[j * N + i + 1], c = this.hm[(j + 1) * N + i], d = this.hm[(j + 1) * N + i + 1];
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  }
  groundY(x: number, z: number): number { return Math.max(this.heightAt(x, z), -0.25); }
  liquidAt(x: number, z: number): 'water' | 'poison' | 'lava' | null {
    if (this.heightAt(x, z) > -0.05) return null;
    const w = this.weights(x, z);
    return w.volcano > 0.5 ? 'lava' : w.swamp > 0.5 ? 'poison' : 'water';
  }
  zoneName(x: number, z: number): string {
    return { town: 'Vân Lâm Thành', bamboo: 'Trúc Lâm Cốc', swamp: 'Độc Chiểu Trạch', volcano: 'Hỏa Diệm Sơn' }[this.biomeAt(x, z)];
  }
  levelAt(x: number, z: number): number {
    const r = Math.max(0, Math.hypot(x, z) - TOWN_R);
    const b = this.biomeAt(x, z);
    return Math.max(1, Math.round(b === 'bamboo' ? 1 + r / 11 : b === 'swamp' ? 8 + r / 10 : b === 'volcano' ? 15 + r / 9 : 1));
  }
  slopeBlocked(x: number, z: number, fromY: number): boolean {
    const h = this.heightAt(x, z);
    return h > 6 || h - fromY > 1.2;
  }

  addBlocker(x: number, z: number, r: number): void {
    const key = (Math.floor(x / 8) + 100) * 1000 + Math.floor(z / 8) + 100;
    let a = this.grid.get(key);
    if (!a) this.grid.set(key, (a = []));
    a.push({ x, z, r });
  }
  /** Push a moving circle out of static blockers. Returns true if collided. */
  resolve(p: Vec3, r: number): boolean {
    let hit = false;
    const cx = Math.floor(p.x / 8), cz = Math.floor(p.z / 8);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const a = this.grid.get((cx + dx + 100) * 1000 + cz + dz + 100);
      if (!a) continue;
      for (const b of a) {
        const ox = p.x - b.x, oz = p.z - b.z, d = Math.hypot(ox, oz), m = b.r + r;
        if (d < m && d > 1e-4) { p.x = b.x + (ox / d) * m; p.z = b.z + (oz / d) * m; hit = true; }
      }
    }
    const R = Math.hypot(p.x, p.z);
    if (R > PLAY_R) { p.x *= PLAY_R / R; p.z *= PLAY_R / R; hit = true; }
    return hit;
  }

  private prop(p: Prop, block = 0): void { this.props.push(p); if (block) this.addBlocker(p.x, p.z, block); }
  private blockBox(x: number, z: number, w: number, d: number): void {
    for (let a = -w / 2; a <= w / 2 + 0.01; a += 1) { this.addBlocker(x + a, z - d / 2, 0.7); this.addBlocker(x + a, z + d / 2, 0.7); }
    for (let b = -d / 2; b <= d / 2 + 0.01; b += 1) { this.addBlocker(x - w / 2, z + b, 0.7); this.addBlocker(x + w / 2, z + b, 0.7); }
  }

  private buildTown(): void {
    this.prop({ key: 'fountain', x: 0, z: 0, h: 4.5 }, 3.4);
    for (const [x, z, w, d, key] of HOUSES) { this.prop({ key, x, z: z + d / 2, h: w * 1.15 }); this.blockBox(x, z, w, d); }
    for (let i = 0; i < 4; i++) this.prop({ key: 'stall', x: -20 + i * 3.2, z: 9.5, h: 2.8, flip: i % 2 === 1 }, 1.2);
    this.prop({ key: 'board', x: SPOTS.market.x, z: SPOTS.market.z - 1.2, h: 2.6 }, 1.2);
    const B = SANCT_BOX;
    for (let x = B.x0; x <= B.x1; x += 2) { this.prop({ key: 'fence', x, z: B.z0, h: 1.3 }); this.prop({ key: 'fence', x, z: B.z1, h: 1.3 }); }
    this.prop({ key: 'pen', x: 17, z: 7.8, h: 4.4 }); this.blockBox(17, 6.5, 3.8, 3);
    this.prop({ key: 'incubator', x: SPOTS.incubator.x, z: SPOTS.incubator.z, h: 3 }, 1.3);
    this.prop({ key: 'arena', x: SPOTS.arena.x, z: SPOTS.arena.z, h: 10, flat: true });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; this.prop({ key: 'lantern', x: SPOTS.arena.x + Math.cos(a) * 5.6, z: SPOTS.arena.z + Math.sin(a) * 5.6, h: 2.2, glow: 1 }, 0.3); }
    const gateA = [CENTERS.bamboo, CENTERS.swamp, CENTERS.volcano];
    const segs = 140;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      if (gateA.some((g) => angDist(a, g) < 0.13)) continue;
      const p = polar(a, TOWN_R + 0.5);
      this.addBlocker(p.x, p.z, 0.75);
      this.prop({ key: i % 3 === 0 ? 'bush' : 'hedge', x: p.x, z: p.z, h: 1.6, flip: i % 2 === 0 });
      if (i % 7 === 3) { const q = polar(a, TOWN_R + 2.2); this.prop({ key: i % 14 === 3 ? 't_pine' : 't_cherry', x: q.x, z: q.z, h: 5, flip: i % 2 === 1, sway: 0.4 }, 0.6); }
    }
    for (const g of gateA) for (const s of [-1, 1]) { const p = polar(g + s * 0.15, TOWN_R + 0.5); this.prop({ key: 'lion', x: p.x, z: p.z, h: 2.4, flip: s > 0 }, 0.6); }
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; this.prop({ key: 'lantern', x: Math.cos(a) * 8.3, z: Math.sin(a) * 8.3, h: 2.2, glow: 1 }, 0.3); }
    for (const k of ['bamboo', 'swamp', 'volcano'] as const) {
      const gt = GATES[k], L = Math.hypot(gt.x, gt.z), ux = gt.x / L, uz = gt.z / L;
      for (let t = 12; t < L - 3; t += 6) for (const sd of [-1, 1]) {
        const x = ux * t - uz * 2.6 * sd, z = uz * t + ux * 2.6 * sd;
        if (this.clearOfHouses(x, z, 0.8) && this.townRoadDist(x, z) > 2.2) this.prop({ key: 'lantern', x, z, h: 2.2, glow: 1 }, 0.3);
      }
    }
    this.prop({ key: 'well', x: -10, z: -0.5, h: 2.2 }, 1);
    this.prop({ key: 'shrine', x: 8, z: -6, h: 2.8 }, 1);
    this.interacts.push(
      { id: 'shop', pos: SPOTS.shop, label: 'Tiệm Thương Nhân', r: 2.6 },
      { id: 'market', pos: SPOTS.market, label: 'Chợ Linh Thú (giao dịch)', r: 2.6 },
      { id: 'sanctuary', pos: SPOTS.elder, label: 'Linh Thú Viên', r: 2.6 },
      { id: 'incubator', pos: SPOTS.incubator, label: 'Lò Ấp Trứng', r: 2.4 },
      { id: 'arena', pos: SPOTS.arenaNpc, label: 'Đấu Trường Linh Thú', r: 2.6 },
    );
    const pn: Record<string, string> = { bamboo: 'Trúc Lâm Bí Cảnh', swamp: 'Độc Chiểu Huyệt', volcano: 'Hỏa Diệm Thần Điện' };
    for (const k of ['bamboo', 'swamp', 'volcano'] as const) {
      const p = PORTALS[k];
      this.prop({ key: 'portal_' + k, x: p.x, z: p.z, h: 6, glow: 1 });
      this.addBlocker(p.x - 2.2, p.z, 0.5); this.addBlocker(p.x + 2.2, p.z, 0.5);
      this.interacts.push({ id: 'dungeon_' + k, pos: new Vec3(p.x, 0, p.z + 0.6), label: 'Phụ bản: ' + pn[k], r: 3 });
    }
  }

  private buildWilds(): void {
    const R = rng(42);
    const nearPortal = (x: number, z: number) => Object.values(PORTALS).some((p) => Math.hypot(x - p.x, z - p.z) < 8);
    for (let k = 0; k < 7000; k++) {
      const a = R() * Math.PI * 2, r = Math.sqrt(R()) * 136;
      const x = Math.sin(a) * r, z = -Math.cos(a) * r;
      const h = this.heightAt(x, z);
      if (h < 0.1 || h > 5.5 || this.roadDist(x, z) < 3 || nearPortal(x, z) || r < TOWN_R + 3) continue;
      const b = this.biomeAt(x, z);
      const dens = this.noise.fbm(x * 0.05 + 40, z * 0.05, 2);
      const roll = R(), flip = R() < 0.5;
      if (b === 'bamboo') {
        if (dens > -0.05 && roll < 0.4) this.prop({ key: 't_bamboo', x, z, h: 5 + R() * 2, flip, sway: 1 }, 0.45);
        else if (roll < 0.47) this.prop({ key: R() < 0.5 ? 't_maple' : 't_pine', x, z, h: 5 + R() * 1.6, flip, sway: 0.5 }, 0.7);
        else if (roll < 0.52) this.prop({ key: 't_cherry', x, z, h: 5 + R(), flip, sway: 0.5 }, 0.7);
        else if (roll < 0.62) this.prop({ key: R() < 0.6 ? 'bush' : 'flowers', x, z, h: 1.2 + R() * 0.5, flip });
      } else if (b === 'swamp') {
        if (dens > 0 && roll < 0.25) this.prop({ key: 't_swamp', x, z, h: 5 + R() * 2, flip, sway: 0.4 }, 0.6);
        else if (roll < 0.36) this.prop({ key: 'mushroom', x, z, h: 1.6 + R() * 1.4, flip, glow: 0.6 });
        else if (roll < 0.42) this.prop({ key: 'reeds', x, z, h: 1.6, flip, sway: 1 });
      } else if (b === 'volcano') {
        if (roll < 0.12) this.prop({ key: 't_burnt', x, z, h: 4 + R() * 1.8, flip }, 0.55);
      }
    }
    for (let k = 0; k < 26; k++) {
      const a = (k / 26) * Math.PI * 2 + 0.1, r = TOWN_R - 2.2;
      const x = Math.sin(a) * r, z = -Math.cos(a) * r;
      if ([CENTERS.bamboo, CENTERS.swamp, CENTERS.volcano].some((g) => angDist(a, g) < 0.3)) continue;
      if (Math.hypot(x - SPOTS.arena.x, z - SPOTS.arena.z) < 7 || (x > 5 && x < 21 && z > 3 && z < 15) || !this.clearOfHouses(x, z, 1.5) || this.townRoadDist(x, z) < 3) continue;
      if (k % 3) this.prop({ key: k % 2 ? 't_cherry' : 't_willow', x, z, h: 5, flip: k % 2 === 0, sway: 0.5 }, 0.6);
      else this.prop({ key: 'bush', x, z, h: 1.4 });
    }
    for (let k = 0; k < 520; k++) {
      const a = R() * Math.PI * 2, r = TOWN_R + 4 + R() * 106;
      const x = Math.sin(a) * r, z = -Math.cos(a) * r;
      const h = this.heightAt(x, z);
      if (h < 0 || this.roadDist(x, z) < 3 || nearPortal(x, z)) continue;
      const b = this.biomeAt(x, z);
      const size = 0.6 + R() * (b === 'volcano' ? 1.6 : 1.0);
      if (b === 'volcano' && R() < 0.22) { this.prop({ key: 'crystal_fire', x, z, h: 2, glow: 1 }, 0.6); continue; }
      if (b === 'swamp' && R() < 0.15) { this.prop({ key: 'crystal_poison', x, z, h: 2, glow: 1 }, 0.6); continue; }
      this.prop({ key: b === 'volcano' ? 'rock_lava' : 'rock', x, z, h: size * 1.4, flip: R() < 0.5 }, size > 0.8 ? size * 0.8 : 0);
    }
  }
}
