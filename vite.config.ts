import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
};

const TOPIC_RE = /^[a-zA-Z0-9_-]{6,80}$/;

function attachNtfyMiddleware(middlewares: {
  use: (path: string, fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void;
}) {
  middlewares.use('/api/notify', (req, res, next) => {
    if (req.method !== 'POST') {
      if (req.method === 'GET') return next();
      res.statusCode = 405;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
      return;
    }

    let raw = '';
    let bytes = 0;
    req.on('data', (chunk: Buffer) => {
      bytes += chunk.length;
      if (bytes <= 8192) raw += chunk.toString('utf8');
    });
    req.on('end', async () => {
      res.setHeader('Content-Type', 'application/json');
      if (bytes > 8192) {
        res.statusCode = 413;
        res.end(JSON.stringify({ ok: false, error: 'Payload too large' }));
        return;
      }
      try {
        const body = JSON.parse(raw || '{}') as {
          topic?: unknown;
          title?: unknown;
          message?: unknown;
          priority?: unknown;
          tags?: unknown;
        };
        const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
        if (!TOPIC_RE.test(topic)) {
          res.statusCode = 400;
          res.end(JSON.stringify({ ok: false, error: 'Invalid ntfy topic' }));
          return;
        }
        const title = typeof body.title === 'string' ? body.title.slice(0, 140) : 'Roadmap 2027 Alert';
        const message = typeof body.message === 'string' ? body.message.slice(0, 1000) : '';
        if (!message) {
          res.statusCode = 400;
          res.end(JSON.stringify({ ok: false, error: 'Message is required' }));
          return;
        }
        const priority = body.priority === 4 || body.priority === 'high' ? 4 : 3;
        const tags = Array.isArray(body.tags)
          ? body.tags.filter((t): t is string => typeof t === 'string').slice(0, 5)
          : ['rocket', 'bell'];

        const upstream = await fetch('https://ntfy.sh/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ topic, title, message, priority, tags }),
        });
        if (!upstream.ok) {
          res.statusCode = upstream.status;
          res.end(JSON.stringify({ ok: false, error: `Push server returned HTTP ${upstream.status}` }));
          return;
        }
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: true }));
      } catch (err) {
        res.statusCode = 500;
        res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : 'Relay failed' }));
      }
    });
  });
}

function ntfyLocalRelayPlugin(): Plugin {
  return {
    name: 'ntfy-local-relay',
    configureServer(server) {
      attachNtfyMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachNtfyMiddleware(server.middlewares);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), ntfyLocalRelayPlugin()],
  server: {
    headers: SECURITY_HEADERS,
  },
  preview: {
    headers: {
      ...SECURITY_HEADERS,
      'Content-Security-Policy':
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://ntfy.sh; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
    },
  },
});
