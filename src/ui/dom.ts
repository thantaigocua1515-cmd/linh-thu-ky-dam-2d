export function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = '', attrs: Record<string, string> = {}): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  return e;
}
export function btn(label: string, cls: string, fn: () => void, disabled = false): HTMLButtonElement {
  const b = h('button', 'btn ' + cls, label);
  b.type = 'button';
  b.disabled = disabled;
  b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
  return b;
}
export const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
export const fmt = (n: number): string => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'K' : String(Math.floor(n)));
export function portrait(sp: string, shiny = false, hue = 0, size = 56): string {
  const f = shiny ? `filter:hue-rotate(${Math.round((hue + 0.5) * 360)}deg) saturate(1.3) drop-shadow(0 0 6px #fff)` : '';
  return `<span class="por${shiny ? ' shiny' : ''}" style="width:${size}px;height:${size}px"><img src="${import.meta.env.BASE_URL}assets/thumbs/${sp}.png" alt="" style="${f}" onerror="this.style.visibility='hidden'"></span>`;
}
