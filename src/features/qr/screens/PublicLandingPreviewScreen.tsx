import { useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import axios from '@/services/api/httpRequest';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { useColorScheme } from '@/shared/hooks/use-color-scheme';
import { useLocalSearchParams } from '@/shared/utils/navigation';

type PublicQrData = {
  public_id: string;
  permanent_url?: string;
  status: string;
  content_status?: 'published' | 'expired' | 'inactive';
  content_type: string;
  content_version?: number;
  title?: string;
  message?: string;
  business?: {
    name: string;
    description?: string;
    phone?: string | null;
    whatsapp?: string | null;
    address?: string | null;
  };
  content?: Record<string, unknown>;
  theme?: {
    background_color?: string;
    primary_color?: string;
    accent_color?: string;
    show_scanoffer_branding?: boolean;
  };
  supported_languages?: string[];
};

const OFFER_LABELS: Record<string, { badge: string; claim: string; contact: string }> = {
  en: { badge: 'EXCLUSIVE SHOP OFFER', claim: 'Get This Offer', contact: 'Contact Us' },
  hi: { badge: 'विशेष दुकान ऑफर', claim: 'ऑफर प्राप्त करें', contact: 'संपर्क करें' },
  gu: { badge: 'ખાસ દુકાન ઓફર', claim: 'ઓફર મેળવો', contact: 'સંપર્ક કરો' },
};

export default function PublicLandingPreviewScreen() {
  const params = useLocalSearchParams<{ publicId?: string }>();
  const publicId = String(params.publicId || '').trim();
  const insets = useSafeAreaInsets();
  const darkMode = useColorScheme() === 'dark';
  const [lang, setLang] = useState<'en' | 'hi' | 'gu'>('en');
  const [claimedCode, setClaimedCode] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const query = useQuery({
    queryKey: ['public-qr', publicId],
    queryFn: () => axios<{ success: boolean; data: PublicQrData }>({
      method: 'GET',
      url: `/public/qr/${encodeURIComponent(publicId)}`,
    }),
    enabled: Boolean(publicId),
  });

  const data = query.data?.data;
  const labels = OFFER_LABELS[lang] || OFFER_LABELS.en;
  const bg = data?.theme?.background_color || (darkMode ? '#0B1220' : '#F7FEE7');
  const primary = data?.theme?.primary_color || '#111827';
  const accent = data?.theme?.accent_color || '#BEF264';

  const trackEvent = async (eventType: string) => {
    if (!publicId) return;
    await axios({
      method: 'POST',
      url: `/public/qr/${encodeURIComponent(publicId)}/events`,
      data: { event_type: eventType, content_version: data?.content_version || 1 },
    }).catch(() => {});
  };

  const handleClaimCoupon = async () => {
    if (!publicId) return;
    setSubmitting(true);
    try {
      const res = await axios<{ success: boolean; data?: { coupon_code?: string } }>({
        method: 'POST',
        url: `/public/qr/${encodeURIComponent(publicId)}/coupons/claim`,
        data: {},
      });
      setClaimedCode(res?.data?.coupon_code || 'CLAIMED');
      Toast.show({ type: 'success', text1: 'Coupon Claimed' });
    } catch {
      Toast.show({ type: 'error', text1: 'Could not claim coupon' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleFeedback = async () => {
    if (!publicId) return;
    setSubmitting(true);
    try {
      await axios({
        method: 'POST',
        url: `/public/qr/${encodeURIComponent(publicId)}/feedback`,
        data: { rating, comment },
      });
      setComment('');
      Toast.show({ type: 'success', text1: 'Thank you for your feedback!' });
    } catch {
      Toast.show({ type: 'error', text1: 'Feedback failed' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.page, { backgroundColor: bg }]}>
      <AppHeader title="Customer Public View" showBack />
      {!publicId ? (
        <View style={styles.centered}><Text style={styles.muted}>No public QR ID provided.</Text></View>
      ) : query.isLoading ? (
        <View style={styles.centered}><ActivityIndicator size="large" color={primary} /><Text style={styles.muted}>Loading public page…</Text></View>
      ) : query.isError || !data ? (
        <View style={styles.centered}>
          <View style={styles.card}>
            <Text style={styles.badge}>QR NOT FOUND</Text>
            <Text style={styles.title}>Invalid or unavailable QR</Text>
            <Text style={styles.muted}>This QR code is not active or could not be found.</Text>
            <AppButton label="Retry" onPress={() => { void query.refetch(); }} />
          </View>
        </View>
      ) : (
        <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: Math.max(30, insets.bottom + 24) }]}>
          <View style={[styles.hero, { backgroundColor: primary }]}>
            <Text style={[styles.kicker, { color: accent }]}>{data.permanent_url || `scan.example.com/q/${data.public_id}`}</Text>
            <Text style={styles.heroTitle}>{data.business?.name || 'Business'}</Text>
            {data.business?.description ? <Text style={styles.heroSub}>{data.business.description}</Text> : null}
            {(data.supported_languages || ['en']).length > 1 ? (
              <View style={styles.langRow}>
                {(data.supported_languages || ['en']).map((code) => (
                  <Pressable key={code} onPress={() => setLang((code as 'en' | 'hi' | 'gu') || 'en')} style={[styles.langChip, lang === code && { backgroundColor: accent }]}>
                    <Text style={[styles.langText, lang === code && { color: primary }]}>{code.toUpperCase()}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>

          {data.content_status === 'inactive' ? (
            <View style={styles.card}>
              <Text style={styles.badge}>TEMPORARILY UNAVAILABLE</Text>
              <Text style={styles.title}>{data.title || 'Paused QR Code'}</Text>
              <Text style={styles.muted}>{data.message || 'Please check back later.'}</Text>
            </View>
          ) : data.content_status === 'expired' ? (
            <View style={styles.card}>
              <Text style={styles.badge}>OFFER ENDED</Text>
              <Text style={styles.title}>{data.title || 'New Offers Coming Soon'}</Text>
              <Text style={styles.muted}>{data.message || 'Contact our store for latest offers.'}</Text>
            </View>
          ) : (
            <View style={styles.card}>
              <Text style={styles.badge}>{labels.badge}</Text>
              <Text style={styles.title}>{String(data.content?.title || 'Special Update')}</Text>
              {data.content?.discount_value ? (
                <Text style={styles.discountHero}>
                  {String(data.content.discount_value)}{data.content.discount_type === 'fixed' ? ' OFF' : '% OFF'}
                </Text>
              ) : null}
              {data.content?.description ? <Text style={styles.body}>{String(data.content.description)}</Text> : null}
              {data.content?.terms ? <Text style={styles.terms}>Terms: {String(data.content.terms)}</Text> : null}

              {data.content_type === 'coupon' || data.content?.coupon_code ? (
                <View style={{ gap: 8 }}>
                  <AppButton disabled={submitting} label={claimedCode ? `Code: ${claimedCode}` : labels.claim} onPress={() => { void handleClaimCoupon(); }} />
                </View>
              ) : data.content_type === 'feedback' ? (
                <View style={{ gap: 10 }}>
                  <View style={styles.langRow}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Pressable key={star} onPress={() => setRating(star)} style={[styles.starChip, rating >= star && { backgroundColor: accent }]}>
                        <Text style={styles.starText}>{star} ★</Text>
                      </Pressable>
                    ))}
                  </View>
                  <TextInput value={comment} onChangeText={setComment} placeholder="Share your feedback…" style={styles.input} multiline />
                  <AppButton disabled={submitting} label={submitting ? 'Submitting…' : 'Submit Feedback'} onPress={() => { void handleFeedback(); }} />
                </View>
              ) : data.content?.destination ? (
                <AppButton
                  label={labels.claim}
                  onPress={() => {
                    void trackEvent('offer_click');
                    const url = String(data.content?.destination || '');
                    if (/^https?:\/\//i.test(url)) void Linking.openURL(url);
                  }}
                />
              ) : null}
            </View>
          )}

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{labels.contact}</Text>
            <View style={styles.contactRow}>
              {data.business?.phone ? (
                <Pressable onPress={() => { void trackEvent('call_click'); void Linking.openURL(`tel:${data.business?.phone}`); }} style={styles.contactBtn}>
                  <Text style={styles.contactText}>Call</Text>
                </Pressable>
              ) : null}
              {data.business?.whatsapp ? (
                <Pressable onPress={() => { void trackEvent('whatsapp_click'); void Linking.openURL(`https://wa.me/${String(data.business?.whatsapp).replace(/\D/g, '')}`); }} style={styles.contactBtn}>
                  <Text style={styles.contactText}>WhatsApp</Text>
                </Pressable>
              ) : null}
              {data.business?.address ? (
                <Pressable onPress={() => { void trackEvent('map_click'); void Linking.openURL(`https://maps.google.com/?q=${encodeURIComponent(String(data.business?.address))}`); }} style={styles.contactBtn}>
                  <Text style={styles.contactText}>Directions</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          {data.theme?.show_scanoffer_branding !== false ? (
            <Text style={styles.footer}>Powered by ScanOffer</Text>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  scroll: { paddingHorizontal: 20, paddingTop: 16, gap: 14, maxWidth: 520, width: '100%', alignSelf: 'center' },
  hero: { borderRadius: 20, padding: 20, gap: 8 },
  kicker: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11 },
  heroTitle: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 22 },
  heroSub: { color: '#E5E7EB', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13 },
  langRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  langChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 99, backgroundColor: '#1F2937' },
  langText: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18, gap: 10, borderWidth: 1, borderColor: '#E5E7EB' },
  badge: { alignSelf: 'flex-start', backgroundColor: '#ECFCCB', color: '#365314', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10 },
  title: { color: '#111827', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 20 },
  discountHero: { color: '#16A34A', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 30 },
  body: { color: '#374151', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 14, lineHeight: 20 },
  terms: { color: '#64748B', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12 },
  muted: { color: '#64748B', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, lineHeight: 19 },
  sectionTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15 },
  contactRow: { flexDirection: 'row', gap: 10 },
  contactBtn: { flex: 1, minHeight: 48, borderRadius: 12, backgroundColor: '#111827', alignItems: 'center', justifyContent: 'center' },
  contactText: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  starChip: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, backgroundColor: '#F3F4F6' },
  starText: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  input: { minHeight: 80, borderRadius: 12, borderWidth: 1, borderColor: '#D1D5DB', padding: 12, fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, textAlignVertical: 'top' },
  footer: { textAlign: 'center', color: '#64748B', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12, marginTop: 6 },
});
