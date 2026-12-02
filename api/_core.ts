/* Shared backend for Linh Thú Kỳ Đàm: presence, beast market, direct trades, arena snapshots.
   Uses Upstash Redis REST when configured, otherwise an in-memory store (local dev). All keys prefixed ltkd:. */
type Json = Record<string, unknown>;
const URL_ = process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;
const P = 'ltkd2:';
const mem = { h: new Map<string, Map<string, string>>(), l: new Map<string, string[]>(), s: new Map<string, string>() };

async function redis(cmd: (string | number)[]): Promise<unknown> {
  if (!URL_ || !TOKEN) return memCmd(cmd.map(String));
  const r = await fetch(URL_, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
  const j = (await r.json()) as { result?: unknown; error?: string };
  if (j.error) throw new Error(j.error);
  return j.result;
}
function memCmd(c: string[]): unknown {
  const [op, k, ...a] = c;
  const h = () => { let m = mem.h.get(k); if (!m) mem.h.set(k, (m = new Map())); return m; };
  const l = () => { let m = mem.l.get(k); if (!m) mem.l.set(k, (m = [])); return m; };
  switch (op) {
    case 'HSET': h().set(a[0], a[1]); return 1;
    case 'HGET': return h().get(a[0]) ?? null;
    case 'HDEL': return h().delete(a[0]) ? 1 : 0;
    case 'HGETALL': return [...h().entries()].flat();
    case 'HLEN': return h().size;
    case 'LPUSH': l().unshift(a[0]); return l().length;
    case 'LRANGE': return l().slice(+a[0], +a[1] < 0 ? undefined : +a[1] + 1);
    case 'DEL': mem.l.delete(k); mem.h.delete(k); mem.s.delete(k); return 1;
    case 'LTRIM': mem.l.set(k, l().slice(+a[0], +a[1] + 1)); return 'OK';
    case 'GET': return mem.s.get(k) ?? null;
    case 'SET': if (a.includes('NX') && mem.s.has(k)) return null; mem.s.set(k, a[0]); return 'OK';
  }
  return null;
}
const pairs = (arr: unknown): [string, string][] => { const a = (arr as string[]) || []; const o: [string, string][] = []; for (let i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
const str = (v: unknown, n = 40): string => String(v ?? '').slice(0, n);
const num = (v: unknown, lo: number, hi: number): number => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0)));

async function auth(id: string, token: string, name: string): Promise<boolean> {
  if (!id || !token) return false;
  const k = P + 'tok:' + id;
  await redis(['SET', k, token, 'NX']);
  const t = await redis(['GET', k]);
  if (t !== token) return false;
  if (name) await redis(['HSET', P + 'names', id, name]);
  return true;
}
function sanitizeBeast(b: unknown): Json | null {
  if (!b || typeof b !== 'object') return null;
  const x = b as Json;
  const iv = (x.iv ?? {}) as Json;
  return {
    uid: str(x.uid, 24), sp: str(x.sp, 20), nick: x.nick ? str(x.nick, 16) : undefined, lvl: num(x.lvl, 1, 60), xp: 0,
    iv: { hp: num(iv.hp, 0, 31), atk: num(iv.atk, 0, 31), def: num(iv.def, 0, 31), spd: num(iv.spd, 0, 31), crit: num(iv.crit, 0, 31) },
    nature: num(x.nature, 0, 8), passive: str(x.passive, 8), shiny: !!x.shiny, hue: Number(x.hue) || 0, born: Number(x.born) || Date.now(),
  };
}

export async function handle(body: Json): Promise<Json> {
  const act = str(body.a, 20), id = str(body.id, 40), token = str(body.token, 80), name = str(body.name, 16);
  const now = Date.now();
  if (act === 'ping') return { ok: true, store: URL_ ? 'redis' : 'memory' };
  if (!(await auth(id, token, name))) return { ok: false, err: 'auth' };
  switch (act) {
    case 'presence': {
      const me = { id, name, x: Number(body.x) || 0, z: Number(body.z) || 0, hero: str(body.hero, 10), pet: str(body.pet, 20), shiny: !!body.shiny, lvl: num(body.lvl, 1, 99), t: now };
      await redis(['HSET', P + 'pres', id, JSON.stringify(me)]);
      const all = pairs(await redis(['HGETALL', P + 'pres']));
      const out: Json[] = [];
      for (const [k, v] of all) {
        const p = JSON.parse(v) as Json;
        if (now - (p.t as number) > 30000) { await redis(['HDEL', P + 'pres', k]); continue; }
        if (k !== id && now - (p.t as number) < 8000) out.push(p);
      }
      const inbox = (await redis(['LRANGE', P + 'inbox:' + id, 0, 49])) as string[] | null;
      if (inbox && inbox.length) await redis(['DEL', P + 'inbox:' + id]);
      return { ok: true, players: out.slice(0, 30), inbox: (inbox ?? []).map((s) => JSON.parse(s)) };
    }
    case 'listings': {
      const all = pairs(await redis(['HGETALL', P + 'market'])).map(([, v]) => JSON.parse(v) as Json);
      return { ok: true, list: all.filter((l) => !l.to || l.to === name || l.seller === id).sort((a, b) => (b.t as number) - (a.t as number)).slice(0, 80) };
    }
    case 'list': {
      const beast = sanitizeBeast(body.beast);
      if (!beast) return { ok: false, err: 'beast' };
      const n = (await redis(['HLEN', P + 'market'])) as number;
      if (n > 400) return { ok: false, err: 'full' };
      const lid = now.toString(36) + Math.random().toString(36).slice(2, 7);
      const l = { lid, seller: id, sellerName: name, price: num(body.price, 1, 9999999), beast, to: body.to ? str(body.to, 16) : '', t: now };
      await redis(['HSET', P + 'market', lid, JSON.stringify(l)]);
      return { ok: true, listing: l };
    }
    case 'cancel': {
      const lid = str(body.lid, 30);
      const v = (await redis(['HGET', P + 'market', lid])) as string | null;
      if (!v) return { ok: false, err: 'gone' };
      const l = JSON.parse(v) as Json;
      if (l.seller !== id) return { ok: false, err: 'owner' };
      const del = await redis(['HDEL', P + 'market', lid]);
      return del ? { ok: true, beast: l.beast } : { ok: false, err: 'gone' };
    }
    case 'buy': {
      const lid = str(body.lid, 30);
      const v = (await redis(['HGET', P + 'market', lid])) as string | null;
      if (!v) return { ok: false, err: 'gone' };
      const l = JSON.parse(v) as Json;
      if (l.seller === id) return { ok: false, err: 'self' };
      if (l.to && l.to !== name) return { ok: false, err: 'private' };
      if (num(body.gold, 0, 1e9) < (l.price as number)) return { ok: false, err: 'gold' };
      const del = await redis(['HDEL', P + 'market', lid]);
      if (!del) return { ok: false, err: 'gone' };
      await redis(['LPUSH', P + 'inbox:' + l.seller, JSON.stringify({ kind: 'sold', gold: l.price, buyer: name, sp: (l.beast as Json).sp, t: now })]);
      await redis(['LTRIM', P + 'inbox:' + l.seller, 0, 99]);
      return { ok: true, beast: l.beast, price: l.price };
    }
    case 'defense': {
      const team = (Array.isArray(body.team) ? body.team : []).slice(0, 3).map(sanitizeBeast).filter(Boolean);
      if (!team.length) return { ok: false, err: 'team' };
      const prev = (await redis(['HGET', P + 'arena', id])) as string | null;
      const rating = prev ? (JSON.parse(prev) as Json).rating : 1000;
      await redis(['HSET', P + 'arena', id, JSON.stringify({ id, name, team, rating, lvl: num(body.lvl, 1, 99), t: now })]);
      return { ok: true };
    }
    case 'opponents': {
      const all = pairs(await redis(['HGETALL', P + 'arena'])).map(([, v]) => JSON.parse(v) as Json).filter((o) => o.id !== id);
      all.sort((a, b) => (b.rating as number) - (a.rating as number));
      return { ok: true, list: all.slice(0, 30) };
    }
    case 'result': {
      const opp = str(body.opp, 40), win = !!body.win;
      const [mv, ov] = (await Promise.all([redis(['HGET', P + 'arena', id]), redis(['HGET', P + 'arena', opp])])) as (string | null)[];
      if (!ov) return { ok: false, err: 'opp' };
      const o = JSON.parse(ov) as Json; const m = mv ? (JSON.parse(mv) as Json) : null;
      const ra = (m?.rating as number) ?? 1000, rb = o.rating as number;
      const ea = 1 / (1 + 10 ** ((rb - ra) / 400));
      const d = Math.round(32 * ((win ? 1 : 0) - ea));
      if (m) { m.rating = ra + d; await redis(['HSET', P + 'arena', id, JSON.stringify(m)]); }
      o.rating = rb - d; await redis(['HSET', P + 'arena', opp, JSON.stringify(o)]);
      await redis(['LPUSH', P + 'inbox:' + opp, JSON.stringify({ kind: 'duel', win: !win, by: name, d: -d, t: now })]);
      return { ok: true, delta: d, rating: ra + d };
    }
  }
  return { ok: false, err: 'action' };
}
