import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';

import { DS } from '@/shared/constants/theme';

type Props = {
  currentStep: 1 | 2 | 3;
  onSelectStep?: (step: 1 | 2 | 3) => void;
};

export function SignupProgressCard({ currentStep, onSelectStep }: Props) {
  const reduceMotion = useReducedMotion();

  const progressPercent = currentStep === 1 ? '33.3%' : currentStep === 2 ? '66.6%' : '100%';

  const stepsInfo = [
    { num: 1, label: 'Account' },
    { num: 2, label: 'Store' },
    { num: 3, label: 'Review' },
  ] as const;

  return (
    <Animated.View
      entering={reduceMotion ? undefined : FadeInDown.duration(260)}
      style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.titleCol}>
          <Text style={styles.title}>
            {currentStep === 1
              ? 'Personal details'
              : currentStep === 2
                ? 'Store identity'
                : 'Review & confirm'}
          </Text>
          <Text style={styles.subtitle}>
            {currentStep === 1
              ? 'Step 1 of 3: Your login credentials'
              : currentStep === 2
                ? 'Step 2 of 3: Business branding & location'
                : 'Step 3 of 3: Review your account and business details'}
          </Text>
        </View>
        <View style={styles.stepBadge}>
          <Text style={styles.stepBadgeText}>Step {currentStep}/3</Text>
        </View>
      </View>

      {/* Progress Track */}
      <View style={styles.track}>
        <View style={[styles.fill, { width: progressPercent }]} />
      </View>

      {/* Step Indicators */}
      <View style={styles.stepsRow}>
        {stepsInfo.map((s) => {
          const isDone = s.num < currentStep;
          const isCurrent = s.num === currentStep;
          const isClickable = onSelectStep && s.num <= currentStep;

          return (
            <Pressable
              key={s.num}
              accessibilityRole="button"
              accessibilityLabel={`Go to Step ${s.num}: ${s.label}`}
              disabled={!isClickable}
              onPress={() => onSelectStep?.(s.num)}
              style={({ pressed }) => [
                styles.stepItem,
                pressed && isClickable && styles.pressed,
              ]}>
              <View
                style={[
                  styles.circle,
                  isDone && styles.circleDone,
                  isCurrent && styles.circleCurrent,
                ]}>
                <Text
                  style={[
                    styles.circleText,
                    (isDone || isCurrent) && styles.circleTextActive,
                  ]}>
                  {isDone ? '✓' : s.num}
                </Text>
              </View>
              <Text
                style={[
                  styles.label,
                  isCurrent && styles.labelCurrent,
                  isDone && styles.labelDone,
                ]}>
                {s.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DDE7ED',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  titleCol: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: '#0F172A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 15,
    fontWeight: '700',
  },
  subtitle: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 11,
  },
  stepBadge: {
    backgroundColor: '#FFF4EB',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#F38C38',
  },
  stepBadgeText: {
    color: '#D16413',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 11,
    fontWeight: '700',
  },
  track: {
    height: 6,
    backgroundColor: '#F1F5F9',
    borderRadius: 4,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: DS.navy,
    borderRadius: 4,
  },
  stepsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 2,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  circle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#DDE7ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleCurrent: {
    backgroundColor: DS.navy,
    borderColor: DS.navy,
  },
  circleDone: {
    backgroundColor: '#10B981',
    borderColor: '#10B981',
  },
  circleText: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 11,
    fontWeight: '700',
  },
  circleTextActive: {
    color: '#FFFFFF',
  },
  label: {
    color: '#94A3B8',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 11,
  },
  labelCurrent: {
    color: '#0F172A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontWeight: '700',
  },
  labelDone: {
    color: '#10B981',
    fontFamily: 'PlusJakartaSans_600SemiBold',
  },
  pressed: {
    opacity: 0.7,
  },
});
