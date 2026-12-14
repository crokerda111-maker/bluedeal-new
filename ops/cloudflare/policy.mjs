const productionHost = 'bluedeal.co.kr';
const privateResponse = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };
const disabled = status => new Response(null, { status, headers: privateResponse });
const required = ['ADMIN_PASSWORD', 'BLUEDEAL_GOOGLE_CLIENT_ID', 'BLUEDEAL_GOOGLE_CLIENT_SECRET',
  'BLUEDEAL_MEMBER_KEY', 'BLUEDEAL_OWNER_ALIAS', 'AFFILIATE_LINKS_JSON', 'KV_REST_API_URL', 'KV_REST_API_TOKEN'];

export async function serve(request, env, ctx, stage, handler) {
  const url = new URL(request.url);
  if (!['production', 'preview'].includes(stage) || env.BLUEDEAL_STAGE !== stage || env.BLUEDEAL_MEMBER_NEXT_KEY) return disabled(503);
  const preview = stage === 'preview';
  if (preview) {
    if ([productionHost, 'www.' + productionHost].includes(url.hostname)) return disabled(421);
    if (required.some(key => env[key]) || env.UPSTASH_REDIS_REST_TOKEN || env.CRON_SECRET || env.OUTBOUND_INGEST_SECRET) return disabled(503);
    if (!['GET', 'HEAD'].includes(request.method)) return disabled(405);
    if (/^\/(?:admin|api\/(?:admin|internal|member\/google))(?:\/|$)/.test(url.pathname)) return disabled(404);
    if (url.pathname === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n', { headers: privateResponse });
  } else {
    if (url.hostname === 'www.' + productionHost) {
      url.protocol = 'https:';
      url.host = productionHost;
      url.port = '';
      return Response.redirect(url.href, 308);
    }
    if (url.hostname !== productionHost) return disabled(421);
    if (required.some(key => !env[key]) || !/^[0-9a-f]{64}$/.test(env.BLUEDEAL_MEMBER_KEY) ||
        !/^[0-9a-f]{64}$/.test(env.BLUEDEAL_OWNER_ALIAS) || env.BLUEDEAL_GOOGLE_MEMBER_LOGIN !== '1') return disabled(503);
  }
  const response = await handler.fetch(request, env, ctx);
  const headers = new Headers(response.headers);
  if (preview || /^\/(?:api|go|admin|account|login|signup|contact)(?:\/|$)/.test(url.pathname) || headers.has('set-cookie')) {
    for (const [key, value] of Object.entries(privateResponse)) headers.set(key, value);
  }
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (!headers.has('Content-Security-Policy')) headers.set('Content-Security-Policy', "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
