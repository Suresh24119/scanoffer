import { CARD_TYPES, QR_TYPES } from '../../config/qrTypes.js';

export const controller = async (_req, res) => {
  return res.json({
    success: true,
    qrTypes: QR_TYPES,
    cardTypes: CARD_TYPES,
  });
};
