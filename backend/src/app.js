import cors from 'cors';
import { randomUUID } from 'node:crypto';
import express from 'express';
import helmet from 'helmet';
import env from './config/env.js';
import constant from './config/constant.js';
import Logger from './service/logger/index.js';
import errorHandler from './middleware/errorHandler.js';
import apiRoutes from './routes/app.route.js';
import publicQrRoutes from './routes/publicQr.route.js';
import uploadRoutes from './routes/upload.route.js';

const app = express();
app.set('trust proxy', 1);

const allowedOrigins = (env.corsOrigin || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.disable('x-powered-by');
app.use((req, res, next) => {
  const suppliedId = String(req.get('x-request-id') || '');
  const reqId = /^[A-Za-z0-9._:-]{1,100}$/.test(suppliedId) ? suppliedId : randomUUID();
  req.requestId = reqId;
  res.setHeader('X-Request-Id', reqId);
  next();
});
app.use(helmet({
  contentSecurityPolicy: false,
}));

const isOriginAllowed = (origin) => !origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin);

app.use((req, res, next) => {
  const origin = req.get('origin');
  if (!isOriginAllowed(origin)) {
    return res.status(403).json({ success: false, code: 'ORIGIN_NOT_ALLOWED', request_id: req.requestId });
  }
  return next();
});

app.use(cors({
  origin(origin, callback) {
    return callback(null, isOriginAllowed(origin));
  },
}));

// Authenticate uploads before parsing their larger base64 request bodies.
app.use('/api/upload', uploadRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/v1/upload', uploadRoutes);
app.use('/api/v1/uploads', uploadRoutes);

// Public interaction payloads are small; parse them with a tighter limit before the general API parser.
app.use('/api/public/qr', express.json({ limit: '64kb' }));
app.use('/api/v1/public/qr', express.json({ limit: '64kb' }));
app.use('/api/customer/enquiries', express.json({ limit: '64kb' }));
app.use('/api/v1/customer/enquiries', express.json({ limit: '64kb' }));

app.use(express.json({
  limit: '1mb',
  verify(req, _res, buffer) {
    const cleanUrl = String(req.originalUrl || '').split('?')[0];
    if (cleanUrl === '/api/payments/webhook/razorpay' || cleanUrl === '/api/v1/payments/webhook/razorpay') {
      req.rawBody = Buffer.from(buffer);
    }
  },
}));
app.use(express.urlencoded({ extended: true, limit: '8kb' }));

// Request logger
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    Logger.info(`🌐 [HTTP ${req.method}] ${req.path} -> Status: ${res.statusCode} (${ms}ms)`);
  });
  next();
});

// Static uploads & root health
app.use('/uploads', express.static(constant.uploadsDir));
app.get('/', (_req, res) => res.json({ name: 'ScanOffer API', status: 'online', health: '/api/health' }));

// Public QR scan & image routes
app.use('/', publicQrRoutes);

// API routes
app.use('/api', apiRoutes);
app.use('/api/v1', apiRoutes);

app.use('/api', (req, res) => {
  res.status(404).json({
    success: false,
    code: 'ROUTE_NOT_FOUND',
    request_id: req.requestId,
  });
});

// Global error handler
app.use(errorHandler);

export default app;
