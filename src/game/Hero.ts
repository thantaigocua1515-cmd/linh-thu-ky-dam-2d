import { Vec3 } from '../core/vec';
import { Billboard } from '../render/Billboard2D';
import type { Stats, Element } from '../data/species';
import type { Side } from './Actor';

export class Hero {
  readonly bb: Billboard;
  readonly pos = new Vec3();
  readonly vel = new Vec3();
  side: Side = 'ally';
  st: Stats = { hp: 120, atk: 12, def: 8, spd: 6.4, crit: 0.05 };
  hp = 120; shield = 0; poison = 0; slow = 0; stun = 0; buff = 0; dead = false;
  readonly element: Element = 'Quang';
  readonly passive = 'hero';
  readonly radius = 0.45;
  phase = 0; riding = 0; atkCd = 0; invuln = 0;
  constructor(key: string) { this.bb = new Billboard(key, 1.75, '#ffe9a8'); }
  get dir(): number { return this.bb.dir; }
  get alive(): boolean { return !this.dead; }
  get height(): number { return this.bb.height + this.riding; }
  setLevel(l: number): void { this.st = { hp: 150 + l * 24, atk: 11 + l * 2.4, def: 9 + l * 1.3, spd: 6.4, crit: 0.06 }; }
  setHp(v: number): void { this.hp = Math.max(0, Math.min(this.st.hp, v)); }
  lunge(dx: number): void { this.bb.setFacing(dx); this.bb.lunge(); }
  flash(): void { this.bb.u.uFlash.value = 1; if (!this.riding && this.bb.kind !== 'attack') this.bb.setKind('hit'); }
  face(dx: number, dz: number): void { this.bb.face(dx, dz); }
  sync(dt: number, ground: number): void {
    const moving = Math.hypot(this.vel.x, this.vel.z), b = this.bb;
    this.phase += dt * (4 + moving * 1.6);
    if (this.riding > 0) b.setKind('ride');
    else if (b.kind === 'attack' || b.kind === 'hit') { if (b.animT > (b.kind === 'attack' ? 0.42 : 0.3)) b.setKind(moving > 0.3 ? 'walk' : 'idle'); }
    else b.setKind(moving > 0.3 ? 'walk' : 'idle');
    b.animT += dt * (b.kind === 'walk' ? Math.min(1.4, 0.55 + moving / 9) : 1);
    b.root.position.set(this.pos.x, ground, this.pos.z);
    b.animate(dt, moving, this.phase, 0, true);
    this.invuln = Math.max(0, this.invuln - dt);
  }
}
