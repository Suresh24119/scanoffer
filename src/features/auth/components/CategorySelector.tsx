import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DS } from '@/shared/constants/theme';

type Props = {
  categories: readonly string[];
  selectedCategory: string;
  onSelect: (category: string) => void;
};

export function CategorySelector({ categories, selectedCategory, onSelect }: Props) {
  return (
    <View style={styles.categoryBlock}>
      <View style={styles.categoryHeading}>
        <Text style={styles.fieldLabel}>Business category</Text>
        <Text style={styles.categoryHint}>Choose closest match</Text>
      </View>
      <View style={styles.categoryList}>
        {categories.map((item) => {
          const selected = item === selectedCategory;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected }}
              key={item}
              onPress={() => onSelect(item)}
              style={({ pressed }) => [
                styles.categoryChip,
                selected && styles.categoryChipSelected,
                pressed && styles.pressed,
              ]}>
              <Text
                style={[
                  styles.categoryText,
                  selected && styles.categoryTextSelected,
                ]}>
                {item}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  categoryBlock: { gap: 6 },
  categoryHeading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  fieldLabel: {
    color: '#0F172A',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 12,
    fontWeight: '600',
    paddingLeft: 2,
  },
  categoryHint: {
    color: '#94A3B8',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 11,
  },
  categoryList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  categoryChip: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#DDE7ED',
  },
  categoryChipSelected: {
    backgroundColor: DS.navy,
    borderColor: DS.navy,
  },
  categoryText: {
    color: '#334155',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 12,
  },
  categoryTextSelected: {
    color: '#FFFFFF',
    fontFamily: 'PlusJakartaSans_700Bold',
  },
  pressed: {
    opacity: 0.8,
  },
});
