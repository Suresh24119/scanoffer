import { Pressable, StyleSheet, Text, View } from 'react-native';

export type CreationStep = 1 | 2 | 3 | 4;

const STEPS: Array<{ step: CreationStep; label: string }> = [
  { step: 1, label: 'Type' },
  { step: 2, label: 'Content' },
  { step: 3, label: 'Design' },
  { step: 4, label: 'Success' },
];

type Props = {
  currentStep: CreationStep;
  onStepPress?: (step: CreationStep) => void;
};

export function QrCreationStepper({ currentStep, onStepPress }: Props) {
  return (
    <View style={styles.container}>
      {STEPS.map((item, idx) => {
        const isCurrent = item.step === currentStep;
        const isDone = item.step < currentStep;
        const canJump = Boolean(onStepPress) && item.step < currentStep && currentStep < 4;

        return (
          <View key={item.step} style={styles.stepWrap}>
            <Pressable
              disabled={!canJump}
              onPress={() => canJump && onStepPress?.(item.step)}
              style={styles.stepBtn}>
              <View
                style={[
                  styles.circle,
                  isDone && styles.circleDone,
                  isCurrent && styles.circleCurrent,
                ]}>
                <Text
                  style={[
                    styles.numText,
                    (isDone || isCurrent) && styles.numTextActive,
                  ]}>
                  {isDone ? '✓' : item.step}
                </Text>
              </View>
              <Text
                style={[
                  styles.label,
                  isCurrent && styles.labelCurrent,
                  isDone && styles.labelDone,
                ]}>
                {item.label}
              </Text>
            </Pressable>
            {idx < STEPS.length - 1 ? (
              <View style={[styles.connector, isDone && styles.connectorDone]} />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  stepWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepBtn: {
    alignItems: 'center',
    gap: 4,
  },
  circle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleCurrent: {
    backgroundColor: '#0B1220',
    borderColor: '#0B1220',
  },
  circleDone: {
    backgroundColor: '#10B981',
    borderColor: '#10B981',
  },
  numText: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 11,
  },
  numTextActive: {
    color: '#FFFFFF',
  },
  label: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 11,
  },
  labelCurrent: {
    color: '#0B1220',
    fontFamily: 'PlusJakartaSans_700Bold',
  },
  labelDone: {
    color: '#047857',
  },
  connector: {
    flex: 1,
    height: 2,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 6,
    marginBottom: 14,
  },
  connectorDone: {
    backgroundColor: '#10B981',
  },
});
