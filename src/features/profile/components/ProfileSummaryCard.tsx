import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';

import { DS, QrColors } from '@/shared/constants/theme';

type Props = {
  businessName: string;
  email: string;
  category: string;
  planLabel: string;
  activeQrCount: number | null;
  totalScans: number | null;
  activeShops: number | null;
};

export function ProfileSummaryCard({
  businessName,
  email,
  category,
  planLabel,
  activeQrCount,
  totalScans,
  activeShops,
}: Props) {
  const reduceMotion = useReducedMotion();

  return (
    <Animated.View entering={reduceMotion ? undefined : FadeInDown.duration(280)} style={styles.profileCard}>
      <View style={styles.profileTop}>
        <View style={styles.avatar}>
          <Text style={styles.avatarInitial}>{(businessName[0] || 'S').toUpperCase()}</Text>
        </View>

        <View style={styles.profileInfo}>
          <Text numberOfLines={1} style={styles.businessTitle}>{businessName}</Text>
          <Text numberOfLines={1} style={styles.emailText}>{email}</Text>
          <View style={styles.badgeRow}>
            <View style={styles.planBadge}>
              <Text style={styles.planBadgeText}>● {planLabel} Plan</Text>
            </View>
            <Text style={styles.categoryBadge}>{category}</Text>
          </View>
        </View>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statSlot}>
          <Text style={styles.statNum}>{activeQrCount === null ? '—' : activeQrCount.toLocaleString()}</Text>
          <Text style={styles.statLabel}>Active QRs</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statSlot}>
          <Text style={styles.statNum}>{totalScans === null ? '—' : totalScans.toLocaleString()}</Text>
          <Text style={styles.statLabel}>Total Scans</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statSlot}>
          <Text style={styles.statNum}>{activeShops === null ? '—' : activeShops.toLocaleString()}</Text>
          <Text style={styles.statLabel}>Active Shop</Text>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // DS §3.4 Hero card (navy) repurposed for profile hero
  profileCard: {
    backgroundColor: '#162D4A',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 16,
    gap: 12,
  },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  // DS §5.3 Standard Avatar 38×38
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(232, 119, 34, 0.20)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    color: '#F38C38',
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    fontSize: 20,
    fontWeight: '800',
  },
  profileInfo: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  businessTitle: {
    color: '#FFFFFF',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 16,
    fontWeight: '700',
  },
  emailText: {
    color: 'rgba(255,255,255,0.65)',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 12,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  // DS §5.1 Status Badge
  planBadge: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  planBadgeText: {
    color: 'rgba(255,255,255,0.90)',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 10,
  },
  categoryBadge: {
    color: 'rgba(255,255,255,0.55)',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 10,
  },
  // DS §3.5 Card Internal Divider
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.10)',
    paddingTop: 12,
    gap: 5,
  },
  statSlot: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statNum: {
    color: '#FFFFFF',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 17,
    fontWeight: '700',
  },
  statLabel: {
    color: 'rgba(255,255,255,0.65)',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 10.5,
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
});
