/** First-party browser auth only. This proxy never opens a database connection. */
const PREFIX = '/api/auth';
const PATH_PARAM = '__auth_path';
const MAX_AUTH_BODY = 64 * 1024;

function reply(message: string, status: number) {
  return Response.json({message}, {status, headers:{'Cache-Control':'no-store'}});
}

function upstreamUrl(value: string | undefined) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    // Fixed deployment configuration only; a request cannot choose the upstream host.
    if (url.protocol !== 'https:' || !url.hostname.endsWith('.neon.tech') || url.username || url.password || url.search || url.hash || !url.pathname.replace(/\/$/, '').endsWith('/auth')) return undefined;
    return url;
  } catch { return undefined; }
}

function firstPartyCookie(cookie: string) {
  // Preserve names, Secure, HttpOnly, expiration and SameSite. Remove the upstream
  // Domain and replace the upstream path so both the proxy and __Host- cookies work.
  const attributes = cookie.split(';');
  const [name, ...rest] = attributes;
  return [name, ...rest.filter(part => !/^\s*(domain|path)\s*=/i.test(part)), ' Path=/'].join(';');
}

export async function proxyAuth(request: Request, authUrl: string | undefined): Promise<Response> {
  const base = upstreamUrl(authUrl);
  if (!base) return reply('Authentication service is not configured.', 503);
  const incoming = new URL(request.url);
  if (request.method !== 'GET' && request.method !== 'POST') return reply('Method not allowed.', 405);
  const origin = request.headers.get('origin');
  if (request.method === 'POST' && (origin !== incoming.origin || request.headers.get('sec-fetch-site') === 'cross-site')) {
    return reply('Invalid request origin.', 403);
  }
  const path = incoming.pathname.startsWith(PREFIX + '/')
    ? incoming.pathname.slice(PREFIX.length + 1)
    : incoming.searchParams.get(PATH_PARAM) ?? '';
  if (!path || !/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/.test(path)) return reply('Invalid authentication route.', 404);
  incoming.searchParams.delete(PATH_PARAM);
  const target = new URL(base.toString());
  target.pathname = base.pathname.replace(/\/$/, '') + '/' + path;
  target.search = incoming.search;
  const headers = new Headers();
  for (const [key, value] of request.headers) {
    if (['accept','content-type','cookie','origin','referer','authorization','user-agent'].includes(key) || key.startsWith('x-neon-auth') || key.startsWith('x-better-auth')) headers.set(key, value);
  }
  // Auth redirects are checked by Neon against its configured trusted domains.
  if (!headers.has('origin')) headers.set('origin', incoming.origin);
  let body: string | undefined;
  if (request.method === 'POST') {
    if (Number(request.headers.get('content-length') ?? 0) > MAX_AUTH_BODY) return reply('Request is too large.', 413);
    const reader = request.body?.getReader();
    if (reader) {
      const chunks: Uint8Array[] = []; let size = 0;
      for (;;) {
        const {done, value} = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_AUTH_BODY) { await reader.cancel(); return reply('Request is too large.', 413); }
        chunks.push(value);
      }
      body = Buffer.concat(chunks).toString('utf8');
    }
  }
  try {
    const upstream = await fetch(target, {method:request.method, headers, body, redirect:'manual', cache:'no-store', signal:AbortSignal.timeout(30_000)});
    const responseHeaders = new Headers({'Cache-Control':'no-store', 'Pragma':'no-cache', 'Vary':'Cookie, Origin'});
    const contentType = upstream.headers.get('content-type');
    if (contentType) responseHeaders.set('content-type', contentType);
    // Forward SDK-readable response headers, but not upstream CORS or compression headers.
    for (const [key, value] of upstream.headers) {
      if (key.startsWith('x-neon-auth') || key.startsWith('x-better-auth') || ['set-auth-token','set-auth-jwt'].includes(key)) responseHeaders.set(key, value);
    }
    for (const cookie of upstream.headers.getSetCookie()) responseHeaders.append('set-cookie', firstPartyCookie(cookie));
    const location = upstream.headers.get('location');
    if (location) {
      const redirect = new URL(location, target);
      const root = base.pathname.replace(/\/$/, '') + '/';
      // Keep redirects within the auth API first-party. Do not rewrite verified app callbacks.
      if (redirect.origin === base.origin && redirect.pathname.startsWith(root)) {
        responseHeaders.set('location', PREFIX + '/' + redirect.pathname.slice(root.length) + redirect.search + redirect.hash);
      } else responseHeaders.set('location', redirect.toString());
    }
    return new Response(upstream.body, {status:upstream.status, headers:responseHeaders});
  } catch {
    return reply('Authentication service is temporarily unavailable.', 503);
  }
}
