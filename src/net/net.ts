import type { Save } from '../state/save';
import type { Beast } from '../data/beast';

export interface Presence { id: string; name: string; x: number; z: number; hero: string; pet: string; shiny: boolean; lvl: number; t: number }
export interface Listing { lid: string; seller: string; sellerName: string; price: number; beast: Beast; to: string; t: number }
export interface Opponent { id: string; name: string; team: Beast[]; rating: number; lvl: number; t: number }
export interface InboxMsg { kind: 'sold' | 'duel'; gold?: number; buyer?: string; sp?: string; win?: boolean; by?: string; d?: number; t: number }

export class Net {
  online = false;
  constructor(private readonly save: () => Save) {}
  async call<T = Record<string, unknown>>(a: string, extra: Record<string, unknown> = {}): Promise<T & { ok: boolean; err?: string }> {
    const s = this.save();
    try {
      const r = await fetch('/api/game', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ a, id: s.id, token: s.token, name: s.name, ...extra }) });
      const j = (await r.json()) as T & { ok: boolean; err?: string };
      this.online = true;
      return j;
    } catch {
      this.online = false;
      return { ok: false, err: 'offline' } as T & { ok: boolean; err?: string };
    }
  }
}
export const ERR_TEXT: Record<string, string> = {
  offline: 'Mất kết nối máy chủ', gone: 'Linh thú này đã được bán hoặc gỡ', gold: 'Không đủ vàng', self: 'Không thể mua của chính mình',
  private: 'Giao dịch này dành cho người khác', auth: 'Lỗi định danh', full: 'Chợ đã đầy', owner: 'Không phải của bạn', team: 'Đội hình trống', opp: 'Đối thủ không còn',
};
