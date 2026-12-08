import { Readable } from 'node:stream';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig({
  base: './',
  plugins: [{
    name: 'game-api-local',
    apply: 'serve',
    async configureServer(server) {
      const { mode, envDir } = server.config;
      const { DATABASE_URL, FEEDBACK_ADMIN_TOKEN } = loadEnv(mode, envDir, ['DATABASE_URL', 'FEEDBACK_ADMIN_TOKEN']);
      const [{ handleRanking }, { handleFeedback }, { handleFeedbackInbox }] = await Promise.all([
        import('./api/ranking.ts'), import('./api/feedback.ts'), import('./api/feedback-inbox.ts'),
      ]);
      const routes = new Map([
        ['/api/ranking', (request: Request) => handleRanking(request, DATABASE_URL, true)],
        ['/api/feedback', (request: Request) => handleFeedback(request, DATABASE_URL)],
        ['/api/feedback-inbox', (request: Request) => handleFeedbackInbox(request, DATABASE_URL, FEEDBACK_ADMIN_TOKEN)],
      ]);

      server.middlewares.use((incoming, outgoing, next) => {
        const url = new URL(incoming.url ?? '/', 'http://localhost');
        const handle = routes.get(url.pathname);
        if (!handle) return next();

        const headers = new Headers();
        for (const [name, value] of Object.entries(incoming.headers)) {
          if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(', ') : value);
        }
        const init: RequestInit & { duplex?: 'half' } = { method: incoming.method, headers };
        if (incoming.method === 'POST') {
          init.body = Readable.toWeb(incoming) as ReadableStream<Uint8Array>;
          init.duplex = 'half';
        }

        const request = new Request(url, init);
        void handle(request).then(async response => {
          const body = Buffer.from(await response.arrayBuffer());
          outgoing.writeHead(response.status, Object.fromEntries(response.headers));
          outgoing.end(body);
        }).catch(next);
      });
    },
  }],
});
