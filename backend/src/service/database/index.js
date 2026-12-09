import { mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import env from '../../config/env.js';
import Logger from '../logger/index.js';

const { Pool } = pg;

function flattenParams(params) {
  return params.length === 1 && Array.isArray(params[0]) ? params[0] : params;
}

function preservePgAliasCase(sql) {
  let result = '';
  let quote = null;
  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    if (quote) {
      result += ch;
      if (ch === quote) {
        if (sql[i + 1] === quote) {
          result += sql[i + 1];
          i += 1;
        } else {
          quote = null;
        }
      }
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      result += ch;
      continue;
    }

    if (
      (ch === 'A' || ch === 'a') &&
      (sql[i + 1] === 'S' || sql[i + 1] === 's') &&
      !/[A-Za-z0-9_$]/.test(sql[i - 1] || '') &&
      !/[A-Za-z0-9_$]/.test(sql[i + 2] || '')
    ) {
      const match = sql.slice(i).match(/^(AS)(\s+)([A-Za-z_][A-Za-z0-9_$]*)/i);
      if (match && /(?=.*[a-z])(?=.*[A-Z])/.test(match[3])) {
        result += `${match[1]}${match[2]}"${match[3]}"`;
        i += match[0].length - 1;
        continue;
      }
    }
    result += ch;
  }
  return result;
}

function normalizeRunResult(result) {
  return {
    lastID: Number(result.lastInsertRowid || 0),
    changes: Number(result.changes ?? result.rowCount ?? 0),
  };
}

function translateSqlForPg(sql) {
  let out = preservePgAliasCase(sql)
    .replace(/\bCOLLATE\s+NOCASE\b/gi, '')
    .replace(/\bBEGIN\s+IMMEDIATE\b/gi, 'BEGIN')
    .replace(/\bINTEGER\s+PRIMARY\s+KEY\s+AUTOINCREMENT\b/gi, 'SERIAL PRIMARY KEY')
    .replace(/\bREAL\b/gi, 'DOUBLE PRECISION');

  // Replace ? placeholders outside single-quoted string literals with $1, $2, ...
  let idx = 0;
  let result = '';
  let inSingleQuote = false;
  for (let i = 0; i < out.length; i += 1) {
    const ch = out[i];
    if (ch === "'" && out[i - 1] !== '\\') {
      inSingleQuote = !inSingleQuote;
      result += ch;
    } else if (ch === '?' && !inSingleQuote) {
      idx += 1;
      result += `$${idx}`;
    } else {
      result += ch;
    }
  }
  return result;
}

function normalizePgConnectionString(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
    const ipv4Parts = hostname.split('.');
    const isIpv4Loopback = ipv4Parts.length === 4
      && ipv4Parts[0] === '127'
      && ipv4Parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255);
    const socketHost = parsed.searchParams.get('host') || '';
    const isLoopback = hostname === 'localhost' || hostname === '::1' || isIpv4Loopback || socketHost.startsWith('/');

    // Remote databases must verify both the certificate chain and host name.
    // A supplied sslrootcert remains in the URL and is used as the trusted CA.
    parsed.searchParams.delete('uselibpqcompat');
    if (!isLoopback) {
      parsed.searchParams.set('sslmode', 'verify-full');
    } else if (!parsed.searchParams.has('sslmode') && !parsed.searchParams.has('sslrootcert')) {
      parsed.searchParams.set('sslmode', 'disable');
    }
    return parsed.toString();
  } catch {
    throw new Error('DATABASE_URL must be a valid PostgreSQL connection URL.');
  }
}

let db;
const requestContext = new AsyncLocalStorage();

function withRequestContext(callback) {
  if (requestContext.getStore()) return callback();
  return requestContext.run({ id: randomUUID(), transactionClient: null }, callback);
}

if (env.databaseUrl) {
  const pool = new Pool({
    connectionString: normalizePgConnectionString(env.databaseUrl),
  });
  pool.on('error', (error) => {
    const code = /^[A-Z0-9_]{1,80}$/.test(String(error?.code || '')) ? error.code : 'DATABASE_CONNECTION_ERROR';
    Logger.error(`[database] idle PostgreSQL connection error (${code})`);
  });

  const activeRunner = () => requestContext.getStore()?.transactionClient || pool;

  const pgExec = async (sql) => {
    const trimmed = sql.trim();
    if (!trimmed || /^PRAGMA\b/i.test(trimmed)) return;
    if (/^BEGIN(\s+IMMEDIATE)?$/i.test(trimmed)) {
      const context = requestContext.getStore();
      if (!context) throw new Error('A request context is required for database transactions.');
      if (context.transactionClient) throw new Error('Nested database transactions are not supported.');
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        context.transactionClient = client;
      } catch (error) {
        client.release(error);
        throw error;
      }
      return;
    }
    if (/^COMMIT$/i.test(trimmed)) {
      const context = requestContext.getStore();
      const client = context?.transactionClient;
      if (client) {
        let releaseError;
        try {
          await client.query('COMMIT');
        } catch (error) {
          releaseError = error;
          throw error;
        } finally {
          client.release(releaseError);
          context.transactionClient = null;
        }
      }
      return;
    }
    if (/^ROLLBACK$/i.test(trimmed)) {
      const context = requestContext.getStore();
      const client = context?.transactionClient;
      if (client) {
        let releaseError;
        try {
          await client.query('ROLLBACK');
        } catch (error) {
          releaseError = error;
          throw error;
        } finally {
          client.release(releaseError);
          context.transactionClient = null;
        }
      }
      return;
    }
    await activeRunner().query(translateSqlForPg(trimmed));
  };

  db = {
    isPostgres: true,
    raw: { exec: pgExec },
    exec: pgExec,
    async run(sql, ...params) {
      const res = await activeRunner().query(translateSqlForPg(sql), flattenParams(params));
      return normalizeRunResult(res);
    },
    async get(sql, ...params) {
      const res = await activeRunner().query(translateSqlForPg(sql), flattenParams(params));
      return res.rows[0];
    },
    async all(sql, ...params) {
      const res = await activeRunner().query(translateSqlForPg(sql), flattenParams(params));
      return res.rows;
    },
    async close() {
      await pool.end();
    },
    prepare(sql) {
      const pgSql = translateSqlForPg(sql);
      return {
        run: async (...params) => {
          const res = await activeRunner().query(pgSql, flattenParams(params));
          return normalizeRunResult(res);
        },
        get: async (...params) => {
          const res = await activeRunner().query(pgSql, flattenParams(params));
          return res.rows[0];
        },
        all: async (...params) => {
          const res = await activeRunner().query(pgSql, flattenParams(params));
          return res.rows;
        },
      };
    },
  };
} else {
  const { DatabaseSync } = await import('node:sqlite');
  const backendRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
  const databasePath = resolve(backendRoot, env.dbPath);
  mkdirSync(dirname(databasePath), { recursive: true });
  const rawDb = new DatabaseSync(databasePath);
  let transactionOwner = null;
  const transactionWaiters = [];

  const wakeTransactionWaiters = () => {
    for (const wake of transactionWaiters.splice(0)) wake();
  };

  const waitForTransactionAccess = async (requestId = requestContext.getStore()?.id) => {
    while (transactionOwner && transactionOwner !== requestId) {
      await new Promise((resolve) => transactionWaiters.push(resolve));
    }
  };

  const beginTransaction = async (sql) => {
    const context = requestContext.getStore();
    if (!context) throw new Error('A request context is required for database transactions.');
    if (transactionOwner === context.id) throw new Error('Nested database transactions are not supported.');
    for (;;) {
      await waitForTransactionAccess(context.id);
      if (transactionOwner) continue;
      transactionOwner = context.id;
      try {
        rawDb.exec(sql);
        return;
      } catch (error) {
        transactionOwner = null;
        wakeTransactionWaiters();
        throw error;
      }
    }
  };

  const finishTransaction = async (sql, releaseOnFailure) => {
    const context = requestContext.getStore();
    await waitForTransactionAccess(context?.id);
    let completed = false;
    try {
      rawDb.exec(sql);
      completed = true;
    } finally {
      if ((completed || releaseOnFailure) && context && transactionOwner === context.id) {
        transactionOwner = null;
        wakeTransactionWaiters();
      }
    }
  };

  db = {
    isPostgres: false,
    raw: rawDb,
    async exec(sql) {
      const trimmed = sql.trim();
      if (/^BEGIN(\s+IMMEDIATE)?$/i.test(trimmed)) return beginTransaction(trimmed);
      if (/^COMMIT$/i.test(trimmed)) return finishTransaction(trimmed, false);
      if (/^ROLLBACK$/i.test(trimmed)) return finishTransaction(trimmed, true);
      await waitForTransactionAccess();
      rawDb.exec(sql);
    },
    async run(sql, ...params) {
      await waitForTransactionAccess();
      return normalizeRunResult(rawDb.prepare(sql).run(...flattenParams(params)));
    },
    async get(sql, ...params) {
      await waitForTransactionAccess();
      return rawDb.prepare(sql).get(...flattenParams(params));
    },
    async all(sql, ...params) {
      await waitForTransactionAccess();
      return rawDb.prepare(sql).all(...flattenParams(params));
    },
    async close() {
      rawDb.close();
    },
    prepare(sql) {
      const statement = rawDb.prepare(sql);
      return {
        run: async (...params) => {
          await waitForTransactionAccess();
          return normalizeRunResult(statement.run(...flattenParams(params)));
        },
        get: async (...params) => {
          await waitForTransactionAccess();
          return statement.get(...flattenParams(params));
        },
        all: async (...params) => {
          await waitForTransactionAccess();
          return statement.all(...flattenParams(params));
        },
      };
    },
  };

  await db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
}

db.withRequestContext = withRequestContext;

async function addColumnIfMissing(table, column, definition) {
  try {
    await db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
  } catch (error) {
    const duplicateColumn = error?.code === '42701' || /duplicate column name/i.test(String(error?.message || ''));
    if (!duplicateColumn) throw error;
  }
}

export { db };

await db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    phone TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_tutorial_states (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tutorial_key TEXT NOT NULL,
    version INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'skipped')),
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, tutorial_key)
  );

  CREATE TABLE IF NOT EXISTS business_profiles (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    business_name TEXT NOT NULL,
    category TEXT NOT NULL,
    location TEXT NOT NULL DEFAULT '',
    plan TEXT NOT NULL DEFAULT 'free',
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS qr_codes (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused')),
    is_archived INTEGER NOT NULL DEFAULT 0,
    archived_previous_status TEXT NOT NULL DEFAULT 'active',
    archived_at TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS offers (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'expired')),
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS scan_events (
    id TEXT PRIMARY KEY,
    qr_code_id TEXT NOT NULL REFERENCES qr_codes(id) ON DELETE CASCADE,
    scanned_at TEXT NOT NULL,
    device_type TEXT,
    browser_type TEXT
  );

  CREATE TABLE IF NOT EXISTS otps (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL COLLATE NOCASE,
    code TEXT NOT NULL,
    type TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS pending_signups (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    full_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    business_name TEXT NOT NULL,
    category TEXT NOT NULL,
    location TEXT NOT NULL DEFAULT '',
    otp_code TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_qr_codes_business_status ON qr_codes(business_id, status);
  CREATE INDEX IF NOT EXISTS idx_offers_business_status ON offers(business_id, status);
  CREATE INDEX IF NOT EXISTS idx_scan_events_qr_scanned_at ON scan_events(qr_code_id, scanned_at);
  CREATE INDEX IF NOT EXISTS idx_otps_email_type ON otps(email, type);
  CREATE INDEX IF NOT EXISTS idx_pending_signups_email ON pending_signups(email);

  CREATE TABLE IF NOT EXISTS qr_contents (
    qr_id TEXT PRIMARY KEY REFERENCES qr_codes(id) ON DELETE CASCADE,
    content_type TEXT NOT NULL DEFAULT 'offer',
    destination TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    is_dynamic INTEGER NOT NULL DEFAULT 1,
    content_version INTEGER NOT NULL DEFAULT 1,
    content_json TEXT NOT NULL DEFAULT '{}',
    expires_at TEXT NOT NULL DEFAULT '',
    fallback_mode TEXT NOT NULL DEFAULT 'business_page',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS push_tokens (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expo_push_token TEXT NOT NULL UNIQUE,
    device_type TEXT NOT NULL DEFAULT 'mobile',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    data TEXT NOT NULL DEFAULT '{}',
    is_read INTEGER NOT NULL DEFAULT 0,
    sent_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_push_tokens_user ON push_tokens(user_id);
  CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, sent_at);

  CREATE TABLE IF NOT EXISTS coupons (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    offer_id TEXT DEFAULT '',
    code TEXT NOT NULL,
    discount_type TEXT NOT NULL DEFAULT 'percentage',
    discount_value REAL NOT NULL DEFAULT 10,
    max_redemptions INTEGER NOT NULL DEFAULT 100,
    used_count INTEGER NOT NULL DEFAULT 0,
    expires_at TEXT DEFAULT '',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    price REAL NOT NULL DEFAULT 0,
    sale_price REAL NOT NULL DEFAULT 0,
    category TEXT NOT NULL DEFAULT 'General',
    stock INTEGER NOT NULL DEFAULT 0,
    image_url TEXT NOT NULL DEFAULT '',
    is_available INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS loyalty_programs (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    reward_type TEXT NOT NULL DEFAULT 'stamps',
    required_stamps INTEGER NOT NULL DEFAULT 5,
    reward_description TEXT NOT NULL DEFAULT '',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS loyalty_stamps (
    id TEXT PRIMARY KEY,
    program_id TEXT NOT NULL REFERENCES loyalty_programs(id) ON DELETE CASCADE,
    customer_phone TEXT NOT NULL,
    customer_name TEXT NOT NULL DEFAULT '',
    stamps INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL,
    UNIQUE(program_id, customer_phone)
  );

  CREATE TABLE IF NOT EXISTS qr_designs (
    qr_id TEXT PRIMARY KEY REFERENCES qr_codes(id) ON DELETE CASCADE,
    foreground_color TEXT NOT NULL DEFAULT '#111827',
    background_color TEXT NOT NULL DEFAULT '#FFFFFF',
    logo_url TEXT NOT NULL DEFAULT '',
    frame_text TEXT NOT NULL DEFAULT 'Scan for Offers',
    size INTEGER NOT NULL DEFAULT 1024,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS qr_content_history (
    id TEXT PRIMARY KEY,
    qr_id TEXT NOT NULL REFERENCES qr_codes(id) ON DELETE CASCADE,
    title TEXT NOT NULL DEFAULT '',
    content_type TEXT NOT NULL,
    destination TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    content_version INTEGER NOT NULL DEFAULT 1,
    content_json TEXT NOT NULL DEFAULT '{}',
    expires_at TEXT NOT NULL DEFAULT '',
    fallback_mode TEXT NOT NULL DEFAULT 'business_page',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS qr_activity_logs (
    id TEXT PRIMARY KEY,
    qr_id TEXT NOT NULL REFERENCES qr_codes(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    action TEXT NOT NULL,
    metadata_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_qr_activity_logs_qr_created
    ON qr_activity_logs(qr_id, created_at DESC);

  CREATE TABLE IF NOT EXISTS qr_content_drafts (
    id TEXT PRIMARY KEY,
    qr_id TEXT NOT NULL REFERENCES qr_codes(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content_type TEXT NOT NULL,
    title TEXT NOT NULL,
    destination TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    content_json TEXT NOT NULL DEFAULT '{}',
    expires_at TEXT NOT NULL DEFAULT '',
    fallback_mode TEXT NOT NULL DEFAULT 'business_page',
    base_version INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_qr_content_drafts_qr_status ON qr_content_drafts(qr_id, status, updated_at);

  CREATE TABLE IF NOT EXISTS qr_content_schedules (
    id TEXT PRIMARY KEY,
    qr_id TEXT NOT NULL REFERENCES qr_codes(id) ON DELETE CASCADE,
    draft_id TEXT REFERENCES qr_content_drafts(id) ON DELETE SET NULL,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content_type TEXT NOT NULL,
    title TEXT NOT NULL,
    destination TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    content_json TEXT NOT NULL DEFAULT '{}',
    base_version INTEGER NOT NULL,
    publish_at TEXT NOT NULL,
    expires_at TEXT NOT NULL DEFAULT '',
    timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    fallback_mode TEXT NOT NULL DEFAULT 'business_page',
    status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'processing', 'published', 'cancelled', 'failed', 'expired')),
    idempotency_key TEXT NOT NULL DEFAULT '',
    published_at TEXT NOT NULL DEFAULT '',
    failure_reason TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_qr_content_schedules_due ON qr_content_schedules(status, publish_at);
  CREATE INDEX IF NOT EXISTS idx_qr_content_schedules_qr ON qr_content_schedules(qr_id, status, publish_at);

  CREATE TABLE IF NOT EXISTS qr_interaction_events (
    id TEXT PRIMARY KEY,
    qr_code_id TEXT NOT NULL REFERENCES qr_codes(id) ON DELETE CASCADE,
    visit_id TEXT NOT NULL DEFAULT '',
    content_version INTEGER NOT NULL DEFAULT 1,
    event_type TEXT NOT NULL,
    target_id TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_qr_interaction_events_qr_type
    ON qr_interaction_events(qr_code_id, event_type, created_at DESC);

  CREATE TABLE IF NOT EXISTS qr_feedback (
    id TEXT PRIMARY KEY,
    qr_code_id TEXT NOT NULL REFERENCES qr_codes(id) ON DELETE CASCADE,
    visit_id TEXT NOT NULL DEFAULT '',
    rating INTEGER NOT NULL DEFAULT 5,
    comment TEXT NOT NULL DEFAULT '',
    customer_name TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_qr_feedback_qr_created
    ON qr_feedback(qr_code_id, created_at DESC);

  CREATE TABLE IF NOT EXISTS merchant_scan_history (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    business_id TEXT NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    qr_type TEXT NOT NULL,
    public_id TEXT NOT NULL DEFAULT '',
    label TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL DEFAULT 'camera' CHECK (source IN ('camera', 'gallery')),
    result_status TEXT NOT NULL DEFAULT 'resolved',
    scanned_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_merchant_scan_history_user_date
    ON merchant_scan_history(user_id, scanned_at DESC);

  CREATE TABLE IF NOT EXISTS coupon_redemptions (
    id TEXT PRIMARY KEY,
    coupon_id TEXT NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
    business_id TEXT NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    redeemed_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    order_amount REAL NOT NULL DEFAULT 0,
    discount_amount REAL NOT NULL DEFAULT 0,
    final_amount REAL NOT NULL DEFAULT 0,
    idempotency_key TEXT NOT NULL DEFAULT '',
    redeemed_at TEXT NOT NULL,
    UNIQUE (business_id, idempotency_key)
  );
  CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_biz_date
    ON coupon_redemptions(business_id, redeemed_at DESC);

  CREATE TABLE IF NOT EXISTS notification_preferences (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    push_enabled INTEGER NOT NULL DEFAULT 1,
    sound_enabled INTEGER NOT NULL DEFAULT 1,
    categories_json TEXT NOT NULL DEFAULT '{}',
    scan_alert_frequency TEXT NOT NULL DEFAULT 'milestones',
    daily_report_time TEXT NOT NULL DEFAULT '09:00',
    quiet_hours_enabled INTEGER NOT NULL DEFAULT 0,
    quiet_start TEXT NOT NULL DEFAULT '22:00',
    quiet_end TEXT NOT NULL DEFAULT '08:00',
    timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS notification_devices (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    installation_id TEXT NOT NULL,
    push_token TEXT NOT NULL UNIQUE,
    platform TEXT NOT NULL CHECK (platform IN ('android', 'ios', 'web')),
    is_active INTEGER NOT NULL DEFAULT 1,
    last_seen_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE (user_id, installation_id)
  );

  CREATE TABLE IF NOT EXISTS user_preferences (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    language TEXT NOT NULL DEFAULT 'en',
    theme TEXT NOT NULL DEFAULT 'system' CHECK (theme IN ('light', 'dark', 'system')),
    timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    haptic_feedback INTEGER NOT NULL DEFAULT 1,
    auto_lock_seconds INTEGER NOT NULL DEFAULT 60,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_security (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    pin_hash TEXT NOT NULL DEFAULT '',
    failed_attempts INTEGER NOT NULL DEFAULT 0,
    locked_until TEXT NOT NULL DEFAULT '',
    pin_updated_at TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS support_tickets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subject TEXT NOT NULL,
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS account_deletion_requests (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reason TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    requested_at TEXT NOT NULL,
    confirmed_at TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS loyalty_memberships (
    id TEXT PRIMARY KEY,
    program_id TEXT NOT NULL REFERENCES loyalty_programs(id) ON DELETE CASCADE,
    business_id TEXT NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    customer_phone TEXT NOT NULL,
    customer_name TEXT NOT NULL DEFAULT 'Customer',
    membership_number TEXT NOT NULL UNIQUE,
    available_points INTEGER NOT NULL DEFAULT 0,
    lifetime_earned_points INTEGER NOT NULL DEFAULT 0,
    lifetime_qualifying_points INTEGER NOT NULL DEFAULT 0,
    membership_level TEXT NOT NULL DEFAULT 'bronze',
    status TEXT NOT NULL DEFAULT 'active',
    joined_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (program_id, customer_phone)
  );

  CREATE TABLE IF NOT EXISTS loyalty_reward_access_tokens (
    id TEXT PRIMARY KEY,
    membership_id TEXT NOT NULL REFERENCES loyalty_memberships(id) ON DELETE CASCADE,
    business_id TEXT NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    revoked_at TEXT NOT NULL DEFAULT '',
    created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_loyalty_access_membership
    ON loyalty_reward_access_tokens(membership_id, revoked_at, expires_at);

  CREATE TABLE IF NOT EXISTS loyalty_point_transactions (
    id TEXT PRIMARY KEY,
    membership_id TEXT NOT NULL REFERENCES loyalty_memberships(id) ON DELETE CASCADE,
    transaction_type TEXT NOT NULL,
    points_change INTEGER NOT NULL,
    balance_after INTEGER NOT NULL,
    order_reference TEXT NOT NULL DEFAULT '',
    source_event_id TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    performed_by TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    UNIQUE (membership_id, source_event_id)
  );

  CREATE TABLE IF NOT EXISTS loyalty_rewards (
    id TEXT PRIMARY KEY,
    program_id TEXT NOT NULL REFERENCES loyalty_programs(id) ON DELETE CASCADE,
    business_id TEXT NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    reward_type TEXT NOT NULL DEFAULT 'fixed_discount',
    reward_value REAL NOT NULL DEFAULT 0,
    required_points INTEGER NOT NULL,
    minimum_purchase REAL NOT NULL DEFAULT 0,
    stock_limit INTEGER,
    redeemed_count INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS loyalty_redemptions (
    id TEXT PRIMARY KEY,
    membership_id TEXT NOT NULL REFERENCES loyalty_memberships(id) ON DELETE CASCADE,
    reward_id TEXT NOT NULL REFERENCES loyalty_rewards(id) ON DELETE CASCADE,
    points_transaction_id TEXT NOT NULL UNIQUE REFERENCES loyalty_point_transactions(id) ON DELETE CASCADE,
    points_used INTEGER NOT NULL,
    order_reference TEXT NOT NULL DEFAULT '',
    redeemed_by TEXT NOT NULL DEFAULT '',
    idempotency_key TEXT NOT NULL,
    created_at TEXT NOT NULL,
    customer_claim_id TEXT NOT NULL DEFAULT '',
    purchase_amount REAL NOT NULL DEFAULT 0,
    discount_amount REAL NOT NULL DEFAULT 0,
    final_order_amount REAL NOT NULL DEFAULT 0,
    remaining_points INTEGER NOT NULL DEFAULT 0,
    UNIQUE (membership_id, idempotency_key)
  );

  CREATE TABLE IF NOT EXISTS loyalty_reward_claims (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    membership_id TEXT NOT NULL REFERENCES loyalty_memberships(id) ON DELETE CASCADE,
    reward_id TEXT NOT NULL REFERENCES loyalty_rewards(id) ON DELETE CASCADE,
    claim_token_hash TEXT NOT NULL UNIQUE,
    claim_status TEXT NOT NULL DEFAULT 'pending' CHECK (claim_status IN ('pending', 'redeemed', 'expired', 'cancelled')),
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    redeemed_at TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS admin_users (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role_key TEXT NOT NULL DEFAULT 'super_admin',
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('invited', 'active', 'suspended')),
    last_login_at TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_audit_logs (
    id TEXT PRIMARY KEY,
    admin_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
    action TEXT NOT NULL,
    resource_type TEXT NOT NULL DEFAULT '',
    resource_id TEXT NOT NULL DEFAULT '',
    reason TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created ON admin_audit_logs(created_at DESC);

  CREATE TABLE IF NOT EXISTS platform_feature_flags (
    id TEXT PRIMARY KEY,
    feature_key TEXT NOT NULL UNIQUE,
    label TEXT NOT NULL DEFAULT '',
    is_enabled INTEGER NOT NULL DEFAULT 1,
    version INTEGER NOT NULL DEFAULT 1,
    updated_by TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS root_platform_types (
    id TEXT PRIMARY KEY,
    group_key TEXT NOT NULL,
    type_key TEXT NOT NULL,
    label TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_by TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    UNIQUE (group_key, type_key)
  );

  CREATE TABLE IF NOT EXISTS qr_moderation_cases (
    id TEXT PRIMARY KEY,
    qr_code_id TEXT NOT NULL REFERENCES qr_codes(id) ON DELETE CASCADE,
    reason_code TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'open',
    reviewed_by TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    resolved_at TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS customers (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    customer_code TEXT NOT NULL,
    full_name TEXT NOT NULL,
    mobile_e164 TEXT NOT NULL,
    email TEXT NOT NULL DEFAULT '',
    mobile_verified_at TEXT NOT NULL DEFAULT '',
    preferred_language TEXT NOT NULL DEFAULT 'en',
    source TEXT NOT NULL DEFAULT 'manual',
    customer_group TEXT NOT NULL DEFAULT 'new',
    tags_json TEXT NOT NULL DEFAULT '[]',
    total_purchases INTEGER NOT NULL DEFAULT 0,
    lifetime_order_value REAL NOT NULL DEFAULT 0,
    last_purchase_at TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'archived')),
    version INTEGER NOT NULL DEFAULT 1,
    created_by TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (business_id, mobile_e164),
    UNIQUE (business_id, customer_code)
  );
  CREATE INDEX IF NOT EXISTS idx_customers_biz_status ON customers(business_id, status, created_at DESC);

  CREATE TABLE IF NOT EXISTS customer_groups (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    group_type TEXT NOT NULL DEFAULT 'manual',
    color TEXT NOT NULL DEFAULT '#BEF264',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    UNIQUE (business_id, name)
  );

  CREATE TABLE IF NOT EXISTS customer_group_members (
    id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL REFERENCES customer_groups(id) ON DELETE CASCADE,
    customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    added_at TEXT NOT NULL,
    UNIQUE (group_id, customer_id)
  );

  CREATE TABLE IF NOT EXISTS customer_consents (
    id TEXT PRIMARY KEY,
    customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'sms', 'email')),
    purpose TEXT NOT NULL DEFAULT 'marketing',
    is_granted INTEGER NOT NULL DEFAULT 0,
    recorded_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS customer_followups (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    reminder_at TEXT NOT NULL,
    priority TEXT NOT NULL DEFAULT 'normal',
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'cancelled')),
    completed_at TEXT NOT NULL DEFAULT '',
    created_by TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS customer_notes (
    id TEXT PRIMARY KEY,
    customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    note TEXT NOT NULL,
    created_by TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    deleted_at TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS coupon_claims (
    id TEXT PRIMARY KEY,
    coupon_id TEXT NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
    business_id TEXT NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    membership_id TEXT REFERENCES loyalty_memberships(id) ON DELETE SET NULL,
    claim_token_hash TEXT NOT NULL UNIQUE,
    claim_status TEXT NOT NULL DEFAULT 'claimed' CHECK (claim_status IN ('claimed', 'redeemed', 'expired', 'cancelled')),
    rules_snapshot TEXT NOT NULL DEFAULT '{}',
    claimed_at TEXT NOT NULL,
    expires_at TEXT NOT NULL DEFAULT '',
    redeemed_at TEXT NOT NULL DEFAULT ''
  );
  CREATE INDEX IF NOT EXISTS idx_coupon_claims_coupon ON coupon_claims(coupon_id, claim_status);

  CREATE TABLE IF NOT EXISTS coupon_qr_links (
    id TEXT PRIMARY KEY,
    coupon_id TEXT NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
    qr_code_id TEXT NOT NULL REFERENCES qr_codes(id) ON DELETE CASCADE,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    UNIQUE (coupon_id, qr_code_id)
  );

  CREATE TABLE IF NOT EXISTS business_members (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_key TEXT NOT NULL DEFAULT 'staff',
    membership_status TEXT NOT NULL DEFAULT 'active' CHECK (membership_status IN ('active', 'suspended')),
    permission_version INTEGER NOT NULL DEFAULT 1,
    invited_by TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (business_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS roles (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL DEFAULT '',
    name TEXT NOT NULL,
    role_key TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    is_system_role INTEGER NOT NULL DEFAULT 0,
    permissions_json TEXT NOT NULL DEFAULT '[]',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS staff_invitations (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    invited_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    contact TEXT NOT NULL,
    role_key TEXT NOT NULL DEFAULT 'staff',
    token_hash TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'expired', 'cancelled')),
    expires_at TEXT NOT NULL,
    accepted_by TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS staff_activity_logs (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    actor_user_id TEXT NOT NULL DEFAULT '',
    action TEXT NOT NULL,
    resource_type TEXT NOT NULL DEFAULT '',
    resource_id TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS outbox_events (
    id TEXT PRIMARY KEY,
    event_type TEXT NOT NULL,
    aggregate_id TEXT NOT NULL DEFAULT '',
    payload_json TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'pending',
    attempts INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS qr_content_operations (
    qr_id TEXT NOT NULL REFERENCES qr_codes(id) ON DELETE CASCADE,
    idempotency_key TEXT NOT NULL,
    operation TEXT NOT NULL,
    response_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (qr_id, idempotency_key, operation)
  );

  CREATE TABLE IF NOT EXISTS qr_links (
    id TEXT PRIMARY KEY,
    qr_code_id TEXT NOT NULL REFERENCES qr_codes(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    link_type TEXT NOT NULL DEFAULT 'website',
    destination_url TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_qr_links_order ON qr_links(qr_code_id, sort_order);

  CREATE TABLE IF NOT EXISTS qr_link_clicks (
    id TEXT PRIMARY KEY,
    qr_link_id TEXT NOT NULL REFERENCES qr_links(id) ON DELETE CASCADE,
    device_type TEXT NOT NULL DEFAULT 'mobile',
    clicked_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_link_clicks_date ON qr_link_clicks(qr_link_id, clicked_at);

  CREATE TABLE IF NOT EXISTS uploads (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    business_id TEXT NOT NULL,
    original_name TEXT NOT NULL,
    storage_key TEXT NOT NULL,
    file_url TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'ready',
    created_at TEXT NOT NULL,
    deleted_at TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS qr_files (
    id TEXT PRIMARY KEY,
    qr_code_id TEXT NOT NULL REFERENCES qr_codes(id) ON DELETE CASCADE,
    upload_id TEXT DEFAULT '',
    title TEXT NOT NULL,
    file_url TEXT NOT NULL,
    mime_type TEXT NOT NULL DEFAULT 'application/pdf',
    size_bytes INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_qr_files_order ON qr_files(qr_code_id, sort_order);

  CREATE TABLE IF NOT EXISTS menus (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    qr_code_id TEXT DEFAULT '',
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    currency TEXT NOT NULL DEFAULT 'INR',
    language TEXT NOT NULL DEFAULT 'en',
    logo_url TEXT DEFAULT '',
    theme_json TEXT DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS menu_categories (
    id TEXT PRIMARY KEY,
    menu_id TEXT NOT NULL REFERENCES menus(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS menu_items (
    id TEXT PRIMARY KEY,
    menu_id TEXT NOT NULL REFERENCES menus(id) ON DELETE CASCADE,
    category_id TEXT NOT NULL REFERENCES menu_categories(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    price REAL NOT NULL DEFAULT 0,
    sale_price REAL,
    food_type TEXT NOT NULL DEFAULT 'veg',
    image_url TEXT DEFAULT '',
    is_available INTEGER NOT NULL DEFAULT 1,
    is_bestseller INTEGER NOT NULL DEFAULT 0,
    variants_json TEXT DEFAULT '[]',
    addons_json TEXT DEFAULT '[]',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_menu_items_menu ON menu_items(menu_id, sort_order);

  CREATE TABLE IF NOT EXISTS enquiries (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    customer_name TEXT NOT NULL DEFAULT '',
    customer_phone TEXT NOT NULL DEFAULT '',
    message TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS subscription_checkouts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    plan_id TEXT NOT NULL,
    billing_cycle TEXT NOT NULL DEFAULT 'monthly',
    provider TEXT NOT NULL DEFAULT 'razorpay',
    provider_subscription_id TEXT DEFAULT '',
    payment_link_id TEXT NOT NULL DEFAULT '',
    payment_url TEXT NOT NULL DEFAULT '',
    amount_paise INTEGER NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'INR',
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS payments (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    checkout_id TEXT DEFAULT '',
    plan_id TEXT NOT NULL,
    provider TEXT NOT NULL,
    provider_payment_id TEXT NOT NULL,
    amount_paise INTEGER NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'INR',
    status TEXT NOT NULL DEFAULT 'paid',
    paid_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS invoices (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    payment_id TEXT NOT NULL,
    invoice_number TEXT NOT NULL,
    plan_name TEXT NOT NULL,
    amount_paise INTEGER NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'INR',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS subscription_history (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    from_plan TEXT NOT NULL,
    to_plan TEXT NOT NULL,
    action TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS subscriptions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    plan_id TEXT NOT NULL,
    provider TEXT NOT NULL DEFAULT 'razorpay',
    provider_subscription_id TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'active',
    billing_cycle TEXT NOT NULL DEFAULT 'monthly',
    starts_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    auto_renew INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS payment_webhook_events (
    id TEXT PRIMARY KEY,
    provider TEXT NOT NULL,
    event_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    payload TEXT NOT NULL,
    processed_at TEXT NOT NULL,
    UNIQUE(provider, event_id)
  );

  CREATE TABLE IF NOT EXISTS subscription_preferences (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    renewal_reminders INTEGER NOT NULL DEFAULT 1,
    expiry_notifications INTEGER NOT NULL DEFAULT 1,
    payment_notifications INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS daily_tasks (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    is_done INTEGER NOT NULL DEFAULT 0,
    task_date TEXT NOT NULL
  );
`);

for (const [table, column, definition] of [
  ['qr_codes', 'is_archived', 'INTEGER NOT NULL DEFAULT 0'],
  ['qr_codes', 'archived_previous_status', "TEXT NOT NULL DEFAULT 'active'"],
  ['qr_codes', 'archived_at', "TEXT NOT NULL DEFAULT ''"],
  ['qr_contents', 'content_version', 'INTEGER NOT NULL DEFAULT 1'],
  ['qr_contents', 'content_json', "TEXT NOT NULL DEFAULT '{}'"],
  ['qr_contents', 'expires_at', "TEXT NOT NULL DEFAULT ''"],
  ['qr_contents', 'fallback_mode', "TEXT NOT NULL DEFAULT 'business_page'"],
  ['qr_content_history', 'title', "TEXT NOT NULL DEFAULT ''"],
  ['qr_content_history', 'content_version', 'INTEGER NOT NULL DEFAULT 1'],
  ['qr_content_history', 'content_json', "TEXT NOT NULL DEFAULT '{}'"],
  ['qr_content_history', 'expires_at', "TEXT NOT NULL DEFAULT ''"],
  ['qr_content_history', 'fallback_mode', "TEXT NOT NULL DEFAULT 'business_page'"],
  ['qr_content_history', 'change_type', "TEXT NOT NULL DEFAULT 'update'"],
  ['qr_content_history', 'restored_from_version', 'INTEGER'],
  ['qr_content_history', 'changed_by', "TEXT NOT NULL DEFAULT ''"],
  ['qr_content_history', 'change_reason', "TEXT NOT NULL DEFAULT ''"],
  ['scan_events', 'content_version', 'INTEGER NOT NULL DEFAULT 1'],
  ['notifications', 'category', "TEXT NOT NULL DEFAULT 'qr_activity'"],
  ['notifications', 'notification_type', "TEXT NOT NULL DEFAULT 'general'"],
  ['notifications', 'event_key', "TEXT NOT NULL DEFAULT ''"],
  ['notifications', 'deleted_at', "TEXT NOT NULL DEFAULT ''"],
  ['users', 'full_name', "TEXT NOT NULL DEFAULT ''"],
  ['users', 'profile_image_url', "TEXT NOT NULL DEFAULT ''"],
  ['users', 'active_business_id', "TEXT NOT NULL DEFAULT ''"],
  ['users', 'status', "TEXT NOT NULL DEFAULT 'active'"],
  ['qr_codes', 'moderation_status', "TEXT NOT NULL DEFAULT 'active'"],
  ['coupons', 'name', "TEXT NOT NULL DEFAULT ''"],
  ['coupons', 'description', "TEXT NOT NULL DEFAULT ''"],
  ['coupons', 'minimum_purchase', 'REAL NOT NULL DEFAULT 0'],
  ['coupons', 'maximum_discount', 'REAL NOT NULL DEFAULT 0'],
  ['coupons', 'claim_limit', 'INTEGER NOT NULL DEFAULT 100'],
  ['coupons', 'total_claimed', 'INTEGER NOT NULL DEFAULT 0'],
  ['coupons', 'status', "TEXT NOT NULL DEFAULT 'active'"],
  ['coupons', 'terms', "TEXT NOT NULL DEFAULT ''"],
  ['coupon_claims', 'membership_id', 'TEXT REFERENCES loyalty_memberships(id) ON DELETE SET NULL'],
  ['loyalty_redemptions', 'customer_claim_id', "TEXT NOT NULL DEFAULT ''"],
  ['loyalty_redemptions', 'purchase_amount', 'REAL NOT NULL DEFAULT 0'],
  ['loyalty_redemptions', 'discount_amount', 'REAL NOT NULL DEFAULT 0'],
  ['loyalty_redemptions', 'final_order_amount', 'REAL NOT NULL DEFAULT 0'],
  ['loyalty_redemptions', 'remaining_points', 'INTEGER NOT NULL DEFAULT 0'],
  ['loyalty_programs', 'purchase_amount_per_point', 'REAL NOT NULL DEFAULT 10'],
  ['loyalty_programs', 'minimum_purchase', 'REAL NOT NULL DEFAULT 0'],
  ['loyalty_programs', 'welcome_bonus_points', 'INTEGER NOT NULL DEFAULT 0'],
  ['loyalty_programs', 'referral_bonus_points', 'INTEGER NOT NULL DEFAULT 0'],
  ['loyalty_programs', 'points_expiry_days', 'INTEGER NOT NULL DEFAULT 365'],
  ['subscription_checkouts', 'payment_link_id', "TEXT NOT NULL DEFAULT ''"],
  ['subscription_checkouts', 'payment_url', "TEXT NOT NULL DEFAULT ''"],
]) {
  await addColumnIfMissing(table, column, definition);
}

await db.exec(`
  CREATE INDEX IF NOT EXISTS idx_coupon_claims_membership_status
    ON coupon_claims(membership_id, claim_status, claimed_at DESC);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_coupon_claims_one_active_member_coupon
    ON coupon_claims(membership_id, coupon_id) WHERE membership_id IS NOT NULL AND claim_status = 'claimed';
  CREATE INDEX IF NOT EXISTS idx_loyalty_reward_claims_member_status
    ON loyalty_reward_claims(membership_id, claim_status, created_at DESC);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_loyalty_reward_claims_one_pending_member_reward
    ON loyalty_reward_claims(membership_id, reward_id) WHERE claim_status = 'pending';
  CREATE UNIQUE INDEX IF NOT EXISTS idx_loyalty_redemptions_customer_claim
    ON loyalty_redemptions(customer_claim_id) WHERE customer_claim_id <> '';
`);

await db.exec(`
  CREATE TABLE IF NOT EXISTS product_categories (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    parent_id TEXT REFERENCES product_categories(id) ON DELETE SET NULL,
    name TEXT NOT NULL COLLATE NOCASE,
    description TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    is_archived INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(business_id, name)
  );

  CREATE TABLE IF NOT EXISTS product_variants (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    sku TEXT NOT NULL,
    attributes_json TEXT NOT NULL,
    mrp_minor INTEGER,
    selling_price_minor INTEGER NOT NULL,
    cost_price_minor INTEGER,
    is_active INTEGER NOT NULL DEFAULT 1,
    version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(product_id, sku),
    UNIQUE(product_id, attributes_json)
  );

  CREATE TABLE IF NOT EXISTS product_images (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    variant_id TEXT REFERENCES product_variants(id) ON DELETE CASCADE,
    upload_id TEXT REFERENCES uploads(id) ON DELETE SET NULL,
    image_url TEXT NOT NULL,
    alt_text TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_primary INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS inventory_balances (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    variant_id TEXT REFERENCES product_variants(id) ON DELETE CASCADE,
    available_milli INTEGER NOT NULL DEFAULT 0 CHECK (available_milli >= 0),
    reserved_milli INTEGER NOT NULL DEFAULT 0 CHECK (reserved_milli >= 0),
    updated_at TEXT NOT NULL
  );
  CREATE UNIQUE INDEX IF NOT EXISTS idx_inventory_simple_product
    ON inventory_balances(business_id, product_id) WHERE variant_id IS NULL;
  CREATE UNIQUE INDEX IF NOT EXISTS idx_inventory_product_variant
    ON inventory_balances(business_id, variant_id) WHERE variant_id IS NOT NULL;

  CREATE TABLE IF NOT EXISTS inventory_movements (
    id TEXT PRIMARY KEY,
    inventory_id TEXT NOT NULL REFERENCES inventory_balances(id) ON DELETE CASCADE,
    movement_type TEXT NOT NULL CHECK (movement_type IN ('opening_stock','stock_in','stock_out','sale','return','adjustment','damage')),
    quantity_change_milli INTEGER NOT NULL CHECK (quantity_change_milli <> 0),
    previous_quantity_milli INTEGER NOT NULL,
    new_quantity_milli INTEGER NOT NULL CHECK (new_quantity_milli >= 0),
    reason TEXT NOT NULL DEFAULT '',
    reference_number TEXT NOT NULL DEFAULT '',
    idempotency_key TEXT NOT NULL,
    performed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL,
    UNIQUE(inventory_id, idempotency_key),
    CHECK (new_quantity_milli = previous_quantity_milli + quantity_change_milli)
  );

  CREATE TABLE IF NOT EXISTS catalogues (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    selection_mode TEXT NOT NULL DEFAULT 'manual' CHECK (selection_mode IN ('manual','all_products')),
    settings_json TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
    qr_code_id TEXT UNIQUE REFERENCES qr_codes(id) ON DELETE SET NULL,
    version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS catalogue_products (
    id TEXT PRIMARY KEY,
    catalogue_id TEXT NOT NULL REFERENCES catalogues(id) ON DELETE CASCADE,
    product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_featured INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    UNIQUE(catalogue_id, product_id)
  );

  CREATE TABLE IF NOT EXISTS product_activity_logs (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    metadata_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS product_price_history (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    previous_mrp_minor INTEGER,
    previous_selling_price_minor INTEGER NOT NULL,
    new_mrp_minor INTEGER,
    new_selling_price_minor INTEGER NOT NULL,
    change_reason TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS product_import_jobs (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'preview' CHECK (status IN ('preview','processing','completed','failed')),
    total_rows INTEGER NOT NULL DEFAULT 0,
    valid_rows INTEGER NOT NULL DEFAULT 0,
    invalid_rows INTEGER NOT NULL DEFAULT 0,
    preview_json TEXT NOT NULL DEFAULT '[]',
    idempotency_key TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS product_import_errors (
    id TEXT PRIMARY KEY,
    job_id TEXT NOT NULL REFERENCES product_import_jobs(id) ON DELETE CASCADE,
    row_number INTEGER NOT NULL,
    field_name TEXT NOT NULL DEFAULT '',
    error_code TEXT NOT NULL,
    message TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS product_analytics_events (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    catalogue_id TEXT REFERENCES catalogues(id) ON DELETE CASCADE,
    product_id TEXT REFERENCES products(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL CHECK (event_type IN ('catalogue_view','product_view','enquiry','share')),
    source_slug TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_product_categories_business ON product_categories(business_id, is_archived, sort_order);
  CREATE INDEX IF NOT EXISTS idx_product_variants_product ON product_variants(product_id, is_active);
  CREATE INDEX IF NOT EXISTS idx_product_images_product ON product_images(product_id, variant_id, sort_order);
  CREATE INDEX IF NOT EXISTS idx_inventory_business_product ON inventory_balances(business_id, product_id);
  CREATE INDEX IF NOT EXISTS idx_inventory_movements_inventory ON inventory_movements(inventory_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_catalogues_business_status ON catalogues(business_id, status, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_catalogue_products_order ON catalogue_products(catalogue_id, sort_order);
  CREATE INDEX IF NOT EXISTS idx_product_analytics_business_date ON product_analytics_events(business_id, created_at DESC);
  CREATE TABLE IF NOT EXISTS schema_migrations (
    id TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL
  );
`);

for (const [column, definition] of [
  ['sku', "TEXT NOT NULL DEFAULT ''"],
  ['barcode', "TEXT NOT NULL DEFAULT ''"],
  ['brand', "TEXT NOT NULL DEFAULT ''"],
  ['category_id', 'TEXT REFERENCES product_categories(id) ON DELETE SET NULL'],
  ['mrp_minor', 'INTEGER NOT NULL DEFAULT 0'],
  ['selling_price_minor', 'INTEGER NOT NULL DEFAULT 0'],
  ['cost_price_minor', 'INTEGER NOT NULL DEFAULT 0'],
  ['currency', "TEXT NOT NULL DEFAULT 'INR'"],
  ['unit', "TEXT NOT NULL DEFAULT 'piece'"],
  ['tax_rate', 'REAL NOT NULL DEFAULT 0'],
  ['track_inventory', 'INTEGER NOT NULL DEFAULT 1'],
  ['low_stock_threshold_milli', 'INTEGER NOT NULL DEFAULT 5000'],
  ['is_featured', 'INTEGER NOT NULL DEFAULT 0'],
  ['has_variants', 'INTEGER NOT NULL DEFAULT 0'],
  ['idempotency_key', "TEXT NOT NULL DEFAULT ''"],
  ['status', "TEXT NOT NULL DEFAULT 'published'"],
  ['version', 'INTEGER NOT NULL DEFAULT 1'],
  ['is_archived', 'INTEGER NOT NULL DEFAULT 0'],
  ['archived_at', "TEXT NOT NULL DEFAULT ''"],
  ['updated_at', "TEXT NOT NULL DEFAULT ''"],
]) {
  await addColumnIfMissing('products', column, definition);
}

await db.exec('CREATE INDEX IF NOT EXISTS idx_products_business_status ON products(business_id, status, is_archived, created_at DESC);');

await db.exec(`
  CREATE UNIQUE INDEX IF NOT EXISTS idx_products_business_sku
    ON products(business_id, sku COLLATE NOCASE) WHERE sku <> '' AND is_archived = 0;
  CREATE UNIQUE INDEX IF NOT EXISTS idx_products_business_barcode
    ON products(business_id, barcode COLLATE NOCASE) WHERE barcode <> '' AND is_archived = 0;
  CREATE UNIQUE INDEX IF NOT EXISTS idx_products_business_idempotency
    ON products(business_id, idempotency_key) WHERE idempotency_key <> '';
`);

const caseInsensitiveIndexes = [
  {
    name: 'idx_products_business_sku_ci',
    duplicates: "SELECT 1 FROM products WHERE sku <> '' AND is_archived = 0 GROUP BY business_id, LOWER(sku) HAVING COUNT(*) > 1 LIMIT 1",
    create: "CREATE UNIQUE INDEX IF NOT EXISTS idx_products_business_sku_ci ON products(business_id, LOWER(sku)) WHERE sku <> '' AND is_archived = 0",
  },
  {
    name: 'idx_products_business_barcode_ci',
    duplicates: "SELECT 1 FROM products WHERE barcode <> '' AND is_archived = 0 GROUP BY business_id, LOWER(barcode) HAVING COUNT(*) > 1 LIMIT 1",
    create: "CREATE UNIQUE INDEX IF NOT EXISTS idx_products_business_barcode_ci ON products(business_id, LOWER(barcode)) WHERE barcode <> '' AND is_archived = 0",
  },
  {
    name: 'idx_product_categories_business_name_ci',
    duplicates: 'SELECT 1 FROM product_categories GROUP BY business_id, LOWER(name) HAVING COUNT(*) > 1 LIMIT 1',
    create: 'CREATE UNIQUE INDEX IF NOT EXISTS idx_product_categories_business_name_ci ON product_categories(business_id, LOWER(name))',
  },
  {
    name: 'idx_product_variants_product_sku_ci',
    duplicates: 'SELECT 1 FROM product_variants GROUP BY product_id, LOWER(sku) HAVING COUNT(*) > 1 LIMIT 1',
    create: 'CREATE UNIQUE INDEX IF NOT EXISTS idx_product_variants_product_sku_ci ON product_variants(product_id, LOWER(sku))',
  },
];

for (const index of caseInsensitiveIndexes) {
  if (db.isPostgres && await db.prepare(index.duplicates).get()) {
    Logger.warn(`[database] skipped ${index.name}; existing case-insensitive duplicates need cleanup`);
    continue;
  }
  await db.exec(index.create);
}

const productMigration = await db.prepare('SELECT id FROM schema_migrations WHERE id = ?').get('product_catalogue_v1');
if (!productMigration) {
  await db.exec(`
    UPDATE products SET
      sku = CASE WHEN sku = '' THEN 'LEGACY-' || substr(id, 1, 8) ELSE sku END,
      mrp_minor = CASE WHEN mrp_minor = 0 AND price > 0 THEN CAST(ROUND(price * 100) AS INTEGER) ELSE mrp_minor END,
      selling_price_minor = CASE
        WHEN selling_price_minor = 0 AND sale_price > 0 THEN CAST(ROUND(sale_price * 100) AS INTEGER)
        WHEN selling_price_minor = 0 AND price > 0 THEN CAST(ROUND(price * 100) AS INTEGER)
        ELSE selling_price_minor
      END,
      updated_at = CASE WHEN updated_at = '' THEN created_at ELSE updated_at END,
      status = CASE WHEN is_available = 1 THEN 'published' ELSE 'hidden' END
  `);

  const legacyCategories = await db.prepare(`
    SELECT DISTINCT business_id, category FROM products WHERE category <> ''
  `).all();
  for (const category of legacyCategories) {
    const name = String(category.category || 'General').slice(0, 150);
    const existing = await db.prepare('SELECT id FROM product_categories WHERE business_id = ? AND LOWER(name) = LOWER(?)').get(category.business_id, name);
    const categoryId = existing?.id || `legacy-${randomUUID()}`;
    if (!existing) {
      await db.prepare('INSERT INTO product_categories (id, business_id, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
        .run(categoryId, category.business_id, name, new Date().toISOString(), new Date().toISOString());
    }
    await db.prepare('UPDATE products SET category_id = ? WHERE business_id = ? AND category = ? AND (category_id IS NULL OR category_id = \'\')')
      .run(categoryId, category.business_id, category.category);
  }

  const legacyProducts = await db.prepare('SELECT id, business_id, stock FROM products').all();
  for (const product of legacyProducts) {
    const balance = await db.prepare('SELECT id FROM inventory_balances WHERE business_id = ? AND product_id = ? AND variant_id IS NULL')
      .get(product.business_id, product.id);
    if (!balance) {
      await db.prepare('INSERT INTO inventory_balances (id, business_id, product_id, available_milli, updated_at) VALUES (?, ?, ?, ?, ?)')
        .run(randomUUID(), product.business_id, product.id, Math.max(0, Math.trunc(Number(product.stock || 0))) * 1000, new Date().toISOString());
    }
  }
  await db.prepare('INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)').run('product_catalogue_v1', new Date().toISOString());
}

for (const [column, definition] of [
  ['device_type', 'TEXT'],
  ['browser_type', 'TEXT'],
  ['content_version', 'INTEGER NOT NULL DEFAULT 1'],
  ['visit_id', "TEXT NOT NULL DEFAULT ''"],
]) {
  await addColumnIfMissing('scan_events', column, definition);
}

await db.exec(`
  CREATE UNIQUE INDEX IF NOT EXISTS idx_scan_events_qr_visit
  ON scan_events(qr_code_id, visit_id)
  WHERE visit_id <> '';
`);

// Ensure extended columns exist on offers
for (const [col, def] of [
  ['description', "TEXT DEFAULT ''"],
  ['discount_type', "TEXT DEFAULT 'percentage'"],
  ['discount_value', 'REAL DEFAULT 0'],
  ['start_date', "TEXT DEFAULT ''"],
  ['end_date', "TEXT DEFAULT ''"],
  ['qr_code_id', "TEXT DEFAULT ''"],
  ['minimum_purchase', 'REAL DEFAULT 0'],
  ['maximum_discount', 'REAL DEFAULT 0'],
  ['banner_url', "TEXT DEFAULT ''"],
  ['terms', "TEXT DEFAULT ''"],
  ['theme_json', "TEXT DEFAULT '{}'"],
  ['contact_json', "TEXT DEFAULT '{}'"],
  ['coupon_code', "TEXT DEFAULT ''"],
  ['usage_limit', 'INTEGER DEFAULT 0'],
  ['updated_at', "TEXT DEFAULT ''"],
]) {
  await addColumnIfMissing('offers', col, def);
}

// Ensure extended columns exist on business_profiles
for (const col of ['description', 'phone', 'website', 'logo_url']) {
  await addColumnIfMissing('business_profiles', col, "TEXT DEFAULT ''");
}

for (const [table, column, definition] of [
  ['otps', 'attempts', 'INTEGER NOT NULL DEFAULT 0'],
  ['pending_signups', 'otp_attempts', 'INTEGER NOT NULL DEFAULT 0'],
]) {
  await addColumnIfMissing(table, column, definition);
}
await db.exec('CREATE INDEX IF NOT EXISTS idx_otps_expiry ON otps(expires_at);');
await db.exec('CREATE INDEX IF NOT EXISTS idx_pending_signups_expiry ON pending_signups(expires_at);');

export default db;
