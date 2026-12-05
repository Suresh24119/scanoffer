import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { DS } from '@/shared/constants/theme';

interface Props {
  visible: boolean;
  planName?: string;
  qrUsed: number;
  qrLimit: number;
  title?: string;
  metricLabel?: string;
  metricUsed?: number;
  metricLimit?: number;
  showMetric?: boolean;
  showPlanPreview?: boolean;
  message?: string | null;
  onClose: () => void;
  onSubscribe: () => void;
}

export function UpgradeSubscriptionModal({
  visible,
  planName = 'Free',
  qrUsed,
  qrLimit,
  title,
  metricLabel = 'QR Codes Used',
  metricUsed = qrUsed,
  metricLimit = qrLimit,
  showMetric = true,
  showPlanPreview = true,
  message,
  onClose,
  onSubscribe,
}: Props) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.handle} />

          <View style={styles.badge}>
            <Text style={styles.badgeText}>{planName.toUpperCase()} PLAN LIMIT REACHED</Text>
          </View>

          <Text style={styles.title}>{title || 'Unlock More QR Codes'}</Text>

          <Text style={styles.description}>
            {message || `You have used ${qrUsed} of ${qrLimit} QR Codes on your ${planName} plan. Upgrade to create more dynamic QR codes.`}
          </Text>

          {showMetric ? <View style={styles.usageBox}>
            <Text style={styles.usageLabel}>{metricLabel}</Text>
            <Text style={styles.usageValue}>
              {metricUsed} / {metricLimit}
            </Text>
          </View> : null}

          {showPlanPreview ? <View style={styles.planPreviewRow}>
            <View style={styles.planChip}>
              <Text style={styles.planChipTitle}>Starter • 5 QR</Text>
              <Text style={styles.planChipPrice}>₹99/mo</Text>
            </View>
            <View style={[styles.planChip, styles.planChipPopular]}>
              <Text style={styles.planChipTitle}>Business • 25 QR</Text>
              <Text style={styles.planChipPrice}>₹299/mo</Text>
            </View>
          </View> : null}

          <Pressable
            accessibilityRole="button"
            onPress={onSubscribe}
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}>
            <Text style={styles.primaryBtnText}>View Subscription Plans →</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={onClose}
            style={({ pressed }) => [styles.cancelBtn, pressed && styles.pressed]}>
            <Text style={styles.cancelText}>Maybe Later</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 34,
    gap: 12,
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 6,
  },
  badge: {
    alignSelf: 'center',
    backgroundColor: '#FFF4EB',
    borderWidth: 1,
    borderColor: '#F38C38',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeText: {
    color: '#D16413',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 10.5,
    fontWeight: '700',
  },
  title: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },
  description: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  usageBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#DDE7ED',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  usageLabel: {
    color: '#475569',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 13,
  },
  usageValue: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 16,
    fontWeight: '700',
  },
  planPreviewRow: {
    flexDirection: 'row',
    gap: 10,
  },
  planChip: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#DDE7ED',
    borderRadius: 8,
    padding: 10,
    alignItems: 'center',
    gap: 2,
  },
  planChipPopular: {
    borderColor: DS.orange,
    backgroundColor: '#FFFAF5',
  },
  planChipTitle: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 12,
  },
  planChipPrice: {
    color: DS.orange,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 13,
  },
  primaryBtn: {
    backgroundColor: '#162D4A',
    minHeight: 50,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 15,
    fontWeight: '700',
  },
  cancelBtn: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  cancelText: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 13,
  },
  pressed: {
    opacity: 0.78,
  },
});
