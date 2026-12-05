function hexToLuminance(hex: string): number {
  const clean = (hex || '#111827').replace('#', '');
  if (clean.length !== 6) return 0;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function calculateContrastRatio(fgHex: string, bgHex: string): number {
  const l1 = hexToLuminance(fgHex);
  const l2 = hexToLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function isValidHexColor(hex: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(hex || '');
}

export function calculatePrintDimensions(sizePx: number) {
  const megapixels = ((sizePx * sizePx) / 1_000_000).toFixed(2);
  const cmAt300Dpi = ((sizePx / 300) * 2.54).toFixed(2);
  const cmAt150Dpi = ((sizePx / 150) * 2.54).toFixed(2);
  return {
    megapixels,
    cmAt300Dpi,
    cmAt150Dpi,
  };
}
