import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { router } from '@/shared/utils/navigation';

import { ScanOfferLogo } from '@/shared/components/scanoffer-logo';
import { GuideHeaderButton } from '@/shared/components/guide-header-button';
import { DS, QrColors } from '@/shared/constants/theme';

type Props = {
  title: string;
  showBack?: boolean;
  showGuideButton?: boolean;
  rightAction?: React.ReactNode;
};

export function MerchantHeader({ title, showBack = false, showGuideButton = true, rightAction }: Props) {
  return (
    <View style={styles.header}>
      <View style={styles.left}>
        {showBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => router.back()}
            style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}>
            <SymbolView name={({ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' } as any)} size={20} tintColor={QrColors.ink} />
          </Pressable>
        ) : null}
        <View style={styles.logoWrap}>
          <ScanOfferLogo size={26} />
        </View>
        <Text numberOfLines={1} style={styles.title}>{title}</Text>
      </View>

      <View style={styles.right}>
        <View style={styles.headerRightActions}>
          {rightAction ? rightAction : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Scan QR code"
              onPress={() => router.push('/scanner')}
              style={({ pressed }) => [styles.scanBtn, pressed && styles.pressed]}>
              <SymbolView
                name={({ ios: 'qrcode.viewfinder', android: 'qr_code_scanner', web: 'qr_code_scanner' } as any)}
                size={18}
                tintColor="#162D4A"
              />
            </Pressable>
          )}
          {showGuideButton ? <GuideHeaderButton screenTitle={title} /> : null}
          {!rightAction ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Profile and settings"
              onPress={() => router.push('/profile')}
              style={({ pressed }) => [styles.profileCircle, pressed && styles.pressed]}>
              <SymbolView name={({ ios: 'person.fill', android: 'person', web: 'person' } as any)} size={18} tintColor="#FFFFFF" />
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // DS §8.1 Header Bar
  header: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingHorizontal: 20,
    paddingVertical: 6,
  },
  left: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },
  backBtn: {
    width: 48,
    height: 48,
    borderRadius: 6,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#DDE7ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoWrap: {
    width: 36,
    height: 36,
    borderRadius: 6,
    backgroundColor: '#FFF4EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // DS §8.1 Title: 16–18px, weight 700
  title: {
    flex: 1,
    color: '#0F172A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 17,
    fontWeight: '700',
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  scanBtn: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#DDE7ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileCircle: {
    width: 48,
    height: 48,
    borderRadius: 22,
    backgroundColor: '#162D4A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.78 },
});
