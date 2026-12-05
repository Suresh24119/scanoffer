import { useEffect } from 'react';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

export default function AnimatedScanLine({
  frameHeight = 260,
  active = true,
}: {
  frameHeight?: number;
  active?: boolean;
}) {
  const translateY = useSharedValue(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!active || reduceMotion) {
      cancelAnimation(translateY);
      translateY.value = reduceMotion ? frameHeight / 2 : 0;
      return;
    }
    translateY.value = withRepeat(
      withTiming(frameHeight - 4, {
        duration: 1800,
        easing: Easing.linear,
      }),
      -1,
      true,
    );
    return () => {
      cancelAnimation(translateY);
    };
  }, [active, frameHeight, reduceMotion, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          top: 0,
          left: 10,
          right: 10,
          height: 3,
          borderRadius: 99,
          backgroundColor: '#BEF264',
        },
        animatedStyle,
      ]}
    />
  );
}
