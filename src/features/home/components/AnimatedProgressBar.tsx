import { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

type Props = {
  progress: number;
  trackStyle?: StyleProp<ViewStyle>;
  fillStyle?: StyleProp<ViewStyle>;
};

export function AnimatedProgressBar({ progress, trackStyle, fillStyle }: Props) {
  const reduceMotion = useReducedMotion();
  const target = Math.max(0, Math.min(1, progress));
  const animatedProgress = useSharedValue(reduceMotion ? target : 0);

  useEffect(() => {
    if (reduceMotion) {
      animatedProgress.value = target;
      return;
    }

    animatedProgress.value = withTiming(target, { duration: 650 });
    return () => cancelAnimation(animatedProgress);
  }, [animatedProgress, reduceMotion, target]);

  const progressStyle = useAnimatedStyle(() => ({
    width: `${animatedProgress.value * 100}%`,
  }));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(target * 100) }}
      style={[styles.track, trackStyle]}>
      <Animated.View style={[styles.fill, fillStyle, progressStyle]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { overflow: 'hidden' },
  fill: { height: '100%' },
});
