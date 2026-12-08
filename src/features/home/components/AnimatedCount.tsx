import { useEffect } from 'react';
import { TextInput, type StyleProp, type TextStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);

type Props = {
  value: number;
  style?: StyleProp<TextStyle>;
};

export function AnimatedCount({ value, style }: Props) {
  const reduceMotion = useReducedMotion();
  const count = useSharedValue(reduceMotion ? value : 0);

  useEffect(() => {
    if (reduceMotion) {
      count.value = value;
      return;
    }

    count.value = withTiming(value, { duration: 650 });
    return () => cancelAnimation(count);
  }, [count, reduceMotion, value]);

  const animatedProps = useAnimatedProps(() => {
    const text = Math.round(count.value).toString();
    return { text, defaultValue: text } as any;
  });

  return (
    <AnimatedTextInput
      animatedProps={animatedProps}
      editable={false}
      caretHidden
      pointerEvents="none"
      underlineColorAndroid="transparent"
      accessibilityRole="text"
      accessibilityLabel={value.toLocaleString()}
      style={style}
    />
  );
}
