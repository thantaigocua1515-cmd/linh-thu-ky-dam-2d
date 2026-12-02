import './styles.css';
if (navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches) document.body.classList.add('touchdev');
import { Game } from './game/Game';
import { loadAssets } from './render/assets';
import { TILE_IMAGES } from './render/Renderer';
import { loadSave, newSave, writeSave, type Save } from './state/save';
import { h, esc } from './ui/dom';

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas')!;
const ui = document.querySelector<HTMLElement>('#ui')!;
const BASE = import.meta.env.BASE_URL;

const title = h('div', 'title');
title.innerHTML = `<div class="tbg"></div><div class="tcard">
  <div class="logo"><small>Pixel 2D · Săn bắt · Cưỡi thú · Đấu linh thú</small><h1>Linh Thú Kỳ Đàm</h1><div class="sub">靈獸奇譚</div></div>
  <div class="tparade">${['linhho', 'hoakylan', 'thuymang', 'loiung', 'thanhloc', 'docdiep'].map((s, i) => `<img src="${BASE}assets/thumbs/${s}.png" style="--i:${i}" alt="">`).join('')}</div>
  <div class="tbody"><div class="load"><div class="lbar"><i></i></div><span>Đang triệu hồi linh khí…</span></div></div>
</div>`;
ui.append(title);
const body = title.querySelector('.tbody') as HTMLElement;
const bar = title.querySelector('.lbar i') as HTMLElement;

async function preload(): Promise<void> {
  await loadAssets((f) => { bar.style.width = (f * 100).toFixed(0) + '%'; }, TILE_IMAGES);
}

function start(save: Save): void {
  title.classList.add('out');
  setTimeout(() => title.remove(), 900);
  const g = new Game(canvas, save, ui);
  g.start();
}

function menu(): void {
  const ex = loadSave();
  body.innerHTML = '';
  if (ex) {
    const c = h('button', 'btn big gold', `Tiếp tục hành trình<small>${esc(ex.name)} · Lv ${ex.lvl} · ${ex.beasts.length} linh thú</small>`);
    c.onclick = () => start(ex);
    body.append(c);
  }
  const form = h('div', 'newg');
  let hero: Save['hero'] = 'hero_nu';
  form.innerHTML = `<div class="pick">${(['hero_nu', 'hero_nam'] as const).map((k) => `<button type="button" class="hpick${k === hero ? ' on' : ''}" data-k="${k}"><img src="${BASE}assets/thumbs/${k}.png" alt=""><span>${k === 'hero_nu' ? 'Nữ Ngự Thú Sư' : 'Nam Ngự Thú Sư'}</span></button>`).join('')}</div>
    <label class="nm">Danh hiệu<input maxlength="16" placeholder="Nhập tên của bạn" value="${ex ? '' : 'Lữ Khách'}"></label>`;
  const go = h('button', 'btn big' + (ex ? '' : ' gold'), ex ? 'Hành trình mới' : 'Bắt đầu hành trình');
  form.append(go);
  body.append(form);
  form.querySelectorAll<HTMLButtonElement>('.hpick').forEach((b) => b.addEventListener('click', () => { hero = b.dataset.k as Save['hero']; form.querySelectorAll('.hpick').forEach((x) => x.classList.toggle('on', x === b)); }));
  const inp = form.querySelector('input')!;
  go.onclick = () => {
    if (ex && !confirm('Bắt đầu lại sẽ xoá dữ liệu cũ trên máy này. Tiếp tục?')) return;
    const s = newSave(inp.value.trim() || 'Lữ Khách', hero); writeSave(s); start(s);
  };
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go.click(); });
}

void preload().then(() => {
  const q = new URLSearchParams(location.search);
  if (q.has('autostart')) { const s = loadSave() ?? newSave('Thử Nghiệm', (q.get('hero') as Save['hero']) || 'hero_nu'); writeSave(s); start(s); return; }
  menu();
});
