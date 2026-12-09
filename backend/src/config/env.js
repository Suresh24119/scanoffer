import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const backendRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
dotenv.config({ path: resolve(backendRoot, '.env') });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  host: process.env.HOST || '0.0.0.0',
  jwtSecret: process.env.JWT_SECRET || '',
  databaseUrl: process.env.DATABASE_URL || '',
  dbPath: process.env.DB_PATH || './data/scanoffer.sqlite',
  publicQrBaseUrl: process.env.PUBLIC_QR_BASE_URL?.trim() || '',
  corsOrigin: process.env.CORS_ORIGIN || '',
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpSecure: process.env.SMTP_SECURE === 'true',
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  fromEmail: process.env.FROM_EMAIL || '"ScanOffer" <no-reply@scanoffer.app>',
  adminEmail: process.env.ADMIN_EMAIL || '',
  adminPhone: process.env.ADMIN_PHONE || '',
  adminUsername: process.env.ADMIN_USERNAME || '',
  adminPassword: process.env.ADMIN_PASSWORD || '',
  adminSetupToken: process.env.ADMIN_SETUP_TOKEN || '',
};

export default env;
