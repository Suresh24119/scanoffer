import { StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { BillingCadence, PlanTier } from '@/features/plans/types';
import { AppButton } from '@/shared/components/app-button';
import { DS, QrColors } from '@/shared/constants/theme';

type Props = {
  plan: PlanTier;
  index: number;
  cadence: BillingCadence;
  isSelected: boolean;
  isCurrent: boolean;
  onSelect: (plan: PlanTier, priceLabel: string) => void;
};

export function PlanTierCard({
  plan,
  index,
  cadence,
  isSelected,
  isCurrent,
  onSelect,
}: Props) {
  const reduceMotion = useReducedMotion();
  const price = cadence === 'monthly' ? plan.priceMonthly : plan.priceYearly;
  const periodSuffix = cadence === 'monthly' ? '/mo' : '/yr';

  return (
    <Animated.View entering={reduceMotion ? undefined : FadeInUp.delay(index * 60).duration(260)}>
      <View
        style={[
          styles.planCard,
          plan.isPopular && styles.planCardPopular,
          isSelected && styles.planCardSelected,
        ]}>
        {plan.isPopular ? (
          <View style={styles.popularBadge}>
            <Text style={styles.popularText}>★ Recommended</Text>
          </View>
        ) : null}

        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.planName}>{plan.name}</Text>
            <Text style={styles.qrLimit}>{plan.qrLimit}</Text>
          </View>
          <View style={styles.priceWrap}>
            <Text style={styles.price}>{price}</Text>
            <Text style={styles.period}>{periodSuffix}</Text>
          </View>
        </View>

        <View style={styles.featuresList}>
          {plan.features.map((feat) => (
            <View key={feat} style={styles.featRow}>
              <SymbolView
                name={({ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' } as any)}
                size={16}
                tintColor="#00714D"
              />
              <Text style={styles.featText}>{feat}</Text>
            </View>
          ))}
        </View>

        {isCurrent ? (
          <View style={styles.currentPlanBtn}>
            <Text style={styles.currentPlanText}>Current Plan</Text>
          </View>
        ) : (
          <AppButton
            label={isSelected ? `Selected — ${plan.name}` : `Select ${plan.name}`}
            onPress={() => onSelect(plan, `${price}${periodSuffix}`)}
            containerStyle={[styles.upgradeBtn, isSelected && styles.upgradeBtnActive]}
          />
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // DS §3.1 Standard Card
  planCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DDE7ED',
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 12,
  },
  planCardPopular: {
    borderColor: DS.orange,
    position: 'relative',
  },
  planCardSelected: {
    borderColor: DS.navy,
    backgroundColor: '#FFF7ED',
  },
  popularBadge: {
    position: 'absolute',
    top: -11,
    right: 16,
    // DS §5.1 Status Badge
    backgroundColor: '#FFF4EB',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#F38C38',
  },
  popularText: {
    color: '#D16413',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 5,
  },
  planName: {
    color: '#142C45',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 16,
    fontWeight: '700',
  },
  qrLimit: {
    color: DS.orange,
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 11,
    marginTop: 2,
  },
  priceWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 2,
  },
  price: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    fontSize: 22,
    fontWeight: '800',
  },
  period: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 11,
  },
  featuresList: {
    gap: 8,
    // DS §3.5 Card Internal Divider
    borderTopWidth: 1,
    borderTopColor: '#EDF2F7',
    paddingTop: 10,
  },
  featRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  featText: {
    flex: 1,
    color: '#334155',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 12.5,
  },
  currentPlanBtn: {
    minHeight: 48,
    // DS §5.1 info badge style
    backgroundColor: '#EFF6FF',
    borderRadius: 6,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  currentPlanText: {
    color: '#1D4ED8',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 12,
  },
  upgradeBtn: {
    minHeight: 48,
    borderRadius: 6,
  },
  upgradeBtnActive: {
    backgroundColor: DS.navy,
  },
});
