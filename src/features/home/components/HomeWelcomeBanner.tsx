import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';

import { DS, QrColors } from '@/shared/constants/theme';
import { router } from '@/shared/utils/navigation';

type Props = {
  businessName: string;
  userName: string;
  planLabel: string;
};

export function HomeWelcomeBanner({ businessName, userName, planLabel }: Props) {
  const reduceMotion = useReducedMotion();

  return (
    <Animated.View entering={reduceMotion ? undefined : FadeInDown.duration(240)} style={styles.welcome}>
      <View style={styles.welcomeTop}>
        <View style={styles.welcomeCopy}>
          <View style={styles.businessLine}>
            <Text numberOfLines={1} style={styles.businessName}>{businessName}</Text>
            <View style={styles.liveDot} />
          </View>
          <Text style={styles.welcomeTitle}>Welcome back, {userName.split(' ')[0]}!</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="View subscription plans"
          onPress={() => router.push('/plans')}
          style={({ pressed }) => [styles.planPill, pressed && styles.pressed]}>
          <SymbolView
            name={({ ios: 'rosette', android: 'workspace_premium', web: 'workspace_premium' } as any)}
            size={15}
            tintColor={QrColors.green}
          />
          <Text style={styles.planText}>{planLabel} Plan</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  welcome: { gap: 5, paddingTop: 2, paddingBottom: 2 },
  welcomeTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  welcomeCopy: { flex: 1, gap: 2, minWidth: 0 },
  businessLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  businessName: { color: DS.orange, fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12, fontWeight: '700' },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#10B981' },
  welcomeTitle: {
    color: '#0F172A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  // DS §5.1 Status Badge style for plan pill
  planPill: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#FFF4EB',
    borderWidth: 1,
    borderColor: '#F38C38',
  },
  planText: { color: '#D16413', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11, fontWeight: '700' },
  pressed: { opacity: 0.78 },
});
