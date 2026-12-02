import { Vec3 } from '../core/vec';
import type { Particles } from '../render/Particles2D';
import type { FxRec } from '../render/Renderer';
import { elementMult, ELEMENT_COLOR, type Element, type Stats, type Skill } from '../data/species';
import type { Side } from './Actor';

export interface Unit {
  pos: Vec3; side: Side; readonly radius: number; readonly alive: boolean; hp: number; st: Stats; readonly element: Element;
  shield: number; poison: number; slow: number; stun: number; buff: number; dead: boolean; readonly height: number; readonly passive: string;
  setHp(v: number): void; flash(): void; lunge?(dx: number): void;
}
export interface CombatHost {
  fxList: FxRec[]; fx: Particles;
  groundY(x: number, z: number): number;
  onHit(t: Unit, dmg: number, crit: boolean, color: string, heal?: boolean): void;
  onKill(t: Unit, by: Unit | null): void;
  shake(n: number): void;
  sfx(kind: 'hit' | 'crit' | 'cast' | 'boom' | 'zap' | 'heal' | 'shoot'): void;
}
interface Proj { f: FxRec; from: Unit; to: Unit; pow: number; speed: number; color: string; life: number; homing: boolean; vel: Vec3; onHit?: (t: Unit) => void }
interface Timed { t: number; fn: () => void }
interface Fx { f: FxRec; follow?: Unit }
const EL_KEY: Record<Element, string> = { Kim: 'kim', 'Mộc': 'moc', 'Thủy': 'thuy', 'Hỏa': 'hoa', 'Thổ': 'tho', 'Lôi': 'loi', Phong: 'phong', 'Độc': 'doc', Quang: 'quang' };

export class Combat {
  private readonly projs: Proj[] = [];
  private readonly timed: Timed[] = [];
  private readonly fxs: Fx[] = [];
  constructor(private readonly h: CombatHost) {}

  static mitigated(atk: number, def: number, pierce: boolean): number { const d = pierce ? def * 0.8 : def; return atk * (60 / (60 + d * 2.2)); }

  damage(a: Unit | null, t: Unit, power: number, color = '#fff', element?: Element): number {
    if (!t.alive) return 0;
    const el = element ?? a?.element ?? 'Kim';
    let atk = a ? a.st.atk : 20;
    if (a && a.passive === 'cuong' && a.hp < a.st.hp * 0.5) atk *= 1.2;
    if (a && a.buff > 0) atk *= 1.25;
    let dmg = Combat.mitigated(atk, t.st.def, a?.passive === 'xuyen') * power * elementMult(el, t.element);
    const crit = !!a && Math.random() < a.st.crit;
    if (crit) dmg *= 1.7;
    if (t.passive === 'giap') dmg *= 0.9;
    if (t.passive === 'hero') dmg *= 0.55;
    dmg *= 0.9 + Math.random() * 0.2;
    dmg = Math.max(1, Math.round(dmg));
    if (t.shield > 0) { const ab = Math.min(t.shield, dmg); t.shield -= ab; dmg -= ab; }
    t.setHp(t.hp - dmg);
    t.flash();
    if (a && a.passive === 'hut' && a.alive) a.setHp(a.hp + dmg * 0.08);
    const p = t.pos.clone(); p.y = this.h.groundY(p.x, p.z) + t.height * 0.55;
    this.h.fx.emit(p, crit ? 26 : 12, { color, color2: '#ffffff', speed: crit ? 6 : 4, up: 2, life: 0.45, size: crit ? 0.42 : 0.3, gravity: 6, shape: 1, intensity: 1.5 });
    this.h.onHit(t, dmg, crit, color);
    this.h.sfx(crit ? 'crit' : 'hit');
    if (crit) { this.h.shake(0.25); this.sheet('hit', p.clone(), Math.max(1.4, t.height * 1.1), 0.4); }
    if (t.hp <= 0 && !t.dead) { t.dead = true; this.h.onKill(t, a); }
    return dmg;
  }
  heal(t: Unit, amt: number): void {
    if (!t.alive) return;
    const v = Math.round(amt);
    t.setHp(t.hp + v);
    this.h.onHit(t, v, false, '#7dffa0', true);
  }

  private at(u: Unit, h = 0.5): Vec3 { const p = u.pos.clone(); p.y = this.h.groundY(p.x, p.z) + u.height * h; return p; }

  basic(a: Unit, t: Unit, ranged: boolean, power = 1, color?: string): void {
    const c = color ?? ELEMENT_COLOR[a.element];
    a.lunge?.(t.pos.x - a.pos.x);
    if (ranged) { this.shoot(a, t, power, c, 14, true); this.h.sfx('shoot'); return; }
    const p = this.at(t, 0.5);
    this.slash(p, c, a.pos);
    this.damage(a, t, power, c);
  }
  shoot(a: Unit, t: Unit, pow: number, color: string, speed: number, homing: boolean, onHit?: (t: Unit) => void, from?: Vec3): void {
    const f: FxRec = { kind: 'proj', pos: (from ?? this.at(a, 0.6)).clone(), t: 0, life: 99, size: 0.9, color };
    this.h.fxList.push(f);
    const dir = this.at(t, 0.5).sub(f.pos).normalize();
    this.projs.push({ f, from: a, to: t, pow, speed, color, life: 3, homing, vel: dir.multiplyScalar(speed), onHit });
  }
  private add(f: FxRec, follow?: Unit): void { this.h.fxList.push(f); this.fxs.push({ f, follow }); }
  private slash(p: Vec3, color: string, from: Vec3): void {
    this.add({ kind: 'slash', pos: p.clone(), t: 0, life: 0.22, size: 1, color, ang: Math.atan2(p.z - from.z, p.x - from.x) + Math.random() * 0.6 });
  }
  ring(p: Vec3, r: number, color: string, life = 0.5): void { this.add({ kind: 'ring', pos: p.clone(), t: 0, life, size: r, color }); }
  telegraph(p: Vec3, r: number, delay: number, color = '#ff3a2a'): void { this.add({ kind: 'tele', pos: p.clone(), t: 0, life: delay, size: r, color }); }
  bubble(u: Unit, color: string, life: number): void {
    this.add({ kind: 'bubble', pos: u.pos, t: 0, life, size: Math.max(0.9, u.height * 0.7), color, follow: { pos: u.pos, height: u.height } }, u);
  }
  /** PixelLab-generated skill VFX strip (public/assets/vfx/<name>.png), anchored to a unit or ground point. */
  sheet(name: string, p: Vec3, size: number, life: number, follow?: Unit): void {
    this.add({ kind: 'sheet', sheet: name, pos: p.clone(), t: 0, life, size, color: '#fff', follow: follow ? { pos: follow.pos, height: follow.height } : undefined }, follow);
  }
  lightning(a: Vec3, b: Vec3, color: string): void {
    const pts: Vec3[] = [];
    const n = 10;
    for (let i = 0; i <= n; i++) {
      const p = a.clone().lerp(b, i / n);
      if (i > 0 && i < n) p.add(new Vec3((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8));
      pts.push(p);
    }
    this.add({ kind: 'bolt', pos: a.clone(), t: 0, life: 0.28, size: 1, color, pts });
    this.h.fx.emit(b, 14, { color, color2: '#fff', speed: 5, up: 1, life: 0.35, size: 0.4, shape: 1, intensity: 3 });
  }
  later(t: number, fn: () => void): void { this.timed.push({ t, fn }); }

  /** Cast species signature skill. foes/allies are candidate unit lists. */
  cast(a: Unit, sk: Skill, target: Unit | null, foes: Unit[], allies: Unit[]): void {
    const c = ELEMENT_COLOR[a.element];
    const fx = this.h.fx;
    const center = this.at(a, 0.4);
    this.h.sfx('cast');
    this.sheet(EL_KEY[a.element] + '_' + sk.kind, sk.kind === 'heal' || sk.kind === 'shield' || sk.kind === 'nova' ? a.pos : (target ?? a).pos, Math.max(1.6, sk.radius * 0.9), 0.7, sk.kind === 'heal' || sk.kind === 'shield' ? (a as Unit) : undefined);
    fx.emit(center, 30, { color: c, color2: '#ffffff', speed: 2.5, up: 3, life: 0.7, size: 0.4, shape: 1, intensity: 2.5 });
    const inR = (p: Vec3, r: number) => foes.filter((f) => f.alive && Math.hypot(f.pos.x - p.x, f.pos.z - p.z) < r + f.radius);
    switch (sk.kind) {
      case 'nova': {
        this.ring(a.pos, sk.radius, c, 0.55); this.ring(a.pos, sk.radius * 0.6, '#ffffff', 0.35);
        fx.emit(center, 60, { color: c, color2: '#fff', speed: sk.radius * 2.2, up: 0.6, life: 0.6, size: 0.5, shape: 0, ring: 1, intensity: 2.4, drag: 2 });
        for (const f of inR(a.pos, sk.radius)) { this.damage(a, f, sk.power, c); if (a.element === 'Độc') { f.slow = 3; f.poison = 4; } }
        this.h.shake(0.3); this.h.sfx('boom');
        break;
      }
      case 'bolt': {
        const t = target && target.alive ? target : foes.find((f) => f.alive) ?? null;
        if (!t) break;
        for (let i = 0; i < 3; i++) this.later(i * 0.14, () => { if (t.alive) this.shoot(a, t, sk.power / 2.2, c, 16, true, undefined, this.at(a, 0.8).add(new Vec3((i - 1) * 0.6, 0.3, 0))); });
        break;
      }
      case 'heal': {
        for (const u of allies) if (u.alive && Math.hypot(u.pos.x - a.pos.x, u.pos.z - a.pos.z) < sk.radius) {
          this.heal(u, u.st.hp * sk.power);
          fx.emit(this.at(u, 0.2), 24, { color: '#7dffa0', color2: '#fff6a8', speed: 0.6, up: 3.2, life: 1.1, size: 0.35, gravity: -1, shape: 1, intensity: 2 });
        }
        this.ring(a.pos, sk.radius, '#7dffa0', 0.8); this.h.sfx('heal');
        break;
      }
      case 'shield': {
        for (const u of allies) if (u.alive && Math.hypot(u.pos.x - a.pos.x, u.pos.z - a.pos.z) < sk.radius) { u.shield = u.st.hp * sk.power; this.bubble(u, c, 6); }
        this.ring(a.pos, sk.radius, c, 0.6); this.h.sfx('heal');
        break;
      }
      case 'dash': {
        const t = target && target.alive ? target : foes.find((f) => f.alive);
        if (!t) break;
        const from = a.pos.clone();
        const dir = new Vec3(t.pos.x - from.x, 0, t.pos.z - from.z).normalize();
        const len = Math.min(9, from.distanceTo(t.pos) + 2.5);
        const hit = new Set<Unit>();
        for (let i = 0; i <= 8; i++) this.later(i * 0.025, () => {
          a.pos.copy(from).addScaledVector(dir, (len * i) / 8);
          fx.emit(this.at(a, 0.5), 8, { color: c, color2: '#fff', speed: 0.6, up: 0.4, life: 0.4, size: 0.5, shape: 0, intensity: 2.2 });
          for (const f of inR(a.pos, sk.radius * 0.6)) if (!hit.has(f)) { hit.add(f); this.damage(a, f, sk.power, c); }
        });
        this.h.sfx('boom');
        break;
      }
      case 'rain': {
        const t = target && target.alive ? target : foes.find((f) => f.alive);
        const p = (t ? t.pos : a.pos).clone();
        const delay = a.side === 'ally' ? 0.35 : 1.0;
        this.telegraph(p, sk.radius, delay, a.side === 'ally' ? c : '#ff3a2a');
        for (let i = 0; i < 9; i++) {
          const q = p.clone().add(new Vec3((Math.random() - 0.5) * sk.radius * 1.6, 0, (Math.random() - 0.5) * sk.radius * 1.6));
          this.later(delay + i * 0.06, () => {
            const top = q.clone(); top.y = this.h.groundY(q.x, q.z) + 9;
            const bot = q.clone(); bot.y = this.h.groundY(q.x, q.z) + 0.2;
            if (a.element === 'Lôi') this.lightning(top, bot, c);
            else fx.emit(bot, 14, { color: c, color2: '#fff', speed: 3.5, up: 3, life: 0.5, size: 0.4, gravity: 9, shape: 1, intensity: 2.5 });
          });
        }
        this.later(delay + 0.1, () => {
          this.ring(p, sk.radius, c, 0.45); this.h.shake(0.35); this.h.sfx('boom');
          for (const f of inR(p, sk.radius)) { this.damage(a, f, sk.power, c); if (a.element === 'Độc') f.poison = 5; }
        });
        break;
      }
      case 'chain': {
        let cur: Unit | null = target && target.alive ? target : foes.find((f) => f.alive) ?? null;
        let src = this.at(a, 0.7);
        const hit = new Set<Unit>();
        for (let i = 0; i < 5 && cur; i++) {
          const u: Unit = cur;
          hit.add(u);
          const dst = this.at(u, 0.5);
          const s0 = src.clone();
          this.later(i * 0.09, () => { this.lightning(s0, dst, c); if (u.alive) { this.damage(a, u, sk.power * (1 - i * 0.12), c); u.stun = 0.4; } });
          src = dst;
          cur = foes.filter((f) => f.alive && !hit.has(f) && f.pos.distanceTo(u.pos) < sk.radius).sort((x, y) => x.pos.distanceTo(u.pos) - y.pos.distanceTo(u.pos))[0] ?? null;
        }
        this.h.sfx('zap');
        break;
      }
    }
  }

  tickStatus(u: Unit, dt: number): void {
    if (!u.alive) return;
    if (u.poison > 0) {
      u.poison -= dt;
      const before = Math.floor((u.poison + dt) * 2), after = Math.floor(u.poison * 2);
      if (before !== after) this.damage(null, u, 0.25, '#c45cff', 'Độc');
    }
    if (u.passive === 'hoi') u.setHp(u.hp + u.st.hp * 0.01 * dt);
    u.slow = Math.max(0, u.slow - dt); u.stun = Math.max(0, u.stun - dt); u.buff = Math.max(0, u.buff - dt);
  }

  update(dt: number): void {
    for (let i = this.timed.length - 1; i >= 0; i--) { const t = this.timed[i]; t.t -= dt; if (t.t <= 0) { this.timed.splice(i, 1); t.fn(); } }
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const p = this.projs[i], pos = p.f.pos;
      p.life -= dt;
      const tp = this.at(p.to, 0.5);
      if (p.homing && p.to.alive) { const want = tp.clone().sub(pos).normalize().multiplyScalar(p.speed); p.vel.lerp(want, Math.min(1, dt * 8)); }
      pos.addScaledVector(p.vel, dt);
      this.h.fx.emit(pos, 2, { color: p.color, speed: 0.3, life: 0.35, size: 0.45, shape: 0, intensity: 2 });
      const d = pos.distanceTo(tp);
      if ((p.to.alive && d < 0.5 + p.to.radius * 0.5) || p.life <= 0 || !p.to.alive) {
        if (p.to.alive && p.life > 0) { this.damage(p.from, p.to, p.pow, p.color); p.onHit?.(p.to); }
        this.h.fx.emit(pos, 10, { color: p.color, color2: '#fff', speed: 3, up: 1, life: 0.3, size: 0.4, shape: 1, intensity: 2.5 });
        this.drop(p.f);
        this.projs.splice(i, 1);
      }
    }
    for (let i = this.fxs.length - 1; i >= 0; i--) {
      const x = this.fxs[i], f = x.f;
      f.t += dt;
      if (x.follow && f.follow) { f.follow.height = x.follow.height; if (f.kind === 'bubble' && (x.follow.shield <= 0 || !x.follow.alive)) f.t = Math.max(f.t, f.life - 0.2); }
      if (f.t >= f.life) { this.drop(f); this.fxs.splice(i, 1); }
    }
  }
  private drop(f: FxRec): void { const l = this.h.fxList, i = l.indexOf(f); if (i >= 0) l.splice(i, 1); }
  clear(): void {
    for (const p of this.projs) this.drop(p.f);
    for (const f of this.fxs) this.drop(f.f);
    this.projs.length = 0; this.fxs.length = 0; this.timed.length = 0;
  }
}
