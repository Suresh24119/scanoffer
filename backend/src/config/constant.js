import fs from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const backendRoot = resolve(__dirname, '..', '..');
const uploadsDir = process.env.VERCEL ? '/tmp/uploads' : join(backendRoot, 'uploads');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

export default {
  backendRoot,
  uploadsDir,
  tokenOptions: {
    algorithm: 'HS256',
    audience: 'scanoffer-mobile',
    issuer: 'scanoffer-api',
    expiresIn: '7d',
  },
};
