export type Element = 'Kim' | 'Mộc' | 'Thủy' | 'Hỏa' | 'Thổ' | 'Lôi' | 'Phong' | 'Độc' | 'Quang';
export type Biome = 'town' | 'bamboo' | 'swamp' | 'volcano';
export type SkillKind = 'nova' | 'bolt' | 'heal' | 'dash' | 'rain' | 'shield' | 'chain';
export type Terrain = 'water' | 'lava' | 'fly' | null;
export type Resource = 'linhThao' | 'thuyChau' | 'hoaTinh' | 'khoangThach' | 'phongVu' | 'docDich' | 'quangTinh';

export interface Skill { name: string; kind: SkillKind; power: number; cd: number; radius: number; desc: string }
export interface Stats { hp: number; atk: number; def: number; spd: number; crit: number }
export interface Species {
  id: string; name: string; element: Element; biome: Biome; desc: string; trait: string;
  base: Stats; ranged: boolean; range: number; attackRate: number;
  skill: Skill; mount: { speed: number; terrain: Terrain } | null;
  produce: Resource; catchRate: number; rarity: 1 | 2 | 3 | 4 | 5; size: number; color: string; aggressive: boolean; boss?: boolean;
  fly?: boolean;
}

export const ELEMENT_COLOR: Record<Element, string> = {
  Kim: '#f5e6a8', Mộc: '#5ee07a', Thủy: '#4fb8ff', Hỏa: '#ff7a2e', Thổ: '#d0a060', Lôi: '#c78bff', Phong: '#8ff5d8', Độc: '#c45cff', Quang: '#fff3a0',
};

const STRONG: Record<Element, Element[]> = {
  Kim: ['Mộc', 'Quang'], Mộc: ['Thổ', 'Thủy'], Thủy: ['Hỏa', 'Thổ'], Hỏa: ['Kim', 'Mộc', 'Độc'], Thổ: ['Thủy', 'Lôi', 'Hỏa'],
  Lôi: ['Thủy', 'Phong'], Phong: ['Độc', 'Mộc'], Độc: ['Mộc', 'Thủy'], Quang: ['Độc', 'Lôi'],
};
export function elementMult(a: Element, d: Element): number {
  if (STRONG[a].includes(d)) return 1.5;
  if (STRONG[d].includes(a)) return 0.7;
  return 1;
}

export const RESOURCE_NAME: Record<Resource, string> = {
  linhThao: 'Linh Thảo', thuyChau: 'Thủy Châu', hoaTinh: 'Hỏa Tinh', khoangThach: 'Khoáng Thạch', phongVu: 'Phong Vũ', docDich: 'Độc Dịch', quangTinh: 'Quang Tinh',
};
export const RESOURCE_COLOR: Record<Resource, string> = {
  linhThao: '#6fe38a', thuyChau: '#5cc4ff', hoaTinh: '#ff8a3a', khoangThach: '#d8b27a', phongVu: '#9ff7de', docDich: '#c86bff', quangTinh: '#fff09a',
};

const S = (hp: number, atk: number, def: number, spd: number, crit: number): Stats => ({ hp, atk, def, spd, crit });

export const SPECIES: Species[] = [
  { id: 'linhho', name: 'Linh Hồ', element: 'Phong', biome: 'bamboo', desc: 'Hồ ly ba đuôi lam ngọc, sừng pha lê hút linh khí trời đất.', trait: 'Nhanh nhẹn, chí mạng cao', base: S(70, 21, 9, 8.2, 0.18), ranged: true, range: 7, attackRate: 1.1, skill: { name: 'Hồ Hỏa Tam Vĩ', kind: 'bolt', power: 2.4, cd: 6, radius: 1.2, desc: 'Ba quả cầu lửa xanh bay theo mục tiêu' }, mount: { speed: 1.55, terrain: null }, produce: 'phongVu', catchRate: 0.32, rarity: 4, size: 1.6, color: '#6fd8ff', aggressive: false },
  { id: 'truchung', name: 'Trúc Hùng', element: 'Mộc', biome: 'bamboo', desc: 'Gấu trúc khoác giáp ngọc bích, sức trâu, cõng cả gánh trúc chạy băng rừng.', trait: 'Máu trâu, phòng thủ dày', base: S(150, 15, 20, 5.2, 0.05), ranged: false, range: 1.8, attackRate: 0.8, skill: { name: 'Trúc Lâm Hộ Thể', kind: 'shield', power: 0.5, cd: 10, radius: 4, desc: 'Tạo khiên ngọc cho cả đội' }, mount: { speed: 1.3, terrain: null }, produce: 'linhThao', catchRate: 0.45, rarity: 2, size: 2.1, color: '#7be08a', aggressive: false },
  { id: 'loiung', name: 'Lôi Ưng', element: 'Lôi', biome: 'volcano', desc: 'Đại bàng sấm sét, mỗi cú vỗ cánh là một tia chớp tím.', trait: 'Bay lượn, sát thương bùng nổ', base: S(85, 25, 8, 7.4, 0.14), ranged: true, range: 8, attackRate: 0.9, skill: { name: 'Cửu Thiên Lôi', kind: 'chain', power: 2.0, cd: 7, radius: 6, desc: 'Sét lan qua nhiều mục tiêu' }, mount: { speed: 1.8, terrain: 'fly' }, produce: 'phongVu', catchRate: 0.22, rarity: 4, size: 2.0, color: '#c78bff', aggressive: true, fly: true },
  { id: 'thanhloc', name: 'Thanh Lộc', element: 'Mộc', biome: 'bamboo', desc: 'Hươu ngọc với gạc hoa anh đào phát sáng, nơi nó qua cỏ mọc xanh.', trait: 'Chữa lành đồng đội', base: S(95, 14, 12, 7.0, 0.06), ranged: true, range: 6.5, attackRate: 1.0, skill: { name: 'Xuân Hoa Hồi Sinh', kind: 'heal', power: 0.35, cd: 9, radius: 6, desc: 'Hồi máu cho người chơi và đồng đội' }, mount: { speed: 1.5, terrain: null }, produce: 'linhThao', catchRate: 0.35, rarity: 3, size: 1.9, color: '#9ff0c8', aggressive: false },
  { id: 'phongthu', name: 'Phong Thử', element: 'Phong', biome: 'bamboo', desc: 'Sóc bay nhỏ xíu cưỡi dải gió, tinh nghịch và cực nhanh.', trait: 'Tốc độ đánh cực nhanh', base: S(55, 13, 7, 9.5, 0.12), ranged: false, range: 1.6, attackRate: 2.1, skill: { name: 'Toàn Phong Trảm', kind: 'dash', power: 1.8, cd: 5, radius: 2.2, desc: 'Lao xuyên kẻ địch như cơn lốc' }, mount: null, produce: 'phongVu', catchRate: 0.6, rarity: 1, size: 1.0, color: '#a8ffd8', aggressive: false, fly: true },
  { id: 'docthiem', name: 'Độc Thiềm', element: 'Độc', biome: 'swamp', desc: 'Cóc độc ngậm đồng xu vàng, mụn độc phát quang trong đêm.', trait: 'Gây độc theo thời gian', base: S(100, 17, 13, 5.0, 0.08), ranged: true, range: 6, attackRate: 0.9, skill: { name: 'Vạn Độc Vũ', kind: 'rain', power: 1.6, cd: 8, radius: 4, desc: 'Mưa độc xuống một vùng' }, mount: null, produce: 'docDich', catchRate: 0.5, rarity: 2, size: 1.4, color: '#b6ff5c', aggressive: true },
  { id: 'thuymang', name: 'Thủy Mãng', element: 'Thủy', biome: 'swamp', desc: 'Long mãng vảy lam, vây làm từ nước chảy, bơi băng đầm lầy độc.', trait: 'Bơi trên nước độc', base: S(110, 19, 12, 6.6, 0.08), ranged: true, range: 7, attackRate: 1.0, skill: { name: 'Thủy Long Ba', kind: 'nova', power: 2.0, cd: 7, radius: 4.5, desc: 'Sóng nước quét quanh thân' }, mount: { speed: 1.45, terrain: 'water' }, produce: 'thuyChau', catchRate: 0.3, rarity: 3, size: 1.9, color: '#4fb8ff', aggressive: false },
  { id: 'linhdang', name: 'Linh Đăng', element: 'Quang', biome: 'swamp', desc: 'Hồn đèn lồng giấy lạc giữa đầm, ngọn lửa ma xanh biết cười.', trait: 'Phép thuật mạnh, thân yếu', base: S(60, 24, 6, 6.2, 0.1), ranged: true, range: 8.5, attackRate: 0.8, skill: { name: 'Quang Minh Chú', kind: 'bolt', power: 2.8, cd: 6, radius: 1.4, desc: 'Luồng sáng thiêu đốt tà vật' }, mount: null, produce: 'quangTinh', catchRate: 0.42, rarity: 2, size: 1.2, color: '#9fdcff', aggressive: false, fly: true },
  { id: 'docdiep', name: 'Độc Điệp', element: 'Độc', biome: 'swamp', desc: 'Bướm đêm khổng lồ rắc phấn độc lấp lánh như sao.', trait: 'Làm chậm kẻ địch', base: S(75, 18, 9, 7.6, 0.1), ranged: true, range: 7, attackRate: 1.2, skill: { name: 'Mê Hồn Phấn', kind: 'nova', power: 1.5, cd: 6, radius: 5, desc: 'Phấn độc làm chậm và gây sát thương' }, mount: null, produce: 'docDich', catchRate: 0.4, rarity: 3, size: 1.6, color: '#ff5cd6', aggressive: true, fly: true },
  { id: 'ngacthu', name: 'Ngạc Thú', element: 'Thủy', biome: 'swamp', desc: 'Cá sấu giáp đá rêu, trên lưng nở hoa sen, thong dong lội đầm.', trait: 'Phòng thủ cao, lội nước', base: S(140, 18, 19, 4.8, 0.05), ranged: false, range: 2.0, attackRate: 0.7, skill: { name: 'Sen Thạch Giáp', kind: 'shield', power: 0.6, cd: 11, radius: 4, desc: 'Giáp đá sen bảo vệ đồng đội' }, mount: { speed: 1.25, terrain: 'water' }, produce: 'thuyChau', catchRate: 0.38, rarity: 3, size: 2.2, color: '#7fbf8a', aggressive: false },
  { id: 'hoakylan', name: 'Hỏa Kỳ Lân', element: 'Hỏa', biome: 'volcano', desc: 'Thần thú kỳ lân vảy đỏ, bờm lửa vàng, móng giẫm lên dung nham.', trait: 'Thần thú, đi trên dung nham', base: S(120, 26, 15, 7.2, 0.12), ranged: false, range: 2.2, attackRate: 1.0, skill: { name: 'Kỳ Lân Liệt Diễm', kind: 'nova', power: 2.6, cd: 8, radius: 5, desc: 'Bùng nổ lửa thiêng quanh thân' }, mount: { speed: 1.65, terrain: 'lava' }, produce: 'hoaTinh', catchRate: 0.16, rarity: 5, size: 2.3, color: '#ff5a3a', aggressive: true },
  { id: 'nhamquy', name: 'Nham Quy', element: 'Thổ', biome: 'volcano', desc: 'Rùa đá núi lửa, mai có miệng núi lửa nhỏ phun khói.', trait: 'Thành trì di động', base: S(170, 14, 24, 3.8, 0.04), ranged: false, range: 1.9, attackRate: 0.6, skill: { name: 'Địa Chấn', kind: 'nova', power: 1.9, cd: 9, radius: 5.5, desc: 'Dậm đất gây chấn động' }, mount: { speed: 1.1, terrain: 'lava' }, produce: 'khoangThach', catchRate: 0.42, rarity: 2, size: 2.0, color: '#ff9a4a', aggressive: false },
  { id: 'viemlang', name: 'Viêm Lang', element: 'Hỏa', biome: 'volcano', desc: 'Sói lửa lông đen, bờm cháy rực, săn mồi theo bầy.', trait: 'Tấn công dồn dập', base: S(95, 23, 10, 8.4, 0.15), ranged: false, range: 1.8, attackRate: 1.5, skill: { name: 'Liệt Hỏa Trảo', kind: 'dash', power: 2.2, cd: 5, radius: 2.4, desc: 'Lao tới cào xé bằng vuốt lửa' }, mount: { speed: 1.6, terrain: null }, produce: 'hoaTinh', catchRate: 0.34, rarity: 3, size: 1.8, color: '#ff8a2e', aggressive: true },
  { id: 'hoatuoc', name: 'Hỏa Tước', element: 'Hỏa', biome: 'volcano', desc: 'Phượng hoàng con tròn vo bằng lông lửa, đuôi như than hồng.', trait: 'Bắn cầu lửa tầm xa', base: S(65, 20, 7, 7.8, 0.12), ranged: true, range: 8, attackRate: 1.3, skill: { name: 'Phượng Hỏa Vũ', kind: 'rain', power: 1.9, cd: 7, radius: 4, desc: 'Mưa lông vũ lửa' }, mount: null, produce: 'hoaTinh', catchRate: 0.5, rarity: 2, size: 1.2, color: '#ffb03a', aggressive: false, fly: true },
  { id: 'tinhthach', name: 'Tinh Thạch', element: 'Kim', biome: 'volcano', desc: 'Tê tê vảy thạch anh tím, cuộn tròn lăn như quả cầu pha lê.', trait: 'Phản đòn, giáp tinh thể', base: S(115, 18, 22, 5.6, 0.09), ranged: false, range: 1.8, attackRate: 0.9, skill: { name: 'Tinh Thể Lăn', kind: 'dash', power: 2.0, cd: 6, radius: 2.6, desc: 'Cuộn tròn lăn xuyên đội hình địch' }, mount: null, produce: 'quangTinh', catchRate: 0.3, rarity: 4, size: 1.6, color: '#c79bff', aggressive: false },
  { id: 'boss_truc', name: 'Trúc Long Vương', element: 'Mộc', biome: 'bamboo', desc: 'Long vương ngọc trúc canh giữ Trúc Lâm Bí Cảnh.', trait: 'Trùm', base: S(1400, 30, 22, 4.5, 0.1), ranged: true, range: 10, attackRate: 0.7, skill: { name: 'Vạn Trúc Xuyên Tâm', kind: 'rain', power: 2.2, cd: 5, radius: 5, desc: '' }, mount: null, produce: 'linhThao', catchRate: 0, rarity: 5, size: 5.5, color: '#5ee07a', aggressive: true, boss: true },
  { id: 'boss_dam', name: 'Tam Đầu Độc Xà', element: 'Độc', biome: 'swamp', desc: 'Mãng xà ba đầu chúa tể Độc Chiểu Huyệt.', trait: 'Trùm', base: S(1900, 34, 26, 4.2, 0.1), ranged: true, range: 10, attackRate: 0.8, skill: { name: 'Độc Vụ Thiên La', kind: 'nova', power: 2.2, cd: 5, radius: 6, desc: '' }, mount: null, produce: 'docDich', catchRate: 0, rarity: 5, size: 5.8, color: '#c45cff', aggressive: true, boss: true },
  { id: 'boss_lua', name: 'Viêm Đế Phượng', element: 'Hỏa', biome: 'volcano', desc: 'Phượng hoàng dung nham ngự trên Hỏa Diệm Sơn.', trait: 'Trùm', base: S(2600, 40, 30, 5.0, 0.12), ranged: true, range: 11, attackRate: 0.9, skill: { name: 'Thiên Hỏa Lạc', kind: 'rain', power: 2.4, cd: 4.5, radius: 5.5, desc: '' }, mount: null, produce: 'hoaTinh', catchRate: 0, rarity: 5, size: 6.2, color: '#ff6a2a', aggressive: true, boss: true, fly: true },
];
export const SPECIES_BY_ID: Record<string, Species> = Object.fromEntries(SPECIES.map((s) => [s.id, s]));
export const CATCHABLE = SPECIES.filter((s) => !s.boss);
