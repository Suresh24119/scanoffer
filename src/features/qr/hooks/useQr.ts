import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';

import {
  createQr,
  archiveQr,
  duplicateQr,
  getQrAnalytics,
  getQrById,
  getQrHistory,
  getQrLinkAnalytics,
  getQrList,
  getQrTemplates,
  getQrTypes,
  renameQr,
  restoreQrHistoryVersion,
  restoreArchivedQr,
  updateQrContent,
  updateQrStatus,
} from '@/features/qr/services/qrApi';
import {
  CreateQrPayload,
  CreateQrResponse,
  QrAnalyticsResponse,
  QrDetailResponse,
  QrFilters,
  QrHistoryResponse,
  QrLinkAnalyticsResponse,
  QrListResponse,
  QrTemplatesResponse,
  QrTypesResponse,
  UpdateQrContentPayload,
  UpdateQrContentResponse,
  UpdateQrStatusPayload,
  UpdateQrStatusResponse,
} from '@/features/qr/types';
import { extractErrorMessage } from '@/shared/utils/normalize';
import { dashboardKeys } from '@/features/home/hooks/useDashboard';

// ----------------------------------------------------
// 1. Query Key Factory
// ----------------------------------------------------
export const qrKeys = {
  all: ['qr'] as const,
  types: () => [...qrKeys.all, 'types'] as const,
  templates: () => [...qrKeys.all, 'templates'] as const,
  lists: () => [...qrKeys.all, 'list'] as const,
  list: (filters?: QrFilters) => [...qrKeys.lists(), filters] as const,
  details: () => [...qrKeys.all, 'detail'] as const,
  detail: (id: string) => [...qrKeys.details(), id] as const,
  history: (id: string) => [...qrKeys.detail(id), 'history'] as const,
  analytics: (id: string, days: 7 | 30 | 90 = 7) => [...qrKeys.detail(id), 'analytics', days] as const,
  linkAnalytics: (id: string, days: 7 | 30 | 90 = 7) => [...qrKeys.detail(id), 'link-analytics', days] as const,
};

// ----------------------------------------------------
// 2. Fetch QR List Query Hook
// ----------------------------------------------------
export function useQrTypes() {
  return useQuery<QrTypesResponse>({
    queryKey: qrKeys.types(),
    queryFn: () => getQrTypes(),
    staleTime: 5 * 60 * 1000,
  });
}

export function useQrTemplates() {
  return useQuery<QrTemplatesResponse>({
    queryKey: qrKeys.templates(),
    queryFn: () => getQrTemplates(),
    staleTime: 5 * 60 * 1000,
  });
}

export function useQrList(filters?: QrFilters, options?: { enabled?: boolean }) {
  return useQuery<QrListResponse>({
    queryKey: qrKeys.list(filters),
    queryFn: () => getQrList(filters),
    enabled: options?.enabled ?? true,
  });
}

// ----------------------------------------------------
// 3. Fetch Single QR Detail Query Hook
// ----------------------------------------------------
export function useQrDetail(id: string) {
  return useQuery<QrDetailResponse>({
    queryKey: qrKeys.detail(id),
    queryFn: () => getQrById(id),
    enabled: Boolean(id),
  });
}

export function useQrHistory(id: string) {
  return useQuery<QrHistoryResponse>({
    queryKey: qrKeys.history(id),
    queryFn: () => getQrHistory(id),
    enabled: Boolean(id),
  });
}

export function useQrAnalytics(id: string, days: 7 | 30 | 90 = 7) {
  return useQuery<QrAnalyticsResponse>({
    queryKey: qrKeys.analytics(id, days),
    queryFn: () => getQrAnalytics(id, days),
    enabled: Boolean(id),
  });
}

export function useQrLinkAnalytics(id: string, days: 7 | 30 | 90 = 7) {
  return useQuery<QrLinkAnalyticsResponse>({
    queryKey: qrKeys.linkAnalytics(id, days),
    queryFn: () => getQrLinkAnalytics(id, days),
    enabled: Boolean(id),
  });
}

export function useRenameQr() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => renameQr(id, name),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: qrKeys.detail(vars.id) });
      queryClient.invalidateQueries({ queryKey: qrKeys.lists() });
      Toast.show({ type: 'success', text1: 'QR Renamed' });
    },
  });
}

export function useDuplicateQr() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => duplicateQr(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qrKeys.all });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
      Toast.show({ type: 'success', text1: 'QR Duplicated' });
    },
  });
}

export function useRestoreQrHistory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ qrId, versionId, expectedVersion, reason }: { qrId: string; versionId: string; expectedVersion?: number; reason?: string }) =>
      restoreQrHistoryVersion(qrId, versionId, expectedVersion, reason),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: qrKeys.detail(vars.qrId) });
      queryClient.invalidateQueries({ queryKey: qrKeys.history(vars.qrId) });
      queryClient.invalidateQueries({ queryKey: qrKeys.lists() });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
      queryClient.invalidateQueries({ queryKey: ['qr', 'content', vars.qrId] });
      Toast.show({
        type: 'success',
        text1: 'Previous Version Restored',
        text2: 'Permanent QR URL remains unchanged.',
      });
    },
  });
}

// ----------------------------------------------------
// 4. Create QR Mutation Hook
// ----------------------------------------------------
export function useCreateQr() {
  const queryClient = useQueryClient();

  return useMutation<CreateQrResponse, any, CreateQrPayload>({
    mutationFn: (payload) => createQr(payload),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: qrKeys.all });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
      Toast.show({
        type: 'success',
        text1: 'QR Created',
        text2: `"${data?.qr?.title || 'Dynamic QR'}" is ready to scan.`,
      });
    },
    onError: (error) => {
      const errMsg = extractErrorMessage(error, 'Failed to create QR code.');
      Toast.show({
        type: 'error',
        text1: 'Creation Failed',
        text2: errMsg,
        visibilityTime: 5000,
      });
    },
  });
}

// ----------------------------------------------------
// 5. Update QR Status Mutation Hook
// ----------------------------------------------------
export function useUpdateQrStatus() {
  const queryClient = useQueryClient();

  return useMutation<UpdateQrStatusResponse, any, UpdateQrStatusPayload>({
    mutationFn: (payload) => updateQrStatus(payload.id, payload),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: qrKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: qrKeys.lists() });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
      Toast.show({
        type: 'success',
        text1: 'Status Updated',
        text2: `QR code is now ${data.status}.`,
      });
    },
    onError: (error) => {
      const errMsg = extractErrorMessage(error, 'Could not update QR status.');
      Toast.show({
        type: 'error',
        text1: 'Update Failed',
        text2: errMsg,
        visibilityTime: 5000,
      });
    },
  });
}

// ----------------------------------------------------
// 6. Update Dynamic QR Content Mutation Hook
// ----------------------------------------------------
export function useUpdateQrContent() {
  const queryClient = useQueryClient();

  return useMutation<UpdateQrContentResponse, any, UpdateQrContentPayload>({
    mutationFn: (payload) => updateQrContent(payload),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: qrKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: qrKeys.lists() });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
      Toast.show({
        type: 'success',
        text1: 'Content Published',
        text2: data?.message || 'Your existing QR code is ready to scan.',
      });
    },
    onError: (error) => {
      const errMsg = extractErrorMessage(error, 'Failed to publish QR update.');
      Toast.show({
        type: 'error',
        text1: 'Publish Failed',
        text2: errMsg,
        visibilityTime: 5000,
      });
    },
  });
}

// ----------------------------------------------------
// 7. Delete QR Code Mutation Hook
// ----------------------------------------------------
export function useArchiveQr() {
  const queryClient = useQueryClient();

  return useMutation<{ success: boolean; message: string }, any, string>({
    mutationFn: (id) => archiveQr(id),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: qrKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: qrKeys.lists() });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
      Toast.show({
        type: 'success',
        text1: 'QR Archived',
        text2: 'The permanent QR URL is preserved and can be restored.',
      });
    },
    onError: (error) => {
      const errMsg = extractErrorMessage(error, 'Failed to archive QR code.');
      Toast.show({
        type: 'error',
        text1: 'Archive Failed',
        text2: errMsg,
        visibilityTime: 5000,
      });
    },
  });
}

export function useRestoreArchivedQr() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => restoreArchivedQr(id),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: qrKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: qrKeys.lists() });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
      Toast.show({ type: 'success', text1: 'QR Restored', text2: 'The permanent QR URL is unchanged.' });
    },
    onError: (error) => {
      Toast.show({ type: 'error', text1: 'Restore Failed', text2: extractErrorMessage(error, 'Could not restore QR code.') });
    },
  });
}
