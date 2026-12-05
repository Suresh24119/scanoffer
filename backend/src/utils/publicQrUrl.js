import env from '../config/env.js';

export function getPublicQrBaseUrl() {
  const configured = process.env.PUBLIC_QR_BASE_URL?.trim();
  const baseUrl = configured || `http://localhost:${env.port}/q`;
  return baseUrl.replace(/\/+$/, '');
}

export function getPublicQrUrl(slug) {
  return `${getPublicQrBaseUrl()}/${encodeURIComponent(slug)}`;
}

export function getPublicQrOrigin() {
  return new URL(getPublicQrBaseUrl()).origin;
}
