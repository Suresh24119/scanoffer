const errorCodes = {
  server: {
    ERROR: {
      httpStatusCode: 400,
      body: {
        code: 'error',
        message: 'Something went wrong, please try again later.',
      },
    },
    INVALID_DATA: {
      httpStatusCode: 400,
      body: {
        code: 'invalid_data',
        message: 'Provided arguments are invalid or do not exist.',
      },
    },
    BAD_REQUEST: {
      httpStatusCode: 400,
      body: {
        code: 'bad_request',
        message: 'Bad request.',
      },
    },
    UNAUTHORIZED: {
      httpStatusCode: 401,
      body: {
        code: 'unauthorized',
        message: 'Sign in to continue.',
      },
    },
    FORBIDDEN: {
      httpStatusCode: 403,
      body: {
        code: 'forbidden',
        message: 'You are not authorised to access this module.',
      },
    },
    NOT_FOUND: {
      httpStatusCode: 404,
      body: {
        code: 'not_found',
        message: 'Resource not found.',
      },
    },
    CONFLICT: {
      httpStatusCode: 409,
      body: {
        code: 'conflict',
        message: 'Resource already exists.',
      },
    },
    INTERNAL_SERVER_ERROR: {
      httpStatusCode: 500,
      body: {
        code: 'internal_server_error',
        message: 'Something went wrong. Please try again.',
      },
    },
    PUBLIC_QR_URL_NOT_CONFIGURED: {
      httpStatusCode: 503,
      body: {
        code: 'public_qr_url_not_configured',
        message: 'The public QR address is not configured on this server.',
      },
    },
  },
};

export default errorCodes;
