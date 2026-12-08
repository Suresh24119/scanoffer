import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { useQrList } from '@/features/qr/hooks/useQr';
import {
  createOffer,
  getOfferById,
  getOfferTemplates,
  publishOfferToQr,
  updateOffer,
} from '@/features/offers/services/merchantModulesApi';
import type { OfferTemplate } from '@/types/merchantModules';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { MediaUploader } from '@/shared/components/media-uploader';
import { router, useLocalSearchParams } from '@/shared/utils/navigation';
import { extractErrorMessage } from '@/shared/utils/normalize';

type DiscountKind = 'percentage' | 'fixed' | 'bogo' | 'custom';

const BANNER_COLORS = ['#111827', '#065F46', '#9F1239', '#1D4ED8', '#7C3AED'];
const formatDateInput = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const DEFAULT_OFFER_DATES = (() => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 30);
  return { start: formatDateInput(start), end: formatDateInput(end) };
})();

const parseDateInput = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00`);
  return Number.isFinite(date.getTime()) && formatDateInput(date) === value ? date.getTime() : null;
};

export default function OfferSetupScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ offerId?: string; qrCodeId?: string }>();
  const editingOfferId = params.offerId || '';

  const [loadingInit, setLoadingInit] = useState(Boolean(editingOfferId));
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [createdOfferId, setCreatedOfferId] = useState('');
  const [templates, setTemplates] = useState<OfferTemplate[]>([]);

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('Special discount on selected products. Visit our store today!');
  const [discountType, setDiscountType] = useState<DiscountKind>('percentage');
  const [discountValue, setDiscountValue] = useState('20');
  const [minimumPurchase, setMinimumPurchase] = useState('');
  const [maximumDiscount, setMaximumDiscount] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [usageLimit, setUsageLimit] = useState('');
  const [startDate, setStartDate] = useState(DEFAULT_OFFER_DATES.start);
  const [endDate, setEndDate] = useState(DEFAULT_OFFER_DATES.end);
  const [isScheduled, setIsScheduled] = useState(false);
  const [bannerUrl, setBannerUrl] = useState('');
  const [bannerColor, setBannerColor] = useState('#111827');
  const [terms, setTerms] = useState('Valid on selected products only. Cannot be combined with other offers.');
  const [showWhatsapp, setShowWhatsapp] = useState(true);
  const [showCall, setShowCall] = useState(true);
  const [selectedQrId, setSelectedQrId] = useState(params.qrCodeId || '');
  const [showPreviewModal, setShowPreviewModal] = useState(false);

  const { data: qrData, isLoading: loadingQrCodes, isError: qrListFailed, refetch: refetchQrCodes } = useQrList();
  const qrCodes = qrData?.qrCodes || [];
  const eligibleQrCodes = qrCodes.filter((qr) => qr.isDynamic && qr.status === 'active' && !qr.isArchived);

  useEffect(() => {
    getOfferTemplates()
      .then((res) => setTemplates(res.templates || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!editingOfferId) return;
    let cancelled = false;
    setLoadingInit(true);
    setLoadError('');
    getOfferById(editingOfferId)
      .then((res) => {
        const o = res.data;
        if (!o) throw new Error('Offer details were not returned by the server.');
        if (cancelled) return;
        setTitle(o.title || '');
        setDescription(o.description || '');
        const dt = o.discountType === 'flat' ? 'fixed' : (o.discountType as DiscountKind) || 'percentage';
        setDiscountType(dt);
        setDiscountValue(String(o.discountValue || ''));
        setMinimumPurchase(o.minimumPurchase ? String(o.minimumPurchase) : '');
        setMaximumDiscount(o.maximumDiscount ? String(o.maximumDiscount) : '');
        setCouponCode(o.couponCode || '');
        setUsageLimit(o.usageLimit ? String(o.usageLimit) : '');
        setStartDate(o.startDate || DEFAULT_OFFER_DATES.start);
        setEndDate(o.endDate || DEFAULT_OFFER_DATES.end);
        setIsScheduled(o.status === 'scheduled');
        setBannerUrl(o.bannerUrl || '');
        if (o.theme?.background_color) setBannerColor(o.theme.background_color);
        if (o.terms) setTerms(o.terms);
        if (o.contact) {
          setShowWhatsapp(o.contact.show_whatsapp !== false);
          setShowCall(o.contact.show_call_button !== false);
        }
        if (o.qrCodeId) setSelectedQrId(o.qrCodeId);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(extractErrorMessage(err, 'Could not load this offer. Please try again.'));
      })
      .finally(() => {
        if (!cancelled) setLoadingInit(false);
      });
    return () => {
      cancelled = true;
    };
  }, [editingOfferId, loadAttempt]);

  const applyTemplate = (tpl: OfferTemplate) => {
    setTitle(tpl.title);
    setDescription(tpl.description);
    setDiscountType(tpl.discountType);
    setDiscountValue(String(tpl.discountValue || ''));
    setMinimumPurchase(tpl.minimumPurchase ? String(tpl.minimumPurchase) : '');
    setTerms(tpl.terms);
    if (tpl.theme?.background_color) setBannerColor(tpl.theme.background_color);
    Toast.show({ type: 'info', text1: `${tpl.badge} Applied`, text2: 'Customize details below.' });
  };

  const headlinePreview =
    discountType === 'percentage'
      ? `${discountValue || '0'}% OFF`
      : discountType === 'fixed'
        ? `â‚¹${discountValue || '0'} OFF`
        : discountType === 'bogo'
          ? 'BUY 1 GET 1'
          : title.trim() || 'SPECIAL OFFER';

  const handleSave = async (mode: 'draft' | 'publish') => {
    if (!title.trim()) {
      Toast.show({ type: 'error', text1: 'Offer Title Required', text2: 'Please enter a title for your offer.' });
      return;
    }

    const numericDiscount = Number(discountValue);
    if ((discountType === 'percentage' || discountType === 'fixed') &&
      (!discountValue.trim() || !Number.isFinite(numericDiscount) || numericDiscount < 1 ||
        (discountType === 'percentage' && numericDiscount > 100))) {
      Toast.show({
        type: 'error',
        text1: 'Check Discount Value',
        text2: discountType === 'percentage' ? 'Enter a percentage from 1 to 100.' : 'Enter a positive discount amount.',
      });
      return;
    }

    const optionalAmounts = [minimumPurchase, maximumDiscount];
    if (optionalAmounts.some((value) => value.trim() && (!Number.isFinite(Number(value)) || Number(value) < 0))) {
      Toast.show({ type: 'error', text1: 'Check Offer Amounts', text2: 'Minimum purchase and maximum discount must be zero or more.' });
      return;
    }
    if (usageLimit.trim() && (!Number.isInteger(Number(usageLimit)) || Number(usageLimit) < 1)) {
      Toast.show({ type: 'error', text1: 'Check Usage Limit', text2: 'Enter a whole number greater than zero.' });
      return;
    }

    const startTime = parseDateInput(startDate.trim());
    const endTime = parseDateInput(endDate.trim());
    if (startTime === null || endTime === null || endTime <= startTime) {
      Toast.show({ type: 'error', text1: 'Check Offer Dates', text2: 'Use valid YYYY-MM-DD dates and make the end date later than the start date.' });
      return;
    }

    if (mode === 'publish' && (loadingQrCodes || qrListFailed || !eligibleQrCodes.some((qr) => qr.id === selectedQrId))) {
      Toast.show({
        type: loadingQrCodes || qrListFailed ? 'error' : 'info',
        text1: loadingQrCodes ? 'QR Codes Still Loading' : qrListFailed ? 'Could Not Load QR Codes' : 'Select an Active Dynamic QR',
        text2: loadingQrCodes
          ? 'Wait for your QR list to load, then try again.'
          : qrListFailed
            ? 'Retry the QR list before publishing this offer.'
            : 'Choose an active dynamic QR code, or save this offer as a draft.',
      });
      return;
    }

    setSaving(true);
    let offerSaved = false;
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        discountType,
        discountValue: Number(discountValue) || 0,
        minimumPurchase: Number(minimumPurchase) || 0,
        maximumDiscount: Number(maximumDiscount) || 0,
        bannerUrl: bannerUrl.trim(),
        terms: terms.trim(),
        couponCode: couponCode.trim().toUpperCase(),
        usageLimit: Number(usageLimit) || 0,
        startDate: startDate.trim(),
        endDate: endDate.trim(),
        qrCodeId: selectedQrId,
        theme: { background_color: bannerColor, text_color: '#FFFFFF', accent_color: '#BEF264' },
        contact: { show_whatsapp: showWhatsapp, show_call_button: showCall },
        // The publish endpoint activates/schedules the offer only after it updates the QR.
        status: 'draft',
      } as const;

      let offerId = editingOfferId || createdOfferId;
      if (offerId) {
        await updateOffer(offerId, payload);
      } else {
        const created = await createOffer(payload);
        offerId = created.data.id;
        setCreatedOfferId(offerId);
      }
      offerSaved = true;

      if (mode === 'publish' && selectedQrId && offerId) {
        const pub = await publishOfferToQr(offerId, selectedQrId, isScheduled ? 'scheduled' : 'immediate');
        Toast.show({
          type: 'success',
          text1: 'Offer Published on Permanent QR',
          text2: pub.data?.permanent_url || 'QR updated without changing code.',
        });
      } else {
        Toast.show({
          type: 'success',
          text1: mode === 'draft' ? 'Offer Draft Saved' : 'Offer Saved',
          text2: mode === 'draft' ? 'Draft saved without using QR quota.' : 'Offer is ready.',
        });
      }

      router.back();
    } catch (err: any) {
      if (mode === 'publish' && offerSaved) {
        Toast.show({
          type: 'error',
          text1: 'Offer Saved as Draft',
          text2: `QR publishing failed: ${extractErrorMessage(err, 'Please retry publishing.')}`,
        });
        return;
      }
      Toast.show({
        type: 'error',
        text1: 'Could Not Save Offer',
        text2: extractErrorMessage(err, 'Please verify offer details and try again.'),
      });
    } finally {
      setSaving(false);
    }
  };

  if (loadingInit) {
    return (
      <View style={[styles.page, styles.centered]}>
        <ActivityIndicator size="large" color="#111827" />
        <Text style={styles.loadingText}>Loading offer setup...</Text>
      </View>
    );
  }

  if (loadError) {
    return (
      <View style={[styles.page, styles.centered]}>
        <AppHeader title="Edit Offer" showBack />
        <View style={[styles.card, { margin: 20, alignSelf: 'stretch' }]}>
          <Text style={styles.cardTitle}>Could Not Load Offer</Text>
          <Text style={styles.switchHint}>{loadError}</Text>
          <AppButton label="Retry" onPress={() => setLoadAttempt((attempt) => attempt + 1)} />
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.page}>
      <AppHeader title={editingOfferId ? 'Edit Offer' : 'Offer Setup'} showBack />

      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}>
        <View style={styles.heroCard}>
          <Text style={styles.heroEyebrow}>CREATE YOUR CAMPAIGN</Text>
          <Text style={styles.heroTitle}>Make your offer stand out.</Text>
          <Text style={styles.heroSubtitle}>One QR. Unlimited offer updates.</Text>
        </View>

        {templates.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Ready-Made Offer Templates</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.templateScroll}>
              {templates.map((tpl) => (
                <Pressable
                  key={tpl.id}
                  onPress={() => applyTemplate(tpl)}
                  style={[styles.templateCard, { backgroundColor: tpl.theme.background_color }]}>
                  <Text style={styles.tplBadge}>{tpl.badge}</Text>
                  <Text style={styles.tplHeadline}>{tpl.headline}</Text>
                  <Text style={styles.tplCategory}>{tpl.category}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Offer Information</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Offer Title *</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Weekend Special Sale"
              placeholderTextColor="#94A3B8"
              style={styles.input}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Description</Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={3}
              placeholder="Special discount on selected products..."
              placeholderTextColor="#94A3B8"
              style={[styles.input, styles.textArea]}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Discount Type</Text>
            <View style={styles.chipGrid}>
              {([
                { id: 'percentage', label: 'Percentage' },
                { id: 'fixed', label: 'Fixed Amount' },
                { id: 'bogo', label: 'Buy 1 Get 1' },
                { id: 'custom', label: 'Custom Offer' },
              ] as const).map((item) => {
                const active = discountType === item.id;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => setDiscountType(item.id)}
                    style={[styles.chip, active && styles.chipActive]}>
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{item.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.twoCol}>
            {discountType === 'percentage' || discountType === 'fixed' ? (
              <View style={[styles.inputGroup, { flex: 1 }]}>
                <Text style={styles.label}>
                  {discountType === 'percentage' ? 'Discount (%)' : 'Discount (â‚¹)'}
                </Text>
                <TextInput
                  keyboardType="numeric"
                  value={discountValue}
                  onChangeText={setDiscountValue}
                  placeholder={discountType === 'percentage' ? '50' : '500'}
                  placeholderTextColor="#94A3B8"
                  style={styles.input}
                />
              </View>
            ) : null}

            <View style={[styles.inputGroup, { flex: 1 }]}>
              <Text style={styles.label}>Min. Purchase (â‚¹)</Text>
              <TextInput
                keyboardType="numeric"
                value={minimumPurchase}
                onChangeText={setMinimumPurchase}
                placeholder="499"
                placeholderTextColor="#94A3B8"
                style={styles.input}
              />
            </View>
          </View>

          <View style={styles.twoCol}>
            <View style={[styles.inputGroup, { flex: 1 }]}>
              <Text style={styles.label}>Max Discount (â‚¹)</Text>
              <TextInput
                keyboardType="numeric"
                value={maximumDiscount}
                onChangeText={setMaximumDiscount}
                placeholder="1000"
                placeholderTextColor="#94A3B8"
                style={styles.input}
              />
            </View>

            <View style={[styles.inputGroup, { flex: 1 }]}>
              <Text style={styles.label}>Coupon Code (Optional)</Text>
              <TextInput
                autoCapitalize="characters"
                value={couponCode}
                onChangeText={setCouponCode}
                placeholder="WEEKEND50"
                placeholderTextColor="#94A3B8"
                style={styles.input}
              />
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Offer Validity</Text>
          <View style={styles.twoCol}>
            <View style={[styles.inputGroup, { flex: 1 }]}>
              <Text style={styles.label}>Start Date</Text>
              <TextInput
                value={startDate}
                onChangeText={setStartDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#94A3B8"
                style={styles.input}
              />
            </View>
            <View style={[styles.inputGroup, { flex: 1 }]}>
              <Text style={styles.label}>End Date</Text>
              <TextInput
                value={endDate}
                onChangeText={setEndDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#94A3B8"
                style={styles.input}
              />
            </View>
          </View>

          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.switchLabel}>Schedule offer for selected start date</Text>
              <Text style={styles.switchHint}>Scheduled offers become visible when their start date arrives.</Text>
            </View>
            <Switch value={isScheduled} onValueChange={setIsScheduled} trackColor={{ true: '#10B981' }} />
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Offer Appearance</Text>

          <View style={[styles.bannerPreview, { backgroundColor: bannerColor }]}>
            <Text style={styles.bannerTitle}>{title.trim() || 'Weekend Special Sale'}</Text>
            <Text style={styles.bannerHeadline}>{headlinePreview}</Text>
            <Text numberOfLines={2} style={styles.bannerDesc}>
              {description.trim() || 'Special discount on selected products.'}
            </Text>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Banner Color</Text>
            <View style={styles.swatchRow}>
              {BANNER_COLORS.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => setBannerColor(c)}
                  style={[
                    styles.swatch,
                    { backgroundColor: c },
                    bannerColor === c && styles.swatchActive,
                  ]}
                />
              ))}
            </View>
          </View>

          <MediaUploader
            value={bannerUrl}
            onChange={(url) => setBannerUrl(url)}
            label="Upload Promotional Banner (Optional)"
            helperText="Upload a custom offer poster or use the Midnight & Lime banner above."
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Terms & Customer Contact</Text>
          <TextInput
            value={terms}
            onChangeText={setTerms}
            multiline
            numberOfLines={3}
            placeholder="Valid on selected products only."
            placeholderTextColor="#94A3B8"
            style={[styles.input, styles.textArea]}
          />

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Show WhatsApp Enquiry Button</Text>
            <Switch value={showWhatsapp} onValueChange={setShowWhatsapp} trackColor={{ true: '#10B981' }} />
          </View>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Show Call Merchant Button</Text>
            <Switch value={showCall} onValueChange={setShowCall} trackColor={{ true: '#10B981' }} />
          </View>
        </View>

        {eligibleQrCodes.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Publish on Existing Permanent QR</Text>
            <Text style={styles.switchHint}>
              Update an existing QR code with this offer without reprinting.
            </Text>
            <View style={styles.qrPickList}>
              {eligibleQrCodes.map((qr) => {
                const active = selectedQrId === qr.id;
                return (
                  <Pressable
                    key={qr.id}
                    onPress={() => setSelectedQrId(active ? '' : qr.id)}
                    style={[styles.qrPickChip, active && styles.qrPickChipActive]}>
                    <Text style={[styles.qrPickText, active && styles.qrPickTextActive]}>
                      {qr.title} ({qr.slug})
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Publish on Existing Permanent QR</Text>
            {loadingQrCodes ? (
              <ActivityIndicator color="#111827" />
            ) : qrListFailed ? (
              <>
                <Text style={styles.switchHint}>Could not load QR codes. Retry before publishing this offer.</Text>
                <AppButton label="Retry QR List" variant="secondary" onPress={() => { void refetchQrCodes(); }} />
              </>
            ) : (
              <Text style={styles.switchHint}>No active dynamic QR is available. Create or activate one, or save this offer as a draft.</Text>
            )}
          </View>
        )}

        <Pressable onPress={() => setShowPreviewModal(true)} style={styles.previewBtn}>
          <Text style={styles.previewBtnText}>Preview Customer Page</Text>
        </Pressable>

        <View style={styles.actionsRow}>
          <Pressable
            disabled={saving}
            onPress={() => { void handleSave('draft'); }}
            style={styles.draftBtn}>
            <Text style={styles.draftBtnText}>Save Draft</Text>
          </Pressable>
          <View style={{ flex: 1 }}>
            <AppButton
              disabled={saving}
              label={saving ? 'Saving...' : 'Publish Offer'}
              trailing="â†’"
              onPress={() => { void handleSave('publish'); }}
            />
          </View>
        </View>
      </ScrollView>

      <Modal visible={showPreviewModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalLabel}>CUSTOMER LANDING PAGE PREVIEW</Text>
            <View style={[styles.bannerPreview, { backgroundColor: bannerColor }]}>
              <Text style={styles.bannerTitle}>{title.trim() || 'Weekend Special Sale'}</Text>
              <Text style={styles.bannerHeadline}>{headlinePreview}</Text>
              <Text style={styles.bannerDesc}>{description}</Text>
              {couponCode ? (
                <View style={styles.couponPill}>
                  <Text style={styles.couponPillText}>CODE: {couponCode}</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.modalTerms}>{terms}</Text>
            <View style={styles.modalContactRow}>
              {showWhatsapp ? <View style={styles.waBadge}><Text style={styles.waText}>WhatsApp</Text></View> : null}
              {showCall ? <View style={styles.callBadge}><Text style={styles.callText}>Call Store</Text></View> : null}
            </View>
            <AppButton label="Close Preview" onPress={() => setShowPreviewModal(false)} />
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7FEE7' },
  centered: { alignItems: 'center', justifyContent: 'center', gap: 10 },
  loadingText: { color: '#475569', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13 },
  content: { padding: 18, gap: 14 },
  heroCard: {
    backgroundColor: '#111827',
    borderRadius: 18,
    padding: 18,
    gap: 4,
  },
  heroEyebrow: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11, letterSpacing: 0.5 },
  heroTitle: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 22 },
  heroSubtitle: { color: '#94A3B8', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13 },
  section: { gap: 8 },
  sectionTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  templateScroll: { gap: 10, paddingRight: 10 },
  templateCard: {
    width: 158,
    borderRadius: 16,
    padding: 14,
    gap: 6,
  },
  tplBadge: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10 },
  tplHeadline: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 20 },
  tplCategory: { color: '#CBD5E1', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 11 },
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
  textArea: { minHeight: 82, paddingVertical: 10, textAlignVertical: 'top' },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  chipActive: { backgroundColor: '#111827', borderColor: '#111827' },
  chipText: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  chipTextActive: { color: '#BEF264' },
  twoCol: { flexDirection: 'row', gap: 10 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  switchLabel: { color: '#111827', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  switchHint: { color: '#64748B', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11, marginTop: 2 },
  bannerPreview: {
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    gap: 6,
  },
  bannerTitle: { color: '#E2E8F0', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  bannerHeadline: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 28 },
  bannerDesc: { color: '#CBD5E1', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, textAlign: 'center' },
  swatchRow: { flexDirection: 'row', gap: 12 },
  swatch: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderColor: 'transparent' },
  swatchActive: { borderColor: '#10B981', transform: [{ scale: 1.08 }] },
  qrPickList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  qrPickChip: {
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  qrPickChipActive: { backgroundColor: '#111827', borderColor: '#111827' },
  qrPickText: { color: '#334155', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  qrPickTextActive: { color: '#BEF264' },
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
  actionsRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  draftBtn: {
    minHeight: 50,
    paddingHorizontal: 18,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  draftBtnText: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    gap: 14,
  },
  modalLabel: { color: '#64748B', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11, textAlign: 'center' },
  couponPill: {
    marginTop: 6,
    backgroundColor: '#BEF264',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  couponPillText: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  modalTerms: { color: '#475569', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, textAlign: 'center' },
  modalContactRow: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
  waBadge: { backgroundColor: '#DCFCE7', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  waText: { color: '#166534', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  callBadge: { backgroundColor: '#DBEAFE', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  callText: { color: '#1E40AF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
});
