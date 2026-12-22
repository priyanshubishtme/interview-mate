import { createReadStream, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

// Serve only the vision runtime pinned by package-lock.
const runtime = fileURLToPath(
  new URL('./node_modules/@mediapipe/tasks-vision/wasm/', import.meta.url),
);
const files = readdirSync(runtime).filter((file) => /\.(js|wasm)$/.test(file));
const visionRuntime = {
  name: 'vision-runtime',
  configureServer(server) {
    server.middlewares.use('/vision-runtime', (req, res, next) => {
      const file = req.url.split('?')[0].slice(1);
      if (!files.includes(file)) return next();
      res.setHeader(
        'Content-Type',
        file.endsWith('.wasm') ? 'application/wasm' : 'text/javascript',
      );
      createReadStream(join(runtime, file)).pipe(res);
    });
  },
  generateBundle() {
    for (const file of files)
      this.emitFile({
        type: 'asset',
        fileName: 'vision-runtime/' + file,
        source: readFileSync(join(runtime, file)),
      });
  },
};
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react(), visionRuntime],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
});
