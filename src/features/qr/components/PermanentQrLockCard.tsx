import { StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import QRCode from 'react-native-qrcode-svg';

import { DS } from '@/shared/constants/theme';

type Props = {
  permanentUrl: string;
};

export function PermanentQrLockCard({ permanentUrl }: Props) {
  const reduceMotion = useReducedMotion();

  return (
    <Animated.View
      entering={reduceMotion ? undefined : FadeInDown.duration(240)}
      style={styles.lockCard}>
      <View style={styles.topRow}>
        <View style={styles.lockQrBox}>
          {permanentUrl ? (
            <QRCode
              value={permanentUrl}
              size={56}
              color={DS.navy}
              backgroundColor="#FFFFFF"
              quietZone={4}
            />
          ) : (
            <View style={styles.qrPlaceholder}>
              <Text style={styles.qrPlaceholderText}>QR appears after publishing</Text>
            </View>
          )}
        </View>

        <View style={styles.lockCopy}>
          <View style={styles.lockBadge}>
            <SymbolView
              name={({ ios: 'lock.fill', android: 'lock', web: 'lock' } as any)}
              size={12}
              tintColor="#10B981"
            />
            <Text style={styles.lockBadgeText}>Permanent Dynamic QR Code</Text>
          </View>
          <Text numberOfLines={1} style={styles.lockUrl}>
            {permanentUrl || 'Permanent link appears after publishing'}
          </Text>
          <Text style={styles.lockSubtitle}>
            QR Code हमेशा यही रहेगा • कभी Reprint करने की ज़रूरत नहीं
          </Text>
        </View>
      </View>

      <View style={styles.divider} />

      <View style={styles.guaranteeNotice}>
        <View style={styles.dot} />
        <Text style={styles.guaranteeText}>
          You can change the offer, discount, link, or description below anytime. Scanning customers will immediately see your latest offer!
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  lockCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: '#DDE7ED',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  lockQrBox: {
    backgroundColor: '#F8FAFC',
    padding: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#DDE7ED',
  },
  qrPlaceholder: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrPlaceholderText: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 8,
    textAlign: 'center',
  },
  lockCopy: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  lockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  lockBadgeText: {
    color: '#065F46',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 11,
    fontWeight: '700',
  },
  lockUrl: {
    color: DS.navy,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 12.5,
  },
  lockSubtitle: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 11,
  },
  divider: {
    height: 1,
    backgroundColor: '#EDF2F7',
  },
  guaranteeNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
    marginTop: 5,
  },
  guaranteeText: {
    flex: 1,
    color: '#334155',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 11.5,
    lineHeight: 16,
  },
});
