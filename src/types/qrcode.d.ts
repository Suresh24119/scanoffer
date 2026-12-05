declare module 'qrcode' {
  export interface SvgOptions {
    type: 'svg';
    width: number;
    margin: number;
    color: { dark: string; light: string };
    errorCorrectionLevel: 'L' | 'M' | 'Q' | 'H';
  }

  export function toString(text: string, options: SvgOptions): Promise<string>;
}
