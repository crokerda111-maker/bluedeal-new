// Only these handlers are independent of the request, session, clock and DB.
export const publicRoutes = [
  '/api/version', '/api/prices/status', '/api/products/status', '/api/prices/observations',
];

// This handler sits *inside* the stage/host policy. No snapshot is a public file.
export function withPublicApi(next, snapshots) {
  return {
    fetch(request, env, ctx) {
      if (request.method === 'GET' || request.method === 'HEAD') {
        const { pathname, search } = new URL(request.url);
        if (!search && publicRoutes.includes(pathname) && typeof snapshots[pathname] === 'string') {
          return new Response(request.method === 'HEAD' ? null : snapshots[pathname], {
            headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' },
          });
        }
      }
      return next.fetch(request, env, ctx);
    },
  };
}
