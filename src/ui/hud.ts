import { h, btn, esc, fmt, portrait } from './dom';
import { ICON } from './icons';
import { RESOURCE_NAME, RESOURCE_COLOR, type Resource } from '../data/species';

export interface TeamCard { sp: string; name: string; hp: number; cd: number; key: string; shiny: boolean; hue: number; fainted: boolean; skill: string }
export class Hud {
  readonly root = h('div', 'hud');
  private readonly heroHp = h('div', 'bar hp'); private readonly heroXp = h('div', 'bar xp');
  private readonly heroName = h('div', 'hname'); private readonly heroLv = h('div', 'hlv');
  private readonly gold = h('span'); private readonly phu = h('span'); private readonly qua = h('span');
  private readonly zone = h('div', 'zone'); private readonly banner = h('div', 'banner');
  private readonly team = h('div', 'team'); private readonly prompt = h('div', 'prompt');
  private readonly toasts = h('div', 'toasts'); private readonly nums = h('div', 'nums');
  private readonly quest = h('div', 'quest'); private readonly res = h('div', 'res');
  private readonly net = h('div', 'netdot'); private readonly clock = h('div', 'clock');
  private readonly boss = h('div', 'bossbar'); private readonly wave = h('div', 'wave');
  readonly mini = h('canvas', 'minimap') as HTMLCanvasElement;
  readonly menu = h('div', 'menu');
  readonly touch = h('div', 'touch');
  readonly stick = h('div', 'stick', '<div class="knob"></div>');
  private bannerT = 0;
  constructor(parent: HTMLElement, heroKey: string, onMenu: (k: string) => void, onAction: (k: string, down: boolean) => void) {
    const hero = h('div', 'herobox');
    hero.innerHTML = `<div class="hav"><img src="${import.meta.env.BASE_URL}assets/thumbs/${heroKey}.png" alt=""></div>`;
    const info = h('div', 'hinfo');
    const row = h('div', 'hrow'); row.append(this.heroLv, this.heroName);
    const items = h('div', 'hitems');
    const it = (ic: string, s: HTMLElement, t: string) => { const d = h('span', 'it', ic, { title: t }); d.append(s); return d; };
    items.append(it(ICON.gold, this.gold, 'Vàng'), it(ICON.talisman, this.phu, 'Bùa Thu Phục'), it(ICON.fruit, this.qua, 'Linh Quả (H)'));
    info.append(row, this.heroHp, this.heroXp, items);
    hero.append(info);
    const top = h('div', 'topc'); top.append(this.zone, this.net);
    const right = h('div', 'rightbox'); this.mini.width = this.mini.height = 200; right.append(this.mini, this.clock);
    const items2: [string, string, string][] = [['beasts', ICON.beasts, 'Linh Thú (B)'], ['dex', ICON.dex, 'Đồ Giám (N)'], ['map', ICON.map, 'Bản Đồ (M)'], ['help', ICON.cog, 'Hướng dẫn']];
    for (const [k, ic, t] of items2) { const b = btn(ic, 'mbtn', () => onMenu(k)); b.title = t; b.dataset.k = k; this.menu.append(b); }
    this.boss.innerHTML = '<div class="bn"></div><div class="bb"><i></i></div>';
    const acts: [string, string][] = [['atk', ICON.sword], ['f', ICON.talisman], ['q', 'Q'], ['e', 'E'], ['r', ICON.mount], ['h', ICON.fruit]];
    for (const [k, l] of acts) {
      const b = h('button', 'tb tb-' + k, l); b.type = 'button';
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); onAction(k, true); });
      b.addEventListener('pointerup', () => onAction(k, false)); b.addEventListener('pointerleave', () => onAction(k, false));
      this.touch.append(b);
    }
    this.root.append(hero, top, right, this.quest, this.res, this.team, this.prompt, this.menu, this.banner, this.boss, this.wave, this.toasts, this.nums, this.stick, this.touch);
    parent.append(this.root);
  }
  setHero(name: string, lv: number, hp: number, xp: number): void {
    this.heroName.textContent = name; this.heroLv.textContent = 'Lv ' + lv;
    this.heroHp.style.setProperty('--v', String(hp)); this.heroXp.style.setProperty('--v', String(xp));
  }
  setItems(gold: number, phu: number, qua: number): void { this.gold.textContent = fmt(gold); this.phu.textContent = String(phu); this.qua.textContent = String(qua); }
  setRes(r: Record<Resource, number>): void {
    this.res.innerHTML = (Object.keys(r) as Resource[]).filter((k) => r[k] > 0).map((k) => `<span title="${RESOURCE_NAME[k]}"><i style="background:${RESOURCE_COLOR[k]}"></i>${fmt(r[k])}</span>`).join('');
  }
  setZone(name: string, lv: string, safe: boolean): void { this.zone.innerHTML = `<b>${esc(name)}</b><small>${safe ? 'Khu an toàn' : lv}</small>`; this.zone.classList.toggle('safe', safe); }
  setNet(on: boolean, n: number): void { this.net.className = 'netdot ' + (on ? 'on' : 'off'); this.net.textContent = on ? `Trực tuyến · ${n + 1} người` : 'Ngoại tuyến'; }
  setClock(t: string): void { this.clock.textContent = t; }
  showBanner(title: string, sub: string): void {
    this.banner.innerHTML = `<div class="bt">${esc(title)}</div><div class="bs">${esc(sub)}</div>`;
    this.banner.classList.remove('show'); void this.banner.offsetWidth; this.banner.classList.add('show');
    this.bannerT = 3.2;
  }
  setTeam(cards: (TeamCard | null)[]): void {
    this.team.innerHTML = '';
    cards.forEach((c, i) => {
      const d = h('div', 'card' + (i === 0 ? ' mountc' : '') + (c?.fainted ? ' faint' : ''));
      if (!c) { d.innerHTML = `<div class="empty">${i === 0 ? 'Thú cưỡi' : 'Thú chiến'}</div>`; this.team.append(d); return; }
      d.innerHTML = `${portrait(c.sp, c.shiny, c.hue, 50)}<div class="cn">${esc(c.name)}</div><div class="bar hp" style="--v:${c.hp}"></div><div class="key">${c.key}</div>${i > 0 ? `<div class="cd" style="--v:${c.cd}"></div>` : ''}`;
      d.title = c.skill;
      this.team.append(d);
    });
  }
  updateTeam(vals: { hp: number; cd: number; fainted: boolean }[]): void {
    const cards = this.team.children;
    vals.forEach((v, i) => {
      const c = cards[i] as HTMLElement | undefined;
      if (!c) return;
      c.querySelector<HTMLElement>('.bar')?.style.setProperty('--v', v.hp.toFixed(3));
      const cd = c.querySelector<HTMLElement>('.cd');
      if (cd) { cd.style.setProperty('--v', v.cd.toFixed(3)); cd.classList.toggle('ready', v.cd <= 0); }
      c.classList.toggle('faint', v.fainted);
    });
  }
  setPrompt(t: string | null): void { this.prompt.innerHTML = t ? t : ''; this.prompt.classList.toggle('show', !!t); }
  setQuest(title: string, body: string): void { this.quest.innerHTML = title ? `<b>${esc(title)}</b><span>${body}</span>` : ''; this.quest.style.display = title ? '' : 'none'; }
  setBoss(name: string | null, v = 1): void {
    this.boss.style.display = name ? '' : 'none';
    if (!name) return;
    (this.boss.querySelector('.bn') as HTMLElement).textContent = name;
    (this.boss.querySelector('i') as HTMLElement).style.width = (v * 100).toFixed(1) + '%';
  }
  setWave(t: string | null): void { this.wave.textContent = t ?? ''; this.wave.style.display = t ? '' : 'none'; }
  toast(msg: string, kind = ''): void {
    const t = h('div', 'toast ' + kind, msg);
    this.toasts.prepend(t);
    while (this.toasts.children.length > 5) this.toasts.lastChild?.remove();
    setTimeout(() => t.classList.add('out'), 3200);
    setTimeout(() => t.remove(), 3800);
  }
  num(x: number, y: number, text: string, cls: string): void {
    const n = h('div', 'num ' + cls, text);
    n.style.left = x + 'px'; n.style.top = y + 'px';
    n.style.setProperty('--dx', (Math.random() * 40 - 20).toFixed(0) + 'px');
    this.nums.append(n);
    setTimeout(() => n.remove(), 950);
  }
  tick(dt: number): void { if (this.bannerT > 0) { this.bannerT -= dt; if (this.bannerT <= 0) this.banner.classList.remove('show'); } }
}
