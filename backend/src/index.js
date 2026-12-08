import http from 'node:http';
import { networkInterfaces } from 'node:os';
import env from './config/env.js';
import Logger from './service/logger/index.js';
import app from './app.js';
import db from './service/database/index.js';
import { processDueContentSchedules } from './components/qr/qrContentService.js';
import { processScheduledNotifications } from './components/notifications/notificationScheduler.js';

const { port, host, nodeEnv } = env;

function getLanIp() {
  const nets = networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return null;
}

const server = http.createServer(app);
let processingDueSchedules = false;
let processingNotifications = false;

async function processSchedules() {
  if (processingDueSchedules) return;
  processingDueSchedules = true;
  try {
    await db.withRequestContext(() => processDueContentSchedules(db));
  } catch {
    // A later interval retries due schedules. Do not log customer content or provider data.
  } finally {
    processingDueSchedules = false;
  }
}

async function processNotificationJobs() {
  if (processingNotifications) return;
  processingNotifications = true;
  try {
    await db.withRequestContext(() => processScheduledNotifications(db));
  } catch {
    // Retry on next interval tick.
  } finally {
    processingNotifications = false;
  }
}

const scheduleTimer = setInterval(() => { void processSchedules(); }, 15_000);
scheduleTimer.unref();
void processSchedules();

const notificationTimer = setInterval(() => { void processNotificationJobs(); }, 30_000);
notificationTimer.unref();
void processNotificationJobs();

Logger.info(`ENV : ${nodeEnv}`);

async function closeDatabaseAfterSchedules() {
  while (processingDueSchedules || processingNotifications) {
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  await db.close();
}

server.on('error', (error) => {
  const code = /^[A-Z0-9_]{1,80}$/.test(String(error?.code || '')) ? error.code : 'SERVER_ERROR';
  Logger.error(`[server] listener error (${code})`);
  if (!server.listening) {
    clearInterval(scheduleTimer);
    clearInterval(notificationTimer);
    void closeDatabaseAfterSchedules().catch(() => {
      Logger.error('[database] failed to close after listener startup failure');
    }).finally(() => process.exit(1));
  }
});

server.listen(port, host, () => {
  const lanIp = getLanIp();
  Logger.info('\n======================================================');
  Logger.info('🚀 ScanOffer API Server is running');
  Logger.info(`  - Local:   http://localhost:${port}`);
  if (lanIp) {
    Logger.info(`  - Network: http://${lanIp}:${port}`);
    Logger.info(`  - Health:  http://${lanIp}:${port}/api/health`);
  } else {
    Logger.info('  - Network: no non-loopback IPv4 address detected');
  }
  Logger.info('======================================================\n');
});

let isShuttingDown = false;
function shutdown() {
  if (isShuttingDown) return;
  isShuttingDown = true;
  clearInterval(scheduleTimer);
  clearInterval(notificationTimer);
  server.close(() => {
    void closeDatabaseAfterSchedules().then(() => process.exit(0)).catch(() => {
      Logger.error('[server] graceful shutdown failed');
      process.exit(1);
    });
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

process.on('uncaughtException', (error) => {
  const code = /^[A-Z0-9_]{1,80}$/.test(String(error?.code || '')) ? error.code : 'UNCAUGHT_EXCEPTION';
  Logger.error(`[process] ${code}`);
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  const code = reason instanceof Error && /^[A-Z0-9_]{1,80}$/.test(String(reason.code || ''))
    ? reason.code
    : 'UNHANDLED_REJECTION';
  Logger.error(`[process] ${code}`);
});
