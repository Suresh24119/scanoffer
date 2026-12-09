import { AsyncLocalStorage } from 'node:async_hooks';

const requestOriginStorage = new AsyncLocalStorage();

function readRequestOrigin(req) {
  const protocol = String(req?.protocol || '').toLowerCase();
  const host = String(req?.get?.('host') || req?.headers?.host || '').trim();
  if (!['http', 'https'].includes(protocol) || !host) return null;

  try {
    const origin = new URL(`${protocol}://${host}`);
    if (origin.username || origin.password || !origin.hostname) return null;
    return origin.origin;
  } catch {
    return null;
  }
}

export function withRequestOrigin(req, callback) {
  return requestOriginStorage.run({ origin: readRequestOrigin(req) }, callback);
}

export function getRequestOrigin() {
  return requestOriginStorage.getStore()?.origin || null;
}
