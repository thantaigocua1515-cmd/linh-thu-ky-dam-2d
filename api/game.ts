import { handle } from './_core.js';

interface Req { method?: string; body?: unknown }
interface Res { status(c: number): Res; json(b: unknown): void; setHeader(k: string, v: string): void }

export default async function handler(req: Req, res: Res): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.status(200).json(await handle({ a: 'ping' })); return; }
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body ?? {});
    res.status(200).json(await handle(body as Record<string, unknown>));
  } catch (e) {
    res.status(500).json({ ok: false, err: String((e as Error).message || e) });
  }
}
