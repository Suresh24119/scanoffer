import { useEffect, useMemo, useState, type ComponentRef, type RefObject } from 'react';
import {
  AccessibilityInfo,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

type TargetRef = RefObject<ComponentRef<typeof View> | null>;

export interface HomeWalkthroughStep {
  id: string;
  title: string;
  description: string;
  target: TargetRef;
}

interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Props {
  visible: boolean;
  rootRef: TargetRef;
  steps: HomeWalkthroughStep[];
  stepIndex: number;
  saving: boolean;
  errorMessage: string;
  reduceMotion: boolean | null;
  onStepChange: (index: number) => void;
  onSkip: () => void;
  onFinish: () => void;
}

const SCRIM = 'rgba(7, 20, 36, 0.72)';

export function HomeWalkthroughOverlay({
  visible,
  rootRef,
  steps,
  stepIndex,
  saving,
  errorMessage,
  reduceMotion,
  onStepChange,
  onSkip,
  onFinish,
}: Props) {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [bounds, setBounds] = useState({ width: windowWidth, height: windowHeight });
  const [frame, setFrame] = useState<Frame | null>(null);
  const [tooltipHeight, setTooltipHeight] = useState(260);
  const activeStep = steps[stepIndex];

  useEffect(() => {
    if (!visible || !activeStep) {
      setFrame(null);
      return;
    }

    const timer = setTimeout(() => {
      const root = rootRef.current;
      const target = activeStep.target.current;
      if (!root || !target) return;

      root.measureInWindow((rootX, rootY, rootWidth, rootHeight) => {
        setBounds({ width: rootWidth, height: rootHeight });
        target.measureInWindow((targetX, targetY, targetWidth, targetHeight) => {
          if (targetWidth <= 0 || targetHeight <= 0) return;
          setFrame({
            x: targetX - rootX,
            y: targetY - rootY,
            width: targetWidth,
            height: targetHeight,
          });
        });
      });
    }, 80);

    return () => clearTimeout(timer);
  }, [activeStep, rootRef, visible, windowWidth, windowHeight]);

  useEffect(() => {
    if (!visible || !activeStep) return;
    AccessibilityInfo.announceForAccessibility(
      `Step ${stepIndex + 1} of ${steps.length}. ${activeStep.title}. ${activeStep.description} Tap the highlighted item or choose Next.`,
    );
  }, [activeStep, stepIndex, steps.length, visible]);

  const highlight = useMemo(() => {
    if (!frame) return null;
    const inset = 7;
    const x = Math.max(8, frame.x - inset);
    const y = Math.max(8, frame.y - inset);
    const right = Math.min(bounds.width - 8, frame.x + frame.width + inset);
    const bottom = Math.min(bounds.height - 8, frame.y + frame.height + inset);
    return { x, y, width: right - x, height: bottom - y, right, bottom };
  }, [bounds.height, bounds.width, frame]);

  if (!visible || !activeStep || !frame || !highlight) return null;

  const tooltipWidth = Math.max(220, Math.min(360, bounds.width - 32));
  const tooltipLeft = Math.max(16, (bounds.width - tooltipWidth) / 2);
  const belowTop = highlight.bottom + 16;
  const aboveTop = highlight.y - tooltipHeight - 16;
  const tooltipTop = belowTop + tooltipHeight <= bounds.height - 12
    ? belowTop
    : aboveTop >= 12
      ? aboveTop
      : Math.max(12, bounds.height - tooltipHeight - 12);

  const advance = () => {
    if (saving) return;
    if (stepIndex < steps.length - 1) onStepChange(stepIndex + 1);
    else onFinish();
  };

  return (
    <View pointerEvents="box-none" accessibilityViewIsModal style={StyleSheet.absoluteFill}>
      <Pressable accessible={false} onPress={() => {}} style={[styles.scrim, { left: 0, top: 0, right: 0, height: highlight.y }]} />
      <Pressable accessible={false} onPress={() => {}} style={[styles.scrim, { left: 0, top: highlight.y, width: highlight.x, height: highlight.height }]} />
      <Pressable accessible={false} onPress={() => {}} style={[styles.scrim, { left: highlight.right, top: highlight.y, right: 0, height: highlight.height }]} />
      <Pressable accessible={false} onPress={() => {}} style={[styles.scrim, { left: 0, top: highlight.bottom, right: 0, bottom: 0 }]} />

      <View
        pointerEvents="none"
        style={[
          styles.highlightBorder,
          {
            left: highlight.x,
            top: highlight.y,
            width: highlight.width,
            height: highlight.height,
            borderRadius: Math.min(20, Math.max(12, frame.width / 6)),
          },
        ]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={saving ? 'Saving tutorial progress' : `${activeStep.title}. Tap to continue the tutorial.`}
        accessibilityState={{ disabled: saving, busy: saving }}
        disabled={saving}
        onPress={advance}
        style={[
          styles.highlightHitArea,
          {
            left: frame.x,
            top: frame.y,
            width: frame.width,
            height: frame.height,
            borderRadius: Math.min(18, Math.max(10, frame.width / 6)),
          },
        ]}
      />

      <Animated.View
        key={activeStep.id}
        entering={FadeIn.duration(reduceMotion ? 100 : 180)}
        exiting={FadeOut.duration(reduceMotion ? 100 : 120)}
        accessibilityRole="summary"
        accessibilityLiveRegion={Platform.OS === 'web' ? 'polite' : 'none'}
        onLayout={({ nativeEvent }) => {
          const nextHeight = nativeEvent.layout.height;
          setTooltipHeight((current) => Math.abs(current - nextHeight) < 1 ? current : nextHeight);
        }}
        style={[styles.tooltip, { left: tooltipLeft, top: tooltipTop, width: tooltipWidth }]}
      >
        <View style={styles.tooltipTopRow}>
          <Text style={styles.stepCount}>HOME TOUR · {stepIndex + 1} OF {steps.length}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Skip tutorial"
            disabled={saving}
            accessibilityState={{ disabled: saving }}
            onPress={onSkip}
            style={({ pressed }) => [styles.skipButton, pressed && styles.pressedButton]}
          >
            <Text style={styles.skipText}>Skip</Text>
          </Pressable>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${((stepIndex + 1) / steps.length) * 100}%` }]} />
        </View>
        <Text style={styles.title}>{activeStep.title}</Text>
        <Text style={styles.description}>{activeStep.description}</Text>
        {errorMessage ? <Text accessibilityRole="alert" style={styles.error}>{errorMessage}</Text> : null}
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous tutorial step"
            disabled={stepIndex === 0 || saving}
            accessibilityState={{ disabled: stepIndex === 0 || saving }}
            onPress={() => onStepChange(stepIndex - 1)}
            style={({ pressed }) => [
              styles.secondaryButton,
              (stepIndex === 0 || saving) && styles.disabledButton,
              pressed && !saving && stepIndex > 0 && styles.pressedButton,
            ]}
          >
            <Text style={styles.secondaryText}>Back</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={saving ? 'Saving tutorial progress' : stepIndex === steps.length - 1 ? 'Finish tutorial' : 'Next tutorial step'}
            disabled={saving}
            accessibilityState={{ disabled: saving, busy: saving }}
            onPress={advance}
            style={({ pressed }) => [
              styles.primaryButton,
              saving && styles.disabledPrimaryButton,
              pressed && !saving && styles.pressedButton,
            ]}
          >
            <Text style={styles.primaryText}>
              {saving ? 'Saving…' : stepIndex === steps.length - 1 ? 'Finish' : 'Next'}
            </Text>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { position: 'absolute', backgroundColor: SCRIM },
  highlightBorder: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: '#63D5AE',
    shadowColor: '#63D5AE',
    shadowOpacity: 0.55,
    shadowRadius: 12,
    elevation: 8,
  },
  highlightHitArea: { position: 'absolute', backgroundColor: 'transparent' },
  tooltip: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    gap: 11,
    shadowColor: '#071424',
    shadowOpacity: 0.22,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 14,
  },
  tooltipTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepCount: { color: '#11805E', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  skipButton: { minWidth: 48, minHeight: 48, justifyContent: 'center', alignItems: 'flex-end' },
  skipText: { color: '#64748B', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13, fontWeight: '700' },
  progressTrack: { height: 4, borderRadius: 99, backgroundColor: '#E8F2EF', overflow: 'hidden' },
  progressFill: { height: 4, borderRadius: 99, backgroundColor: '#19A778' },
  title: { color: '#14283D', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 18, fontWeight: '800' },
  description: { color: '#5B6B7D', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 14, lineHeight: 21 },
  error: { color: '#B42318', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12, lineHeight: 17 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginTop: 2 },
  secondaryButton: { minWidth: 88, minHeight: 48, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: '#F1F5F9' },
  secondaryText: { color: '#334155', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14, fontWeight: '700' },
  primaryButton: { minWidth: 108, minHeight: 48, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: '#162D4A' },
  primaryText: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14, fontWeight: '800' },
  disabledButton: { opacity: 0.45 },
  disabledPrimaryButton: { opacity: 0.65 },
  pressedButton: { opacity: 0.8, transform: [{ scale: 0.98 }] },
});
