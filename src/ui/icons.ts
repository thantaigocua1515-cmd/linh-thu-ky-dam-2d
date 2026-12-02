/* Painted UI icons generated with Meowa (art/meowa/ui/icons1), cut by art/tools/extract_ui.py. */
const UI = import.meta.env.BASE_URL + 'ui/';
const g = (k: string) => `<img class="ico" src="${UI}${k}.webp" alt="" draggable="false">`;
export const ICON = {
  gold: g('gold'),
  talisman: g('talisman'),
  fruit: g('fruit'),
  egg: g('egg'),
  beasts: g('beasts'),
  map: g('map'),
  dex: g('dex'),
  cog: g('cog'),
  sword: g('sword'),
  mount: g('mount'),
  home: g('home'),
  swords: g('swords'),
  market: g('market'),
  heal: g('heal'),
  capture: g('capture'),
};
const EL_FILE: Record<string, string> = { Kim: 'kim', 'Mộc': 'moc', 'Thủy': 'thuy', 'Hỏa': 'hoa', 'Thổ': 'tho', 'Lôi': 'loi', Phong: 'phong', 'Độc': 'doc', Quang: 'quang' };
export const elIcon = (el: string): string => g('el_' + (EL_FILE[el] ?? 'kim'));
