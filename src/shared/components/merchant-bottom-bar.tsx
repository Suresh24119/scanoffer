import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { UpgradeSubscriptionModal } from '@/features/plans/components/UpgradeSubscriptionModal';
import { checkQrEligibility } from '@/features/plans/services/subscriptionApi';
import type { SubscriptionEligibility } from '@/types/subscription';
import { router } from '@/shared/utils/navigation';
import { extractErrorMessage } from '@/shared/utils/normalize';

import { QrColors } from '@/shared/constants/theme';

export type MerchantTab = 'home' | 'my-qr' | 'analytics' | 'profile' | 'create';

type Props = {
  activeTab?: MerchantTab;
  accessibilityHidden?: boolean;
};

export function MerchantBottomBar({ activeTab, accessibilityHidden = false }: Props) {
  const insets = useSafeAreaInsets();
  const [checking, setChecking] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [limitData, setLimitData] = useState<SubscriptionEligibility | null>(null);
  const [eligibilityError, setEligibilityError] = useState('');

  const handleCreatePress = async () => {
    if (activeTab === 'create' || checking) return;
    setEligibilityError('');
    try {
      setChecking(true);
      const res = await checkQrEligibility();
      if (!res?.data) {
        setEligibilityError('Could not check QR availability. Tap here to try again.');
        return;
      }
      if (res?.data && !res.data.allowed) {
        setLimitData(res.data);
        setShowUpgradeModal(true);
        return;
      }
      router.push('/create-qr');
    } catch (error) {
      if ((error as any)?.response?.status === 401) return;
      setEligibilityError(`${extractErrorMessage(error, 'Could not check QR availability.')} Tap here to try again.`);
    } finally {
      setChecking(false);
    }
  };

  const leftTabs: Array<{ key: MerchantTab; label: string; route: '/home' | '/my-qr'; ios: string; android: string }> = [
    { key: 'home', label: 'Home', route: '/home', ios: 'house.fill', android: 'home' },
    { key: 'my-qr', label: 'My QR', route: '/my-qr', ios: 'qrcode', android: 'qr_code_2' },
  ];

  const rightTabs: Array<{ key: MerchantTab; label: string; route: '/analytics' | '/profile'; ios: string; android: string }> = [
    { key: 'analytics', label: 'Analytics', route: '/analytics', ios: 'chart.bar.fill', android: 'bar_chart' },
    { key: 'profile', label: 'Profile', route: '/profile', ios: 'person.crop.circle', android: 'person' },
  ];

  return (
    <>
      {eligibilityError ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Retry QR availability check. ${eligibilityError}`}
          accessibilityElementsHidden={accessibilityHidden}
          importantForAccessibility={accessibilityHidden ? 'no-hide-descendants' : 'auto'}
          onPress={() => { void handleCreatePress(); }}
          style={[styles.eligibilityError, { bottom: Math.max(insets.bottom, 10) + 76 }]}>
          <Text style={styles.eligibilityErrorText} numberOfLines={2}>{eligibilityError}</Text>
        </Pressable>
      ) : null}
      <View
        accessibilityElementsHidden={accessibilityHidden}
        importantForAccessibility={accessibilityHidden ? 'no-hide-descendants' : 'auto'}
        style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {leftTabs.map((tab) => {
        const isActive = activeTab === tab.key;
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: isActive }}
            onPress={() => {
              if (!isActive) router.replace(tab.route);
            }}
            style={({ pressed }) => [styles.bottomTab, pressed && styles.pressed]}>
            <SymbolView
              name={({ ios: tab.ios, android: tab.android, web: tab.android } as any)}
              size={22}
              tintColor={isActive ? '#162D4A' : '#94A3B8'}
            />
            <Text style={[styles.bottomLabel, isActive && styles.bottomLabelActive]}>{tab.label}</Text>
          </Pressable>
        );
      })}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Create QR code"
        accessibilityState={{ disabled: checking, busy: checking }}
        disabled={checking}
        onPress={handleCreatePress}
        style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}>
        <SymbolView
          name={({ ios: 'plus', android: 'add', web: 'add' } as any)}
          size={28}
          tintColor={activeTab === 'create' ? '#FFFFFF' : '#E87722'}
        />
      </Pressable>

      {rightTabs.map((tab) => {
        const isActive = activeTab === tab.key;
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: isActive }}
            onPress={() => {
              if (!isActive) router.replace(tab.route);
            }}
            style={({ pressed }) => [styles.bottomTab, pressed && styles.pressed]}>
            <SymbolView
              name={({ ios: tab.ios, android: tab.android, web: tab.android } as any)}
              size={22}
              tintColor={isActive ? '#162D4A' : '#94A3B8'}
            />
            <Text style={[styles.bottomLabel, isActive && styles.bottomLabelActive]}>{tab.label}</Text>
          </Pressable>
        );
      })}
      </View>

      <UpgradeSubscriptionModal
        visible={showUpgradeModal}
        planName={limitData?.plan_name || 'Free'}
        qrUsed={limitData?.qr_used ?? 1}
        qrLimit={limitData?.qr_limit ?? 1}
        message={limitData?.message}
        onClose={() => setShowUpgradeModal(false)}
        onSubscribe={() => {
          setShowUpgradeModal(false);
          router.push('/plans');
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  // DS §8.1: white bg, 1px border #E2E8F0
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    minHeight: 68,
    paddingHorizontal: 12,
    paddingTop: 8,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bottomTab: {
    minWidth: 52,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  eligibilityError: {
    position: 'absolute',
    zIndex: 10,
    left: 12,
    right: 12,
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
  },
  eligibilityErrorText: {
    color: '#B91C1C',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 12,
    textAlign: 'center',
  },
  bottomLabel: {
    color: '#94A3B8',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 10,
  },
  bottomLabelActive: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontWeight: '700',
  },
  addButton: {
    width: 54,
    height: 54,
    borderRadius: 8,
    backgroundColor: '#162D4A',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -18,
  },
  pressed: { opacity: 0.78 },
});
