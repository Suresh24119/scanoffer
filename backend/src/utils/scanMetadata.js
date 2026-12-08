export function classifyDevice(userAgent) {
  if (/android/i.test(userAgent)) return 'Android';
  if (/(iphone|ipad|ipod)/i.test(userAgent)) return 'iOS';
  return 'Other';
}

export function classifyBrowser(userAgent) {
  if (/SamsungBrowser/i.test(userAgent)) return 'Samsung Internet';
  if (/Edg(?:e|A|iOS)?\//i.test(userAgent)) return 'Edge';
  if (/OPR\//i.test(userAgent)) return 'Opera';
  if (/(Firefox|FxiOS)\//i.test(userAgent)) return 'Firefox';
  if (/(CriOS|Chrome)\//i.test(userAgent)) return 'Chrome';
  if (/Safari\//i.test(userAgent)) return 'Safari';
  return 'Other';
}
