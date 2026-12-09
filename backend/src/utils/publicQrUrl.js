import env from '../config/env.js';
import ServerError from './serverError.js';
import { getRequestOrigin } from './requestOrigin.js';

export function getPublicQrBaseUrl() {
  const configured = env.publicQrBaseUrl;
  if (configured) {
    try {
      const url = new URL(configured);
      if (
        !['http:', 'https:'].includes(url.protocol)
        || url.username
        || url.password
        || url.search
        || url.hash
        || (env.nodeEnv === 'production' && url.protocol !== 'https:')
      ) {
        throw new Error('Invalid public URL');
      }
      const configuredPath = url.pathname.replace(/\/+$/, '');
      return `${url.origin}${configuredPath || '/q'}`;
    } catch {
      throw new ServerError('PUBLIC_QR_URL_NOT_CONFIGURED');
    }
  }

  if (env.nodeEnv === 'production') {
    throw new ServerError('PUBLIC_QR_URL_NOT_CONFIGURED');
  }

  const requestOrigin = getRequestOrigin();
  return `${requestOrigin || `http://localhost:${env.port}`}/q`;
}

export function getPublicQrUrl(slug) {
  return `${getPublicQrBaseUrl()}/${encodeURIComponent(slug)}`;
}

export function getPublicQrOrigin() {
  return new URL(getPublicQrBaseUrl()).origin;
}
