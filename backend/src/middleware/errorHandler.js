import ServerError from '../utils/serverError.js';
import Logger from '../service/logger/index.js';

const errorHandler = (err, _req, res, _next) => {
  if (err instanceof ServerError) {
    const errorInfo = err.info();
    if (errorInfo.httpStatusCode === 403 || errorInfo.httpStatusCode === 401 || errorInfo.httpStatusCode === 400) {
      Logger.warn(`[API ${errorInfo.httpStatusCode}] ${err.message || err.code}`);
    } else {
      Logger.error(err.message || err.code, { stack: err.stack });
    }
    if (res.headersSent) return;
    return res.status(errorInfo.httpStatusCode).json(errorInfo.body);
  }

  Logger.error('API request failed:', err?.message || 'Unknown error');
  if (res.headersSent) return;

  if (String(err?.message || '').includes('UNIQUE constraint failed')) {
    return res.status(409).json({ error: 'A record with this value already exists.' });
  }

  return res.status(500).json({ error: 'Something went wrong. Please try again.' });
};

export default errorHandler;
