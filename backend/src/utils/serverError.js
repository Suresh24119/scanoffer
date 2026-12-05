import errorCodes from '../config/errorCode.js';

class ServerError extends Error {
  constructor(code, message, details) {
    if (!code) throw new Error('Error code is required in ServerError');
    super(message);
    this.name = 'ServerError';
    this.code = code;
    this.message = message;
    this.details = details;
  }

  info() {
    const errorObj = errorCodes.server[this.code];
    if (!errorObj) {
      return {
        httpStatusCode: 500,
        body: {
          code: 'internal_server_error',
          error: this.message || 'Internal server error',
          message: this.message || 'Internal server error',
        },
      };
    }

    const resolvedMessage = this.message || errorObj.body.message;
    return {
      httpStatusCode: errorObj.httpStatusCode,
      body: {
        code: errorObj.body.code,
        error: resolvedMessage,
        message: resolvedMessage,
        ...(this.details ? { details: this.details } : {}),
      },
    };
  }
}

export default ServerError;
