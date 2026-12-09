import ServerError from '../utils/serverError.js';
import Logger from '../service/logger/index.js';

function respondWithRequestId(req, res, status, body) {
  return res.status(status).json({
    ...body,
    request_id: req.requestId || null,
  });
}

const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  if (err instanceof ServerError) {
    const errorInfo = err.info();
    if (errorInfo.httpStatusCode === 403 || errorInfo.httpStatusCode === 401 || errorInfo.httpStatusCode === 400) {
      Logger.warn(`[API ${errorInfo.httpStatusCode}] ${err.code}`);
    } else {
      Logger.error(`[API ${errorInfo.httpStatusCode}] ${err.code}`);
    }
    return respondWithRequestId(req, res, errorInfo.httpStatusCode, errorInfo.body);
  }

  if (err?.type === 'entity.too.large') {
    return respondWithRequestId(req, res, 413, { success: false, code: 'REQUEST_TOO_LARGE', error: 'Request body is too large.' });
  }
  if (err?.type === 'entity.parse.failed') {
    return respondWithRequestId(req, res, 400, { success: false, code: 'INVALID_JSON', error: 'Request body must contain valid JSON.' });
  }
  if (err?.type === 'encoding.unsupported' || err?.type === 'charset.unsupported') {
    return respondWithRequestId(req, res, 415, { success: false, code: 'UNSUPPORTED_REQUEST_ENCODING', error: 'Request encoding is not supported.' });
  }

  const databaseConflict =
    ['23505', '23503', '23514', '23502'].includes(err?.code)
    || String(err?.code || '').startsWith('SQLITE_CONSTRAINT_')
    || Number(err?.errcode) === 19
    || /(?:UNIQUE|FOREIGN KEY|CHECK|NOT NULL) constraint failed/i.test(String(err?.message || ''));
  if (databaseConflict) {
    return respondWithRequestId(req, res, 409, { success: false, code: 'RECORD_CONFLICT', error: 'The request conflicts with an existing or related record.' });
  }

  const status = Number(err?.statusCode ?? err?.status);
  const publicStatusMessages = {
    400: 'The request could not be processed.',
    401: 'Authentication is required.',
    403: 'You do not have access to this resource.',
    404: 'The requested resource was not found.',
    405: 'This request method is not supported.',
    409: 'The request conflicts with current data.',
    413: 'Request body is too large.',
    415: 'The request format is not supported.',
    422: 'The request data is invalid.',
    429: 'Too many requests. Please try again later.',
    502: 'A required service could not complete the request.',
    503: 'A required service is temporarily unavailable.',
    504: 'A required service took too long to respond.',
  };
  if (Number.isInteger(status) && Object.hasOwn(publicStatusMessages, status)) {
    const trustedMessage = ['RazorpayError', 'QrContentError'].includes(err?.name) && typeof err?.message === 'string'
      ? err.message
      : publicStatusMessages[status];
    const safeCode = ['RazorpayError', 'QrContentError'].includes(err?.name)
      && /^[A-Z][A-Z0-9_]{1,79}$/.test(String(err?.code || ''))
      ? err.code
      : `HTTP_${status}`;
    Logger.warn(`[API ${status}] ${safeCode} request=${req.requestId || 'unknown'}`);
    return respondWithRequestId(req, res, status, { success: false, code: safeCode, error: trustedMessage });
  }

  const safeCode = /^[A-Z][A-Z0-9_]{1,79}$/.test(String(err?.code || '')) ? err.code : 'INTERNAL_ERROR';
  Logger.error(`[API 500] ${safeCode} request=${req.requestId || 'unknown'}`);
  return respondWithRequestId(req, res, 500, { success: false, code: safeCode, error: 'Something went wrong. Please try again.' });
};

export default errorHandler;
