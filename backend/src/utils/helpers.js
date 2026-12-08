import { createToken } from '../middleware/auth/index.js';

export function cleanString(value, maxLength) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

export function parseBoolean(value, fallback = false) {
  if (typeof value === 'boolean') return value;
  if (value === 1 || value === '1' || (typeof value === 'string' && value.trim().toLowerCase() === 'true')) return true;
  if (value === 0 || value === '0' || (typeof value === 'string' && value.trim().toLowerCase() === 'false')) return false;
  return fallback;
}

export function normalizePhone(value) {
  if (typeof value !== 'string') return null;
  const raw = value.trim();
  if (!/^\+[0-9\s().-]+$/.test(raw)) return null;
  const digits = raw.replace(/\D/g, '');
  if (!raw.startsWith('+') || digits.length < 8 || digits.length > 15 || digits.startsWith('0')) {
    return null;
  }
  return `+${digits}`;
}

export function safeUser(user) {
  return {
    id: user.id,
    fullName: user.full_name,
    phone: user.phone,
    email: user.email,
    createdAt: user.created_at,
  };
}

export function safeBusiness(business) {
  if (!business) return null;
  return {
    id: business.id,
    name: business.business_name,
    category: business.category,
    location: business.location || '',
    description: business.description || '',
    phone: business.phone || '',
    website: business.website || '',
    logoUrl: business.logo_url || '',
    plan: business.plan,
    status: business.status,
  };
}

export function authPayload(user, business) {
  return {
    token: createToken(user.id),
    user: safeUser(user),
    business: safeBusiness(business),
  };
}

export function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, (m) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[m]));
}
