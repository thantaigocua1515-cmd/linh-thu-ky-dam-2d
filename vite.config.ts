import { defineConfig, type Plugin } from 'vite';

function devApi(): Plugin {
  return {
    name: 'ltkd-dev-api',
    configureServer(server) {
      server.middlewares.use('/api/game', async (req, res) => {
        const chunks: Buffer[] = [];
        for await (const c of req) chunks.push(c as Buffer);
        const mod = (await server.ssrLoadModule('/api/_core.ts')) as { handle: (b: Record<string, unknown>) => Promise<unknown> };
        let body: Record<string, unknown> = { a: 'ping' };
        try { if (chunks.length) body = JSON.parse(Buffer.concat(chunks).toString()); } catch { /* ping */ }
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(await mod.handle(body)));
      });
    },
  };
}

export default defineConfig({
  plugins: [devApi()],
  server: { host: '127.0.0.1', port: 5188, strictPort: true },
  preview: { host: '127.0.0.1', port: 4188, strictPort: true },
  build: { sourcemap: false, chunkSizeWarningLimit: 1400 },
});
