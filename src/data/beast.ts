import { SPECIES_BY_ID, type Species, type Stats } from './species';

export interface Nature { name: string; up: keyof Stats; down: keyof Stats }
export const NATURES: Nature[] = [
  { name: 'Dũng Mãnh', up: 'atk', down: 'def' }, { name: 'Kiên Định', up: 'def', down: 'spd' }, { name: 'Lanh Lợi', up: 'spd', down: 'hp' },
  { name: 'Hiền Hòa', up: 'hp', down: 'atk' }, { name: 'Tinh Ranh', up: 'crit', down: 'def' }, { name: 'Hung Bạo', up: 'atk', down: 'hp' },
  { name: 'Trầm Tĩnh', up: 'def', down: 'crit' }, { name: 'Phiêu Dật', up: 'spd', down: 'atk' }, { name: 'Bền Bỉ', up: 'hp', down: 'spd' },
];
export const PASSIVES = [
  { id: 'hut', name: 'Hút Huyết', desc: 'Hồi 8% sát thương gây ra' }, { id: 'giap', name: 'Thiết Bì', desc: 'Giảm 10% sát thương nhận' },
  { id: 'cuong', name: 'Cuồng Nộ', desc: '+20% công khi dưới nửa máu' }, { id: 'toc', name: 'Thần Tốc', desc: '+12% tốc đánh' },
  { id: 'phu', name: 'Phú Quý', desc: '+25% sản lượng ở Linh Thú Viên' }, { id: 'menh', name: 'Thiên Mệnh', desc: '+6% chí mạng' },
  { id: 'hoi', name: 'Tái Sinh', desc: 'Tự hồi 1% máu mỗi giây' }, { id: 'xuyen', name: 'Xuyên Giáp', desc: 'Bỏ qua 20% phòng thủ' },
];

export interface Beast {
  uid: string; sp: string; nick?: string; lvl: number; xp: number;
  iv: Stats; nature: number; passive: string; shiny: boolean; hue: number; born: number; owner?: string;
}

export function makeBeast(sp: string, lvl: number, rnd: () => number, bonus = 0): Beast {
  const iv = (): number => Math.min(31, Math.floor(rnd() * 32 + bonus * rnd() * 10));
  return {
    uid: Math.floor(rnd() * 2 ** 32).toString(36) + Date.now().toString(36).slice(-5),
    sp, lvl, xp: 0, iv: { hp: iv(), atk: iv(), def: iv(), spd: iv(), crit: iv() },
    nature: Math.floor(rnd() * NATURES.length), passive: PASSIVES[Math.floor(rnd() * PASSIVES.length)].id,
    shiny: rnd() < 1 / 40 + bonus * 0.02, hue: rnd() * 0.6 - 0.3, born: Date.now(),
  };
}

export function stats(b: Beast): Stats {
  const sp: Species = SPECIES_BY_ID[b.sp];
  const n = NATURES[b.nature];
  const g = 1 + (b.lvl - 1) * 0.085;
  const sh = b.shiny ? 1.1 : 1;
  const out = {} as Stats;
  (Object.keys(sp.base) as (keyof Stats)[]).forEach((k) => {
    let v = sp.base[k] * (1 + b.iv[k] / 62);
    if (k !== 'spd' && k !== 'crit') v *= g * sh;
    else if (k === 'spd') v *= 1 + (b.lvl - 1) * 0.006;
    else v += b.lvl * 0.002;
    if (n.up === k) v *= 1.1;
    if (n.down === k) v *= 0.9;
    out[k] = k === 'crit' || k === 'spd' ? +v.toFixed(3) : Math.round(v);
  });
  if (b.passive === 'menh') out.crit += 0.06;
  return out;
}
export const ivTotal = (b: Beast): number => Object.values(b.iv).reduce((a, c) => a + c, 0);
export function grade(b: Beast): { g: string; c: string } {
  const t = ivTotal(b) / 155;
  if (t > 0.86) return { g: 'SS', c: '#ff6ad5' };
  if (t > 0.74) return { g: 'S', c: '#ffcf4a' };
  if (t > 0.58) return { g: 'A', c: '#b07bff' };
  if (t > 0.42) return { g: 'B', c: '#4fb8ff' };
  if (t > 0.26) return { g: 'C', c: '#6fe38a' };
  return { g: 'D', c: '#b8b8b8' };
}
export const power = (b: Beast): number => {
  const s = stats(b);
  return Math.round(s.hp * 0.6 + s.atk * 4 + s.def * 3 + s.spd * 12 + s.crit * 300);
};
export const xpNeed = (lvl: number): number => Math.round(30 * Math.pow(lvl, 1.55));
export const beastName = (b: Beast): string => b.nick || SPECIES_BY_ID[b.sp].name;
export const value = (b: Beast): number => Math.round(power(b) * (b.shiny ? 4 : 1) * (1 + SPECIES_BY_ID[b.sp].rarity * 0.35) * 0.6);
