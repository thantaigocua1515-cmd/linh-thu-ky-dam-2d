import { Vec3 } from '../core/vec';
import { charInfo } from './assets';

export type Kind = 'idle' | 'walk' | 'attack' | 'hit' | 'ride';
/** Directional PixelLab sprite placed in the world. Same surface as the old WebGL billboard. */
export class Billboard {
  readonly root = { position: new Vec3(), visible: true };
  readonly u = { uFlash: { value: 0 }, uHue: { value: 0 }, uShiny: { value: 0 }, uGlowAmt: { value: 1 }, uDissolve: { value: 0 } };
  facing = 1; dir = 2; kind: Kind = 'idle'; animT = 0; lungeT = 0; hop = 0; lift = 0; scaleY = 1;
  height: number; width: number; opacity = 1; z = 0; ghost = false;
  readonly mesh = { visible: true };
  constructor(public char: string, height: number, public glow = '#ffffff') {
    this.height = height; this.width = height;
  }
  /** World units per sprite pixel, derived from the visible body height. */
  get unit(): number { const c = charInfo(this.char); return c ? this.height / Math.max(8, c.foot - c.top) : 0.05; }
  setFacing(dx: number): void { if (Math.abs(dx) > 0.05) this.facing = dx < 0 ? -1 : 1; }
  face(dx: number, dz: number): void {
    if (Math.hypot(dx, dz) < 0.05) return;
    this.dir = ((Math.round(Math.atan2(dz, dx) / (Math.PI / 4)) % 8) + 8) % 8;
    this.setFacing(dx);
  }
  lunge(): void { this.lungeT = 1; this.kind = 'attack'; this.animT = 0; }
  setKind(k: Kind): void { if (this.kind !== k) { this.kind = k; this.animT = 0; } }
  animate(dt: number, moving: number, phase: number, flyHeight = 0, _framed = false): void {
    this.u.uFlash.value = Math.max(0, this.u.uFlash.value - dt * 6);
    this.lungeT = Math.max(0, this.lungeT - dt * 2.2);
    this.lift = flyHeight > 0 ? flyHeight + Math.sin(phase * 0.7) * 0.12 : 0;
    this.hop = 0;
    void moving;
  }
  dispose(): void { this.root.visible = false; }
}
