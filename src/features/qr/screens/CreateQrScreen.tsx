import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { UpgradeSubscriptionModal } from '@/features/plans/components/UpgradeSubscriptionModal';
import { CardTypeSelector, type CardTemplate } from '@/features/qr/components/CardTypeSelector';
import { QrCreationStepper, type CreationStep } from '@/features/qr/components/QrCreationStepper';
import { QrDesignStudio } from '@/features/qr/components/QrDesignStudio';
import { QrModeToggle } from '@/features/qr/components/QrModeToggle';
import { QrSuccessCard } from '@/features/qr/components/QrSuccessCard';
import { QrTypeGrid, type QrContentType } from '@/features/qr/components/QrTypeGrid';
import { useCreateQr, useQrTemplates, useQrTypes } from '@/features/qr/hooks/useQr';
import { QrItem } from '@/features/qr/types';
import { checkQrEligibility } from '@/features/plans/services/subscriptionApi';
import type { SubscriptionEligibility } from '@/types/subscription';
import { AppButton } from '@/shared/components/app-button';
import { MediaUploader } from '@/shared/components/media-uploader';
import { MerchantBottomBar } from '@/shared/components/merchant-bottom-bar';
import { MerchantHeader } from '@/shared/components/merchant-header';
import { QrColors } from '@/shared/constants/theme';
import { router } from '@/shared/utils/navigation';
import { extractErrorMessage } from '@/shared/utils/normalize';

export default function CreateQrScreen() {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();

  const [step, setStep] = useState<CreationStep>(1);
  const [isDynamic, setIsDynamic] = useState(true);
  const [selectedType, setSelectedType] = useState<QrContentType | null>(null);
  const [selectedCard, setSelectedCard] = useState<CardTemplate | null>(null);

  // Content fields
  const [title, setTitle] = useState('');
  const [destination, setDestination] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'percentage' | 'flat'>('percentage');
  const [discountValue, setDiscountValue] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [whatsappMsg, setWhatsappMsg] = useState('');

  // Design fields
  const [selectedTemplateId, setSelectedTemplateId] = useState('classic');
  const [foregroundColor, setForegroundColor] = useState('#111827');
  const [backgroundColor, setBackgroundColor] = useState('#FFFFFF');
  const [frameText, setFrameText] = useState('Scan For Offers');

  // Quota & API state
  const [errorNotice, setErrorNotice] = useState('');
  const [limitData, setLimitData] = useState<SubscriptionEligibility | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [generatedQr, setGeneratedQr] = useState<QrItem | null>(null);

  const {
    data: typesData,
    isLoading: typesLoading,
    isError: typesError,
    refetch: refetchTypes,
  } = useQrTypes();

  const { data: templatesData } = useQrTemplates();

  const qrTypesList = typesData?.qrTypes || [];
  const cardTypesList = typesData?.cardTypes || [];
  const templatesList = templatesData?.templates || [];

  useEffect(() => {
    checkQrEligibility()
      .then((res) => {
        const eligibility = res.data;
        setLimitData(eligibility);
        if (!eligibility.allowed) {
          setShowUpgradeModal(true);
        }
      })
      .catch(() => {
        // Non-blocking fallback; backend enforces on POST /qr/create
      });
  }, []);

  useEffect(() => {
    if (!selectedType && qrTypesList.length > 0) {
      setSelectedType(qrTypesList[0]);
    }
  }, [qrTypesList, selectedType]);

  useEffect(() => {
    if (!selectedCard && cardTypesList.length > 0) {
      setSelectedCard(cardTypesList[0]);
    }
  }, [cardTypesList, selectedCard]);

  const createQrMutation = useCreateQr();
  const loading = createQrMutation.isPending;
  const isCardMode = selectedType?.id === 'card';
  const isOfferOrCoupon = selectedType?.id === 'offer' || selectedType?.id === 'coupon';
  const isPaidPlan = Boolean(limitData && limitData.plan_id !== 'free');

  const handleContinueFromContent = () => {
    if (!title.trim()) {
      setErrorNotice('Please give your QR code a name or title.');
      return;
    }
    setErrorNotice('');
    setStep(3);
  };

  const buildEffectiveDescription = () => {
    const parts: string[] = [];
    if (isOfferOrCoupon && discountValue.trim()) {
      parts.push(
        discountType === 'percentage'
          ? `${discountValue.trim()}% OFF`
          : `â‚¹${discountValue.trim()} OFF`
      );
    }
    if (isOfferOrCoupon && expiryDate.trim()) {
      parts.push(`Valid till ${expiryDate.trim()}`);
    }
    if (selectedType?.id === 'whatsapp' && whatsappMsg.trim()) {
      parts.push(`Message: ${whatsappMsg.trim()}`);
    }
    if (description.trim()) {
      parts.push(description.trim());
    }
    return parts.join(' â€¢ ');
  };

  const handleCreate = async () => {
    if (!selectedType || loading) return;
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setErrorNotice('Please give your QR code a name or title.');
      setStep(2);
      return;
    }

    const content: Record<string, unknown> = {};
    if (isOfferOrCoupon) {
      const value = Number(discountValue);
      if (!discountValue.trim() || !Number.isFinite(value) || value <= 0 || (discountType === 'percentage' && value > 100)) {
        setErrorNotice(discountType === 'percentage'
          ? 'Enter a discount from 1% to 100%.'
          : 'Enter a discount greater than zero.');
        setStep(2);
        return;
      }
      content.discount_type = discountType === 'flat' ? 'fixed' : 'percentage';
      content.discount_value = value;
      if (description.trim()) content.terms = description.trim();
    }

    if (expiryDate.trim()) {
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(expiryDate.trim());
      if (!match) {
        setErrorNotice('Enter the expiry date in YYYY-MM-DD format.');
        setStep(2);
        return;
      }
      const [, year, month, day] = match;
      const expiry = new Date(Number(year), Number(month) - 1, Number(day), 23, 59, 59, 999);
      if (
        expiry.getFullYear() !== Number(year) ||
        expiry.getMonth() !== Number(month) - 1 ||
        expiry.getDate() !== Number(day) ||
        expiry.getTime() <= Date.now()
      ) {
        setErrorNotice('Choose a real expiry date in the future.');
        setStep(2);
        return;
      }
      content.expires_at = expiry.toISOString();
    }

    try {
      setErrorNotice('');
      setGeneratedQr(null);

      const res = await createQrMutation.mutateAsync({
        title: cleanTitle,
        contentType: isCardMode && selectedCard ? selectedCard.contentType : selectedType.id,
        destination:
          destination.trim() ||
          (isCardMode && selectedCard ? selectedCard.name : selectedType.name),
        description: buildEffectiveDescription(),
        isDynamic,
        ...(Object.keys(content).length > 0 ? { content } : {}),
        design: {
          foreground_color: foregroundColor,
          background_color: backgroundColor,
          frame_text: frameText.trim() || 'Scan For Offers',
          size: 1024,
        },
      });

      if (res.success && res.qr?.id) {
        setGeneratedQr(res.qr);
        if (res.subscription) {
          setLimitData((prev) =>
            prev
              ? {
                  ...prev,
                  qr_limit: res.subscription!.qr_limit,
                  qr_used: res.subscription!.qr_used,
                  qr_remaining: res.subscription!.qr_remaining,
                  allowed: res.subscription!.qr_remaining > 0,
                }
              : prev
          );
        }
        setStep(4);
      } else {
        setErrorNotice('Could not create QR code. Please try again.');
      }
    } catch (err: any) {
      const apiErr = err?.response?.data;
      if (
        err?.response?.status === 403 &&
        (apiErr?.code === 'QR_LIMIT_REACHED' || apiErr?.code === 'SUBSCRIPTION_EXPIRED')
      ) {
        setGeneratedQr(null);
        setLimitData(apiErr?.data || null);
        setShowUpgradeModal(true);
        return;
      }
      setErrorNotice(extractErrorMessage(err, 'Failed to create QR code.'));
    }
  };

  const handleResetWizard = () => {
    setTitle('');
    setDestination('');
    setDescription('');
    setDiscountValue('');
    setExpiryDate('');
    setWhatsappMsg('');
    setErrorNotice('');
    setGeneratedQr(null);
    setStep(1);
    checkQrEligibility()
      .then((res) => {
        const eligibility = res.data;
        setLimitData(eligibility);
        if (!eligibility.allowed) setShowUpgradeModal(true);
      })
      .catch(() => {});
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.page}>
      <View style={[styles.headerContainer, { paddingTop: Math.max(insets.top, 14) }]}>
        <MerchantHeader title="Create Dynamic QR" showBack />
      </View>

      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.content, { paddingBottom: 110 + insets.bottom }]}>
        {limitData ? (
          <View style={styles.quotaBanner}>
            <View>
              <Text style={styles.quotaPlan}>{limitData.plan_name} Plan</Text>
              <Text style={styles.quotaCount}>
                {limitData.qr_used} / {limitData.qr_limit} QR Codes
              </Text>
            </View>
            <View style={styles.quotaRight}>
              <Text style={styles.quotaRemaining}>
                {limitData.qr_remaining} available
              </Text>
              {!limitData.allowed ? (
                <Pressable onPress={() => setShowUpgradeModal(true)} style={styles.quotaUpgradeBtn}>
                  <Text style={styles.quotaUpgradeText}>Upgrade</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        ) : null}

        <QrCreationStepper
          currentStep={step}
          onStepPress={(target) => {
            setErrorNotice('');
            setStep(target);
          }}
        />

        {step === 1 ? (
          <>
            <QrModeToggle isDynamic={isDynamic} onChangeMode={setIsDynamic} />

            {typesLoading && qrTypesList.length === 0 ? (
              <View style={styles.stateBox}>
                <ActivityIndicator size="large" color={QrColors.green} />
                <Text style={styles.stateText}>Loading QR types from server...</Text>
              </View>
            ) : typesError || qrTypesList.length === 0 || !selectedType ? (
              <View style={styles.stateBox}>
                <Text style={styles.errorText}>Could not load QR types from backend.</Text>
                <Pressable onPress={() => { void refetchTypes(); }} style={styles.retryBtn}>
                  <Text style={styles.retryText}>Retry</Text>
                </Pressable>
              </View>
            ) : (
              <>
                <QrTypeGrid
                  types={qrTypesList}
                  selectedTypeId={selectedType.id}
                  onSelectType={setSelectedType}
                />

                {isCardMode && selectedCard ? (
                  <CardTypeSelector
                    cards={cardTypesList}
                    selectedCardId={selectedCard.id}
                    onSelectCard={setSelectedCard}
                  />
                ) : null}

                <AppButton
                  label={`Continue with ${isCardMode && selectedCard ? selectedCard.name : selectedType.name}`}
                  trailing="â†’"
                  onPress={() => {
                    if (selectedType.id === 'multiple_links') {
                      router.push({ pathname: '/website-links', params: { mode: 'multiple_links' } });
                      return;
                    }
                    if (selectedType.id === 'pdf' || selectedType.id === 'gallery') {
                      router.push({ pathname: '/pdf-image-setup', params: { mode: selectedType.id } });
                      return;
                    }
                    if (selectedType.id === 'whatsapp') {
                      router.push('/whatsapp-setup');
                      return;
                    }
                    if (selectedType.id === 'menu') {
                      router.push('/digital-menu');
                      return;
                    }
                    setStep(2);
                  }}
                  containerStyle={styles.createBtn}
                />
              </>
            )}
          </>
        ) : null}

        {step === 2 && selectedType ? (
          <Animated.View entering={reduceMotion ? undefined : FadeInUp.duration(240)} style={styles.formCard}>
            <Text style={styles.formHeader}>
              Configure {isCardMode && selectedCard ? selectedCard.name : selectedType.name}
            </Text>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                {isCardMode && selectedCard ? `${selectedCard.name} Title *` : 'QR Code Title *'}
              </Text>
              <View style={styles.inputContainer}>
                <TextInput
                  accessibilityLabel="QR code title"
                  placeholder={
                    isCardMode && selectedCard
                      ? selectedCard.titlePlaceholder
                      : 'e.g. Weekend Special Offer, Table 4 Menu'
                  }
                  placeholderTextColor="#707974"
                  value={title}
                  onChangeText={(t) => {
                    setTitle(t);
                    setErrorNotice('');
                  }}
                  style={styles.textInput}
                />
              </View>
            </View>

            {isOfferOrCoupon ? (
              <View style={styles.offerExtras}>
                <View style={styles.discountToggleRow}>
                  {(['percentage', 'flat'] as const).map((dt) => {
                    const active = discountType === dt;
                    return (
                      <Pressable
                        key={dt}
                        onPress={() => setDiscountType(dt)}
                        style={[styles.discountChip, active && styles.discountChipActive]}>
                        <Text style={[styles.discountChipText, active && styles.discountChipTextActive]}>
                          {dt === 'percentage' ? '% Percentage Off' : 'â‚¹ Flat Discount'}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={styles.twoCol}>
                  <View style={[styles.inputGroup, { flex: 1 }]}>
                    <Text style={styles.label}>Discount Value *</Text>
                    <View style={styles.inputContainer}>
                      <TextInput
                        keyboardType="numeric"
                        placeholder={discountType === 'percentage' ? 'e.g. 20' : 'e.g. 150'}
                        placeholderTextColor="#707974"
                        value={discountValue}
                        onChangeText={setDiscountValue}
                        style={styles.textInput}
                      />
                    </View>
                  </View>

                  <View style={[styles.inputGroup, { flex: 1 }]}>
                    <Text style={styles.label}>Expiry Date</Text>
                    <View style={styles.inputContainer}>
                      <TextInput
                        placeholder="2026-12-31"
                        placeholderTextColor="#707974"
                        value={expiryDate}
                        onChangeText={setExpiryDate}
                        style={styles.textInput}
                      />
                    </View>
                  </View>
                </View>
              </View>
            ) : null}

            {selectedType.id === 'whatsapp' ? (
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Pre-filled WhatsApp Message</Text>
                <View style={styles.inputContainer}>
                  <TextInput
                    placeholder="Hi! I scanned your QR code and want to know today's offer."
                    placeholderTextColor="#707974"
                    value={whatsappMsg}
                    onChangeText={setWhatsappMsg}
                    style={styles.textInput}
                  />
                </View>
              </View>
            ) : null}

            <MediaUploader
              value={destination}
              onChange={(url, meta) => {
                setDestination(url);
                setErrorNotice('');
                if (!title.trim() && meta?.filename) {
                  const cleanName = meta.filename.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
                  setTitle(cleanName.charAt(0).toUpperCase() + cleanName.slice(1));
                }
              }}
              label={
                isCardMode && selectedCard
                  ? `Upload ${selectedCard.name} Photo or PDF (Optional)`
                  : selectedType.id === 'pdf'
                    ? 'Upload PDF Document / Brochure'
                    : selectedType.id === 'menu'
                      ? 'Upload Menu Card (Photo or PDF)'
                      : 'Upload Banner Image or PDF (Optional)'
              }
              helperText={
                isCardMode
                  ? 'Upload your printed card photo or PDF, or enter phone/address details below.'
                  : 'Upload your menu photo, offer poster, or PDF catalog. Customers see it instantly upon scanning.'
              }
            />

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Destination Link / URL (or Auto-filled from Upload)</Text>
              <View style={styles.inputContainer}>
                <TextInput
                  accessibilityLabel="Destination or content"
                  placeholder={isCardMode && selectedCard ? selectedCard.destPlaceholder : selectedType.placeholder}
                  placeholderTextColor="#707974"
                  value={destination}
                  onChangeText={setDestination}
                  style={styles.textInput}
                />
              </View>
              <Text style={styles.hint}>{isCardMode && selectedCard ? selectedCard.subtitle : selectedType.hint}</Text>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                {isCardMode && selectedCard ? `${selectedCard.name} Details` : 'Description / Terms (Optional)'}
              </Text>
              <View style={[styles.inputContainer, styles.textAreaContainer]}>
                <TextInput
                  accessibilityLabel="Description"
                  placeholder={
                    isCardMode && selectedCard
                      ? selectedCard.descPlaceholder
                      : 'Add special terms, timing or details for scanning customers...'
                  }
                  placeholderTextColor="#707974"
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  numberOfLines={3}
                  style={[styles.textInput, styles.textArea]}
                />
              </View>
            </View>

            {errorNotice ? (
              <Text accessibilityLiveRegion="polite" style={styles.errorText}>{errorNotice}</Text>
            ) : null}

            <View style={styles.navRow}>
              <Pressable onPress={() => setStep(1)} style={styles.backStepBtn}>
                <Text style={styles.backStepText}>â† Back</Text>
              </Pressable>
              <View style={{ flex: 1 }}>
                <AppButton
                  label="Customize Design"
                  trailing="â†’"
                  onPress={handleContinueFromContent}
                  containerStyle={styles.createBtn}
                />
              </View>
            </View>
          </Animated.View>
        ) : null}

        {step === 3 ? (
          <Animated.View entering={reduceMotion ? undefined : FadeInUp.duration(240)} style={{ gap: 14 }}>
            <QrDesignStudio
              templates={templatesList}
              selectedTemplateId={selectedTemplateId}
              foregroundColor={foregroundColor}
              backgroundColor={backgroundColor}
              frameText={frameText}
              isPaidPlan={isPaidPlan}
              previewTitle={title || 'offer'}
              onSelectTemplate={(tpl) => {
                setSelectedTemplateId(tpl.id);
                setForegroundColor(tpl.foregroundColor);
                setBackgroundColor(tpl.backgroundColor);
                setFrameText(tpl.frameText);
              }}
              onChangeForeground={setForegroundColor}
              onChangeBackground={setBackgroundColor}
              onChangeFrameText={setFrameText}
              onUpgradePress={() => setShowUpgradeModal(true)}
            />

            {errorNotice ? (
              <Text accessibilityLiveRegion="polite" style={styles.errorText}>{errorNotice}</Text>
            ) : null}

            <View style={styles.navRow}>
              <Pressable onPress={() => setStep(2)} style={styles.backStepBtn}>
                <Text style={styles.backStepText}>â† Back</Text>
              </Pressable>
              <View style={{ flex: 1 }}>
                <AppButton
                  disabled={loading}
                  label={loading ? 'Generating QR...' : 'Generate Permanent QR'}
                  trailing="â†’"
                  onPress={() => { void handleCreate(); }}
                  containerStyle={styles.createBtn}
                />
              </View>
            </View>
          </Animated.View>
        ) : null}

        {step === 4 && generatedQr ? (
          <QrSuccessCard
            qr={generatedQr}
            onViewDetails={() =>
              router.replace({ pathname: '/qr-details', params: { id: generatedQr.id, title: generatedQr.title } })
            }
            onGoToMyQr={() => router.replace('/my-qr')}
            onCreateAnother={handleResetWizard}
          />
        ) : null}
      </ScrollView>

      <MerchantBottomBar activeTab="create" />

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
  page: { flex: 1, backgroundColor: QrColors.page },
  headerContainer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EAF0F7',
  },
  content: { padding: 20, gap: 14 },
  quotaBanner: {
    backgroundColor: '#0B1220',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  quotaPlan: {
    color: '#A3E635',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 11,
    textTransform: 'uppercase',
  },
  quotaCount: {
    color: '#FFFFFF',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 16,
    marginTop: 2,
  },
  quotaRight: {
    alignItems: 'flex-end',
    gap: 6,
  },
  quotaRemaining: {
    color: '#94A3B8',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 12,
  },
  quotaUpgradeBtn: {
    backgroundColor: '#BEF264',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  quotaUpgradeText: {
    color: '#0B1220',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 11,
  },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    gap: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  formHeader: { color: QrColors.ink, fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16, fontWeight: '700' },
  offerExtras: { gap: 12 },
  discountToggleRow: { flexDirection: 'row', gap: 8 },
  discountChip: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D3E4FE',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  discountChipActive: {
    backgroundColor: '#0B1220',
    borderColor: '#0B1220',
  },
  discountChipText: {
    color: '#475569',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 12,
  },
  discountChipTextActive: {
    color: '#BEF264',
  },
  twoCol: { flexDirection: 'row', gap: 10 },
  inputGroup: { gap: 6 },
  label: { color: QrColors.ink, fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  hint: { color: '#64748B', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11, paddingLeft: 2 },
  inputContainer: {
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: QrColors.input,
    borderWidth: 1,
    borderColor: '#D3E4FE',
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  textAreaContainer: { minHeight: 84, paddingVertical: 10 },
  textInput: { color: QrColors.ink, fontFamily: 'PlusJakartaSans_500Medium', fontSize: 14 },
  textArea: { textAlignVertical: 'top' },
  errorText: {
    color: '#BA1A1A',
    backgroundColor: '#FFDAD6',
    borderRadius: 12,
    padding: 10,
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 12,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  backStepBtn: {
    minHeight: 50,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backStepText: {
    color: '#0F172A',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 14,
  },
  createBtn: { minHeight: 50, borderRadius: 999 },
  stateBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: '#DDE7ED',
  },
  stateText: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 13,
  },
  retryBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#162D4A',
  },
  retryText: {
    color: '#FFFFFF',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 13,
  },
});
