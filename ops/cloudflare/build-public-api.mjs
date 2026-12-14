import { writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { extname } from 'node:path';
import { publicRoutes } from './public-api.mjs';

const src = new URL('../../src/', import.meta.url).href;
const fields = {
  '/api/version': 'service version commit',
  '/api/prices/status': 'service schemaVersion snapshotHash updatedAt generatedAt schedule itemCount categories version commit',
  '/api/products/status': 'schemaVersion catalogHash entries models families outputOptions discontinued categoryCounts',
  '/api/prices/observations': 'service schemaVersion observations',
};

function checkFields(value, allowed) {
  const names = allowed.split(' ');
  if (Object.keys(value).length !== names.length || names.some(name => !Object.hasOwn(value, name))) {
    throw Error('Unexpected public API fields. Review the snapshot schema before publishing.');
  }
}

// Stop the build if a future route adds a new field or starts using request state.
function validate(path, data, sha) {
  checkFields(data, fields[path]);
  if ('commit' in data && data.commit !== sha) throw Error('Public API revision mismatch');
  if ('categories' in data) {
    for (const row of data.categories) checkFields(row, 'category itemCount updatedAt');
  }
  if ('categoryCounts' in data && !Object.values(data.categoryCounts).every(Number.isSafeInteger)) {
    throw Error('Invalid public category counts');
  }
  if ('observations' in data) {
    for (const row of data.observations) {
      checkFields(row, 'id productId category name option seller source checkedAt price shipping availability');
    }
  }
}

export async function publicApiSnapshots() {
  const sha = process.env.VERCEL_GIT_COMMIT_SHA;
  if (!/^[a-f0-9]{40}$/i.test(sha ?? '')) throw Error('Missing public API revision');
  const hooks = registerHooks({
    resolve(name, context, next) {
      if (!context.parentURL?.startsWith(src)) return next(name, context);
      if (name === 'next/server') return next('next/server.js', context);
      if (name.startsWith('.') && !extname(name)) return next(name + '.ts', context);
      if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } };
      return next(name, context);
    },
  });
  try {
    const snapshots = {};
    for (const path of publicRoutes) {
      const { GET } = await import(new URL('../../src/app' + path + '/route.ts', import.meta.url));
      if (GET.length !== 0) throw Error('Public route now requires request input: ' + path);
      const response = await GET();
      if (response.status !== 200 || response.headers.has('set-cookie') ||
          response.headers.get('content-type') !== 'application/json') throw Error('Invalid public response: ' + path);
      const body = await response.text();
      validate(path, JSON.parse(body), sha);
      snapshots[path] = body;
    }
    return snapshots;
  } finally {
    hooks.deregister();
  }
}

if (import.meta.main) {
  const snapshots = await publicApiSnapshots();
  writeFileSync('.open-next/blue-public-api.mjs', 'export default ' + JSON.stringify(snapshots) + ';\n');
}
