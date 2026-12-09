/**
 * AppHeader — unified top-bar for every screen.
 *
 * DS §8.1:
 *   background: #FFFFFF  |  border-bottom: 1px #E2E8F0
 *   title: 17px 700 #0F172A
 *   safe-area aware (paddingTop from useSafeAreaInsets)
 *
 * Props:
 *   title        — screen title shown next to the logo
 *   showBack     — renders ← back button on the left
 *   showLogo     — show ScanOffer logo pill (default true when !showBack)
 *   rightAction  — any node rendered on the right (overrides default profile circle)
 *   subtitle     — optional sub-row rendered below the title row
 *   noBottomBorder — removes the 1px bottom separator (e.g. when a sub-bar follows)
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScanOfferLogo } from '@/shared/components/scanoffer-logo';
import { GuideHeaderButton } from '@/shared/components/guide-header-button';
import { DS } from '@/shared/constants/theme';
import { useColorScheme } from '@/shared/hooks/use-color-scheme';
import { router } from '@/shared/utils/navigation';

type Props = {
  title: string;
  showBack?: boolean;
  showLogo?: boolean;
  rightAction?: React.ReactNode;
  subtitle?: React.ReactNode;
  noBottomBorder?: boolean;
};

export function AppHeader({
  title,
  showBack = false,
  showLogo,
  rightAction,
  subtitle,
  noBottomBorder = false,
}: Props) {
  const insets = useSafeAreaInsets();
  const darkMode = useColorScheme() === 'dark';
  const displayLogo = showLogo !== undefined ? showLogo : !showBack;

  return (
    <View
      style={[
        styles.wrapper,
        { paddingTop: Math.max(insets.top, 14) },
        darkMode && styles.wrapperDark,
        noBottomBorder && styles.noBorder,
      ]}>
      {/* ── Title row ─────────────────────────────────────── */}
      <View style={styles.row}>
        {/* Left: back btn or logo */}
        <View style={styles.left}>
          {showBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              hitSlop={8}
              onPress={() => router.back()}
              style={({ pressed }) => [styles.iconBtn, darkMode && styles.iconBtnDark, pressed && styles.pressed]}>
              <SymbolView
                name={({ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' } as any)}
                size={20}
                tintColor={darkMode ? '#F9FAFB' : DS.textPrimary}
              />
            </Pressable>
          ) : displayLogo ? (
            <View style={styles.logoWrap}>
              <ScanOfferLogo size={22} />
            </View>
          ) : null}

          <Text numberOfLines={1} style={[styles.title, darkMode && styles.titleDark]}>
            {title}
          </Text>
        </View>

        {/* Right: custom action or default profile circle */}
        <View style={styles.right}>
          <GuideHeaderButton screenTitle={title} />
          {rightAction !== undefined ? (
            rightAction
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Profile and settings"
              hitSlop={8}
              onPress={() => router.push('/profile')}
              style={({ pressed }) => [styles.profileCircle, darkMode && styles.profileCircleDark, pressed && styles.pressed]}>
              <SymbolView
                name={({ ios: 'person.fill', android: 'person', web: 'person' } as any)}
                size={17}
                tintColor={darkMode ? '#111827' : '#FFFFFF'}
              />
            </Pressable>
          )}
        </View>
      </View>

      {/* ── Optional subtitle row (search bar, filters, tabs) ─ */}
      {subtitle ? <View style={styles.subtitleRow}>{subtitle}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  /* DS §8.1 Header Bar */
  wrapper: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingHorizontal: 20,
    paddingBottom: 10,
    gap: 10,
  },
  wrapperDark: { backgroundColor: '#0B1220', borderBottomColor: '#475569' },
  noBorder: {
    borderBottomWidth: 0,
  },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  left: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  /* DS §6 radius 6, DS §5.4 square badge style */
  logoWrap: {
    width: 34,
    height: 34,
    borderRadius: 6,
    backgroundColor: '#FFF4EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  /* DS §8.1: 17px 700 */
  title: {
    flex: 1,
    color: '#0F172A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  titleDark: { color: '#F9FAFB' },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 48,
    height: 48,
    borderRadius: 6,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#DDE7ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnDark: { backgroundColor: '#1F2937', borderColor: '#475569' },
  profileCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#162D4A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileCircleDark: { backgroundColor: '#BEF264' },
  subtitleRow: {
    gap: 8,
  },
  /* DS §7.1 press state */
  pressed: { opacity: 0.78 },
});
