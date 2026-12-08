import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigation, usePreventRemove } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getProducts } from '@/features/offers/services/merchantModulesApi';
import { getQrTypes } from '@/features/qr/services/qrApi';
import {
  cancelQrContentSchedule,
  createQrContentSchedule,
  deleteQrContentDraft,
  getQrContent,
  listQrContentDrafts,
  listQrContentSchedules,
  publishQrContentDraft,
  QrContentDraftPayload,
  saveQrContentDraft,
  updateQrContentDraft,
} from '@/features/qr/services/qrApi';
import { QrContentDraft, QrContentSchedule, QrCurrentContent } from '@/features/qr/types';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { UpgradeSubscriptionModal } from '@/features/plans/components/UpgradeSubscriptionModal';
import { deleteOfflineQrDraft, readOfflineQrDraft, writeOfflineQrDraft } from '@/lib/offlineQrDrafts';
import { FormField } from '@/shared/components/form-field';
import { MediaUploader } from '@/shared/components/media-uploader';
import { DS } from '@/shared/constants/theme';
import { router, useLocalSearchParams } from '@/shared/utils/navigation';
import { extractErrorMessage } from '@/shared/utils/normalize';

type ContentFile = {
  file_id?: string;
  title?: string;
  file_url?: string;
  mime_type?: string;
  size_bytes?: number;
};

type EditorForm = {
  contentType: string;
  title: string;
  destination: string;
  description: string;
  content: Record<string, any>;
};

type OfflineEditorDraft = {
  qrId: string;
  form: EditorForm;
  baseVersion: number;
  expiryDate: string;
  expiryTime: string;
  scheduleDate: string;
  scheduleTime: string;
  publicationMode: 'immediate' | 'scheduled';
  savedAt: string;
};

type ConfirmAction = 'publish' | 'schedule' | null;

const TYPE_OPTIONS = [
  { id: 'offer', label: 'Offer', icon: 'ðŸ·' },
  { id: 'website', label: 'Website', icon: 'â†—' },
  { id: 'pdf', label: 'PDF', icon: 'â–¤' },
  { id: 'gallery', label: 'Images', icon: 'â–§' },
  { id: 'whatsapp', label: 'WhatsApp', icon: 'â—‰' },
  { id: 'menu', label: 'Menu', icon: 'â˜°' },
  { id: 'multiple_links', label: 'Multiple Links', icon: 'â›“' },
  { id: 'product_list', label: 'Products', icon: 'â–£' },
];

const localTimeZone = () => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata'; } catch { return 'Asia/Kolkata'; }
};

function emptyContent(contentType: string, title = '', description = ''): EditorForm {
  return {
    contentType,
    title,
    destination: '',
    description,
    content: {
      title,
      description,
      ...(contentType === 'offer' ? { discount_type: 'percentage', discount_value: '' } : {}),
      ...(contentType === 'multiple_links' ? { links: [{ title: '', url: '', type: 'website', is_active: true }] } : {}),
      ...(contentType === 'gallery' || contentType === 'pdf' || contentType === 'menu' ? { files: [] } : {}),
      ...(contentType === 'product_list' ? { product_ids: [] } : {}),
    },
  };
}

function formFromContent(data: QrCurrentContent): EditorForm {
  const content = data.content && typeof data.content === 'object' ? { ...data.content } : {};
  const type = data.content_type === 'image' ? 'gallery' : data.content_type;
  return {
    contentType: type,
    title: String(content.title || ''),
    destination: String(data.destination || content.url || ''),
    description: String(data.description || content.description || ''),
    content,
  };
}

function localDateTimeToIso(date: string, time: string): string | null {
  if (!date.trim() && !time.trim()) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim()) || !/^\d{2}:\d{2}$/.test(time.trim())) return null;
  const [year, month, day] = date.trim().split('-').map(Number);
  const [hour, minute] = time.trim().split(':').map(Number);
  if (hour > 23 || minute > 59) return null;
  const value = new Date(`${date.trim()}T${time.trim()}:00`);
  if (Number.isNaN(value.getTime()) || value.getFullYear() !== year || value.getMonth() + 1 !== month || value.getDate() !== day || value.getHours() !== hour || value.getMinutes() !== minute) return null;
  return value.toISOString();
}

function idempotencyKey(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function contentLabel(contentType: string) {
  return TYPE_OPTIONS.find((item) => item.id === contentType)?.label || contentType.replace(/_/g, ' ');
}

export default function EditQrScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const qrId = params.id || '';
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const queryClient = useQueryClient();

  const [form, setForm] = useState<EditorForm>(() => emptyContent('offer'));
  const [baseVersion, setBaseVersion] = useState(1);
  const [activeDraftId, setActiveDraftId] = useState('');
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [showConflict, setShowConflict] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [latestConflictContent, setLatestConflictContent] = useState<QrCurrentContent | null>(null);
  const [pendingNavigationRepeat, setPendingNavigationRepeat] = useState<(() => void) | null>(null);
  const [saving, setSaving] = useState(false);
  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleTime, setScheduleTime] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [expiryTime, setExpiryTime] = useState('');
  const [publicationMode, setPublicationMode] = useState<'immediate' | 'scheduled'>('immediate');
  const [offlineReady, setOfflineReady] = useState(false);
  const [offlineRecovery, setOfflineRecovery] = useState<OfflineEditorDraft | null>(null);
  const [offlineSaveState, setOfflineSaveState] = useState<'idle' | 'saving' | 'saved' | 'unavailable'>('idle');
  const [showScheduleUpgrade, setShowScheduleUpgrade] = useState(false);
  const [upgradeTitle, setUpgradeTitle] = useState('Unlock Scheduled Updates');
  const [upgradeMetricVisible, setUpgradeMetricVisible] = useState(true);
  const [scheduleUpgradeMessage, setScheduleUpgradeMessage] = useState('Scheduled content updates require a paid plan.');
  const initializedId = useRef('');
  const publishKeyRef = useRef('');
  const scheduleKeyRef = useRef<{ signature: string; key: string }>({ signature: '', key: '' });

  const currentQuery = useQuery({
    queryKey: ['qr', 'content', qrId],
    queryFn: () => getQrContent(qrId),
    enabled: Boolean(qrId),
  });
  const draftsQuery = useQuery({
    queryKey: ['qr', 'drafts', qrId],
    queryFn: () => listQrContentDrafts(qrId),
    enabled: Boolean(qrId),
  });
  const schedulesQuery = useQuery({
    queryKey: ['qr', 'schedules', qrId],
    queryFn: () => listQrContentSchedules(qrId),
    enabled: Boolean(qrId),
  });
  const typesQuery = useQuery({
    queryKey: ['qr', 'types'],
    queryFn: getQrTypes,
    staleTime: 5 * 60 * 1000,
  });
  const productsQuery = useQuery({
    queryKey: ['products'],
    queryFn: getProducts,
    enabled: form.contentType === 'product_list',
  });

  const current = currentQuery.data?.data || null;
  const drafts = draftsQuery.data?.data || [];
  const schedules = schedulesQuery.data?.data || [];
  const productItems = productsQuery.data?.data || [];
  const canSchedule = current?.permissions.can_schedule_content ?? false;
  const schedulePermission = current?.permissions.max_active_schedules ?? 0;
  const scheduleCount = schedules.filter((item) => ['scheduled', 'processing'].includes(item.status)).length;
  const contentTypesAvailable = new Set((typesQuery.data?.qrTypes || []).map((item) => item.id));
  const visibleTypeOptions = typesQuery.data
    ? TYPE_OPTIONS.filter((type) => contentTypesAvailable.has(type.id) || type.id === 'gallery' || type.id === 'product_list')
    : TYPE_OPTIONS;
  const currentCard = current ? {
    contentType: current.content_type,
    title: current.content.title || form.title,
    description: current.description,
    destination: current.destination,
  } : null;

  const clearOfflineDraft = () => {
    if (qrId) void deleteOfflineQrDraft(qrId);
    setOfflineRecovery(null);
    setOfflineSaveState('idle');
  };

  const selectionHaptic = () => { void Haptics.selectionAsync().catch(() => {}); };
  const successHaptic = () => { void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); };

  useEffect(() => {
    if (current && initializedId.current !== qrId) {
      initializedId.current = qrId;
      setBaseVersion(current.content_version);
      setForm(formFromContent(current));
      if (current.expires_at) {
        const expiry = new Date(current.expires_at);
        setExpiryDate(`${expiry.getFullYear()}-${String(expiry.getMonth() + 1).padStart(2, '0')}-${String(expiry.getDate()).padStart(2, '0')}`);
        setExpiryTime(`${String(expiry.getHours()).padStart(2, '0')}:${String(expiry.getMinutes()).padStart(2, '0')}`);
      }
      setDirty(false);
    }
  }, [current, qrId]);

  useEffect(() => {
    if (!qrId) return;
    let active = true;
    setOfflineReady(false);
    void readOfflineQrDraft<OfflineEditorDraft>(qrId).then((saved) => {
      if (!active) return;
      if (saved?.qrId === qrId && saved.form && typeof saved.form.content === 'object') {
        setOfflineRecovery(saved);
      }
      setOfflineReady(true);
    });
    return () => { active = false; };
  }, [qrId]);

  useEffect(() => {
    if (!current || !offlineReady || !dirty || offlineRecovery) return;
    const timer = setTimeout(() => {
      setOfflineSaveState('saving');
      void writeOfflineQrDraft(qrId, {
        qrId,
        form,
        baseVersion,
        expiryDate,
        expiryTime,
        scheduleDate,
        scheduleTime,
        publicationMode,
        savedAt: new Date().toISOString(),
      }).then((saved) => setOfflineSaveState(saved ? 'saved' : 'unavailable'));
    }, 600);
    return () => clearTimeout(timer);
  }, [baseVersion, current, dirty, expiryDate, expiryTime, form, offlineReady, offlineRecovery, qrId, scheduleDate, scheduleTime]);

  const navigation = useNavigation();

  usePreventRemove(dirty && !saving, ({ data }) => {
    setPendingNavigationRepeat(() => () => navigation.dispatch(data.action));
    setShowExitConfirm(true);
  });

  const publishedType = current ? contentLabel(current.content_type) : '';
  const updateForm = (patch: Partial<EditorForm>) => {
    setForm((previous) => ({ ...previous, ...patch }));
    setDirty(true);
    setNotice('');
    setErrorMessage('');
  };
  const updateContent = (patch: Record<string, any>) => {
    setForm((previous) => ({ ...previous, content: { ...previous.content, ...patch } }));
    setDirty(true);
    setNotice('');
    setErrorMessage('');
  };

  const selectType = (nextType: string) => {
    if (nextType === form.contentType) return;
    setForm(emptyContent(nextType, form.title, form.description));
    setDirty(true);
    setActiveDraftId('');
    setErrorMessage('');
  };

  const selectedFiles = useMemo(() => Array.isArray(form.content.files) ? form.content.files as ContentFile[] : [], [form.content.files]);
  const ensureFileRow = () => {
    if (!selectedFiles.length) updateContent({ files: [{}] });
    else updateContent({ files: [...selectedFiles, {}] });
  };
  const updateFile = (index: number, url: string, meta?: { filename: string; mimeType: string; uploadId?: string; sizeBytes?: number }) => {
    const next = [...selectedFiles];
    if (!url) {
      const previous = next[index];
      next.splice(index, 1);
      if (index === 0 && previous?.file_url && previous.file_url === form.destination) updateForm({ destination: '' });
    } else {
      next[index] = {
        file_id: meta?.uploadId || next[index]?.file_id,
        title: meta?.filename || next[index]?.title,
        file_url: url,
        mime_type: meta?.mimeType || next[index]?.mime_type,
        size_bytes: meta?.sizeBytes || next[index]?.size_bytes,
      };
    }
    updateContent({ files: next });
    if (url && index === 0 && !form.destination) updateForm({ destination: url });
  };

  const requestPayload = (withDates = true): QrContentDraftPayload => {
    const expiration = withDates ? localDateTimeToIso(expiryDate, expiryTime) : null;
    const content = {
      ...form.content,
      title: form.title.trim(),
      description: form.description.trim(),
      url: form.destination.trim(),
      ...(expiration ? { expires_at: expiration } : {}),
    };
    if (!expiration) delete content.expires_at;
    return {
      content_type: form.contentType,
      base_version: baseVersion,
      title: form.title.trim(),
      destination: form.destination.trim(),
      description: form.description.trim(),
      content,
      ...(expiration ? { expires_at: expiration } : {}),
    };
  };

  const refreshRelatedData = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['qr', 'content', qrId] }),
      queryClient.invalidateQueries({ queryKey: ['qr', 'drafts', qrId] }),
      queryClient.invalidateQueries({ queryKey: ['qr', 'schedules', qrId] }),
      queryClient.invalidateQueries({ queryKey: ['qr', 'detail', qrId] }),
      queryClient.invalidateQueries({ queryKey: ['qr', 'detail', qrId, 'history'] }),
      queryClient.invalidateQueries({ queryKey: ['qr', 'list'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
    ]);
  };

  const saveDraft = async () => {
    if (!current) return '';
    setSaving(true);
    setErrorMessage('');
    setNotice('');
    try {
      const payload = requestPayload();
      const response = activeDraftId
        ? await updateQrContentDraft(qrId, activeDraftId, payload)
        : await saveQrContentDraft(qrId, payload);
      const draftId = response.data.draft_id;
      clearOfflineDraft();
      successHaptic();
      setActiveDraftId(draftId);
      setDirty(false);
      setNotice('Draft saved. Customers will keep seeing the currently published content.');
      await queryClient.invalidateQueries({ queryKey: ['qr', 'drafts', qrId] });
      return draftId;
    } catch (error) {
      setErrorMessage(extractErrorMessage(error, 'Could not save this draft. Your changes are still on this screen.'));
      return '';
    } finally {
      setSaving(false);
    }
  };

  const loadDraft = (draft: QrContentDraft) => {
    clearOfflineDraft();
    setActiveDraftId(draft.id);
    setBaseVersion(draft.baseVersion);
    setForm({
      contentType: draft.contentType,
      title: draft.title,
      destination: draft.destination,
      description: draft.description,
      content: { ...draft.content },
    });
    if (draft.expiresAt) {
      const date = new Date(draft.expiresAt);
      setExpiryDate(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`);
      setExpiryTime(`${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`);
    } else {
      setExpiryDate('');
      setExpiryTime('');
    }
    setDirty(false);
    setNotice(`Draft opened Â· based on version ${draft.baseVersion}.`);
    setErrorMessage('');
  };

  const restoreOfflineRecovery = () => {
    if (!offlineRecovery) return;
    setForm(offlineRecovery.form);
    setBaseVersion(offlineRecovery.baseVersion);
    setExpiryDate(offlineRecovery.expiryDate || '');
    setExpiryTime(offlineRecovery.expiryTime || '');
    setScheduleDate(offlineRecovery.scheduleDate || '');
    setScheduleTime(offlineRecovery.scheduleTime || '');
    setPublicationMode(offlineRecovery.publicationMode === 'scheduled' ? 'scheduled' : 'immediate');
    setActiveDraftId('');
    setDirty(true);
    setOfflineRecovery(null);
    setNotice('Recovered local draft. It will stay on this device until you save it to your account.');
  };

  const discardOfflineRecovery = () => {
    clearOfflineDraft();
    setOfflineReady(true);
  };

  const showApiError = async (error: any) => {
    const payload = error?.response?.data;
    if (payload?.code === 'FEATURE_NOT_ALLOWED' || payload?.code === 'SCHEDULE_LIMIT_REACHED') {
      const restrictionMessage = payload?.message || payload?.error || '';
      const scheduleRestricted = payload?.code === 'SCHEDULE_LIMIT_REACHED' || /schedul/i.test(restrictionMessage);
      setUpgradeTitle(scheduleRestricted ? 'Unlock Scheduled Updates' : 'Unlock More Content');
      setUpgradeMetricVisible(scheduleRestricted);
      setScheduleUpgradeMessage(restrictionMessage || 'This feature is not available on your current plan.');
      setShowScheduleUpgrade(true);
      setErrorMessage(restrictionMessage || 'This feature is not available on your current plan.');
      return;
    }
    if (payload?.code === 'CONTENT_VERSION_CONFLICT') {
      setShowConflict(true);
      setErrorMessage(payload?.message || payload?.error || 'The published content changed on another device.');
      try {
        const latest = await getQrContent(qrId);
        setLatestConflictContent(latest.data);
      } catch { /* Keep the saved local changes available if the refresh also fails. */ }
      return;
    }
    setErrorMessage(extractErrorMessage(error, 'The update could not be completed. Your changes remain available.'));
  };

  const publishNow = async () => {
    if (!current) return;
    setSaving(true);
    setErrorMessage('');
    try {
      const payload = requestPayload();
      const key = publishKeyRef.current || (publishKeyRef.current = idempotencyKey('qr-publish'));
      let result;
      if (activeDraftId) {
        if (dirty) await updateQrContentDraft(qrId, activeDraftId, payload);
        result = await publishQrContentDraft(qrId, activeDraftId, baseVersion, key);
      } else {
        const { updateQrContent } = await import('@/features/qr/services/qrApi');
        result = await updateQrContent({
          id: qrId,
          content_type: payload.content_type,
          expected_version: baseVersion,
          title: payload.title,
          destination: payload.destination,
          description: payload.description,
          content: payload.content,
          expires_at: payload.expires_at,
        });
      }
      setBaseVersion(result.data?.content_version || baseVersion + 1);
      setActiveDraftId('');
      setConfirmAction(null);
      setDirty(false);
      setNotice(result.message || 'Content updated successfully. Your existing QR code is ready to scan.');
      successHaptic();
      publishKeyRef.current = '';
      clearOfflineDraft();
      await refreshRelatedData();
      const latest = await getQrContent(qrId);
      setLatestConflictContent(null);
      setForm(formFromContent(latest.data));
      setBaseVersion(latest.data.content_version);
      initializedId.current = qrId;
    } catch (error) {
      setConfirmAction(null);
      await showApiError(error);
    } finally {
      setSaving(false);
    }
  };

  const scheduleContent = async () => {
    if (!current) return;
    const publishAt = localDateTimeToIso(scheduleDate, scheduleTime);
    const expiresAt = localDateTimeToIso(expiryDate, expiryTime);
    if (!publishAt) {
      setErrorMessage('Enter a valid future publication date and time.');
      setConfirmAction(null);
      return;
    }
    if ((expiryDate || expiryTime) && !expiresAt) {
      setErrorMessage('Enter a valid content expiry date and time.');
      setConfirmAction(null);
      return;
    }
    setSaving(true);
    setErrorMessage('');
    try {
      const draftId = await saveDraft();
      if (!draftId) {
        setConfirmAction(null);
        return;
      }
      const signature = `${draftId}:${publishAt}:${expiresAt || ''}`;
      if (scheduleKeyRef.current.signature !== signature) {
        scheduleKeyRef.current = { signature, key: idempotencyKey('qr-schedule') };
      }
      const key = scheduleKeyRef.current.key;
      await createQrContentSchedule(qrId, {
        draft_id: draftId,
        publish_at: publishAt,
        ...(expiresAt ? { expires_at: expiresAt } : {}),
        timezone: localTimeZone(),
        fallback_mode: 'business_page',
      }, key);
      setConfirmAction(null);
      setNotice('Update scheduled. Customers will see the current content until the scheduled time.');
      successHaptic();
      setDirty(false);
      setActiveDraftId('');
      scheduleKeyRef.current = { signature: '', key: '' };
      clearOfflineDraft();
      await queryClient.invalidateQueries({ queryKey: ['qr', 'schedules', qrId] });
      await queryClient.invalidateQueries({ queryKey: ['qr', 'drafts', qrId] });
    } catch (error) {
      setConfirmAction(null);
      await showApiError(error);
    } finally {
      setSaving(false);
    }
  };

  const confirmActionNow = () => {
    if (confirmAction === 'publish') void publishNow();
    if (confirmAction === 'schedule') void scheduleContent();
  };

  const loadLatestAndDiscardEdits = () => {
    if (!latestConflictContent) return;
    setForm(formFromContent(latestConflictContent));
    setBaseVersion(latestConflictContent.content_version);
    setActiveDraftId('');
    setDirty(false);
    clearOfflineDraft();
    setShowConflict(false);
    setErrorMessage('');
  };

  const rebaseMyEdits = async () => {
    if (!latestConflictContent) return;
    setBaseVersion(latestConflictContent.content_version);
    setShowConflict(false);
    setErrorMessage('Your changes remain on screen. Save the draft or publish after reviewing the latest version.');
    if (activeDraftId) {
      try {
        await updateQrContentDraft(qrId, activeDraftId, { ...requestPayload(), base_version: latestConflictContent.content_version });
      } catch (error) {
        setErrorMessage(extractErrorMessage(error, 'Could not update the draft base version. Your edits remain on screen.'));
      }
    }
  };

  const removeDraft = async (draftId: string) => {
    try {
      await deleteQrContentDraft(qrId, draftId);
      if (activeDraftId === draftId) setActiveDraftId('');
      await queryClient.invalidateQueries({ queryKey: ['qr', 'drafts', qrId] });
    } catch (error) {
      setErrorMessage(extractErrorMessage(error, 'Could not remove this draft.'));
    }
  };

  const publishSavedDraft = async (draft: QrContentDraft) => {
    setActiveDraftId(draft.id);
    setBaseVersion(draft.baseVersion);
    setForm({ contentType: draft.contentType, title: draft.title, destination: draft.destination, description: draft.description, content: { ...draft.content } });
    setDirty(false);
    setConfirmAction('publish');
  };

  const cancelSchedule = async (schedule: QrContentSchedule) => {
    try {
      await cancelQrContentSchedule(qrId, schedule.id);
      await queryClient.invalidateQueries({ queryKey: ['qr', 'schedules', qrId] });
      setNotice('Scheduled update cancelled.');
    } catch (error) {
      setErrorMessage(extractErrorMessage(error, 'Could not cancel this update.'));
    }
  };

  const toggleProduct = (productId: string) => {
    const ids: string[] = Array.isArray(form.content.product_ids) ? form.content.product_ids : [];
    updateContent({ product_ids: ids.includes(productId) ? ids.filter((id) => id !== productId) : [...ids, productId] });
  };

  const updateLink = (index: number, patch: Record<string, any>) => {
    const links = Array.isArray(form.content.links) ? [...form.content.links] : [];
    links[index] = { ...(links[index] || {}), ...patch };
    updateContent({ links });
  };

  const dismissPendingNavigation = (discardLocalDraft = false) => {
    setShowExitConfirm(false);
    if (pendingNavigationRepeat) {
      setDirty(false);
      if (discardLocalDraft) clearOfflineDraft();
      const repeat = pendingNavigationRepeat;
      setPendingNavigationRepeat(null);
      setTimeout(repeat, 0);
    } else {
      router.back();
    }
  };

  if (!qrId) {
    return <View style={[styles.page, styles.centered]}><Text style={styles.errorText}>No QR code was selected.</Text></View>;
  }

  if (currentQuery.isLoading) {
    return <View style={[styles.page, styles.centered]}><ActivityIndicator size="large" color={DS.navy} /><Text style={styles.muted}>Loading published QR contentâ€¦</Text></View>;
  }

  if (currentQuery.isError || !current) {
    return (
      <View style={styles.page}>
        <AppHeader title="Edit QR Content" showBack />
        <View style={[styles.centered, { flex: 1, padding: 24 }]}>
          <Text style={styles.errorText}>{extractErrorMessage(currentQuery.error, 'Could not load this QR code.')}</Text>
          {offlineRecovery ? <Text style={styles.helperText}>A local draft from {new Date(offlineRecovery.savedAt).toLocaleString()} is saved on this device and will be available after the connection returns.</Text> : null}
          <AppButton label="Retry" onPress={() => { void currentQuery.refetch(); }} />
          <Pressable onPress={() => router.back()} style={styles.secondaryAction}><Text style={styles.actionText}>Back to QR details</Text></Pressable>
        </View>
      </View>
    );
  }

  const type = form.contentType;
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.page}>
      <AppHeader title="Edit QR Content" showBack />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: 36 + insets.bottom }]}>
        <Animated.View entering={reduceMotion ? undefined : FadeInUp.duration(220)} style={styles.heroCard}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={styles.kicker}>PERMANENT QR</Text>
              <Text style={styles.heroTitle}>{current.content.title || form.title || 'Your QR code'}</Text>
              <Text style={styles.bodyMuted}>ID {current.public_id} Â· Content version {current.content_version} Â· {current.status}</Text>
            </View>
            <View style={styles.versionBadge}><Text style={styles.versionBadgeText}>v{current.content_version}</Text></View>
          </View>
          <Text selectable style={styles.permanentUrl}>{current.permanent_url}</Text>
          <Text style={styles.lockedNote}>Your QR stays the same. Only its content changes.</Text>
        </Animated.View>

        <View style={styles.sectionCard}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Currently published</Text>
              <Text style={styles.cardTitle}>{current.content.title || 'Published content'}</Text>
              <Text style={styles.bodyMuted}>{publishedType} Â· Version {current.content_version}</Text>
              {current.description ? <Text style={styles.cardDescription}>{current.description}</Text> : null}
              {current.destination ? <Text numberOfLines={2} style={styles.urlPreview}>{current.destination}</Text> : null}
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Refresh published content" onPress={() => { void currentQuery.refetch(); }} style={styles.iconAction}>
              <Text style={styles.actionText}>â†»</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Select new content type</Text>
          <View style={styles.typeGrid}>
            {visibleTypeOptions.map((item) => {
              const selected = type === item.id;
              return (
                <Animated.View key={`${item.id}-${selected}`} entering={selected && !reduceMotion ? FadeInUp.springify().damping(16) : undefined}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => { selectionHaptic(); selectType(item.id); }}
                    style={({ pressed }) => [styles.typeOption, selected && styles.typeOptionSelected, pressed && styles.pressed]}>
                    <Text style={[styles.typeIcon, selected && styles.typeIconSelected]}>{item.icon}</Text>
                    <Text style={[styles.typeLabel, selected && styles.typeLabelSelected]}>{item.label}</Text>
                  </Pressable>
                </Animated.View>
              );
            })}
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Configure {contentLabel(type)} content</Text>
          <FormField
            label="Content title *"
            value={form.title}
            onChangeText={(title) => updateForm({ title, content: { ...form.content, title } })}
            placeholder={type === 'offer' ? '30% OFF â€“ Weekend Sale' : 'Give this content a clear title'}
          />
          <FormField
            label="Description"
            value={form.description}
            onChangeText={(description) => updateForm({ description, content: { ...form.content, description } })}
            placeholder="What customers should know"
            inputProps={{ multiline: true, numberOfLines: 3 }}
          />

          {type === 'offer' ? (
            <>
              <Text style={styles.fieldLabel}>Discount type</Text>
              <View style={styles.inlineOptions}>
                {(['percentage', 'fixed'] as const).map((option) => {
                  const selected = (form.content.discount_type || 'percentage') === option;
                  return <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => updateContent({ discount_type: option })} style={[styles.choiceChip, selected && styles.choiceChipSelected]}><Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{option === 'percentage' ? 'Percentage' : 'Fixed amount'}</Text></Pressable>;
                })}
              </View>
              <FormField label="Discount value *" value={String(form.content.discount_value ?? '')} onChangeText={(discount_value) => updateContent({ discount_value })} placeholder={form.content.discount_type === 'fixed' ? 'â‚¹500' : '30'} inputProps={{ keyboardType: 'decimal-pad' }} />
              <FormField label="Terms & conditions" value={String(form.content.terms || '')} onChangeText={(terms) => updateContent({ terms })} placeholder="Validity, minimum order, exclusions" inputProps={{ multiline: true, numberOfLines: 3 }} />
              <FormField label="Offer action URL (optional)" value={form.destination} onChangeText={(destination) => updateForm({ destination })} placeholder="https://yourshop.example/offer" inputProps={{ autoCapitalize: 'none', keyboardType: 'url' }} />
            </>
          ) : null}

          {type === 'website' ? (
            <FormField label="Website URL *" value={form.destination} onChangeText={(destination) => updateForm({ destination })} placeholder="https://example.com" inputProps={{ autoCapitalize: 'none', keyboardType: 'url' }} />
          ) : null}

          {type === 'pdf' || type === 'gallery' || type === 'menu' ? (
            <>
              {type !== 'pdf' ? <FormField label={type === 'menu' ? 'Menu page URL (optional)' : 'Gallery landing URL (optional)'} value={form.destination} onChangeText={(destination) => updateForm({ destination })} placeholder="https://example.com/menu" inputProps={{ autoCapitalize: 'none', keyboardType: 'url' }} /> : null}
              <Text style={styles.fieldLabel}>{type === 'pdf' ? 'Replace PDF' : type === 'gallery' ? 'Replace images' : 'Attach menu PDF or image'}</Text>
              {selectedFiles.map((file, index) => (
                <View key={`${file.file_id || file.file_url || 'new'}-${index}`} style={styles.fileBox}>
                  <MediaUploader
                    value={file.file_url}
                    label={`${type === 'gallery' ? `Image ${index + 1}` : type === 'pdf' ? 'PDF document' : 'Menu file'} Â· upload first, publish after preview`}
                    helperText="The current customer page stays live until you publish this change."
                    onChange={(url, meta) => updateFile(index, url, meta)}
                  />
                </View>
              ))}
              {type === 'gallery' ? <Pressable accessibilityRole="button" onPress={ensureFileRow} style={styles.addRowButton}><Text style={styles.actionText}>ï¼‹ Add another image</Text></Pressable> : selectedFiles.length === 0 ? <Pressable accessibilityRole="button" onPress={ensureFileRow} style={styles.uploadPrompt}><Text style={styles.actionText}>ï¼‹ Choose a file to upload</Text></Pressable> : null}
            </>
          ) : null}

          {type === 'whatsapp' ? (
            <>
              <FormField label="WhatsApp number *" value={String(form.content.phone || '')} onChangeText={(phone) => { updateContent({ phone: phone.replace(/\D/g, '') }); updateForm({ destination: '' }); }} placeholder="919876543210" inputProps={{ keyboardType: 'phone-pad' }} />
              <FormField label="Pre-filled message" value={String(form.content.message || '')} onChangeText={(message) => updateContent({ message })} placeholder="Hi, I scanned your QR and want to know more." inputProps={{ multiline: true, numberOfLines: 3 }} />
            </>
          ) : null}

          {type === 'multiple_links' ? (
            <>
              <Text style={styles.helperText}>Add the buttons customers will see on the landing page.</Text>
              {(Array.isArray(form.content.links) ? form.content.links : []).map((link: any, index: number) => (
                <View key={link.id || `link-${index}`} style={styles.linkEditor}>
                  <View style={styles.rowBetween}><Text style={styles.fieldLabel}>Link {index + 1}</Text><Pressable accessibilityRole="button" accessibilityLabel={`Remove link ${index + 1}`} onPress={() => updateContent({ links: form.content.links.filter((_item: any, linkIndex: number) => linkIndex !== index) })} style={styles.removeRow}><Text style={styles.removeText}>Remove</Text></Pressable></View>
                  <FormField label="Button title *" value={String(link.title || '')} onChangeText={(title) => updateLink(index, { title })} placeholder="Visit our website" />
                  <FormField label="Destination URL *" value={String(link.url || '')} onChangeText={(url) => updateLink(index, { url })} placeholder="https://example.com" inputProps={{ autoCapitalize: 'none', keyboardType: 'url' }} />
                </View>
              ))}
              <Pressable accessibilityRole="button" onPress={() => updateContent({ links: [...(form.content.links || []), { title: '', url: '', type: 'website', is_active: true }] })} style={styles.addRowButton}><Text style={styles.actionText}>ï¼‹ Add link</Text></Pressable>
            </>
          ) : null}

          {type === 'product_list' ? (
            <>
              <Text style={styles.helperText}>Choose products from your business catalogue. An external catalogue URL is optional.</Text>
              {productsQuery.isLoading ? <ActivityIndicator size="small" color={DS.navy} /> : productsQuery.isError ? <Pressable onPress={() => { void productsQuery.refetch(); }} style={styles.retryButton}><Text style={styles.actionText}>Could not load products Â· Tap to retry</Text></Pressable> : productItems.length === 0 ? <Text style={styles.muted}>No products yet. Add products from the Catalogue screen or enter a catalogue link below.</Text> : productItems.map((product) => {
                const selected = (form.content.product_ids || []).includes(product.id);
                return <Pressable key={product.id} accessibilityRole="checkbox" accessibilityState={{ checked: selected }} onPress={() => toggleProduct(product.id)} style={[styles.productChoice, selected && styles.productChoiceSelected]}><View style={[styles.checkbox, selected && styles.checkboxSelected]}><Text style={styles.checkboxMark}>{selected ? 'âœ“' : ''}</Text></View><View style={{ flex: 1 }}><Text style={styles.cardTitle}>{product.name}</Text><Text style={styles.bodyMuted}>â‚¹{product.salePrice || product.price} Â· {product.isAvailable ? 'Available' : 'Unavailable'}</Text></View></Pressable>;
              })}
              <FormField label="External catalogue URL (optional)" value={form.destination} onChangeText={(destination) => updateForm({ destination })} placeholder="https://example.com/catalogue" inputProps={{ autoCapitalize: 'none', keyboardType: 'url' }} />
            </>
          ) : null}
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Publication settings</Text>
          <Pressable accessibilityRole="radio" accessibilityState={{ selected: publicationMode === 'immediate' }} onPress={() => { selectionHaptic(); setPublicationMode('immediate'); setScheduleDate(''); setScheduleTime(''); }} style={[styles.publishMode, publicationMode === 'immediate' && styles.publishModeSelected]}>
            <View style={styles.radioOuter}>{publicationMode === 'immediate' ? <View style={styles.radioInner} /> : null}</View>
            <View style={{ flex: 1 }}><Text style={styles.cardTitle}>Publish immediately</Text><Text style={styles.bodyMuted}>The change goes live after you confirm.</Text></View>
            <Text style={styles.planTag}>Included</Text>
          </Pressable>
          <Pressable accessibilityRole="radio" accessibilityState={{ selected: publicationMode === 'scheduled', disabled: !canSchedule || scheduleCount >= schedulePermission }} onPress={() => {
            if (!canSchedule || scheduleCount >= schedulePermission) {
              setUpgradeTitle('Unlock Scheduled Updates');
              setUpgradeMetricVisible(true);
              setScheduleUpgradeMessage(!canSchedule ? 'Scheduled content updates are available on paid plans.' : `You are using all ${schedulePermission} scheduled updates. Cancel one or upgrade your plan.`);
              setShowScheduleUpgrade(true);
              return;
            }
            selectionHaptic();
            setPublicationMode('scheduled');
            const suggested = new Date(Date.now() + 60 * 60 * 1000);
            setScheduleDate((value) => value || `${suggested.getFullYear()}-${String(suggested.getMonth() + 1).padStart(2, '0')}-${String(suggested.getDate()).padStart(2, '0')}`);
            setScheduleTime((value) => value || `${String(suggested.getHours()).padStart(2, '0')}:${String(suggested.getMinutes()).padStart(2, '0')}`);
          }} style={[styles.publishMode, publicationMode === 'scheduled' && styles.publishModeSelected, (!canSchedule || scheduleCount >= schedulePermission) && styles.publishModeLocked]}>
            <View style={styles.radioOuter}>{publicationMode === 'scheduled' ? <View style={styles.radioInner} /> : null}</View>
            <View style={{ flex: 1 }}><Text style={styles.cardTitle}>Schedule for later</Text><Text style={styles.bodyMuted}>{canSchedule ? `${scheduleCount} of ${schedulePermission} scheduled updates used` : 'Available on Starter and above'}</Text></View>
            <Text style={[styles.planTag, !canSchedule && styles.premiumTag]}>{canSchedule ? 'Premium' : 'Upgrade'}</Text>
          </Pressable>
          {scheduleDate || scheduleTime ? (
            <View style={styles.scheduleFields}>
              <FormField label="Publish date Â· YYYY-MM-DD" value={scheduleDate} onChangeText={(value) => { setScheduleDate(value); setDirty(true); }} placeholder="2026-12-24" inputProps={{ autoCapitalize: 'none' }} />
              <FormField label="Publish time Â· 24 hour" value={scheduleTime} onChangeText={(value) => { setScheduleTime(value); setDirty(true); }} placeholder="09:00" inputProps={{ autoCapitalize: 'none' }} />
              <Text style={styles.helperText}>Timezone: {localTimeZone()}</Text>
            </View>
          ) : null}
          <Text style={styles.fieldLabel}>Optional content expiry</Text>
          <View style={styles.inlineFields}>
            <View style={{ flex: 1 }}><FormField label="Date Â· YYYY-MM-DD" value={expiryDate} onChangeText={(value) => { setExpiryDate(value); setDirty(true); }} placeholder="2026-12-31" inputProps={{ autoCapitalize: 'none' }} /></View>
            <View style={{ flex: 1 }}><FormField label="Time Â· 24 hour" value={expiryTime} onChangeText={(value) => { setExpiryTime(value); setDirty(true); }} placeholder="23:59" inputProps={{ autoCapitalize: 'none' }} /></View>
          </View>
          {expiryDate || expiryTime ? <Text style={styles.helperText}>After expiry, this permanent QR shows the business fallback page.</Text> : null}
        </View>

        <View style={styles.previewCard}>
          <Text style={styles.kicker}>CUSTOMER PAGE PREVIEW</Text>
          <Text style={styles.previewTitle}>{form.title || 'Your content title'}</Text>
          <Text style={styles.previewMeta}>{contentLabel(type)} Â· Version {baseVersion + 1}</Text>
          <Text style={styles.cardDescription}>{form.description || 'Customers will see this when they scan the same printed QR code.'}</Text>
          {form.destination ? <Text numberOfLines={2} style={styles.urlPreview}>{form.destination}</Text> : null}
          {type === 'offer' && form.content.discount_value ? <Text style={styles.discountPreview}>{form.content.discount_value}{form.content.discount_type === 'fixed' ? ' OFF' : '% OFF'}</Text> : null}
          {type === 'multiple_links' ? (form.content.links || []).filter((link: any) => link.title).map((link: any, index: number) => <Text key={`preview-${index}`} style={styles.previewLink}>â†— {link.title}</Text>) : null}
        </View>

        <View style={styles.comparisonRow}>
          <Pressable accessibilityRole="button" onPress={() => setShowPreview(true)} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>Preview changes</Text></Pressable>
          <AppButton label={saving ? 'Savingâ€¦' : 'Save draft'} variant="secondary" disabled={saving} onPress={() => { selectionHaptic(); void saveDraft(); }} containerStyle={styles.equalButton} />
        </View>
        {publicationMode === 'scheduled' ? (
          <AppButton disabled={saving} label={saving ? 'Schedulingâ€¦' : 'Review scheduled update'} trailing="â—·" onPress={() => { selectionHaptic(); setConfirmAction('schedule'); }} />
        ) : <AppButton disabled={saving} label={saving ? 'Publishingâ€¦' : 'Publish changes'} trailing="âœ“" onPress={() => { selectionHaptic(); setConfirmAction('publish'); }} />}

        {errorMessage ? <Text accessibilityRole="alert" style={styles.errorText}>{errorMessage}</Text> : null}
        {notice ? <Text accessibilityRole="alert" style={styles.successText}>{notice}</Text> : null}
        {offlineSaveState !== 'idle' ? <Text accessibilityRole="status" style={styles.helperText}>{offlineSaveState === 'saving' ? 'Saving a local recovery copyâ€¦' : offlineSaveState === 'saved' ? 'A recovery copy is saved on this device.' : 'Local recovery storage is unavailable. Keep this screen open until you save the draft.'}</Text> : null}

        <View style={styles.sectionCard}>
          <View style={styles.rowBetween}><Text style={styles.sectionTitle}>Saved drafts</Text><Pressable accessibilityRole="button" onPress={() => { void draftsQuery.refetch(); }} style={styles.refreshAction}><Text style={styles.actionText}>Refresh</Text></Pressable></View>
          {draftsQuery.isLoading ? <ActivityIndicator size="small" color={DS.navy} /> : draftsQuery.isError ? <Pressable onPress={() => { void draftsQuery.refetch(); }} style={styles.retryButton}><Text style={styles.actionText}>Could not load drafts Â· Tap to retry</Text></Pressable> : drafts.length === 0 ? <Text style={styles.muted}>No saved drafts yet.</Text> : drafts.map((draft) => (
            <View key={draft.id} style={[styles.savedItem, activeDraftId === draft.id && styles.savedItemActive]}>
              <View style={{ flex: 1 }}><Text style={styles.cardTitle}>{draft.title}</Text><Text style={styles.bodyMuted}>{contentLabel(draft.contentType)} Â· Based on v{draft.baseVersion}</Text><Text style={styles.bodyMuted}>{new Date(draft.updatedAt).toLocaleString()}</Text></View>
              <View style={styles.savedActions}><Pressable accessibilityRole="button" onPress={() => loadDraft(draft)} style={styles.miniButton}><Text style={styles.actionText}>Edit</Text></Pressable><Pressable accessibilityRole="button" onPress={() => { void publishSavedDraft(draft); }} style={styles.miniButton}><Text style={styles.actionText}>Publish</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={`Delete draft ${draft.title}`} onPress={() => { void removeDraft(draft.id); }} style={styles.miniButton}><Text style={styles.removeText}>Delete</Text></Pressable></View>
            </View>
          ))}
        </View>

        <View style={styles.sectionCard}>
          <View style={styles.rowBetween}><Text style={styles.sectionTitle}>Upcoming updates</Text><Pressable accessibilityRole="button" onPress={() => { void schedulesQuery.refetch(); }} style={styles.refreshAction}><Text style={styles.actionText}>Refresh</Text></Pressable></View>
          {schedulesQuery.isLoading ? <ActivityIndicator size="small" color={DS.navy} /> : schedulesQuery.isError ? <Pressable onPress={() => { void schedulesQuery.refetch(); }} style={styles.retryButton}><Text style={styles.actionText}>Could not load schedules Â· Tap to retry</Text></Pressable> : schedules.filter((item) => ['scheduled', 'processing', 'failed'].includes(item.status)).length === 0 ? <Text style={styles.muted}>No upcoming updates scheduled.</Text> : schedules.filter((item) => ['scheduled', 'processing', 'failed'].includes(item.status)).map((schedule) => (
            <View key={schedule.id} style={styles.savedItem}>
              <View style={{ flex: 1 }}><Text style={styles.cardTitle}>{schedule.title}</Text><Text style={styles.bodyMuted}>{contentLabel(schedule.contentType)} Â· {new Date(schedule.publishAt).toLocaleString()}</Text><Text style={schedule.status === 'failed' ? styles.removeText : styles.bodyMuted}>{schedule.status === 'failed' ? `Needs attention Â· ${schedule.failureReason}` : 'Scheduled Â· Same permanent QR'}</Text></View>
              {schedule.status === 'scheduled' ? <Pressable accessibilityRole="button" onPress={() => { void cancelSchedule(schedule); }} style={styles.miniButton}><Text style={styles.removeText}>Cancel</Text></Pressable> : null}
            </View>
          ))}
        </View>
      </ScrollView>

      <Modal transparent visible={showPreview} animationType="slide" onRequestClose={() => setShowPreview(false)}>
        <View style={styles.modalBackdrop}><View style={styles.modalSheet}>
          <View style={styles.modalHandle} /><Text style={styles.modalTitle}>Before and after</Text>
          <Text style={styles.modalSub}>Compare what customers see now with the draft you are preparing.</Text>
          <View style={styles.compareCards}>
            <View style={styles.compareCard}><Text style={styles.kicker}>CURRENT Â· v{current.content_version}</Text><Text style={styles.cardTitle}>{currentCard?.title || 'Published content'}</Text><Text style={styles.bodyMuted}>{contentLabel(current.content_type)}</Text><Text style={styles.cardDescription}>{currentCard?.description || 'No description'}</Text><Text numberOfLines={2} style={styles.urlPreview}>{currentCard?.destination || 'No destination URL'}</Text></View>
            <View style={[styles.compareCard, styles.compareCardNext]}><Text style={styles.kicker}>NEW Â· v{baseVersion + 1}</Text><Text style={styles.cardTitle}>{form.title || 'Untitled content'}</Text><Text style={styles.bodyMuted}>{contentLabel(form.contentType)}</Text><Text style={styles.cardDescription}>{form.description || 'No description yet'}</Text><Text numberOfLines={2} style={styles.urlPreview}>{form.destination || 'No destination URL'}</Text></View>
          </View>
          <Text style={styles.lockedNote}>The permanent URL {current.permanent_url} stays unchanged.</Text>
          <AppButton label="Close preview" onPress={() => setShowPreview(false)} containerStyle={{ marginTop: 16 }} />
        </View></View>
      </Modal>

      <Modal transparent visible={confirmAction !== null} animationType="slide" onRequestClose={() => setConfirmAction(null)}>
        <View style={styles.modalBackdrop}><View style={styles.modalSheet}>
          <View style={styles.modalHandle} /><Text style={styles.modalTitle}>{confirmAction === 'schedule' ? 'Confirm scheduled update' : 'Publish content changes?'}</Text>
          <Text style={styles.modalSub}>{confirmAction === 'schedule' ? `â€œ${form.title || 'Untitled content'}â€ will publish at ${scheduleDate} ${scheduleTime} (${localTimeZone()}).` : `â€œ${form.title || 'Untitled content'}â€ will replace the published ${publishedType.toLowerCase()} for customers.`}</Text>
          <View style={styles.noticeBox}><Text style={styles.noticeBoxText}>Your printed QR and permanent URL will not change. {confirmAction === 'schedule' ? 'Customers keep seeing the current version until the scheduled time.' : 'The content changes only after the server confirms the update.'}</Text></View>
          {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
          <AppButton disabled={saving} label={saving ? 'Please waitâ€¦' : confirmAction === 'schedule' ? 'Save schedule' : 'Confirm and publish'} onPress={() => { selectionHaptic(); confirmActionNow(); }} containerStyle={{ marginTop: 14 }} />
          <Pressable accessibilityRole="button" disabled={saving} onPress={() => setConfirmAction(null)} style={styles.secondaryAction}><Text style={styles.actionText}>Go back and review</Text></Pressable>
        </View></View>
      </Modal>

      <Modal transparent visible={showConflict} animationType="slide" onRequestClose={() => setShowConflict(false)}>
        <View style={styles.modalBackdrop}><View style={styles.modalSheet}>
          <View style={styles.modalHandle} /><Text style={styles.modalTitle}>Another device published first</Text>
          <Text style={styles.modalSub}>{errorMessage || 'Your draft is preserved. Compare the latest published version before deciding what to do.'}</Text>
          {latestConflictContent ? <View style={styles.compareCard}><Text style={styles.kicker}>LATEST PUBLISHED Â· v{latestConflictContent.content_version}</Text><Text style={styles.cardTitle}>{latestConflictContent.content.title || 'Published content'}</Text><Text style={styles.bodyMuted}>{contentLabel(latestConflictContent.content_type)}</Text><Text style={styles.cardDescription}>{latestConflictContent.description}</Text><Text numberOfLines={2} style={styles.urlPreview}>{latestConflictContent.destination}</Text></View> : null}
          <Pressable accessibilityRole="button" onPress={loadLatestAndDiscardEdits} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>Load latest content</Text></Pressable>
          <AppButton label="Keep my changes and use latest version as base" onPress={() => { void rebaseMyEdits(); }} containerStyle={{ marginTop: 8 }} />
          <Pressable accessibilityRole="button" onPress={() => setShowConflict(false)} style={styles.secondaryAction}><Text style={styles.actionText}>Keep editing without rebasing</Text></Pressable>
        </View></View>
      </Modal>

      <Modal transparent visible={showExitConfirm} animationType="fade" onRequestClose={() => setShowExitConfirm(false)}>
        <View style={styles.modalBackdrop}><View style={styles.modalSheet}>
          <Text style={styles.modalTitle}>Unsaved changes</Text><Text style={styles.modalSub}>Save a draft before leaving, or discard the changes on this screen.</Text>
          <AppButton label="Save draft and leave" onPress={async () => { const saved = await saveDraft(); if (saved) dismissPendingNavigation(); }} />
          <Pressable accessibilityRole="button" onPress={() => dismissPendingNavigation(true)} style={styles.secondaryAction}><Text style={styles.removeText}>Discard and leave</Text></Pressable>
          <Pressable accessibilityRole="button" onPress={() => setShowExitConfirm(false)} style={styles.secondaryAction}><Text style={styles.actionText}>Continue editing</Text></Pressable>
        </View></View>
      </Modal>

      <Modal transparent visible={Boolean(offlineRecovery)} animationType="slide" onRequestClose={discardOfflineRecovery}>
        <View style={styles.modalBackdrop}><View style={styles.modalSheet}>
          <Text style={styles.modalTitle}>Local draft found</Text>
          <Text style={styles.modalSub}>A draft saved on this device was not sent to your account. Restore it to continue editing, or discard it.</Text>
          {offlineRecovery?.savedAt ? <Text style={styles.bodyMuted}>Saved {new Date(offlineRecovery.savedAt).toLocaleString()}</Text> : null}
          <AppButton label="Restore local draft" onPress={restoreOfflineRecovery} />
          <Pressable accessibilityRole="button" onPress={discardOfflineRecovery} style={styles.secondaryAction}><Text style={styles.removeText}>Discard local draft</Text></Pressable>
        </View></View>
      </Modal>
      <UpgradeSubscriptionModal
        visible={showScheduleUpgrade}
        planName={current?.permissions.plan_name || 'Free'}
        qrUsed={0}
        qrLimit={0}
        title={upgradeTitle}
        metricLabel="Scheduled updates"
        metricUsed={scheduleCount}
        metricLimit={schedulePermission}
        showMetric={upgradeMetricVisible}
        showPlanPreview={!upgradeMetricVisible}
        message={scheduleUpgradeMessage}
        onClose={() => setShowScheduleUpgrade(false)}
        onSubscribe={() => { setShowScheduleUpgrade(false); router.push('/plans'); }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7FEE7' },
  content: { width: '100%', maxWidth: 820, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 14, gap: 14 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 20 },
  heroCard: { backgroundColor: '#111827', borderRadius: 20, padding: 18, gap: 12 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  kicker: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10, letterSpacing: 1 },
  heroTitle: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 20, marginTop: 5 },
  bodyMuted: { color: '#64748B', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12, lineHeight: 18 },
  versionBadge: { minWidth: 46, minHeight: 48, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: '#BEF264' },
  versionBadgeText: { color: '#111827', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 13 },
  permanentUrl: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12, backgroundColor: '#263244', padding: 12, borderRadius: 10 },
  lockedNote: { color: '#D9F99D', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12, lineHeight: 18 },
  sectionCard: { backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#D1D5DB', padding: 16, gap: 12 },
  sectionTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16, marginBottom: 2 },
  cardTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  cardDescription: { color: '#374151', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, lineHeight: 19, marginTop: 5 },
  urlPreview: { color: '#0369A1', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12, marginTop: 5 },
  typeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typeOption: { minWidth: '22%', flexGrow: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 12, borderWidth: 1, borderColor: '#D1D5DB', backgroundColor: '#FFFFFF', paddingHorizontal: 8 },
  typeOptionSelected: { borderColor: '#111827', backgroundColor: '#111827' },
  typeIcon: { color: '#374151', fontSize: 15 },
  typeIconSelected: { color: '#BEF264' },
  typeLabel: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  typeLabelSelected: { color: '#FFFFFF' },
  fieldLabel: { color: '#111827', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  inlineOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choiceChip: { minHeight: 48, justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: '#D1D5DB', paddingHorizontal: 14 },
  choiceChipSelected: { borderColor: '#111827', backgroundColor: '#111827' },
  choiceText: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  choiceTextSelected: { color: '#BEF264' },
  fileBox: { borderWidth: 1, borderColor: '#DBEAFE', backgroundColor: '#F8FAFC', borderRadius: 12, padding: 8 },
  uploadPrompt: { minHeight: 50, alignItems: 'center', justifyContent: 'center', borderStyle: 'dashed', borderWidth: 1, borderColor: '#94A3B8', borderRadius: 12 },
  addRowButton: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#ECFCCB' },
  actionText: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  helperText: { color: '#64748B', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, lineHeight: 18 },
  linkEditor: { padding: 12, borderWidth: 1, borderColor: '#DBEAFE', backgroundColor: '#F8FAFC', borderRadius: 12, gap: 8 },
  removeRow: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  removeText: { color: '#B91C1C', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  productChoice: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 10, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12 },
  productChoiceSelected: { borderColor: '#65A30D', backgroundColor: '#F7FEE7' },
  checkbox: { width: 24, height: 24, borderWidth: 1.5, borderColor: '#64748B', borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  checkboxSelected: { backgroundColor: '#111827', borderColor: '#111827' },
  checkboxMark: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold' },
  retryButton: { minHeight: 48, justifyContent: 'center' },
  publishMode: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 14, paddingHorizontal: 12 },
  publishModeSelected: { borderColor: '#65A30D', backgroundColor: '#F7FEE7' },
  publishModeLocked: { backgroundColor: '#F8FAFC' },
  radioOuter: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: '#64748B', alignItems: 'center', justifyContent: 'center' },
  radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#65A30D' },
  planTag: { color: '#365314', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10, backgroundColor: '#ECFCCB', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 5 },
  premiumTag: { color: '#92400E', backgroundColor: '#FEF3C7' },
  scheduleFields: { borderTopWidth: 1, borderColor: '#E5E7EB', paddingTop: 12, gap: 8 },
  inlineFields: { flexDirection: 'row', gap: 10 },
  previewCard: { backgroundColor: '#EFF6FF', borderRadius: 18, borderWidth: 1, borderColor: '#BFDBFE', padding: 16, gap: 7 },
  previewTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 18 },
  previewMeta: { color: '#1D4ED8', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11 },
  discountPreview: { alignSelf: 'flex-start', color: '#111827', backgroundColor: '#BEF264', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, fontFamily: 'PlusJakartaSans_800ExtraBold' },
  previewLink: { color: '#1D4ED8', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  comparisonRow: { flexDirection: 'row', gap: 10 },
  secondaryButton: { minHeight: 48, flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#111827', paddingHorizontal: 12 },
  secondaryButtonText: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  equalButton: { flex: 1 },
  errorText: { color: '#B91C1C', backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', borderRadius: 12, padding: 12, fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12, lineHeight: 18 },
  successText: { color: '#166534', backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#BBF7D0', borderRadius: 12, padding: 12, fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12, lineHeight: 18 },
  savedItem: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, borderTopWidth: 1, borderColor: '#E5E7EB' },
  savedItemActive: { backgroundColor: '#F7FEE7', borderRadius: 10, paddingHorizontal: 8 },
  savedActions: { alignItems: 'flex-end', gap: 1 },
  miniButton: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 7 },
  refreshAction: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  muted: { color: '#64748B', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13, lineHeight: 18 },
  iconAction: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ECFCCB', borderRadius: 12 },
  secondaryAction: { minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  comparisonRowUnused: { display: 'none' },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(15, 23, 42, 0.48)' },
  modalSheet: { maxHeight: '92%', backgroundColor: '#FFFFFF', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 30, gap: 12 },
  modalHandle: { width: 44, height: 5, alignSelf: 'center', borderRadius: 3, backgroundColor: '#CBD5E1', marginBottom: 4 },
  modalTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 20 },
  modalSub: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, lineHeight: 20 },
  compareCards: { flexDirection: 'row', gap: 10 },
  compareCard: { flex: 1, backgroundColor: '#F8FAFC', borderRadius: 14, borderWidth: 1, borderColor: '#D1D5DB', padding: 12, gap: 7 },
  compareCardNext: { borderColor: '#A3E635', backgroundColor: '#F7FEE7' },
  noticeBox: { backgroundColor: '#ECFCCB', borderRadius: 12, padding: 13 },
  noticeBoxText: { color: '#365314', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12, lineHeight: 18 },
  pressed: { opacity: 0.8 },
});
