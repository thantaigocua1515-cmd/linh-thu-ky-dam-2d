/** Loads PixelLab sprite sheets (packed by pl2d-work/pack.py) and static prop/tile/VFX images. */
export interface KindInfo { row: number; n: number; have?: string[] }
export interface CharInfo { s: number; foot: number; top: number; k: Record<string, KindInfo>; feet?: number[]; img?: HTMLImageElement }
const BASE = import.meta.env.BASE_URL + 'assets/';
const chars: Record<string, CharInfo> = {};
const images = new Map<string, HTMLImageElement>();
export const charInfo = (name: string): CharInfo | undefined => chars[name];
export const image = (path: string): HTMLImageElement | undefined => {
  let im = images.get(path);
  if (!im) { im = new Image(); im.decoding = 'async'; im.src = BASE + path; images.set(path, im); }
  return im.complete && im.naturalWidth ? im : undefined;
};
function load(src: string): Promise<HTMLImageElement> {
  return new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(im); im.src = src; });
}
export async function loadAssets(onProgress?: (f: number) => void, extra: string[] = []): Promise<void> {
  const pre = Promise.all(extra.map(async (p) => { const im = await load(BASE + p); images.set(p, im); }));
  const man = (await fetch(BASE + 'chars/manifest.json').then((r) => r.json()).catch(() => ({}))) as Record<string, CharInfo>;
  const names = Object.keys(man);
  let done = 0;
  await Promise.all(names.map(async (n) => {
    const im = await load(BASE + 'chars/' + n + '.png');
    chars[n] = { ...man[n], img: im };
    onProgress?.(++done / Math.max(1, names.length));
  }));
  await pre;
}
