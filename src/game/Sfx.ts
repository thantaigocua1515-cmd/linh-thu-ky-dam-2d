/* Tiny WebAudio synth: plucked-string pentatonic ambience + combat/UI cues (no audio files needed). */
export class Sfx {
  private ctx: AudioContext | null = null;
  private master!: GainNode; private music!: GainNode; private delay!: DelayNode;
  muted = false;
  private nextNote = 0; private step = 0; mood: 'town' | 'wild' | 'battle' = 'town';
  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new C();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.5; this.master.connect(this.ctx.destination);
      this.music = this.ctx.createGain(); this.music.gain.value = 0.22;
      this.delay = this.ctx.createDelay(1); this.delay.delayTime.value = 0.33;
      const fb = this.ctx.createGain(); fb.gain.value = 0.38;
      this.music.connect(this.master); this.music.connect(this.delay); this.delay.connect(fb); fb.connect(this.delay); this.delay.connect(this.master);
    } catch { this.ctx = null; }
    return this.ctx;
  }
  unlock(): void { const c = this.ensure(); if (c && c.state === 'suspended') void c.resume(); }
  setMuted(m: boolean): void { this.muted = m; if (this.ctx) this.master.gain.value = m ? 0 : 0.5; }
  private tone(f: number, dur: number, type: OscillatorType, vol: number, slide = 0, dest?: AudioNode, at = 0): void {
    const c = this.ctx; if (!c || this.muted) return;
    const t = c.currentTime + at;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest ?? this.master); o.start(t); o.stop(t + dur + 0.05);
  }
  private noise(dur: number, vol: number, freq: number, q = 1): void {
    const c = this.ctx; if (!c || this.muted) return;
    const b = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
    const s = c.createBufferSource(); s.buffer = b;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(this.master); s.start();
  }
  play(k: string): void {
    if (!this.ensure()) return;
    switch (k) {
      case 'hit': this.noise(0.12, 0.5, 900, 1.2); this.tone(180, 0.1, 'square', 0.08, 0.5); break;
      case 'crit': this.noise(0.2, 0.7, 1400, 0.8); this.tone(880, 0.18, 'triangle', 0.15, 0.4); break;
      case 'shoot': this.tone(660, 0.12, 'sine', 0.08, 1.8); break;
      case 'cast': this.tone(520, 0.35, 'triangle', 0.12, 2); this.tone(780, 0.35, 'sine', 0.08, 2, undefined, 0.05); break;
      case 'boom': this.noise(0.5, 0.9, 220, 0.6); this.tone(90, 0.45, 'sine', 0.3, 0.4); break;
      case 'zap': this.noise(0.25, 0.6, 3000, 2); this.tone(1200, 0.2, 'sawtooth', 0.05, 0.3); break;
      case 'heal': [0, 0.08, 0.16].forEach((t, i) => this.tone(784 * (1 + i * 0.25), 0.4, 'sine', 0.09, 1, undefined, t)); break;
      case 'throw': this.tone(400, 0.25, 'triangle', 0.1, 2.5); break;
      case 'shake': this.tone(300, 0.08, 'square', 0.05, 0.8); break;
      case 'catch': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.12, 1, undefined, i * 0.09)); break;
      case 'fail': this.tone(330, 0.3, 'triangle', 0.12, 0.6); this.tone(247, 0.4, 'triangle', 0.1, 0.6, undefined, 0.15); break;
      case 'coin': this.tone(1318, 0.12, 'square', 0.05); this.tone(1760, 0.25, 'square', 0.05, 1, undefined, 0.06); break;
      case 'ui': this.tone(900, 0.06, 'triangle', 0.06); break;
      case 'level': [523, 659, 784, 1047, 1318].forEach((f, i) => this.tone(f, 0.6, 'triangle', 0.1, 1, undefined, i * 0.07)); break;
      case 'hurt': this.noise(0.15, 0.5, 500, 1); this.tone(140, 0.2, 'sawtooth', 0.08, 0.6); break;
      case 'step': this.noise(0.05, 0.08, 400, 1); break;
    }
  }
  /** Generative guzheng-like pentatonic pluck music. */
  tick(): void {
    const c = this.ctx; if (!c || this.muted) return;
    if (c.currentTime < this.nextNote) return;
    const scale = this.mood === 'battle' ? [220, 247, 294, 330, 392, 440, 494] : [262, 294, 330, 392, 440, 523, 587, 659];
    const bpm = this.mood === 'battle' ? 0.22 : 0.42;
    this.step++;
    const r = Math.random();
    if (r < (this.mood === 'battle' ? 0.85 : 0.6)) {
      const f = scale[Math.floor(Math.random() * scale.length)] * (Math.random() < 0.2 ? 0.5 : 1);
      this.tone(f, 1.4, 'triangle', 0.16, 1, this.music);
      this.tone(f * 2, 0.5, 'sine', 0.05, 1, this.music);
    }
    if (this.step % 8 === 0) this.tone(scale[0] / 2, 2.4, 'sine', 0.14, 1, this.music);
    if (this.mood === 'battle' && this.step % 2 === 0) this.noise(0.08, 0.25, 160, 0.8);
    this.nextNote = c.currentTime + bpm * (Math.random() < 0.25 ? 2 : 1);
  }
}
