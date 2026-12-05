import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { QrItem } from '@/features/qr/types';
import { AppButton } from '@/shared/components/app-button';
import { router } from '@/shared/utils/navigation';

type Props = {
  qr: QrItem;
};

type QrInformationProps = Props & {
  contentVersion: number;
  subscriptionName?: string;
};

function formatDate(value?: string) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function QrInformationCard({ qr, contentVersion, subscriptionName }: QrInformationProps) {
  const values = [
    { label: 'QR Mode', value: qr.isDynamic ? 'Dynamic' : 'Static' },
    { label: 'QR Status', value: qr.isArchived ? 'Archived' : qr.status === 'active' ? 'Active' : 'Inactive' },
    { label: 'Content Type', value: (qr.contentType || 'Offer').replace(/_/g, ' ') },
    { label: 'Public ID', value: qr.slug },
    { label: 'Configured Size', value: `${qr.size || 1024} × ${qr.size || 1024}` },
    { label: 'Content Version', value: `${contentVersion}` },
    { label: 'Subscription', value: subscriptionName || '—' },
    { label: 'Created', value: formatDate(qr.createdAt || qr.created_at) },
    { label: 'Last Updated', value: formatDate(qr.updatedAt) },
  ];

  return (
    <Animated.View
      entering={useReducedMotion() ? undefined : FadeInUp.delay(150).duration(280)}
      style={styles.infoCard}>
      <View style={styles.infoHeadingRow}>
        <Text style={styles.infoTitle}>QR Information</Text>
        <Text style={styles.permanentBadge}>PERMANENT</Text>
      </View>
      <View style={styles.infoGrid}>
        {values.map((item) => (
          <View key={item.label} style={styles.infoCell}>
            <Text style={styles.infoLabel}>{item.label}</Text>
            <Text numberOfLines={2} selectable={item.label === 'Public ID'} style={styles.infoValue}>
              {item.value}
            </Text>
          </View>
        ))}
      </View>
    </Animated.View>
  );
}

export function QrDestinationCard({ qr }: Props) {
  const reduceMotion = useReducedMotion();

  const dest = qr.destination || '';
  const isPdf = /\.pdf($|\?)/i.test(dest) || qr.contentType === 'pdf';
  const isImage = /\.(jpg|jpeg|png|webp|gif)($|\?)/i.test(dest) || dest.includes('/uploads/media-');

  return (
    <Animated.View
      entering={reduceMotion ? undefined : FadeInUp.delay(120).duration(280)}
      style={styles.destCard}>
      <View style={styles.destHeader}>
        <Text style={styles.destHeading}>CURRENT PUBLISHED CONTENT</Text>
        <View style={styles.destBadge}>
          <Text style={styles.destBadgeText}>
            {(qr.contentType || 'Offer').toUpperCase()}
          </Text>
        </View>
      </View>

      <View style={styles.destContentBox}>
        <Text style={styles.destTitle}>{qr.title}</Text>

        {isImage && dest ? (
          <View style={styles.destImageWrapper}>
            <Image source={{ uri: dest }} style={styles.destImage} resizeMode="cover" />
            <View style={styles.imageTag}>
              <Text style={styles.imageTagText}>✓ Published Image</Text>
            </View>
          </View>
        ) : null}

        {isPdf && dest ? (
          <View style={styles.destPdfCard}>
            <Text style={styles.destPdfIcon}>📄</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.destPdfTitle}>Digital PDF Menu / Catalog</Text>
              <Text numberOfLines={1} style={styles.destPdfSub}>{dest}</Text>
            </View>
          </View>
        ) : null}

        <Text style={styles.destBody}>
          {dest || 'No destination is configured for this content yet.'}
        </Text>
        {qr.description ? (
          <Text style={styles.destDesc}>{qr.description}</Text>
        ) : null}
      </View>

      {!qr.isArchived ? (
        <AppButton
          label="Change QR Content"
          onPress={() => router.push({ pathname: '/edit-qr', params: { id: qr.id } })}
          containerStyle={styles.editBtn}
        />
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  destImageWrapper: {
    height: 120,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    marginVertical: 4,
    backgroundColor: '#E5E7EB',
  },
  destImage: {
    width: '100%',
    height: '100%',
  },
  imageTag: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    backgroundColor: 'rgba(17, 24, 39, 0.88)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  imageTagText: {
    color: '#FFFFFF',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 9,
    fontWeight: '700',
  },
  destPdfCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F7FEE7',
    borderWidth: 1,
    borderColor: '#BEF264',
    borderRadius: 12,
    padding: 8,
    gap: 8,
    marginVertical: 4,
  },
  destPdfIcon: {
    fontSize: 22,
  },
  destPdfTitle: {
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 12,
    color: '#111827',
  },
  destPdfSub: {
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 10,
    color: '#64748B',
  },
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    padding: 16,
    gap: 12,
  },
  infoHeadingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  infoTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16 },
  permanentBadge: {
    color: '#111827',
    backgroundColor: '#BEF264',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
    overflow: 'hidden',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 10,
  },
  infoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  infoCell: {
    width: '48%',
    minHeight: 58,
    backgroundColor: '#F7FEE7',
    borderRadius: 12,
    padding: 10,
    justifyContent: 'center',
    gap: 3,
  },
  infoLabel: { color: '#4B5563', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 11 },
  infoValue: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  destCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    padding: 16,
    gap: 10,
  },
  destHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  destHeading: {
    color: '#0F172A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 12,
    letterSpacing: 0.5,
  },
  destBadge: {
    backgroundColor: '#F7FEE7',
    borderWidth: 1,
    borderColor: '#BEF264',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  destBadgeText: {
    color: '#365314',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 10,
  },
  destContentBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    gap: 4,
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  destTitle: {
    color: '#111827',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 15,
  },
  destBody: {
    color: '#374151',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 12.5,
  },
  destDesc: {
    color: '#4B5563',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 12,
    lineHeight: 16,
  },
  editBtn: {
    minHeight: 48,
  },
});
