import { Pressable, StyleSheet } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { router } from '@/shared/utils/navigation';

export function GuideHeaderButton({ screenTitle }: { screenTitle?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Open all screen guides"
      onPress={() => router.push({
        pathname: '/screen-guides',
        params: screenTitle ? { search: screenTitle } : undefined,
      })}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
      <SymbolView
        name={({ ios: 'book.closed.fill', android: 'menu_book', web: 'menu_book' } as any)}
        size={18}
        tintColor="#162D4A"
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 48,
    height: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#DDE7ED',
  },
  pressed: { opacity: 0.78 },
});
