const WHATSAPP_TEMPLATES = [
  {
    id: 'offer_enquiry',
    title: 'Offer Enquiry',
    message: 'Hello! Please share your latest offers.',
  },
  {
    id: 'product_enquiry',
    title: 'Product Enquiry',
    message: 'Hello! I would like to know more about your products.',
  },
  {
    id: 'price_enquiry',
    title: 'Price Enquiry',
    message: 'Hello! Can you please share your price list?',
  },
  {
    id: 'book_appointment',
    title: 'Book Appointment',
    message: 'Hello! I would like to book an appointment.',
  },
];

const COUNTRY_CODES = [
  { code: '91', flag: '🇮🇳', name: 'India' },
  { code: '971', flag: '🇦🇪', name: 'UAE' },
  { code: '1', flag: '🇺🇸', name: 'USA' },
  { code: '44', flag: '🇬🇧', name: 'UK' },
  { code: '65', flag: '🇸🇬', name: 'Singapore' },
];

export const getTemplates = async (_req, res) => {
  return res.json({
    success: true,
    templates: WHATSAPP_TEMPLATES,
    countries: COUNTRY_CODES,
  });
};

export const validateNumber = async (req, res) => {
  const countryCode = String(req.body?.countryCode || req.body?.country_code || '91').replace(/\D/g, '');
  const mobileNumber = String(req.body?.mobileNumber || req.body?.mobile_number || '').replace(/\D/g, '');
  const message = String(req.body?.message || '');

  const combined = `${countryCode}${mobileNumber}`;
  const valid = /^[1-9]\d{6,14}$/.test(combined);

  if (!valid) {
    return res.status(400).json({
      success: false,
      valid: false,
      error: 'Enter a valid mobile number (7 to 15 digits with country code).',
    });
  }

  return res.json({
    success: true,
    valid: true,
    e164: `+${combined}`,
    waUrl: `https://wa.me/${combined}?text=${encodeURIComponent(message)}`,
  });
};

export const getWhatsAppAnalytics = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const qr = await db.prepare('SELECT id, title, slug FROM qr_codes WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!qr) return res.status(404).json({ error: 'QR code not found.' });

  const scanRow = await db
    .prepare('SELECT COUNT(*) AS totalScans FROM scan_events WHERE qr_code_id = ?')
    .get(qr.id);

  const totalScans = Number(scanRow?.totalScans || 0);
  const whatsappClicks = totalScans;
  const ratio = totalScans > 0 ? Math.round((whatsappClicks / totalScans) * 100) : 0;

  return res.json({
    success: true,
    qr,
    totalScans,
    whatsappClicks,
    clickToScanRatio: ratio,
  });
};
