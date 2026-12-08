import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

type Props = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function SkeletonPulse({ children, style }: Props) {
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(0.55);

  useEffect(() => {
    if (reduceMotion) {
      opacity.value = 0.65;
      return;
    }

    opacity.value = withRepeat(
      withSequence(
        withTiming(0.95, { duration: 700 }),
        withTiming(0.55, { duration: 700 }),
      ),
      -1,
      false,
    );
    return () => cancelAnimation(opacity);
  }, [opacity, reduceMotion]);

  const pulseStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[styles.base, style, pulseStyle]}>
      {children}
    </Animated.View>
  );
}

export function SkeletonShape({
  width,
  height = 12,
  radius = 8,
  color = '#E5E7EB',
}: {
  width: number | `${number}%`;
  height?: number;
  radius?: number;
  color?: string;
}) {
  return <View style={{ width, height, borderRadius: radius, backgroundColor: color }} />;
}

const styles = StyleSheet.create({
  base: { backgroundColor: '#FFFFFF' },
});
