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

const app = express();

const allowedOrigins = (env.corsOrigin || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.disable('x-powered-by');
app.use((req, res, next) => {
  const reqId = String(req.get('x-request-id') || randomUUID());
  req.requestId = reqId;
  res.setHeader('X-Request-Id', reqId);
  next();
});
app.use(helmet({
  contentSecurityPolicy: false,
}));

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('This origin is not allowed by CORS.'));
  },
}));

app.use(express.json({
  limit: '25mb',
  verify(req, _res, buffer) {
    const cleanUrl = String(req.originalUrl || '').split('?')[0];
    if (cleanUrl === '/api/payments/webhook/razorpay' || cleanUrl === '/api/v1/payments/webhook/razorpay') {
      req.rawBody = Buffer.from(buffer);
    }
  },
}));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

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
