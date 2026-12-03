import { Readable } from 'node:stream';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig({
  base: './',
  plugins: [{
    name: 'ranking-local',
    apply: 'serve',
    async configureServer(server) {
      const { mode, envDir } = server.config;
      const { DATABASE_URL } = loadEnv(mode, envDir, 'DATABASE_URL');
      const { handleRanking } = await import('./api/ranking.ts');

      server.middlewares.use((incoming, outgoing, next) => {
        if (incoming.url?.split('?')[0] !== '/api/ranking') return next();

        const headers = new Headers();
        for (const [name, value] of Object.entries(incoming.headers)) {
          if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(', ') : value);
        }
        const init: RequestInit & { duplex?: 'half' } = { method: incoming.method, headers };
        if (incoming.method === 'POST') {
          init.body = Readable.toWeb(incoming) as ReadableStream<Uint8Array>;
          init.duplex = 'half';
        }

        const request = new Request(new URL(incoming.url, 'http://localhost'), init);
        void handleRanking(request, DATABASE_URL, true).then(async response => {
          const body = Buffer.from(await response.arrayBuffer());
          outgoing.writeHead(response.status, Object.fromEntries(response.headers));
          outgoing.end(body);
        }).catch(next);
      });
    },
  }],
});
