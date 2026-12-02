import { h, btn, esc, fmt, portrait } from './dom';
import { ICON, elIcon } from './icons';
import type { Save, Egg } from '../state/save';
import type { Beast } from '../data/beast';
import { stats, grade, power, value, beastName, NATURES, PASSIVES, xpNeed } from '../data/beast';
import { SPECIES, SPECIES_BY_ID, CATCHABLE, ELEMENT_COLOR, RESOURCE_NAME, RESOURCE_COLOR, type Resource } from '../data/species';
import type { Net, Listing, Opponent } from '../net/net';
import { ERR_TEXT } from '../net/net';

export interface GameApi {
  save: Save; net: Net;
  setMount(uid: string | null): void; setFighter(slot: number, uid: string | null): void;
  toSanct(uid: string): void; fromSanct(uid: string): void; release(uid: string): void; rename(uid: string, n: string): void;
  sanctPending(): Record<Resource, number>; collectSanct(): void; upgradeSanct(): void; upgradeIncub(): void;
  incubate(eggId: string): void; hatch(i: number): void; speedHatch(i: number): void;
  buy(item: string): void; sellRes(r: Resource): void;
  addBeast(b: Beast): void; removeBeast(uid: string): void; teamSnapshot(): Beast[];
  startDungeon(k: 'bamboo' | 'swamp' | 'volcano'): void; startDuel(o: Opponent | null): void;
  toast(m: string, k?: string): void; persist(): void; refresh(): void; close(): void;
  drawMap(c: HTMLCanvasElement): void; setMuted(m: boolean): void; muted: boolean; fpsCap: number; setFpsCap(n: number): void;
}
export const SHOP: { id: string; name: string; desc: string; price: number; icon: string }[] = [
  { id: 'phu', name: 'Bùa Thu Phục ×5', desc: 'Bùa cơ bản, tỉ lệ bắt ×1', price: 60, icon: ICON.talisman },
  { id: 'phuCao', name: 'Cao Cấp Phù', desc: 'Tỉ lệ bắt ×1.8', price: 90, icon: ICON.talisman },
  { id: 'phuThan', name: 'Thần Phù', desc: 'Tỉ lệ bắt ×3.5, tăng tiềm năng', price: 320, icon: ICON.talisman },
  { id: 'qua', name: 'Linh Quả ×3', desc: 'Hồi 50% máu cả đội (phím H)', price: 70, icon: ICON.fruit },
  { id: 'egg', name: 'Trứng Linh Thú', desc: 'Trứng ngẫu nhiên, ấp 3 phút', price: 260, icon: ICON.egg },
];
const EGG_EL: Record<string, string> = { any: 'Hỗn Nguyên', Mộc: 'Mộc', Phong: 'Phong', Độc: 'Độc', Thủy: 'Thủy', Hỏa: 'Hỏa', Lôi: 'Lôi', Kim: 'Kim', Thổ: 'Thổ', Quang: 'Quang' };

export class Panels {
  private readonly layer = h('div', 'layer');
  private win: HTMLElement | null = null;
  current = '';
  private quiet = false;
  constructor(parent: HTMLElement, private readonly g: GameApi) { parent.append(this.layer); this.layer.addEventListener('pointerdown', (e) => { if (e.target === this.layer) this.close(); }); }
  get isOpen(): boolean { return !!this.win; }
  close(): void { this.win?.remove(); this.win = null; this.current = ''; this.layer.classList.remove('on'); }
  private frame(title: string, icon: string, wide = false): HTMLElement {
    this.win?.remove();
    const w = h('div', 'win' + (wide ? ' wide' : ''));
    if (this.quiet) w.style.animation = 'none';
    const hd = h('div', 'whd', `<span class="wic">${icon}</span><span class="wt">${esc(title)}</span>`);
    hd.append(btn('✕', 'x', () => this.g.close()));
    const bd = h('div', 'wbd');
    w.append(hd, bd);
    this.layer.append(w); this.layer.classList.add('on');
    this.win = w;
    return bd;
  }
  refresh(): void { if (this.current) this.open(this.current, true); }
  open(k: string, keep = false): void {
    const scroll = keep ? this.win?.querySelector('.wbd')?.scrollTop ?? 0 : 0;
    this.current = k; this.quiet = keep;
    const map: Record<string, () => void> = {
      beasts: () => this.beasts(), sanctuary: () => this.sanctuary(), incubator: () => this.incubator(), shop: () => this.shop(), market: () => void this.market(),
      arena: () => void this.arena(), dex: () => this.dex(), map: () => this.map(), help: () => this.help(),
    };
    (map[k] ?? map.help)();
    const bd = this.win?.querySelector('.wbd');
    if (bd && scroll) bd.scrollTop = scroll;
  }

  /* ---------------- beast card ---------------- */
  private beastRow(b: Beast, actions: HTMLElement[]): HTMLElement {
    const sp = SPECIES_BY_ID[b.sp], s = stats(b), gr = grade(b);
    const r = h('div', 'brow' + (b.shiny ? ' shiny' : ''));
    const roles = [this.g.save.mount === b.uid ? '<em class="tag t-m">Thú cưỡi</em>' : '', this.g.save.fighters.includes(b.uid) ? '<em class="tag t-f">Thú chiến</em>' : '', this.g.save.sanct.includes(b.uid) ? '<em class="tag t-s">Linh Viên</em>' : ''].join('');
    r.innerHTML = `${portrait(b.sp, b.shiny, b.hue, 64)}<div class="binfo">
      <div class="bn"><b>${esc(beastName(b))}</b>${b.shiny ? '<em class="tag t-sh">Dị Sắc ✦</em>' : ''}${roles}</div>
      <div class="bm"><span class="el" style="--c:${ELEMENT_COLOR[sp.element]}">${elIcon(sp.element)}${sp.element}</span> Lv ${b.lvl} · <span class="gr" style="color:${gr.c}">Tư chất ${gr.g}</span> · Lực chiến <b>${fmt(power(b))}</b></div>
      <div class="bs"><span>Máu <b>${s.hp}</b></span><span>Công <b>${s.atk}</b></span><span>Thủ <b>${s.def}</b></span><span>Tốc <b>${s.spd.toFixed(1)}</b></span><span>Bạo <b>${Math.round(s.crit * 100)}%</b></span></div>
      <div class="bp">${NATURES[b.nature].name} · ${PASSIVES.find((p) => p.id === b.passive)?.name ?? ''} · ${sp.skill.name}${sp.mount ? ' · <i>Cưỡi được</i>' : ''}</div></div>`;
    const a = h('div', 'bact'); a.append(...actions); r.append(a);
    r.querySelector('.por')?.addEventListener('click', () => this.detail(b));
    return r;
  }
  detail(b: Beast): void {
    const sp = SPECIES_BY_ID[b.sp], s = stats(b);
    const bd = this.frame(beastName(b), ICON.beasts);
    const passive = PASSIVES.find((p) => p.id === b.passive)!;
    const ivBar = (k: keyof typeof b.iv, n: string) => `<div class="ivr"><span>${n}</span><div class="ivb"><i style="width:${(b.iv[k] / 31) * 100}%"></i></div><b>${b.iv[k]}</b></div>`;
    bd.innerHTML = `<div class="det"><div class="dpic">${portrait(b.sp, b.shiny, b.hue, 150)}</div><div>
      <p class="desc">${esc(sp.desc)}</p><p><b>Đặc tính loài:</b> ${esc(sp.trait)}</p>
      <p><b>Kỹ năng:</b> ${esc(sp.skill.name)} — ${esc(sp.skill.desc)} (hồi ${sp.skill.cd}s)</p>
      <p><b>Tính cách:</b> ${NATURES[b.nature].name} (+${NATURES[b.nature].up} / −${NATURES[b.nature].down}) · <b>Thiên phú:</b> ${passive.name} — ${passive.desc}</p>
      <p><b>Sản xuất:</b> <span style="color:${RESOURCE_COLOR[sp.produce]}">${RESOURCE_NAME[sp.produce]}</span>${sp.mount ? ` · <b>Cưỡi:</b> tốc ${sp.mount.speed}${sp.mount.terrain ? ' · vượt ' + ({ water: 'nước độc', lava: 'dung nham', fly: 'bay lượn' } as Record<string, string>)[sp.mount.terrain] : ''}` : ''}</p>
      <p>Lv ${b.lvl} · Kinh nghiệm ${b.xp}/${xpNeed(b.lvl)} · Máu ${s.hp} · Công ${s.atk} · Thủ ${s.def} · Tốc ${s.spd} · Bạo ${(s.crit * 100).toFixed(1)}%</p>
      <div class="ivs"><b>Tiềm năng cá thể</b>${ivBar('hp', 'Máu')}${ivBar('atk', 'Công')}${ivBar('def', 'Thủ')}${ivBar('spd', 'Tốc')}${ivBar('crit', 'Bạo')}</div></div></div>`;
    const row = h('div', 'brow-actions');
    row.append(btn('Đặt tên', '', () => { const n = prompt('Tên mới cho linh thú:', beastName(b)); if (n) { this.g.rename(b.uid, n.slice(0, 14)); this.detail(b); } }), btn('Quay lại', 'ghost', () => this.open('beasts')));
    bd.append(row);
  }
  beasts(): void {
    const s = this.g.save;
    const bd = this.frame(`Linh Thú (${s.beasts.length})`, ICON.beasts, true);
    bd.append(h('p', 'hint', 'Đội hình: 1 thú cưỡi (R) + 2 thú chiến (kỹ năng Q / E). Bấm ảnh để xem chi tiết tiềm năng.'));
    const sorted = [...s.beasts].sort((a, b) => Number(s.fighters.includes(b.uid)) - Number(s.fighters.includes(a.uid)) || Number(s.mount === b.uid) - Number(s.mount === a.uid) || power(b) - power(a));
    for (const b of sorted) {
      const sp = SPECIES_BY_ID[b.sp];
      const isF = s.fighters.indexOf(b.uid), inS = s.sanct.includes(b.uid);
      const acts: HTMLElement[] = [];
      if (sp.mount) acts.push(btn(s.mount === b.uid ? 'Bỏ cưỡi' : 'Cưỡi', s.mount === b.uid ? 'ghost' : '', () => this.g.setMount(s.mount === b.uid ? null : b.uid)));
      if (isF >= 0) acts.push(btn('Nghỉ', 'ghost', () => this.g.setFighter(isF, null)));
      else { acts.push(btn('Chiến Q', '', () => this.g.setFighter(0, b.uid))); acts.push(btn('Chiến E', '', () => this.g.setFighter(1, b.uid))); }
      acts.push(inS ? btn('Rời Viên', 'ghost', () => this.g.fromSanct(b.uid)) : btn('Vào Viên', '', () => this.g.toSanct(b.uid)));
      acts.push(btn('Phóng sinh', 'danger', () => { if (confirm(`Phóng sinh ${beastName(b)}? Nhận ${Math.round(value(b) * 0.15)} vàng.`)) this.g.release(b.uid); }, s.beasts.length <= 1));
      bd.append(this.beastRow(b, acts));
    }
  }
  sanctuary(): void {
    const s = this.g.save;
    const bd = this.frame('Linh Thú Viên', ICON.home, true);
    const pend = this.g.sanctPending();
    bd.append(h('p', 'hint', `Linh thú trong Viên tự sản xuất tài nguyên theo hệ (cấp và thiên phú Phú Quý tăng sản lượng). Ô: ${s.sanct.length}/${s.sanctSlots}.`));
    const pr = h('div', 'pend', (Object.keys(pend) as Resource[]).filter((k) => pend[k] >= 1).map((k) => `<span><i style="background:${RESOURCE_COLOR[k]}"></i>${RESOURCE_NAME[k]} +${Math.floor(pend[k])}</span>`).join('') || '<span>Chưa có sản phẩm</span>');
    bd.append(pr);
    const row = h('div', 'brow-actions');
    const cost = 400 * s.sanctSlots;
    row.append(btn('Thu hoạch', 'gold', () => this.g.collectSanct()), btn(`Mở rộng Viên (${fmt(cost)} vàng + ${s.sanctSlots * 4} Khoáng Thạch)`, '', () => this.g.upgradeSanct(), s.sanctSlots >= 8));
    bd.append(row);
    for (const uid of s.sanct) { const b = s.beasts.find((x) => x.uid === uid); if (b) bd.append(this.beastRow(b, [btn('Rời Viên', 'ghost', () => this.g.fromSanct(uid))])); }
    const idle = s.beasts.filter((b) => !s.sanct.includes(b.uid) && !s.fighters.includes(b.uid) && s.mount !== b.uid);
    if (idle.length && s.sanct.length < s.sanctSlots) { bd.append(h('h4', '', 'Linh thú đang rảnh')); for (const b of idle) bd.append(this.beastRow(b, [btn('Vào Viên', '', () => this.g.toSanct(b.uid))])); }
    bd.append(h('h4', '', 'Bán tài nguyên'));
    const sell = h('div', 'sellrow');
    for (const k of Object.keys(s.res) as Resource[]) sell.append(btn(`<i style="background:${RESOURCE_COLOR[k]}"></i>${RESOURCE_NAME[k]} ${fmt(s.res[k])} → bán`, 'small', () => this.g.sellRes(k), s.res[k] < 1));
    bd.append(sell);
  }
  incubator(): void {
    const s = this.g.save;
    const bd = this.frame('Lò Ấp Trứng', ICON.egg, true);
    bd.append(h('p', 'hint', `Trứng rơi từ linh thú hoang và trùm phụ bản. Trứng hệ nào nở ra linh thú hệ đó, trứng hiếm dễ ra dị sắc. Lò: ${s.incub.length}/${s.incubSlots}.`));
    const slots = h('div', 'incub');
    s.incub.forEach((it, i) => {
      const left = Math.max(0, it.start + it.dur - Date.now());
      const d = h('div', 'islot' + (left <= 0 ? ' ready' : ''), `<div class="egg t${it.egg.tier}">${ICON.egg}</div><div>${EGG_EL[it.egg.el]} · ${'★'.repeat(it.egg.tier)}</div><div class="itime" data-end="${it.start + it.dur}">${left <= 0 ? 'Đã nở!' : Math.ceil(left / 1000) + 's'}</div>`);
      d.append(left <= 0 ? btn('Mở trứng', 'gold', () => this.g.hatch(i)) : btn(`Thúc nở (${Math.ceil(left / 60000) * 2} Linh Thảo)`, 'small', () => this.g.speedHatch(i)));
      slots.append(d);
    });
    for (let i = s.incub.length; i < s.incubSlots; i++) slots.append(h('div', 'islot empty', 'Ô trống'));
    bd.append(slots);
    const row = h('div', 'brow-actions');
    row.append(btn(`Thêm lò (${fmt(600 * s.incubSlots)} vàng + ${s.incubSlots * 5} Hỏa Tinh)`, '', () => this.g.upgradeIncub(), s.incubSlots >= 4));
    bd.append(row, h('h4', '', `Trứng trong túi (${s.eggs.length})`));
    const eg = h('div', 'eggs');
    for (const e of s.eggs) { const d = h('div', 'eggc', `<div class="egg t${e.tier}">${ICON.egg}</div><span>${EGG_EL[e.el]} ${'★'.repeat(e.tier)}</span>`); d.append(btn('Ấp', 'small', () => this.g.incubate(e.id), s.incub.length >= s.incubSlots)); eg.append(d); }
    if (!s.eggs.length) eg.append(h('p', 'hint', 'Chưa có trứng. Đánh bại linh thú hoang hoặc mua ở Tiệm.'));
    bd.append(eg);
  }
  tickIncub(): void {
    if (this.current !== 'incubator' || !this.win) return;
    let done = false;
    this.win.querySelectorAll<HTMLElement>('.itime').forEach((e) => { const l = +e.dataset.end! - Date.now(); if (l <= 0 && !e.parentElement!.classList.contains('ready')) done = true; else if (l > 0) e.textContent = Math.ceil(l / 1000) + 's'; });
    if (done) this.refresh();
  }
  shop(): void {
    const s = this.g.save;
    const bd = this.frame('Tiệm Thương Nhân', ICON.market);
    bd.append(h('p', 'hint', `Vàng: ${fmt(s.gold)}. Bùa: ${s.items.phu} thường · ${s.items.phuCao} cao cấp · ${s.items.phuThan} thần phù.`));
    for (const it of SHOP) {
      const r = h('div', 'shoprow', `<span class="sic">${it.icon}</span><div><b>${it.name}</b><small>${it.desc}</small></div>`);
      r.append(btn(`${fmt(it.price)} ${ICON.gold}`, 'gold', () => this.g.buy(it.id), s.gold < it.price));
      bd.append(r);
    }
  }
  async market(tab: 'buy' | 'sell' = 'buy'): Promise<void> {
    const s = this.g.save;
    const bd = this.frame('Chợ Linh Thú · Giao dịch', ICON.market, true);
    const tabs = h('div', 'tabs');
    tabs.append(btn('Mua', tab === 'buy' ? 'on' : '', () => void this.market('buy')), btn('Bày bán / Gửi', tab === 'sell' ? 'on' : '', () => void this.market('sell')));
    bd.append(tabs);
    const box = h('div', '', '<p class="hint">Đang kết nối chợ…</p>'); bd.append(box);
    const r = await this.g.net.call<{ list: Listing[] }>('listings');
    if (this.current !== 'market') return;
    box.innerHTML = '';
    if (!r.ok) { box.innerHTML = `<p class="hint err">${ERR_TEXT[r.err ?? 'offline'] ?? r.err}</p>`; return; }
    if (tab === 'buy') {
      const list = r.list.filter((l) => l.seller !== s.id);
      box.append(h('p', 'hint', `Vàng: ${fmt(s.gold)}. ${list.length} linh thú đang được rao bán. Hàng gửi riêng cho bạn có dấu ✉.`));
      for (const l of list) box.append(this.beastRow(l.beast, [h('div', 'seller', `${l.to ? '✉ ' : ''}${esc(l.sellerName)}`), btn(`${fmt(l.price)} ${ICON.gold}`, 'gold', async () => {
        if (s.gold < l.price) { this.g.toast(ERR_TEXT.gold, 'bad'); return; }
        const res = await this.g.net.call<{ beast: Beast; price: number }>('buy', { lid: l.lid, gold: s.gold });
        if (!res.ok) { this.g.toast(ERR_TEXT[res.err ?? ''] ?? 'Lỗi', 'bad'); void this.market('buy'); return; }
        s.gold -= res.price; res.beast.uid = res.beast.uid + 'b' + Date.now().toString(36).slice(-3);
        this.g.addBeast(res.beast); this.g.toast(`Đã mua ${beastName(res.beast)}!`, 'good'); this.g.persist(); void this.market('buy');
      }, s.gold < l.price)]));
      if (!list.length) box.append(h('p', 'hint', 'Chợ đang vắng. Hãy là người đầu tiên bày bán!'));
    } else {
      const mine = r.list.filter((l) => l.seller === s.id);
      box.append(h('p', 'hint', 'Bày bán công khai hoặc nhập tên người chơi để gửi giao dịch riêng. Vàng sẽ về khi có người mua (kể cả khi bạn ngoại tuyến).'));
      if (mine.length) box.append(h('h4', '', 'Đang bày bán'));
      for (const l of mine) box.append(this.beastRow(l.beast, [h('div', 'seller', `${fmt(l.price)} vàng${l.to ? ' → ' + esc(l.to) : ''}`), btn('Gỡ', 'ghost', async () => {
        const res = await this.g.net.call<{ beast: Beast }>('cancel', { lid: l.lid });
        if (res.ok) { this.g.addBeast(res.beast); this.g.toast('Đã gỡ khỏi chợ'); this.g.persist(); }
        void this.market('sell');
      })]));
      box.append(h('h4', '', 'Chọn linh thú để bán'));
      const free = s.beasts.filter((b) => !s.fighters.includes(b.uid) && s.mount !== b.uid && !s.sanct.includes(b.uid));
      if (!free.length) box.append(h('p', 'hint', 'Linh thú phải đang rảnh (không ở đội hình, không ở Viên) mới bày bán được.'));
      for (const b of free) box.append(this.beastRow(b, [btn('Bày bán', 'gold', async () => {
        const p = prompt(`Giá bán ${beastName(b)} (gợi ý ${value(b)} vàng):`, String(value(b)));
        if (!p) return;
        const to = prompt('Gửi riêng cho người chơi (để trống = bán công khai):', '') ?? '';
        const res = await this.g.net.call('list', { beast: b, price: Math.max(1, Math.round(+p || value(b))), to: to.trim() });
        if (!res.ok) { this.g.toast(ERR_TEXT[res.err ?? ''] ?? 'Lỗi', 'bad'); return; }
        this.g.removeBeast(b.uid); this.g.toast('Đã bày bán ở chợ', 'good'); this.g.persist(); void this.market('sell');
      }, s.beasts.length <= 1)]));
    }
  }
  async arena(): Promise<void> {
    const s = this.g.save;
    const bd = this.frame('Đấu Trường Linh Thú', ICON.swords, true);
    bd.append(h('p', 'hint', `Hạng: <b>${s.rating}</b> · Thắng ${s.wins} · Thua ${s.losses}. Đội hình phòng thủ (thú cưỡi + 2 thú chiến) được lưu lên máy chủ để người khác thách đấu.`));
    const row = h('div', 'brow-actions');
    row.append(btn('Cập nhật đội phòng thủ', '', async () => { const r = await this.g.net.call('defense', { team: this.g.teamSnapshot(), lvl: s.lvl }); this.g.toast(r.ok ? 'Đã lưu đội phòng thủ' : ERR_TEXT[r.err ?? ''] ?? 'Lỗi', r.ok ? 'good' : 'bad'); }),
      btn('Đấu tập với Đạo Sĩ (AI)', 'ghost', () => this.g.startDuel(null)));
    bd.append(row);
    const box = h('div', '', '<p class="hint">Đang tìm đối thủ…</p>'); bd.append(box);
    void this.g.net.call('defense', { team: this.g.teamSnapshot(), lvl: s.lvl });
    const r = await this.g.net.call<{ list: Opponent[] }>('opponents');
    if (this.current !== 'arena') return;
    box.innerHTML = '';
    if (!r.ok) { box.innerHTML = `<p class="hint err">${ERR_TEXT[r.err ?? 'offline']}</p>`; return; }
    if (!r.list.length) box.append(h('p', 'hint', 'Chưa có người chơi nào khác đăng ký. Đấu tập với Đạo Sĩ trong lúc chờ!'));
    for (const o of r.list) {
      const d = h('div', 'opp', `<div class="on"><b>${esc(o.name)}</b><small>Lv ${o.lvl} · Hạng ${o.rating}</small></div><div class="ot">${o.team.map((b) => portrait(b.sp, b.shiny, b.hue, 44)).join('')}</div>`);
      d.append(btn('Thách đấu', 'gold', () => this.g.startDuel(o)));
      box.append(d);
    }
  }
  dex(): void {
    const s = this.g.save;
    const bd = this.frame(`Linh Thú Đồ Giám (${Object.values(s.dex).filter((d) => d.caught).length}/${CATCHABLE.length})`, ICON.dex, true);
    const grid = h('div', 'dexg');
    for (const sp of SPECIES) {
      const d = s.dex[sp.id];
      const known = !!d?.seen;
      const c = h('div', 'dexc' + (d?.caught ? ' got' : '') + (sp.boss ? ' boss' : ''));
      c.innerHTML = `${known ? portrait(sp.id, false, 0, 72) : '<span class="por unk">?</span>'}<b>${known ? sp.name : '???'}</b><small><span class="el" style="--c:${ELEMENT_COLOR[sp.element]}">${elIcon(sp.element)}${sp.element}</span> ${'★'.repeat(sp.rarity)}</small>${known ? `<p>${esc(sp.trait)}</p><p class="mini">${{ town: 'Thành', bamboo: 'Trúc Lâm Cốc', swamp: 'Độc Chiểu Trạch', volcano: 'Hỏa Diệm Sơn' }[sp.biome]}${sp.boss ? ' · Trùm phụ bản' : ''}</p>` : '<p class="mini">Chưa gặp</p>'}`;
      grid.append(c);
    }
    bd.append(grid);
  }
  map(): void {
    const bd = this.frame('Bản Đồ Linh Giới', ICON.map, true);
    const c = h('canvas', 'bigmap') as HTMLCanvasElement; c.width = c.height = 640;
    bd.append(c, h('p', 'hint', 'Vân Lâm Thành (an toàn) ở trung tâm. Trúc Lâm Cốc Lv1–10 · Độc Chiểu Trạch Lv8–18 · Hỏa Diệm Sơn Lv15–26. Cổng phụ bản ở rìa mỗi vùng.'));
    this.g.drawMap(c);
  }
  dungeonGate(k: 'bamboo' | 'swamp' | 'volcano'): void {
    const names = { bamboo: ['Trúc Lâm Bí Cảnh', 'Lv 6+', 'boss_truc'], swamp: ['Độc Chiểu Huyệt', 'Lv 14+', 'boss_dam'], volcano: ['Hỏa Diệm Thần Điện', 'Lv 22+', 'boss_lua'] }[k];
    const bd = this.frame(names[0], ICON.swords);
    const bs = SPECIES_BY_ID[names[2]];
    bd.innerHTML = `<div class="det"><div class="dpic">${portrait(bs.id, false, 0, 130)}</div><div><p>Khuyến nghị: <b>${names[1]}</b>. 3 đợt quái + trùm <b>${bs.name}</b>.</p><p class="desc">${esc(bs.desc)}</p><p>Phần thưởng: nhiều vàng, kinh nghiệm, tài nguyên, trứng hiếm ★★★ (dễ ra dị sắc).</p><p class="hint">Linh thú chiến bị kiệt sức sẽ không hồi trong phụ bản. Mang theo Linh Quả!</p></div></div>`;
    const row = h('div', 'brow-actions');
    row.append(btn('Tiến vào', 'gold', () => this.g.startDungeon(k)), btn('Để sau', 'ghost', () => this.g.close()));
    bd.append(row);
  }
  help(): void {
    const bd = this.frame('Hướng Dẫn · Cài Đặt', ICON.cog);
    bd.innerHTML = `<div class="help">
      <p><kbd>WASD</kbd>/<kbd>↑↓←→</kbd> di chuyển · <kbd>Space</kbd>/<kbd>J</kbd> phóng bùa tấn công · <kbd>Q</kbd> <kbd>E</kbd> tuyệt kỹ thú chiến</p>
      <p><kbd>F</kbd> nói chuyện / ném Bùa Thu Phục (khi linh thú hoang dưới 35% máu tỉ lệ cao hơn nhiều) · <kbd>R</kbd> cưỡi / xuống thú · <kbd>H</kbd> Linh Quả hồi máu đội</p>
      <p><kbd>B</kbd> Linh Thú · <kbd>N</kbd> Đồ Giám · <kbd>M</kbd> Bản đồ · <kbd>Esc</kbd> đóng cửa sổ · Cuộn chuột: thu phóng camera</p>
      <p><b>Vòng chơi:</b> săn và thu phục linh thú → đưa vào Linh Thú Viên để tự sản xuất tài nguyên → bán tài nguyên, mở rộng Viên và lò ấp → mang 1 thú cưỡi + 2 thú chiến càn quét phụ bản → giao dịch và đấu với người chơi khác ở Vân Lâm Thành.</p>
      <p><b>Ngũ hành:</b> Hỏa khắc Kim/Mộc/Độc · Thủy khắc Hỏa/Thổ · Mộc khắc Thổ/Thủy · Thổ khắc Thủy/Lôi/Hỏa · Lôi khắc Thủy/Phong · Phong khắc Độc/Mộc · Độc khắc Mộc/Thủy · Kim khắc Mộc/Quang · Quang khắc Độc/Lôi (×1.5).</p>
      <p><b>Thú cưỡi đặc biệt:</b> Thủy Mãng / Ngạc Thú lội nước độc, Hỏa Kỳ Lân / Nham Quy đi trên dung nham, Lôi Ưng bay qua mọi địa hình.</p></div>`;
    const row = h('div', 'brow-actions');
    row.append(btn(this.g.muted ? 'Bật âm thanh' : 'Tắt âm thanh', '', () => { this.g.setMuted(!this.g.muted); this.help(); }), btn(this.g.fpsCap > 30 ? 'Tiết kiệm pin (30 FPS)' : 'Mượt (60 FPS)', 'jade', () => { this.g.setFpsCap(this.g.fpsCap > 30 ? 30 : 60); this.help(); }), btn('Xoá dữ liệu & chơi lại', 'danger', () => { if (confirm('Xoá toàn bộ tiến trình?')) { localStorage.clear(); location.reload(); } }));
    bd.append(row);
  }
  eggName(e: Egg): string { return `Trứng ${EGG_EL[e.el]} ${'★'.repeat(e.tier)}`; }
}
