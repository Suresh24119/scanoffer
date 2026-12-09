import { memo } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { SymbolView } from 'expo-symbols';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';
import QRCode from 'react-native-qrcode-svg';
import Toast from 'react-native-toast-message';

import { QrItem } from '@/features/qr/types';
import { ENV } from '@/shared/constants/env';
import { QrColors } from '@/shared/constants/theme';
import { router } from '@/shared/utils/navigation';

type Props = {
  item: QrItem;
  index: number;
  onToggleStatus?: (item: QrItem) => void;
  isToggling?: boolean;
};

function QrListItemCardComponent({ item, index, onToggleStatus, isToggling }: Props) {
  const reduceMotion = useReducedMotion();
  const isPaused = item.status === 'paused';
  const isArchived = Boolean(item.isArchived);
  const publicUrl = item.permanent_url || `${ENV.PUBLIC_QR_BASE_URL}/${item.slug}`;
  const shortUrl = publicUrl.replace(/^https?:\/\//i, '');
  const currentContent = item.description?.trim() || item.destination?.trim() || 'Dynamic QR content';

  const handleCopyLink = async () => {
    try {
      await Clipboard.setStringAsync(publicUrl);
      Toast.show({
        type: 'success',
        text1: 'QR Link Copied',
        text2: publicUrl,
      });
    } catch {
      Toast.show({ type: 'error', text1: 'Copy Failed', text2: 'Could not copy this QR link.' });
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `${item.title}\n${publicUrl}`,
        url: publicUrl,
      });
    } catch {
      // Share cancelled
    }
  };

  const openDetails = () => {
    router.push({ pathname: '/qr-details', params: { id: item.id, title: item.title } });
  };

  return (
    <Animated.View entering={reduceMotion || index >= 6
      ? undefined
      : FadeInUp.delay(index * 40).duration(220)}>
      <View style={styles.qrCard}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`View details for ${item.title}`}
          onPress={openDetails}
          style={({ pressed }) => [styles.topRow, pressed && styles.pressed]}>
          <View style={styles.qrPreviewBox}>
            <QRCode
              value={publicUrl}
              size={48}
              color={isPaused || isArchived ? '#64748B' : QrColors.green}
              backgroundColor="#FFFFFF"
            />
          </View>

          <View style={styles.qrInfo}>
            <View style={styles.titleRow}>
              <Text numberOfLines={1} style={styles.qrTitle}>
                {item.title}
              </Text>
              <View style={[styles.statusBadge, isPaused || isArchived ? styles.statusPaused : styles.statusActive]}>
                <View style={[styles.statusDot, isPaused || isArchived ? styles.dotPaused : styles.dotActive]} />
                <Text style={[styles.statusText, isPaused || isArchived ? styles.statusTextPaused : styles.statusTextActive]}>
                  {isArchived ? 'Archived' : isPaused ? 'Inactive' : 'Active'}
                </Text>
              </View>
            </View>

            <View style={styles.urlRow}>
              <Text numberOfLines={1} style={styles.qrUrl}>
                {shortUrl}
              </Text>
              <View style={styles.permanentBadge}>
                <Text style={styles.permanentText}>Permanent QR</Text>
              </View>
            </View>

            <Text numberOfLines={1} style={styles.currentContent}>
              {currentContent}
            </Text>

            <View style={styles.metaRow}>
              <View style={styles.metaPill}>
                <SymbolView name={({ ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' } as any)} size={12} tintColor="#64748B" />
                <Text style={styles.metaText}>{item.scans} scans</Text>
              </View>
              <View style={styles.metaPill}>
                <SymbolView name={({ ios: 'tag', android: 'sell', web: 'sell' } as any)} size={12} tintColor="#64748B" />
                <Text style={styles.metaText}>{item.contentType}</Text>
              </View>
              <Text style={styles.arrowIcon}>›</Text>
            </View>
          </View>
        </Pressable>

        <View style={styles.actionsRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`View ${item.title}`}
            onPress={openDetails}
            style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}>
            <Text style={styles.actionText}>View</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Edit ${item.title}`}
            onPress={() => router.push({ pathname: '/edit-qr', params: { id: item.id } })}
            style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}>
            <Text style={styles.actionText}>Edit</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Copy link for ${item.title}`}
            onPress={() => { void handleCopyLink(); }}
            style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}>
            <Text style={styles.actionText}>Copy Link</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Share ${item.title}`}
            onPress={() => { void handleShare(); }}
            style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}>
            <Text style={styles.actionText}>Share</Text>
          </Pressable>

          {onToggleStatus && !isArchived ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${isPaused ? 'Activate' : 'Pause'} ${item.title}`}
              accessibilityState={{ disabled: Boolean(isToggling), busy: Boolean(isToggling) }}
              disabled={isToggling}
              onPress={() => onToggleStatus(item)}
              style={({ pressed }) => [
                styles.actionBtn,
                isPaused ? styles.activateBtn : styles.pauseBtn,
                pressed && styles.pressed,
              ]}>
              <Text style={[styles.actionText, isPaused ? styles.activateText : styles.pauseText]}>
                {isPaused ? 'Activate' : 'Pause'}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Animated.View>
  );
}

export const QrListItemCard = memo(QrListItemCardComponent);

const styles = StyleSheet.create({
  qrCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DDE7ED',
    padding: 12,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  qrPreviewBox: {
    width: 60,
    height: 60,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#DDE7ED',
  },
  qrInfo: { flex: 1, gap: 4, minWidth: 0 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  qrTitle: { flex: 1, color: '#142C45', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15, fontWeight: '700' },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  statusActive: { backgroundColor: '#EAF7EE' },
  statusPaused: { backgroundColor: '#F1F5F9' },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  dotActive: { backgroundColor: '#10B981' },
  dotPaused: { backgroundColor: '#94A3B8' },
  statusText: { fontSize: 11, fontFamily: 'PlusJakartaSans_700Bold', fontWeight: '700' },
  statusTextActive: { color: '#065F46' },
  statusTextPaused: { color: '#64748B' },
  urlRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  qrUrl: { flex: 1, color: '#64748B', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 11 },
  permanentBadge: {
    backgroundColor: '#EFF6FF',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  permanentText: {
    color: '#1D4ED8',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 10,
  },
  currentContent: {
    color: '#0F172A',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 13,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(22, 45, 74, 0.06)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  metaText: { color: '#162D4A', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 11 },
  arrowIcon: { marginLeft: 'auto', color: '#94A3B8', fontSize: 18, lineHeight: 18 },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  actionBtn: {
    minHeight: 48,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
  },
  actionText: {
    color: '#1E293B',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 12,
  },
  pauseBtn: {
    backgroundColor: '#FFF7ED',
    borderColor: '#FED7AA',
  },
  pauseText: {
    color: '#C2410C',
  },
  activateBtn: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  activateText: {
    color: '#047857',
  },
  pressed: { opacity: 0.85 },
});
