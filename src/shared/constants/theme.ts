/**
 * Design System tokens — sourced from DESIGN_SYSTEM.md.
 * Brand: Primary Deep Navy #162D4A, Accent Vibrant Orange #E87722.
 * Cards: white bg, 1px #DDE7ED border, 8px radius, no shadow.
 * Gaps/spacing: 5px between cards, 12px H / 10px V card padding.
 */

import '@/global.css';

import { Platform } from 'react-native';

// ─── Brand & Surface ──────────────────────────────────────────────────────────
export const DS = {
  // Brand
  navy:        '#162D4A',  // Primary Deep Navy
  navyDark:    '#0E1E32',  // Navy Dark (surfaces / contrast)
  navyLight:   '#23446D',  // Navy Light (highlights)
  navyMuted:   '#3A5A80',  // Navy Muted
  orange:      '#E87722',  // Accent Vibrant Orange
  orangeDark:  '#D16413',  // Orange Dark (pressed / active)
  orangeLight: '#F38C38',  // Orange Light (accents)
  orangeSoft:  '#FFF4EB',  // Orange Soft (tinted backgrounds)

  // Screen
  pageBg:      '#F9FAFB',  // Screen Background Light
  pageBgDark:  '#0B131F',  // Screen Background Dark

  // Card / surface
  card:        '#FFFFFF',  // Primary Card Light
  cardDark:    '#162235',  // Primary Card Dark
  cardSubtle:  '#F8FAFC',  // Subtle Surface Light

  // Card borders
  border:      '#DDE7ED',  // Card border Light
  borderDark:  '#1E2E44',  // Card border Dark

  // Dividers
  divider:     '#EDF2F7',  // Internal card divider Light

  // Typography
  textPrimary: '#0F172A',  // Primary headings
  textTitle:   '#142C45',  // Card primary title
  textSub:     '#64748B',  // Secondary / body
  textMuted:   '#94A3B8',  // Muted / caption
  textInverse: '#FFFFFF',  // On dark surfaces
  textLink:    '#E87722',  // Accent / interactive

  // Status
  success:     '#10B981',  // Success foreground
  successBg:   '#EAF7EE',  // Success soft bg
  warning:     '#D97706',  // Warning foreground
  warningBg:   '#FFFBEB',  // Warning soft bg
  error:       '#EF4444',  // Error foreground
  errorBg:     '#FEF2F2',  // Error soft bg
  info:        '#3B82F6',  // Info foreground
  infoBg:      '#EFF6FF',  // Info soft bg

  // Slate scale
  slate50:  '#F8FAFC',
  slate100: '#F1F5F9',
  slate200: '#E2E8F0',
  slate300: '#CBD5E1',
  slate400: '#94A3B8',
  slate500: '#64748B',
  slate600: '#475569',
  slate700: '#334155',
  slate800: '#1E293B',
  slate900: '#0F172A',

  // Spacing
  gap:    5,   // Standard inter-card / list-item gap
  gapXS:  4,   // Icon-to-text gap
  gapSM:  8,   // Badge / icon padding
  gapMD:  10,  // Card vertical padding
  gapBase:12,  // Card horizontal padding
  gapLG:  16,  // Section margins
  gapXL:  20,  // Screen horizontal gutter
  gapXXL: 24,  // Major section division
  gapXXXL:32,  // Large hero banner

  // Card anatomy
  cardRadius:   8,
  cardRadiusLG: 12,
  cardPadH:     12,
  cardPadV:     10,
  cardBorderW:  1,

  // Badge anatomy
  badgeRadius:  6,
  badgePadH:    8,
  badgePadV:    4,
} as const;

// ─── Legacy QrColors — keep for backward compat; mapped to DS values ──────────
export const QrColors = {
  page:    DS.pageBg,
  surface: DS.card,
  input:   DS.orangeSoft,
  ink:     DS.textPrimary,
  green:   DS.navy,       // repurposed: deep-navy primary
  accent:  DS.orange,     // repurposed: vibrant-orange accent
  muted:   DS.textSub,
  line:    DS.border,
  camera:  DS.navyDark,
  success: DS.success,
  error:   DS.error,
} as const;

export const Colors = {
  light: {
    text: DS.textPrimary,
    background: DS.pageBg,
    backgroundElement: DS.card,
    backgroundSelected: DS.orangeSoft,
    textSecondary: DS.textSub,
  },
  dark: {
    text: '#EAF1FF',
    background: DS.pageBgDark,
    backgroundElement: DS.cardDark,
    backgroundSelected: DS.navyDark,
    textSecondary: DS.textMuted,
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one:  4,
  two:  8,
  three: 16,
  four: 24,
  five: 32,
  six:  64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
