import { StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

export function PlanGuaranteeBanner() {
  return (
    <View style={styles.guaranteeBox}>
      <SymbolView
        name={({ ios: 'lock.shield.fill', android: 'verified_user', web: 'verified_user' } as any)}
        size={20}
        tintColor="#00714D"
      />
      <Text style={styles.guaranteeText}>
        Billing checkout is in local preview mode • Switch or cancel anytime once enabled
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  guaranteeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    marginTop: 6,
  },
  guaranteeText: {
    flex: 1,
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 11,
    lineHeight: 16,
  },
});
