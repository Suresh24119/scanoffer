import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getPublicCustomerOffer } from '@/features/offers/services/merchantModulesApi';
import { AppHeader } from '@/shared/components/app-header';
import { ENV } from '@/shared/constants/env';
import { useLocalSearchParams } from '@/shared/utils/navigation';

export default function OfferDetailsScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const offerId = Array.isArray(params.id) ? params.id[0] : params.id || '';
  const offerQuery = useQuery({
    queryKey: ['customer-offer', offerId],
    queryFn: () => getPublicCustomerOffer(offerId),
    enabled: Boolean(offerId),
  });
  const offer = offerQuery.data?.data;
  const qrUrl = offer?.qrSlug ? `${ENV.PUBLIC_QR_BASE_URL}/${encodeURIComponent(offer.qrSlug)}` : '';

  return (
    <View style={styles.page}>
      <AppHeader title="Offer details" showBack />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]}>
        {!offerId ? (
          <StateCard title="Offer not found" body="Go back to Explore and choose an available offer." />
        ) : offerQuery.isLoading ? (
          <View style={styles.stateCard}><ActivityIndicator size="large" color="#365314" /><Text style={styles.body}>Loading offer detailsâ€¦</Text></View>
        ) : offerQuery.isError || !offer ? (
          <Pressable accessibilityRole="button" onPress={() => void offerQuery.refetch()} style={styles.stateCard}>
            <Text style={styles.stateTitle}>This offer is unavailable</Text>
            <Text style={styles.body}>It may have ended or been paused. Tap to check again.</Text>
          </Pressable>
        ) : (
          <>
            <View style={styles.hero}>
              <Text style={styles.eyebrow}>OFFER FROM {offer.businessName.toUpperCase()}</Text>
              <Text style={styles.discount}>{formatDiscount(offer.discountType, offer.discountValue)}</Text>
              <Text accessibilityRole="header" style={styles.title}>{offer.title}</Text>
              <Text style={styles.heroBody}>{offer.description || 'Ask the shop for offer details.'}</Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>About this shop</Text>
              <Text style={styles.shopName}>{offer.businessName}</Text>
              <Text style={styles.body}>{[offer.category, offer.location].filter(Boolean).join(' Â· ') || 'Local business'}</Text>
            </View>

            {(offer.minimumPurchase ?? 0) > 0 || (offer.maximumDiscount ?? 0) > 0 ? (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Offer conditions</Text>
                {(offer.minimumPurchase ?? 0) > 0 ? <InfoRow label="Minimum purchase" value={`â‚¹${Number(offer.minimumPurchase).toLocaleString('en-IN')}`} /> : null}
                {(offer.maximumDiscount ?? 0) > 0 ? <InfoRow label="Maximum discount" value={`â‚¹${Number(offer.maximumDiscount).toLocaleString('en-IN')}`} /> : null}
              </View>
            ) : null}

            {offer.terms ? <View style={styles.card}><Text style={styles.sectionTitle}>Terms and conditions</Text><Text selectable style={styles.body}>{offer.terms}</Text></View> : null}

            {offer.startDate || offer.endDate ? (
              <View style={styles.dateNote}>
                <Text style={styles.dateTitle}>Offer dates</Text>
                <Text style={styles.dateBody}>{formatDate(offer.startDate)}{offer.startDate && offer.endDate ? ' â€“ ' : ''}{formatDate(offer.endDate)}</Text>
              </View>
            ) : null}

            {qrUrl ? (
              <Pressable
                accessibilityRole="link"
                onPress={() => void Linking.openURL(qrUrl).catch(() => Alert.alert('Could not open the shop page', 'Please try again later.'))}
                style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}>
                <Text style={styles.primaryButtonText}>Open shop offer page</Text>
              </Pressable>
            ) : (
              <View style={styles.note}>
                <Text style={styles.noteTitle}>Ask the shop before purchase</Text>
                <Text style={styles.body}>Confirm availability and final terms directly with the business.</Text>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return <View style={styles.infoRow}><Text style={styles.body}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View>;
}

function StateCard({ title, body }: { title: string; body: string }) {
  return <View style={styles.stateCard}><Text style={styles.stateTitle}>{title}</Text><Text style={styles.body}>{body}</Text></View>;
}

function formatDiscount(type: string, value: number) {
  if (type === 'bogo') return 'Buy 1 Get 1';
  if (type === 'fixed' || type === 'flat') return `â‚¹${Number(value || 0).toLocaleString('en-IN')} OFF`;
  if (type === 'custom') return 'Special offer';
  return `${Number(value || 0)}% OFF`;
}

function formatDate(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7FEE7' },
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: 20, gap: 14 },
  hero: { gap: 9, padding: 22, borderRadius: 22, backgroundColor: '#111827' },
  eyebrow: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10, letterSpacing: 1 },
  discount: { alignSelf: 'flex-start', overflow: 'hidden', borderRadius: 99, backgroundColor: '#BEF264', color: '#111827', paddingHorizontal: 12, paddingVertical: 8, fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 14 },
  title: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 25, lineHeight: 32 },
  heroBody: { color: '#E5E7EB', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, lineHeight: 20 },
  card: { gap: 10, padding: 16, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 18, backgroundColor: '#FFFFFF' },
  sectionTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15 },
  shopName: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  body: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, lineHeight: 19 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: '#E5E7EB', paddingTop: 10 },
  infoValue: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  dateNote: { gap: 5, padding: 15, borderRadius: 16, backgroundColor: '#ECFCCB' },
  dateTitle: { color: '#365314', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  dateBody: { color: '#365314', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12 },
  note: { gap: 6, padding: 15, borderRadius: 16, borderWidth: 1, borderColor: '#D1D5DB', backgroundColor: '#FFFFFF' },
  noteTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  primaryButton: { minHeight: 50, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, borderRadius: 14, backgroundColor: '#111827' },
  primaryButtonText: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  stateCard: { minHeight: 150, alignItems: 'center', justifyContent: 'center', gap: 9, padding: 20, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 18, backgroundColor: '#FFFFFF' },
  stateTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15, textAlign: 'center' },
  pressed: { opacity: 0.75 },
});
