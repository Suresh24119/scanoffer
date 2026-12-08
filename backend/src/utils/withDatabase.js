import db from '../service/database/index.js';

/**
 * Wrapper to pass database instance cleanly and forward errors to errorHandler
 * @param {Function} controller
 * @returns {Function}
 */
export default function withDatabase(controller) {
  return async (req, res, next) => {
    try {
      await db.withRequestContext(() => controller(req, res, next, db));
    } catch (error) {
      next(error);
    }
  };
}
