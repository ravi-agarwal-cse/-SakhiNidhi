import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Local dev server plugin to proxy /api/sync during 'npm run dev' without client bundling
function localApiDevPlugin() {
  return {
    name: 'local-api-dev-server',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url && req.url.startsWith('/api/sync')) {
          try {
            const { default: handler } = await import('./api/sync.js');
            let body = {};
            if (req.method === 'POST') {
              const buffers = [];
              for await (const chunk of req) {
                buffers.push(chunk);
              }
              const raw = Buffer.concat(buffers).toString();
              if (raw) {
                try { body = JSON.parse(raw); } catch { body = raw; }
              }
            }
            const mockRes = {
              setHeader: (k, v) => res.setHeader(k, v),
              status: (code) => {
                res.statusCode = code;
                return mockRes;
              },
              json: (data) => {
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify(data));
              },
              end: (data) => res.end(data)
            };
            const mockReq = {
              method: req.method,
              query: Object.fromEntries(new URL(req.url, 'http://localhost').searchParams),
              body
            };
            await handler(mockReq, mockRes);
          } catch (err) {
            res.statusCode = 500;
            res.end(JSON.stringify({ error: err.message }));
          }
          return;
        }
        next();
      });
    }
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    localApiDevPlugin()
  ],
  build: {
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            // 1. PDF generation engines (jspdf, html2canvas, purify)
            if (id.includes('jspdf') || id.includes('html2canvas') || id.includes('purify')) {
              return 'vendor-pdf';
            }
            // 2. Charting libraries (chart.js, react-chartjs-2)
            if (id.includes('chart.js') || id.includes('react-chartjs-2')) {
              return 'vendor-charts';
            }
            // 3. UI, animations & icons (framer-motion, lucide-react)
            if (id.includes('framer-motion') || id.includes('lucide-react')) {
              return 'vendor-ui';
            }
            // 4. Offline IndexedDB client (dexie, dexie-react-hooks)
            if (id.includes('dexie')) {
              return 'vendor-db';
            }
            // 5. Lightweight utilities (qrcode, canvas-confetti, capacitor)
            if (id.includes('qrcode') || id.includes('canvas-confetti') || id.includes('@capacitor')) {
              return 'vendor-utils';
            }
            // 6. Core React runtime & translation (react, react-dom, i18next)
            if (id.includes('react') || id.includes('react-dom') || id.includes('i18next')) {
              return 'vendor-react';
            }
          }
        }
      }
    }
  },
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./tests/setup.js'],
  }
})
