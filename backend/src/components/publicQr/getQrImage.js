import { cleanString } from '../../utils/helpers.js';
import { getPublicQrUrl } from '../../utils/publicQrUrl.js';

export const controller = async (req, res, _next, db) => {
  const slug = cleanString(req.params.slug, 120);
  if (!slug) return res.status(404).send('Invalid QR Code');

  const qr = await db.prepare('SELECT id, slug, title FROM qr_codes WHERE slug = ?').get(slug);
  if (!qr) return res.status(404).send('QR code not found');

  const scanUrl = getPublicQrUrl(qr.slug);

  // Redirect to high-res 800x800 PNG renderer
  const remoteQrPng = `https://api.qrserver.com/v1/create-qr-code/?size=800x800&format=png&data=${encodeURIComponent(scanUrl)}`;
  return res.redirect(302, remoteQrPng);
};
