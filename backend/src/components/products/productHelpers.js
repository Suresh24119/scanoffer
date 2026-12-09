import { randomUUID } from 'node:crypto';
import { cleanString } from '../../utils/helpers.js';
import { checkQrEligibility } from '../../service/subscription/index.js';
import { getPlanById } from '../../config/plans.js';

export const nowIso = () => new Date().toISOString();
export const newId = () => randomUUID();

export function moneyToMinor(value, { optional = false } = {}) {
  if (value === undefined || value === null || value === '') return optional ? null : NaN;
  const text = String(value).trim();
  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(text)) return NaN;
  const [whole, fraction = ''] = text.split('.');
  const result = Number(whole) * 100 + Number((fraction + '00').slice(0, 2));
  return Number.isSafeInteger(result) ? result : NaN;
}

export const minorToMoney = (value) => value == null ? null : Number(value) / 100;

export function quantityToMilli(value, unit = 'piece') {
  const text = String(value ?? '').trim();
  if (!/^\d{1,10}(?:\.\d{1,3})?$/.test(text)) return NaN;
  if (unit === 'piece' && text.includes('.')) return NaN;
  const [whole, fraction = ''] = text.split('.');
  const result = Number(whole) * 1000 + Number((fraction + '000').slice(0, 3));
  return Number.isSafeInteger(result) ? result : NaN;
}

export const milliToQuantity = (value) => Number(value || 0) / 1000;
export const cleanText = (value, limit = 200) => cleanString(value, limit);

export async function getMerchantContext(db, userId) {
  const business = await db.prepare('SELECT id, business_name AS businessName FROM business_profiles WHERE user_id = ?').get(userId);
  if (!business) return null;
  const eligibility = await checkQrEligibility(db, userId);
  return { business, plan: getPlanById(eligibility.plan_id), eligibility };
}

export async function withImmediateTransaction(db, fn) {
  await db.exec('BEGIN IMMEDIATE');
  try {
    const value = await fn();
    await db.exec('COMMIT');
    return value;
  } catch (error) {
    try { await db.exec('ROLLBACK'); } catch {}
    throw error;
  }
}

export async function addProductActivity(db, businessId, userId, action, productId = null, metadata = {}) {
  await db.prepare(`
    INSERT INTO product_activity_logs (id, business_id, product_id, user_id, action, metadata_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(newId(), businessId, productId, userId, action, JSON.stringify(metadata), nowIso());
}

export async function getInventoryMilli(db, businessId, productId, variantId = null) {
  if (variantId) {
    const row = await db.prepare(`
      SELECT available_milli AS availableMilli FROM inventory_balances
      WHERE business_id = ? AND product_id = ? AND variant_id = ?
    `).get(businessId, productId, variantId);
    return Number(row?.availableMilli || 0);
  }
  const row = await db.prepare(`
    SELECT COALESCE(SUM(available_milli), 0) AS availableMilli, COUNT(*) AS inventoryRows
    FROM inventory_balances WHERE business_id = ? AND product_id = ?
  `).get(businessId, productId);
  if (Number(row?.inventoryRows || 0) > 0) return Number(row.availableMilli || 0);
  const legacy = await db.prepare('SELECT stock FROM products WHERE id = ? AND business_id = ?').get(productId, businessId);
  return Math.max(0, Number(legacy?.stock || 0)) * 1000;
}

export async function validateUploads(db, userId, businessId, uploadIds, { imageOnly = true } = {}) {
  const ids = [...new Set((Array.isArray(uploadIds) ? uploadIds : []).map((id) => cleanText(id, 80)).filter(Boolean))];
  if (ids.length === 0) return [];
  const placeholders = ids.map(() => '?').join(',');
  const rows = await db.prepare(`
    SELECT id, file_url AS url, mime_type AS mimeType, size_bytes AS sizeBytes, status
    FROM uploads
    WHERE id IN (${placeholders}) AND user_id = ? AND business_id = ?
      AND status = 'ready' AND (deleted_at IS NULL OR deleted_at = '')
  `).all(...ids, userId, businessId);
  if (rows.length !== ids.length) {
    const error = new Error('One or more uploaded files are missing or do not belong to this business.');
    error.status = 400;
    error.code = 'FILE_NOT_FOUND';
    throw error;
  }
  if (imageOnly && rows.some((row) => !String(row.mimeType || '').startsWith('image/'))) {
    const error = new Error('Product photos must be uploaded image files.');
    error.status = 400;
    error.code = 'INVALID_IMAGE';
    throw error;
  }
  return rows;
}

export function sendProductError(res, error) {
  const databaseConflict =
    ['23505', '23503', '23514', '23502'].includes(error?.code)
    || String(error?.code || '').startsWith('SQLITE_CONSTRAINT_')
    || Number(error?.errcode) === 19
    || /(?:UNIQUE|FOREIGN KEY|CHECK|NOT NULL) constraint failed/i.test(String(error?.message || ''));
  const explicitStatus = Number(error?.status);
  const status = Number.isInteger(explicitStatus) && explicitStatus >= 400 && explicitStatus <= 599
    ? explicitStatus
    : databaseConflict ? 409 : 500;
  const code = databaseConflict && status === 409
    ? 'RECORD_CONFLICT'
    : status >= 500 ? 'PRODUCT_ERROR' : error?.code || 'PRODUCT_ERROR';
  return res.status(status).json({
    success: false,
    code,
    error: status >= 500 ? 'Could not complete the product request.' : error.message,
    message: status >= 500 ? undefined : error.message,
    ...(error?.data ? { data: error.data } : {}),
  });
}

export function makeProductError(status, code, message, data) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  error.data = data;
  return error;
}

export function parseJson(value, fallback = {}) {
  try {
    const parsed = JSON.parse(value || '');
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function canonicalAttributes(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const entries = Object.entries(value)
    .map(([key, item]) => [cleanText(key, 40).toLowerCase(), cleanText(item, 80)])
    .filter(([key, item]) => key && item)
    .sort(([a], [b]) => a.localeCompare(b));
  if (entries.length === 0) return null;
  return JSON.stringify(Object.fromEntries(entries));
}
