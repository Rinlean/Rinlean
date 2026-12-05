import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const statsSourcePath = path.resolve(__dirname, '../assets/stats.json');

/**
 * Serves ../assets/stats.json at /stats.json in dev and preview servers,
 * and copies it into dist/stats.json during production builds.
 */
function serveAndBundleStatsPlugin() {
  const attachMiddleware = (server) => {
    server.middlewares.use((req, res, next) => {
      const reqPath = (req.url || '').split('?')[0];
      if (req.method === 'GET' && reqPath === '/stats.json') {
        try {
          const json = fs.readFileSync(statsSourcePath, 'utf-8');
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(json);
          return;
        } catch (err) {
          res.statusCode = 404;
          res.end(JSON.stringify({ error: 'stats.json not found', detail: String(err) }));
          return;
        }
      }
      next();
    });
  };

  return {
    name: 'grimoire-meadow-stats-json',
    configureServer(server) {
      attachMiddleware(server);
    },
    configurePreviewServer(server) {
      attachMiddleware(server);
    },
    generateBundle() {
      const json = fs.readFileSync(statsSourcePath, 'utf-8');
      this.emitFile({
        type: 'asset',
        fileName: 'stats.json',
        source: json,
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [serveAndBundleStatsPlugin()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
