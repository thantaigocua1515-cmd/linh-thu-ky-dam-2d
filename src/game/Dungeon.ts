import type { Biome } from '../data/species';
import type { Ground, Prop } from '../world/World';
import type { Vec3 } from '../core/vec';

export const DUN_X = 700;
export const DUN_R = 24;
type Theme = Exclude<Biome, 'town'> | 'arena';
const THEME: Record<Theme, { floor: Ground; ring: Ground; glow: string; crystal: string; rock: string; tree: string | null }> = {
  bamboo: { floor: 'bamboo', ring: 'path', glow: '#7dffa0', crystal: 'crystal_poison', rock: 'rock', tree: 't_bamboo' },
  swamp: { floor: 'mud', ring: 'rock', glow: '#c45cff', crystal: 'crystal_poison', rock: 'rock', tree: 't_swamp' },
  volcano: { floor: 'ash', ring: 'rock', glow: '#ff7a2e', crystal: 'crystal_fire', rock: 'rock_lava', tree: 't_burnt' },
  arena: { floor: 'plaza', ring: 'path', glow: '#ffd36a', crystal: 'lantern', rock: 'rock', tree: null },
};
/** Floating circular battle arena used for dungeons and arena duels (far from the overworld). */
export class Dungeon {
  readonly glow: string;
  readonly props: Prop[] = [];
  private readonly blockers: { x: number; z: number; r: number }[] = [];
  constructor(readonly theme: Theme) {
    const t = THEME[theme];
    this.glow = t.glow;
    const rnd = mulberry(theme.length * 77);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + rnd() * 0.2, r = DUN_R - 1 + rnd() * 2;
      const pillar = i % 2 === 0, x = Math.cos(a) * r, z = Math.sin(a) * r;
      this.props.push({ key: pillar ? t.crystal : t.rock, x: DUN_X + x, z, h: pillar ? 3 : 1.6 + rnd() * 1.2, flip: rnd() < 0.5, glow: pillar ? 1 : 0 });
      this.blockers.push({ x, z, r: pillar ? 0.9 : 1.4 });
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4, x = Math.cos(a) * 15, z = Math.sin(a) * 15;
      this.props.push({ key: 'lantern', x: DUN_X + x, z, h: 2.6, glow: 1 });
      this.blockers.push({ x, z, r: 0.5 });
    }
    if (t.tree) for (let i = 0; i < 26; i++) {
      const a = rnd() * Math.PI * 2, r = DUN_R + 0.5 + rnd() * 1.5;
      this.props.push({ key: t.tree, x: DUN_X + Math.cos(a) * r, z: Math.sin(a) * r, h: 4 + rnd() * 3, flip: rnd() < 0.5, sway: 0.6 });
    }
  }
  groundAt(x: number, z: number): Ground {
    const r = Math.hypot(x - DUN_X, z), t = THEME[this.theme];
    if (r > DUN_R + 2) return 'void';
    if ((r > 6 && r < 6.8) || r > DUN_R + 0.6) return t.ring;
    return t.floor;
  }
  groundY(): number { return 0; }
  heightAt(): number { return 0; }
  resolve(p: Vec3, r: number): boolean {
    let hit = false;
    for (const b of this.blockers) {
      const ox = p.x - DUN_X - b.x, oz = p.z - b.z, d = Math.hypot(ox, oz), m = b.r + r;
      if (d < m && d > 1e-4) { p.x = DUN_X + b.x + (ox / d) * m; p.z = b.z + (oz / d) * m; hit = true; }
    }
    const dx = p.x - DUN_X, R = Math.hypot(dx, p.z), lim = DUN_R - 1.5;
    if (R > lim) { p.x = DUN_X + (dx * lim) / R; p.z = (p.z * lim) / R; hit = true; }
    return hit;
  }
  dispose(): void { /* plain data */ }
}
function mulberry(a: number): () => number {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
