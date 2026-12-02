import type { Beast } from '../data/beast';
import { makeBeast } from '../data/beast';
import { SPECIES_BY_ID, type Element, type Resource } from '../data/species';

export interface Egg { id: string; el: Element | 'any'; tier: 1 | 2 | 3 }
export interface Incub { egg: Egg; start: number; dur: number }
export interface Save {
  v: 1; name: string; hero: 'hero_nam' | 'hero_nu'; id: string; token: string;
  gold: number; lvl: number; xp: number;
  res: Record<Resource, number>;
  items: { phu: number; phuCao: number; phuThan: number; qua: number };
  eggs: Egg[]; beasts: Beast[]; mount: string | null; fighters: string[];
  sanct: string[]; sanctSlots: number; sanctTick: number; incub: Incub[]; incubSlots: number;
  dex: Record<string, { seen: number; caught: number }>; clears: Record<string, number>; rating: number; wins: number; losses: number;
  tutorial: number; created: number;
}
const KEY = 'ltkd2-save-v1';
const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export function newSave(name: string, hero: Save['hero']): Save {
  const r = Math.random;
  const starter = makeBeast('linhho', 3, r, 0.6);
  const mount = makeBeast('thanhloc', 3, r, 0.3);
  return {
    v: 1, name, hero, id: rid(), token: rid() + rid(), gold: 300, lvl: 1, xp: 0,
    res: { linhThao: 5, thuyChau: 0, hoaTinh: 0, khoangThach: 0, phongVu: 0, docDich: 0, quangTinh: 0 },
    items: { phu: 8, phuCao: 1, phuThan: 0, qua: 3 }, eggs: [{ id: rid(), el: 'any', tier: 1 }],
    beasts: [starter, mount], mount: mount.uid, fighters: [starter.uid], sanct: [], sanctSlots: 3, sanctTick: Date.now(), incub: [], incubSlots: 1,
    dex: { linhho: { seen: 1, caught: 1 }, thanhloc: { seen: 1, caught: 1 } }, clears: {}, rating: 1000, wins: 0, losses: 0, tutorial: 0, created: Date.now(),
  };
}
export function loadSave(): Save | null {
  try {
    const raw = localStorage.getItem(KEY); if (!raw) return null;
    const s = JSON.parse(raw) as Save;
    const m = s.beasts.find((b) => b.uid === s.mount);
    if (s.mount && (!m || !SPECIES_BY_ID[m.sp]?.mount)) s.mount = null;
    return s;
  } catch { return null; }
}
export function writeSave(s: Save): void { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full or blocked */ } }
export const eggId = rid;
