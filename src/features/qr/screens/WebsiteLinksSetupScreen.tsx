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

import { UpgradeSubscriptionModal } from '@/features/plans/components/UpgradeSubscriptionModal';
import { useCreateQr } from '@/features/qr/hooks/useQr';
import { QrLinkAnalyticsResponse, QrLinkItem } from '@/features/qr/types';
import {
  deleteQrLink,
  getQrContent,
  getQrLinkAnalytics,
  getQrLinks,
  updateQrContent,
  updateQrLandingTheme,
} from '@/features/qr/services/qrApi';
import type { SubscriptionEligibility } from '@/types/subscription';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { MediaUploader } from '@/shared/components/media-uploader';
import { router, useLocalSearchParams } from '@/shared/utils/navigation';
import { extractErrorMessage } from '@/shared/utils/normalize';

const BG_SWATCHES = ['#111827', '#065F46', '#1D4ED8', '#F8FAFC'];
const BTN_SWATCHES = ['#BEF264', '#10B981', '#3B82F6', '#111827'];

const SOCIAL_PRESETS = [
  { type: 'instagram', title: 'Instagram', url: '' },
  { type: 'facebook', title: 'Facebook', url: '' },
  { type: 'youtube', title: 'YouTube', url: '' },
  { type: 'whatsapp', title: 'WhatsApp', url: '' },
];

const isValidHttpUrl = (value: string) => {
  try {
    const parsed = new URL(value.trim());
    return ['http:', 'https:'].includes(parsed.protocol) && Boolean(parsed.hostname) && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
};

export default function WebsiteLinksSetupScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ qrId?: string; mode?: 'website' | 'multiple_links' }>();
  const existingQrId = params.qrId || '';

  const [mode, setMode] = useState<'website' | 'multiple_links'>(
    params.mode === 'website' ? 'website' : 'multiple_links'
  );
  const [loadingInit, setLoadingInit] = useState(Boolean(existingQrId));
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);

  // Page & Website fields
  const [pageTitle, setPageTitle] = useState('');
  const [description, setDescription] = useState('Explore our latest products, offers and collections.');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [bgColor, setBgColor] = useState('#111827');
  const [btnColor, setBtnColor] = useState('#BEF264');

  // Multiple links state
  const [links, setLinks] = useState<QrLinkItem[]>([]);
  const [linkLimit, setLinkLimit] = useState(5);
  const [analytics, setAnalytics] = useState<QrLinkAnalyticsResponse | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  // Quota modal
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [limitData, setLimitData] = useState<SubscriptionEligibility | null>(null);

  const createQrMutation = useCreateQr();

  useEffect(() => {
    if (!existingQrId) return;
    let cancelled = false;
    setLoadingInit(true);
    setLoadError('');
    Promise.all([getQrLinks(existingQrId), getQrLinkAnalytics(existingQrId).catch(() => null)])
      .then(([res, stats]) => {
        if (cancelled) return;
        if (!res.qr) throw new Error('QR details were not returned by the server.');
        if (res.qr) {
          setPageTitle(res.qr.title || '');
          setDescription(res.qr.description || '');
          setWebsiteUrl(res.qr.destination || '');
          setLogoUrl(res.qr.logoUrl || '');
          if (res.qr.backgroundColor) setBgColor(res.qr.backgroundColor);
          if (res.qr.buttonColor) setBtnColor(res.qr.buttonColor);
          setMode(res.qr.contentType === 'website' ? 'website' : 'multiple_links');
        }
        setLinks(res.links || []);
        setLinkLimit(res.linkLimit || 5);
        if (stats) setAnalytics(stats);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(extractErrorMessage(err, 'Could not load this QR. Please try again.'));
      })
      .finally(() => {
        if (!cancelled) setLoadingInit(false);
      });
    return () => {
      cancelled = true;
    };
  }, [existingQrId, loadAttempt]);

  const handleAddLink = async (preset?: { type: string; title: string; url: string }) => {
    if (links.length >= linkLimit) {
      setShowUpgradeModal(true);
      return;
    }

    const newTitle = preset?.title || `Link ${links.length + 1}`;
    const newType = preset?.type || 'custom';
    const newUrl = preset?.url || '';

    setLinks((prev) => [
      ...prev,
      {
        id: `temp_${Date.now()}`,
        title: newTitle,
        type: newType,
        url: newUrl,
        sortOrder: prev.length + 1,
        isActive: true,
      },
    ]);
  };

  const handleRemoveLink = async (link: QrLinkItem) => {
    if (existingQrId && !link.id.startsWith('temp_')) {
      try {
        await deleteQrLink(existingQrId, link.id);
      } catch {
        Toast.show({ type: 'error', text1: 'Could not remove link' });
        return;
      }
    }
    setLinks((prev) => prev.filter((l) => l.id !== link.id));
  };

  const handleMoveLink = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= links.length) return;
    const updated = [...links];
    const [moved] = updated.splice(index, 1);
    updated.splice(target, 0, moved);
    const reindexed = updated.map((item, idx) => ({ ...item, sortOrder: idx + 1 }));

    setLinks(reindexed);
  };

  const handleToggleVisibility = (link: QrLinkItem, nextVal: boolean) => {
    setLinks((prev) => prev.map((l) => (l.id === link.id ? { ...l, isActive: nextVal } : l)));
  };

  const handleSave = async () => {
    const cleanTitle = pageTitle.trim() || (mode === 'website' ? 'My Website QR' : 'My Business Links');
    if (mode === 'website' && !isValidHttpUrl(websiteUrl)) {
      Toast.show({ type: 'error', text1: 'Valid Website URL Required', text2: 'Enter a complete http or https destination URL.' });
      return;
    }
    if (mode === 'multiple_links') {
      const activeLinks = links.filter((link) => link.isActive);
      const linksToValidate = existingQrId ? links : activeLinks;
      if (activeLinks.length === 0) {
        Toast.show({ type: 'error', text1: 'Add an Active Link', text2: 'A links page needs at least one active destination.' });
        return;
      }
      if (linksToValidate.some((link) => !link.title.trim() || !isValidHttpUrl(link.url))) {
        Toast.show({ type: 'error', text1: 'Check Link Details', text2: 'Every link being saved needs a title and a complete http or https URL.' });
        return;
      }
    }

    setSaving(true);
    let changesApplied = false;
    try {
      if (existingQrId) {
        if (mode === 'website') {
          const latest = await getQrLinks(existingQrId);
          await updateQrContent({
            id: existingQrId,
            title: cleanTitle,
            contentType: 'website',
            expected_version: latest.qr.contentVersion || 1,
            destination: websiteUrl.trim(),
            description: description.trim(),
          });
        } else {
          await updateQrLandingTheme(existingQrId, {
            pageTitle: cleanTitle,
            description: description.trim(),
            logoUrl: logoUrl.trim(),
            backgroundColor: bgColor,
            buttonColor: btnColor,
          });
          changesApplied = true;
          const latest = await getQrContent(existingQrId);
          await updateQrContent({
            id: existingQrId,
            title: cleanTitle,
            contentType: 'multiple_links',
            expected_version: latest.data.content_version,
            destination: links.find((link) => link.isActive)?.url.trim() || '',
            description: description.trim(),
            content: {
              page_title: cleanTitle,
              description: description.trim(),
              logo_url: logoUrl.trim(),
              links: links.map((link, index) => ({
                ...(link.id.startsWith('temp_') ? {} : { id: link.id }),
                title: link.title.trim(),
                type: link.type,
                url: link.url.trim(),
                sort_order: index + 1,
                is_active: link.isActive,
              })),
            },
          });
          changesApplied = true;
        }
        Toast.show({
          type: 'success',
          text1: 'Permanent QR Updated',
          text2: 'Changes are live without changing your QR code.',
        });
        router.back();
        return;
      }

      const res = await createQrMutation.mutateAsync({
        title: cleanTitle,
        contentType: mode === 'website' ? 'website' : 'multiple_links',
        destination: mode === 'website' ? websiteUrl.trim() : links[0]?.url || '',
        description: description.trim(),
        isDynamic: true,
        design: {
          foreground_color: mode === 'website' ? '#111827' : btnColor,
          background_color: mode === 'website' ? '#FFFFFF' : bgColor,
          logo_url: logoUrl.trim(),
          frame_text: 'Scan & Connect',
        },
        content:
          mode === 'multiple_links'
            ? {
                page_title: cleanTitle,
                description: description.trim(),
                logo_url: logoUrl.trim(),
                links: links.map((l, i) => ({
                  title: l.title,
                  type: l.type,
                  url: l.url,
                  sort_order: i + 1,
                  is_active: l.isActive,
                })),
              }
            : { url: websiteUrl.trim() },
      });

      if (res.success && res.qr?.id) {
        router.replace({ pathname: '/qr-success', params: { id: res.qr.id, title: res.qr.title } });
      }
    } catch (err: any) {
      const apiErr = err?.response?.data;
      if (err?.response?.status === 403 && ['LINK_LIMIT_REACHED', 'FEATURE_NOT_ALLOWED'].includes(apiErr?.code)) {
        setLimitData(apiErr?.data || null);
        setShowUpgradeModal(true);
        return;
      }
      if (err?.response?.status === 403 && apiErr?.code === 'QR_LIMIT_REACHED') {
        setLimitData(apiErr?.data || null);
        setShowUpgradeModal(true);
        return;
      }
      Toast.show({
        type: 'error',
        text1: 'Save Failed',
        text2: extractErrorMessage(err, changesApplied
          ? 'Some changes may already be live. Check the QR and retry.'
          : 'Please try again.'),
      });
    } finally {
      setSaving(false);
    }
  };

  if (loadingInit) {
    return (
      <View style={[styles.page, styles.centered]}>
        <ActivityIndicator size="large" color="#111827" />
        <Text style={styles.loadingText}>Loading links setup...</Text>
      </View>
    );
  }

  if (loadError) {
    return (
      <View style={[styles.page, styles.centered]}>
        <AppHeader title="Website & Links" showBack />
        <View style={[styles.card, { margin: 20, alignSelf: 'stretch' }]}>
          <Text style={styles.cardTitle}>Could Not Load QR</Text>
          <Text style={styles.subLabel}>{loadError}</Text>
          <AppButton label="Retry" onPress={() => setLoadAttempt((attempt) => attempt + 1)} />
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.page}>
      <AppHeader title="Website & Links" showBack />

      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}>
        <View style={styles.heroCard}>
          <Text style={styles.heroTitle}>Connect customers to your business.</Text>
          <Text style={styles.heroSub}>One QR Code. Multiple Destinations.</Text>
        </View>

        <View style={styles.modeSwitch}>
          {([
            { id: 'website', label: 'Single Website' },
            { id: 'multiple_links', label: 'Multiple Links' },
          ] as const).map((tab) => {
            const active = mode === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => setMode(tab.id)}
                style={[styles.modeBtn, active && styles.modeBtnActive]}>
                <Text style={[styles.modeText, active && styles.modeTextActive]}>{tab.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {mode === 'website' ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Single Website Redirect</Text>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>QR Name *</Text>
              <TextInput
                value={pageTitle}
                onChangeText={setPageTitle}
                placeholder="e.g. My Website QR"
                placeholderTextColor="#94A3B8"
                style={styles.input}
              />
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Website URL *</Text>
              <TextInput
                autoCapitalize="none"
                keyboardType="url"
                value={websiteUrl}
                onChangeText={setWebsiteUrl}
                placeholder="https://yourstore.com"
                placeholderTextColor="#94A3B8"
                style={styles.input}
              />
            </View>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Business Landing Page</Text>

              <MediaUploader
                value={logoUrl}
                onChange={(url) => setLogoUrl(url)}
                label="Upload Business Logo (Optional)"
                helperText="Shown at the top of your public links page."
              />

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Page Title *</Text>
                <TextInput
                  value={pageTitle}
                  onChangeText={setPageTitle}
                  placeholder="e.g. My Fashion Store"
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
                  numberOfLines={2}
                  placeholder="Explore our latest products, offers and collections."
                  placeholderTextColor="#94A3B8"
                  style={[styles.input, styles.textArea]}
                />
              </View>
            </View>

            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>Manage Links</Text>
                <Text style={styles.countBadge}>
                  {links.length} / {linkLimit} links
                </Text>
              </View>

              {links.length === 0 ? (
                <Text style={styles.subLabel}>No links yet. Add a destination below to build your customer page.</Text>
              ) : null}

              {links.map((item, idx) => (
                <View key={item.id} style={styles.linkCard}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.linkHeader}>
                      Link {idx + 1} · {item.type.toUpperCase()}
                    </Text>
                    <View style={styles.orderRow}>
                      <Pressable onPress={() => { void handleMoveLink(idx, -1); }} style={styles.orderBtn}>
                        <Text style={styles.orderBtnText}>↑</Text>
                      </Pressable>
                      <Pressable onPress={() => { void handleMoveLink(idx, 1); }} style={styles.orderBtn}>
                        <Text style={styles.orderBtnText}>↓</Text>
                      </Pressable>
                      <Pressable onPress={() => { void handleRemoveLink(item); }} style={styles.delBtn}>
                        <Text style={styles.delBtnText}>✕</Text>
                      </Pressable>
                    </View>
                  </View>

                  <TextInput
                    value={item.title}
                    onChangeText={(txt) =>
                      setLinks((prev) => prev.map((l) => (l.id === item.id ? { ...l, title: txt } : l)))
                    }
                    placeholder="Button Title"
                    placeholderTextColor="#94A3B8"
                    style={styles.input}
                  />
                  <TextInput
                    autoCapitalize="none"
                    value={item.url}
                    onChangeText={(txt) =>
                      setLinks((prev) => prev.map((l) => (l.id === item.id ? { ...l, url: txt } : l)))
                    }
                    placeholder="https://..."
                    placeholderTextColor="#94A3B8"
                    style={styles.input}
                  />

                  <View style={styles.rowBetween}>
                    <Text style={styles.switchText}>Show this link on customer page</Text>
                    <Switch
                      value={item.isActive}
                      onValueChange={(val) => { void handleToggleVisibility(item, val); }}
                      trackColor={{ true: '#10B981' }}
                    />
                  </View>
                </View>
              ))}

              <Pressable onPress={() => { void handleAddLink(); }} style={styles.addLinkBtn}>
                <Text style={styles.addLinkText}>+ Add New Link</Text>
              </Pressable>

              <Text style={styles.subLabel}>Quick Add Social Links</Text>
              <View style={styles.socialRow}>
                {SOCIAL_PRESETS.map((preset) => (
                  <Pressable
                    key={preset.type}
                    onPress={() => { void handleAddLink(preset); }}
                    style={styles.socialChip}>
                    <Text style={styles.socialText}>+ {preset.title}</Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Landing Page Theme</Text>
              <Text style={styles.label}>Background Color</Text>
              <View style={styles.swatchRow}>
                {BG_SWATCHES.map((c) => (
                  <Pressable
                    key={c}
                    onPress={() => setBgColor(c)}
                    style={[
                      styles.swatch,
                      { backgroundColor: c, borderColor: c === '#F8FAFC' ? '#CBD5E1' : 'transparent' },
                      bgColor === c && styles.swatchActive,
                    ]}
                  />
                ))}
              </View>
              <Text style={styles.label}>Button Accent Color</Text>
              <View style={styles.swatchRow}>
                {BTN_SWATCHES.map((c) => (
                  <Pressable
                    key={c}
                    onPress={() => setBtnColor(c)}
                    style={[styles.swatch, { backgroundColor: c }, btnColor === c && styles.swatchActive]}
                  />
                ))}
              </View>
            </View>

            {analytics && analytics.links.length > 0 ? (
              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>Link Performance</Text>
                  <Text style={styles.countBadge}>{analytics.totalClicks} clicks</Text>
                </View>
                {analytics.links.map((stat) => (
                  <View key={stat.id} style={styles.statRow}>
                    <Text style={styles.statTitle}>{stat.title}</Text>
                    <Text style={styles.statVal}>
                      {stat.clicks} ({stat.percentage}%)
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            <Pressable onPress={() => setShowPreview(true)} style={styles.previewBtn}>
              <Text style={styles.previewBtnText}>Preview Customer Page</Text>
            </Pressable>
          </>
        )}

        <AppButton
          disabled={saving}
          label={saving ? 'Saving...' : existingQrId ? 'Update Permanent QR' : 'Create Permanent QR'}
          trailing="→"
          onPress={() => { void handleSave(); }}
        />
      </ScrollView>

      <Modal visible={showPreview} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.previewPhone, { backgroundColor: bgColor }]}>
            <Text style={[styles.previewTitle, { color: bgColor === '#F8FAFC' ? '#0F172A' : '#FFFFFF' }]}>
              {pageTitle.trim() || 'My Fashion Store'}
            </Text>
            <Text style={[styles.previewDesc, { color: bgColor === '#F8FAFC' ? '#475569' : '#CBD5E1' }]}>
              {description}
            </Text>
            <View style={styles.previewLinks}>
              {links
                .filter((l) => l.isActive)
                .map((l) => (
                  <View key={l.id} style={[styles.previewBtnItem, { backgroundColor: btnColor }]}>
                    <Text style={[styles.previewBtnItemText, { color: btnColor === '#111827' ? '#FFFFFF' : '#111827' }]}>
                      {l.title}
                    </Text>
                  </View>
                ))}
            </View>
            <AppButton label="Close Preview" onPress={() => setShowPreview(false)} />
          </View>
        </View>
      </Modal>

      <UpgradeSubscriptionModal
        visible={showUpgradeModal}
        planName={limitData?.plan_name || 'Free'}
        qrUsed={limitData?.qr_used ?? 1}
        qrLimit={limitData?.qr_limit ?? 1}
        message={limitData?.message || 'Upgrade your subscription plan to unlock more QR codes and links.'}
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
  modeSwitch: { flexDirection: 'row', backgroundColor: '#E2E8F0', borderRadius: 12, padding: 4, gap: 4 },
  modeBtn: { flex: 1, minHeight: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  modeBtnActive: { backgroundColor: '#111827' },
  modeText: { color: '#475569', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  modeTextActive: { color: '#BEF264' },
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
  textArea: { minHeight: 72, paddingVertical: 10, textAlignVertical: 'top' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  countBadge: { color: '#047857', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  linkCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    gap: 8,
  },
  linkHeader: { color: '#0F172A', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  orderRow: { flexDirection: 'row', gap: 6 },
  orderBtn: {
    width: 48,
    height: 48,
    borderRadius: 6,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderBtnText: { color: '#0F172A', fontWeight: '700' },
  delBtn: {
    width: 48,
    height: 48,
    borderRadius: 6,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  delBtnText: { color: '#DC2626', fontWeight: '700' },
  switchText: { color: '#475569', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12 },
  addLinkBtn: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#10B981',
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addLinkText: { color: '#047857', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  subLabel: { color: '#64748B', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12, marginTop: 4 },
  socialRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  socialChip: {
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  socialText: { color: '#0F172A', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  swatchRow: { flexDirection: 'row', gap: 12 },
  swatch: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderColor: 'transparent' },
  swatchActive: { borderColor: '#10B981', transform: [{ scale: 1.08 }] },
  statRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  statTitle: { color: '#1E293B', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  statVal: { color: '#047857', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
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
  previewPhone: { borderRadius: 24, padding: 20, gap: 14 },
  previewTitle: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 20, textAlign: 'center' },
  previewDesc: { fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, textAlign: 'center' },
  previewLinks: { gap: 10, marginVertical: 6 },
  previewBtnItem: { minHeight: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  previewBtnItemText: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
});
