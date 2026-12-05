import http from 'node:http';
import { networkInterfaces } from 'node:os';
import env from './config/env.js';
import Logger from './service/logger/index.js';
import app from './app.js';
import db from './service/database/index.js';
import { processDueContentSchedules } from './components/qr/qrContentService.js';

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

async function processSchedules() {
  if (processingDueSchedules) return;
  processingDueSchedules = true;
  try {
    await processDueContentSchedules(db);
  } catch {
    // A later interval retries due schedules. Do not log customer content or provider data.
  } finally {
    processingDueSchedules = false;
  }
}

const scheduleTimer = setInterval(() => { void processSchedules(); }, 15_000);
scheduleTimer.unref();
void processSchedules();

Logger.info(`ENV : ${nodeEnv}`);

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

function shutdown() {
  clearInterval(scheduleTimer);
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

process.on('uncaughtException', (error) => {
  Logger.error(`uncaughtException: ${error?.message || error}`);
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  const errorMsg = reason instanceof Error ? (reason.stack || reason.message) : String(reason);
  Logger.error(`unhandledRejection: ${errorMsg}`);
});
