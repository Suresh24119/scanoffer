import { BusinessProfile, UserProfile } from '@/features/auth/types';
import { QrStatus } from '@/features/qr/types';

export interface DashboardMetrics {
  totalScans: number;
  activeQrCodes: number;
  activeOffers: number;
  activeShops: number;
}

export interface WeeklyScanDay {
  date: string;
  day: string;
  scans: number;
}

export interface RecentQrSummary {
  id: string;
  title: string;
  status: QrStatus;
  scans: number;
}

export interface DashboardPayload {
  user: UserProfile;
  business: BusinessProfile | null;
  plan: string;
  subscription?: {
    plan_id: string;
    plan_name: string;
    status: string;
    qr_limit: number;
    qr_used: number;
    qr_remaining: number;
    can_create_qr: boolean;
  };
  metrics: DashboardMetrics;
  weeklyScans: WeeklyScanDay[];
  recentQrCodes: RecentQrSummary[];
  currentOffer?: {
    id: string;
    title: string;
    discountValue: number;
    discountType: string;
    status: string;
  } | null;
  unreadNotifications?: number;
  tasks?: Array<{ id: string; title: string; isDone: boolean }>;
  recentActivity?: Array<{ id: string; title: string; timestamp: string; type: string }>;
  insights?: Array<{ title: string; description: string }>;
}
