import { Vec3 } from '../core/vec';
import { Billboard } from '../render/Billboard2D';
import type { Overlay } from '../render/Renderer';
import { type Beast, stats, beastName } from '../data/beast';
import { SPECIES_BY_ID, ELEMENT_COLOR, type Species, type Stats, type Element } from '../data/species';

export type Side = 'ally' | 'wild' | 'enemy';

export class Actor {
  readonly bb: Billboard;
  readonly sp: Species;
  readonly st: Stats;
  hp: number;
  readonly pos = new Vec3();
  readonly vel = new Vec3();
  readonly home = new Vec3();
  target: Actor | null = null;
  atkCd = 0; skillCd = 0; phase = 0; animT = 0; dead = false; deathT = 0;
  wanderT = 0; readonly wanderTo = new Vec3();
  poison = 0; slow = 0; shield = 0; stun = 0; buff = 0; hurtT = 0;
  aggro = false; isBoss = false; fly: number;
  readonly ov: Overlay;
  constructor(readonly beast: Beast, public side: Side, scale = 1) {
    this.sp = SPECIES_BY_ID[beast.sp];
    this.st = stats(beast);
    this.isBoss = !!this.sp.boss;
    this.hp = this.st.hp;
    this.fly = this.sp.fly ? 0.55 * this.sp.size : 0;
    this.bb = new Billboard(beast.sp, this.sp.size * scale, beast.shiny ? '#ffffff' : ELEMENT_COLOR[this.sp.element]);
    this.phase = [...beast.uid].reduce((a, c) => a + c.charCodeAt(0), 0) % 10;
    this.bb.u.uHue.value = beast.shiny ? beast.hue + 0.5 : 0;
    this.bb.u.uShiny.value = beast.shiny ? 1 : 0;
    this.ov = {
      bb: this.bb, bar: 1,
      barColor: side === 'ally' ? '#5cff8a' : side === 'enemy' ? '#ff5a4a' : '#ffcf4a',
      label: beastName(beast) + (beast.shiny ? ' ✦' : ''), sub: side === 'ally' ? '' : `Lv${beast.lvl}`,
      labelColor: beast.shiny ? '#ffb3f5' : side === 'enemy' || this.sp.aggressive ? '#ff9a8a' : '#ffffff',
    };
    this.showBars(side !== 'ally');
  }
  get element(): Element { return this.sp.element; }
  get passive(): string { return this.beast.passive; }
  get height(): number { return this.bb.height + this.fly; }
  lunge(dx: number): void { this.bb.setFacing(dx); this.bb.lunge(); }
  flash(): void { this.bb.u.uFlash.value = 1; this.hurtT = 0.12; if (this.bb.kind !== 'attack') this.bb.setKind('hit'); }
  get radius(): number { return 0.35 + this.sp.size * 0.22; }
  get alive(): boolean { return !this.dead; }
  showBars(v: boolean): void { this.ov.bar = v ? this.hp / this.st.hp : undefined; this.ov.label = v ? beastName(this.beast) + (this.beast.shiny ? ' ✦' : '') : undefined; }
  setHp(v: number): void { this.hp = Math.max(0, Math.min(this.st.hp, v)); if (this.ov.bar !== undefined) this.ov.bar = this.hp / this.st.hp; }
  moveSpeed(): number { return this.st.spd * (this.slow > 0 ? 0.55 : 1) * (this.isBoss ? 0.8 : 1); }
  sync(dt: number, ground: number, dir?: { x: number; z: number }): void {
    const moving = Math.hypot(this.vel.x, this.vel.z);
    this.phase += dt * (3 + moving * 2.2);
    if (dir) this.bb.face(dir.x, dir.z); else this.bb.face(this.vel.x, this.vel.z);
    const b = this.bb;
    if (b.kind === 'attack' || b.kind === 'hit') { if (b.animT > (b.kind === 'attack' ? 0.45 : 0.3)) b.setKind(moving > 0.3 ? 'walk' : 'idle'); }
    else b.setKind(moving > 0.3 || this.fly > 0 ? 'walk' : 'idle');
    b.animT += dt * (b.kind === 'walk' ? Math.min(1.5, 0.6 + moving / (this.st.spd || 6)) : 1);
    b.root.position.set(this.pos.x, ground, this.pos.z);
    b.animate(dt, moving, this.phase, this.fly, true);
    b.opacity = this.dead ? Math.max(0, 1 - this.deathT * 2) : 1;
    if (this.ov.bar !== undefined) this.ov.bar = this.hp / this.st.hp;
  }
  dispose(): void { this.bb.dispose(); }
}
