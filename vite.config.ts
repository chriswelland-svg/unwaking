import { defineConfig, type Plugin } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';

/** Dev-only endpoint: POST /__save?name=file.mp4 writes the body into ./trailer/ (used to save the rendered trailer). */
function saveEndpoint(): Plugin {
  return {
    name: 'unwaking-save',
    configureServer(server) {
      server.middlewares.use('/__save', (req, res) => {
        if (req.method !== 'POST') { res.statusCode = 405; res.end(); return; }
        const url = new URL(req.url ?? '', 'http://localhost');
        const name = basename(url.searchParams.get('name') || 'output.bin').replace(/[^\w.-]/g, '_');
        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => chunks.push(c));
        req.on('end', () => {
          const dir = resolve(process.cwd(), 'trailer');
          mkdirSync(dir, { recursive: true });
          const file = resolve(dir, name);
          writeFileSync(file, Buffer.concat(chunks));
          res.setHeader('content-type', 'text/plain');
          res.end(`trailer/${name}`);
        });
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [saveEndpoint()],
  server: { port: 5173, open: false },
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
});
