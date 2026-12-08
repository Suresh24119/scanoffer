import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';

import { getBusinessProfile, updateBusinessProfile } from '@/features/profile/services/businessApi';
import { BusinessProfileResponse, UpdateBusinessProfilePayload } from '@/features/auth/types';
import { dashboardKeys } from '@/features/home/hooks/useDashboard';
import { extractErrorMessage } from '@/shared/utils/normalize';

export const businessProfileKeys = {
  all: ['businessProfile'] as const,
  profile: () => [...businessProfileKeys.all, 'detail'] as const,
};

export function useBusinessProfile(options?: { enabled?: boolean }) {
  return useQuery<BusinessProfileResponse>({
    queryKey: businessProfileKeys.profile(),
    queryFn: () => getBusinessProfile(),
    enabled: options?.enabled ?? true,
  });
}

export function useUpdateBusinessProfile() {
  const queryClient = useQueryClient();

  return useMutation<BusinessProfileResponse, Error, UpdateBusinessProfilePayload>({
    mutationFn: (payload) => updateBusinessProfile(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(businessProfileKeys.profile(), data);
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
      Toast.show({
        type: 'success',
        text1: 'Business Profile Saved',
        text2: `${data.business.name} profile updated successfully.`,
      });
    },
    onError: (err) => {
      Toast.show({
        type: 'error',
        text1: 'Update Failed',
        text2: extractErrorMessage(err, 'Failed to update business profile.'),
      });
    },
  });
}
