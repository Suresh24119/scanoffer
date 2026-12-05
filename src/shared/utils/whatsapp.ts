export interface WhatsAppConfig {
  countryCode: string;
  mobileNumber: string;
  message?: string;
}

export function cleanWhatsAppDigits(countryCode: string, mobileNumber: string): string {
  const cc = (countryCode || '').replace(/\D/g, '');
  const num = (mobileNumber || '').replace(/\D/g, '');
  return `${cc}${num}`;
}

export function isValidWhatsAppNumber(countryCode: string, mobileNumber: string): boolean {
  const digits = cleanWhatsAppDigits(countryCode, mobileNumber);
  return /^[1-9]\d{6,14}$/.test(digits);
}

export function generateWhatsAppURL(config: WhatsAppConfig): string {
  const phone = cleanWhatsAppDigits(config.countryCode, config.mobileNumber);
  if (!/^[1-9]\d{6,14}$/.test(phone)) {
    throw new Error('Invalid mobile number format');
  }
  const encodedMsg = encodeURIComponent(config.message || '');
  return `https://wa.me/${phone}?text=${encodedMsg}`;
}

export function parseWhatsAppURL(waUrl: string): WhatsAppConfig {
  const match = /^https?:\/\/wa\.me\/(\d+)(?:\?text=(.*))?$/i.exec(waUrl || '');
  if (!match) {
    return { countryCode: '91', mobileNumber: '', message: '' };
  }
  const digits = match[1];
  const decodedMsg = match[2] ? decodeURIComponent(match[2]) : '';
  if (digits.startsWith('91') && digits.length > 10) {
    return { countryCode: '91', mobileNumber: digits.slice(2), message: decodedMsg };
  }
  return { countryCode: '91', mobileNumber: digits, message: decodedMsg };
}
