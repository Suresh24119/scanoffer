import db from '../service/database/index.js';
import { withRequestOrigin } from './requestOrigin.js';

/**
 * Wrapper to pass database instance cleanly and forward errors to errorHandler
 * @param {Function} controller
 * @returns {Function}
 */
export default function withDatabase(controller) {
  return async (req, res, next) => {
    try {
      await db.withRequestContext(() => withRequestOrigin(req, () => controller(req, res, next, db)));
    } catch (error) {
      next(error);
    }
  };
}
