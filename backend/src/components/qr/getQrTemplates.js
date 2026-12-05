import { QR_TEMPLATES } from '../../config/qrTypes.js';

export const controller = async (_req, res) => {
  return res.json({
    success: true,
    templates: QR_TEMPLATES,
  });
};
