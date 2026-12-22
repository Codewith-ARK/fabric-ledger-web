import type { Plugin } from 'vite';
import { proxyAuth } from './authProxy';

/** Use the very same proxy implementation in Vite development. No calls at build time. */
export function devAuthProxy(authUrl: string | undefined): Plugin {
  return {
    name: 'fabric-auth-proxy',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith('/api/auth/') && req.url !== '/api/auth') return next();
        void (async () => {
          try {
            const headers = new Headers();
            for (const [key, value] of Object.entries(req.headers)) {
              if (Array.isArray(value)) for (const item of value) headers.append(key, item);
              else if (value !== undefined) headers.set(key, value);
            }
            const method = req.method ?? 'GET';
            const chunks: Buffer[] = [];
            let size = 0;
            if (method === 'POST') {
              for await (const chunk of req) {
                const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
                size += buffer.length;
                if (size > 64 * 1024) { res.statusCode = 413; res.end('Request is too large.'); return; }
                chunks.push(buffer);
              }
            }
            const url = new URL(req.url ?? '/', 'http://' + (req.headers.host ?? 'localhost:5173'));
            const response = await proxyAuth(new Request(url, {method, headers,
              body:method === 'POST' ? Buffer.concat(chunks).toString('utf8') : undefined}), authUrl);
            res.statusCode = response.status;
            for (const [key, value] of response.headers) if (key !== 'set-cookie') res.setHeader(key, value);
            const cookies = response.headers.getSetCookie();
            if (cookies.length) res.setHeader('Set-Cookie', cookies);
            res.end(Buffer.from(await response.arrayBuffer()));
          } catch {
            res.statusCode = 503; res.setHeader('Cache-Control', 'no-store');
            res.end('Authentication service is unavailable.');
          }
        })();
      });
    },
  };
}
