import httpRequest from '@/services/api/httpRequest';

export type HomeTutorialStatusValue = 'pending' | 'completed' | 'skipped';

export interface HomeTutorialStatusResponse {
  success: boolean;
  data: {
    tutorialKey: 'home';
    version: number;
    completed: boolean;
    status: HomeTutorialStatusValue;
    updatedAt: string | null;
  };
}

export const getHomeTutorialStatus = (): Promise<HomeTutorialStatusResponse> =>
  httpRequest<HomeTutorialStatusResponse>({ method: 'GET', url: '/tutorials/home' });

export const saveHomeTutorialStatus = (status: 'completed' | 'skipped'): Promise<HomeTutorialStatusResponse> =>
  httpRequest<HomeTutorialStatusResponse>({
    method: 'POST',
    url: '/tutorials/home/complete',
    data: { status },
  });

export const restartHomeTutorial = (): Promise<HomeTutorialStatusResponse> =>
  httpRequest<HomeTutorialStatusResponse>({ method: 'POST', url: '/tutorials/home/restart' });
