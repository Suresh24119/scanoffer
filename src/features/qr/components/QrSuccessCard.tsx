import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import QRCode from 'react-native-qrcode-svg';
import Toast from 'react-native-toast-message';

import { QrItem } from '@/features/qr/types';
import { AppButton } from '@/shared/components/app-button';
import { ENV } from '@/shared/constants/env';

type Props = {
  qr: QrItem;
  onViewDetails: () => void;
  onGoToMyQr: () => void;
  onCreateAnother: () => void;
};

export function QrSuccessCard({
  qr,
  onViewDetails,
  onGoToMyQr,
  onCreateAnother,
}: Props) {
  const permanentUrl = qr.permanent_url || `${ENV.PUBLIC_QR_BASE_URL}/${qr.slug}`;

  const handleCopy = async () => {
    await Clipboard.setStringAsync(permanentUrl);
    Toast.show({
      type: 'success',
      text1: 'Permanent QR Link Copied',
      text2: permanentUrl,
    });
  };

  return (
    <View style={styles.card}>
      <View style={styles.badge}>
        <Text style={styles.badgeText}>Dynamic QR Activated</Text>
      </View>

      <Text style={styles.title}>{qr.title}</Text>
      <Text style={styles.subtitle}>
        Your permanent QR is live. You can change its offer or link anytime without reprinting.
      </Text>

      <View style={[styles.qrWrap, { backgroundColor: qr.backgroundColor || '#FFFFFF' }]}>
        <QRCode
          value={permanentUrl}
          size={200}
          color={qr.foregroundColor || '#111827'}
          backgroundColor={qr.backgroundColor || '#FFFFFF'}
          quietZone={16}
          ecl="M"
        />
        {qr.frameText ? (
          <View style={styles.framePill}>
            <Text style={styles.frameText}>{qr.frameText}</Text>
          </View>
        ) : null}
      </View>

      <Pressable onPress={() => { void handleCopy(); }} style={styles.urlBox}>
        <Text numberOfLines={1} style={styles.urlText}>
          {permanentUrl}
        </Text>
        <Text style={styles.copyLabel}>Copy</Text>
      </Pressable>

      <AppButton label="View QR Details & Download" trailing="→" onPress={onViewDetails} />

      <View style={styles.secondaryRow}>
        <Pressable onPress={onGoToMyQr} style={styles.secondaryBtn}>
          <Text style={styles.secondaryText}>My QR Codes</Text>
        </Pressable>
        <Pressable onPress={onCreateAnother} style={styles.secondaryBtn}>
          <Text style={styles.secondaryText}>+ Create Another</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 20,
    alignItems: 'center',
    gap: 14,
  },
  badge: {
    backgroundColor: '#ECFDF5',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  badgeText: {
    color: '#047857',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 12,
  },
  title: {
    color: '#0F172A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 20,
    textAlign: 'center',
  },
  subtitle: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  qrWrap: {
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    gap: 10,
  },
  framePill: {
    backgroundColor: '#0B1220',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  frameText: {
    color: '#BEF264',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 12,
  },
  urlBox: {
    width: '100%',
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  urlText: {
    flex: 1,
    color: '#334155',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 12,
  },
  copyLabel: {
    color: '#059669',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 12,
  },
  secondaryRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: {
    color: '#0F172A',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 13,
  },
});
