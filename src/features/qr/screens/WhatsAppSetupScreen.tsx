import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { UpgradeSubscriptionModal } from '@/features/plans/components/UpgradeSubscriptionModal';
import { useCreateQr, useQrDetail, useUpdateQrContent } from '@/features/qr/hooks/useQr';
import { CountryCodeOption, WhatsAppTemplate } from '@/features/qr/types';
import { getWhatsAppTemplates } from '@/features/qr/services/qrApi';
import type { SubscriptionEligibility } from '@/types/subscription';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { MediaUploader } from '@/shared/components/media-uploader';
import { router, useLocalSearchParams } from '@/shared/utils/navigation';
import { extractErrorMessage } from '@/shared/utils/normalize';
import {
  generateWhatsAppURL,
  isValidWhatsAppNumber,
  parseWhatsAppURL,
} from '@/shared/utils/whatsapp';

const DEFAULT_COUNTRIES: CountryCodeOption[] = [
  { code: '91', flag: '🇮🇳', name: 'India' },
  { code: '971', flag: '🇦🇪', name: 'UAE' },
  { code: '1', flag: '🇺🇸', name: 'USA' },
  { code: '44', flag: '🇬🇧', name: 'UK' },
  { code: '65', flag: '🇸🇬', name: 'Singapore' },
];

export default function WhatsAppSetupScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ qrId?: string }>();
  const existingQrId = params.qrId || '';

  const [templates, setTemplates] = useState<WhatsAppTemplate[]>([]);
  const [countries, setCountries] = useState<CountryCodeOption[]>(DEFAULT_COUNTRIES);

  const [businessName, setBusinessName] = useState('');
  const [countryCode, setCountryCode] = useState('91');
  const [mobileNumber, setMobileNumber] = useState('');
  const [message, setMessage] = useState('Hello! I am interested in your latest offers. Please share more details.');
  const [destinationMode, setDestinationMode] = useState<'direct' | 'landing'>('direct');
  const [logoUrl, setLogoUrl] = useState('');

  const [saving, setSaving] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [limitData, setLimitData] = useState<SubscriptionEligibility | null>(null);

  const { data: detailData, isLoading: loadingDetail } = useQrDetail(existingQrId);
  const createQrMutation = useCreateQr();
  const updateContentMutation = useUpdateQrContent();

  useEffect(() => {
    getWhatsAppTemplates()
      .then((res) => {
        if (res.templates?.length) setTemplates(res.templates);
        if (res.countries?.length) setCountries(res.countries);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const qr = detailData?.qr;
    if (!qr) return;
    setBusinessName(qr.title || '');
    const parsed = parseWhatsAppURL(qr.destination || '');
    if (parsed.countryCode) setCountryCode(parsed.countryCode);
    if (parsed.mobileNumber) setMobileNumber(parsed.mobileNumber);
    if (parsed.message) setMessage(parsed.message);
    if (qr.description?.includes('Landing Page')) {
      setDestinationMode('landing');
    }
  }, [detailData]);

  const numberIsValid = isValidWhatsAppNumber(countryCode, mobileNumber);

  const handleTestWhatsApp = async () => {
    try {
      const waUrl = generateWhatsAppURL({ countryCode, mobileNumber, message });
      await Linking.openURL(waUrl);
    } catch {
      Toast.show({
        type: 'error',
        text1: 'Invalid Number',
        text2: 'Please enter a valid mobile number first.',
      });
    }
  };

  const handleSave = async () => {
    if (!numberIsValid) {
      Toast.show({
        type: 'error',
        text1: 'Valid Number Required',
        text2: 'Enter a 7 to 15 digit WhatsApp mobile number.',
      });
      return;
    }

    const cleanName = businessName.trim() || 'Shop WhatsApp QR';
    const waUrl = generateWhatsAppURL({ countryCode, mobileNumber, message });
    const descSummary = `${destinationMode === 'direct' ? 'Direct WhatsApp Chat' : 'Landing Page'} • +${countryCode} ${mobileNumber} • ${message.trim()}`;

    setSaving(true);
    try {
      if (existingQrId) {
        await updateContentMutation.mutateAsync({
          id: existingQrId,
          title: cleanName,
          contentType: 'whatsapp',
          expected_version: detailData?.qr.contentVersion,
          destination: waUrl,
          description: descSummary.slice(0, 400),
        });
        Toast.show({
          type: 'success',
          text1: 'WhatsApp QR Updated',
          text2: 'Number & message updated without changing permanent QR.',
        });
        router.back();
        return;
      }

      const res = await createQrMutation.mutateAsync({
        title: cleanName,
        contentType: 'whatsapp',
        destination: waUrl,
        description: descSummary.slice(0, 400),
        isDynamic: true,
        design: {
          foreground_color: '#111827',
          background_color: '#FFFFFF',
          logo_url: logoUrl.trim(),
          frame_text: 'Chat With Us',
        },
        content: {
          business_name: cleanName,
          country_code: countryCode,
          mobile_number: mobileNumber.replace(/\D/g, ''),
          message: message.trim(),
          destination_mode: destinationMode,
          logo_url: logoUrl.trim(),
        },
      });

      if (res.success && res.qr?.id) {
        router.replace({ pathname: '/qr-success', params: { id: res.qr.id, title: res.qr.title } });
      }
    } catch (err: any) {
      const apiErr = err?.response?.data;
      if (err?.response?.status === 403 && apiErr?.code === 'QR_LIMIT_REACHED') {
        setLimitData(apiErr?.data || null);
        setShowUpgradeModal(true);
        return;
      }
      Toast.show({
        type: 'error',
        text1: 'Save Failed',
        text2: extractErrorMessage(err, 'Could not save WhatsApp QR.'),
      });
    } finally {
      setSaving(false);
    }
  };

  if (existingQrId && loadingDetail) {
    return (
      <View style={[styles.page, styles.centered]}>
        <ActivityIndicator size="large" color="#111827" />
        <Text style={styles.loadingText}>Loading WhatsApp QR...</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.page}>
      <AppHeader title="WhatsApp QR Setup" showBack />

      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}>
        <View style={styles.heroCard}>
          <Text style={styles.heroTitle}>Turn QR scans into conversations.</Text>
          <Text style={styles.heroSub}>Connect directly with your customers on WhatsApp.</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Business Information</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Business / QR Name</Text>
            <TextInput
              value={businessName}
              onChangeText={setBusinessName}
              placeholder="e.g. My Fashion Store"
              placeholderTextColor="#94A3B8"
              style={styles.input}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Country Code</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.countryRow}>
              {countries.map((c) => {
                const active = countryCode === c.code;
                return (
                  <Pressable
                    key={c.code}
                    onPress={() => setCountryCode(c.code)}
                    style={[styles.countryChip, active && styles.countryChipActive]}>
                    <Text style={[styles.countryText, active && styles.countryTextActive]}>
                      {c.flag} +{c.code}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>WhatsApp Number *</Text>
            <View style={styles.phoneRow}>
              <View style={styles.ccBadge}>
                <Text style={styles.ccText}>+{countryCode}</Text>
              </View>
              <TextInput
                keyboardType="phone-pad"
                value={mobileNumber}
                onChangeText={(t) => setMobileNumber(t.replace(/\D/g, ''))}
                placeholder="9876543210"
                placeholderTextColor="#94A3B8"
                maxLength={15}
                style={[styles.input, { flex: 1 }]}
              />
            </View>
            <Text style={[styles.validationText, numberIsValid ? styles.validOk : styles.validWarn]}>
              {numberIsValid
                ? '✓ Valid number format'
                : 'Enter 7 to 15 digits (format check does not confirm WhatsApp registration)'}
            </Text>
          </View>

          <View style={styles.inputGroup}>
            <View style={styles.rowBetween}>
              <Text style={styles.label}>Pre-filled Customer Message</Text>
              <Text style={styles.charCount}>{message.length} chars</Text>
            </View>
            <TextInput
              value={message}
              onChangeText={setMessage}
              multiline
              numberOfLines={3}
              placeholder="Hello! Please share your latest offers."
              placeholderTextColor="#94A3B8"
              style={[styles.input, styles.textArea]}
            />
          </View>

          <MediaUploader
            value={logoUrl}
            onChange={(url) => setLogoUrl(url)}
            label="Business Logo (Optional)"
            helperText="Shown on Business Page mode or printed frame."
          />
        </View>

        {templates.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Quick Message Templates</Text>
            <View style={styles.templateList}>
              {templates.map((tpl) => (
                <Pressable
                  key={tpl.id}
                  onPress={() => setMessage(tpl.message)}
                  style={styles.templateItem}>
                  <Text style={styles.tplTitle}>{tpl.title}</Text>
                  <Text style={styles.tplMsg}>{tpl.message}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>QR Destination Mode</Text>
          <View style={styles.modeRow}>
            {([
              { id: 'direct', label: 'Direct WhatsApp Chat' },
              { id: 'landing', label: 'Business Page + Chat' },
            ] as const).map((m) => {
              const active = destinationMode === m.id;
              return (
                <Pressable
                  key={m.id}
                  onPress={() => setDestinationMode(m.id)}
                  style={[styles.modeChip, active && styles.modeChipActive]}>
                  <Text style={[styles.modeChipText, active && styles.modeChipTextActive]}>{m.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Pressable onPress={() => setShowPreview(true)} style={styles.previewBtn}>
          <Text style={styles.previewBtnText}>Preview Customer Experience</Text>
        </Pressable>

        <AppButton
          disabled={saving}
          label={saving ? 'Saving...' : existingQrId ? 'Update Permanent QR' : 'Create WhatsApp QR'}
          trailing="→"
          onPress={() => { void handleSave(); }}
        />
      </ScrollView>

      <Modal visible={showPreview} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.waPhone}>
            <View style={styles.waHeader}>
              <Text style={styles.waBizName}>{businessName.trim() || 'My Fashion Store'}</Text>
              <Text style={styles.waPhoneNum}>+{countryCode} {mobileNumber || '9876543210'}</Text>
            </View>
            <View style={styles.waChatArea}>
              <View style={styles.waBubble}>
                <Text style={styles.waBubbleText}>{message || 'Hello!'}</Text>
              </View>
            </View>
            <View style={styles.waFooter}>
              <Pressable onPress={() => { void handleTestWhatsApp(); }} style={styles.waOpenBtn}>
                <Text style={styles.waOpenText}>Test Open in WhatsApp</Text>
              </Pressable>
              <AppButton label="Close Preview" onPress={() => setShowPreview(false)} />
            </View>
          </View>
        </View>
      </Modal>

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
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7FEE7' },
  centered: { alignItems: 'center', justifyContent: 'center', gap: 10 },
  loadingText: { color: '#475569', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13 },
  content: { padding: 18, gap: 14 },
  heroCard: { backgroundColor: '#111827', borderRadius: 18, padding: 18, gap: 4 },
  heroTitle: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 20 },
  heroSub: { color: '#BEF264', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    gap: 12,
  },
  cardTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15 },
  inputGroup: { gap: 6 },
  label: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  input: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 12,
    color: '#111827',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 14,
  },
  textArea: { minHeight: 80, paddingVertical: 10, textAlignVertical: 'top' },
  countryRow: { gap: 8 },
  countryChip: {
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  countryChipActive: { backgroundColor: '#111827', borderColor: '#111827' },
  countryText: { color: '#334155', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  countryTextActive: { color: '#BEF264' },
  phoneRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ccBadge: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#075E54',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ccText: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  validationText: { fontFamily: 'PlusJakartaSans_500Medium', fontSize: 11 },
  validOk: { color: '#059669' },
  validWarn: { color: '#64748B' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  charCount: { color: '#64748B', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 11 },
  templateList: { gap: 8 },
  templateItem: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    gap: 2,
  },
  tplTitle: { color: '#075E54', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  tplMsg: { color: '#475569', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12 },
  modeRow: { flexDirection: 'row', gap: 8 },
  modeChip: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  modeChipActive: { backgroundColor: '#111827', borderColor: '#111827' },
  modeChipText: { color: '#334155', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12, textAlign: 'center' },
  modeChipTextActive: { color: '#BEF264' },
  previewBtn: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#111827',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewBtnText: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.65)', justifyContent: 'center', padding: 20 },
  waPhone: { backgroundColor: '#ECE5DD', borderRadius: 22, overflow: 'hidden' },
  waHeader: { backgroundColor: '#075E54', padding: 16, gap: 2 },
  waBizName: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16 },
  waPhoneNum: { color: '#D1FAE5', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12 },
  waChatArea: { padding: 18, minHeight: 140, justifyContent: 'flex-end' },
  waBubble: {
    alignSelf: 'flex-end',
    backgroundColor: '#DCF8C6',
    borderRadius: 14,
    padding: 12,
    maxWidth: '85%',
  },
  waBubbleText: { color: '#111827', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13 },
  waFooter: { backgroundColor: '#FFFFFF', padding: 14, gap: 10 },
  waOpenBtn: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: '#25D366',
    alignItems: 'center',
    justifyContent: 'center',
  },
  waOpenText: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
});
