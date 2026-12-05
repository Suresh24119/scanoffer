import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { QrColors } from '@/shared/constants/theme';

export type QrContentType = {
  id: string;
  name: string;
  iosIcon: string;
  androidIcon: string;
  placeholder: string;
  hint: string;
};

type Props = {
  types: QrContentType[];
  selectedTypeId: string;
  onSelectType: (type: QrContentType) => void;
};

export function QrTypeGrid({ types, selectedTypeId, onSelectType }: Props) {
  const reduceMotion = useReducedMotion();

  return (
    <>
      <View style={styles.sectionHeadingRow}>
        <Text style={styles.sectionTitle}>Choose QR Content Type</Text>
        <Text style={styles.typesCount}>{types.length} types</Text>
      </View>

      <View style={styles.grid}>
        {types.map((type, index) => {
          const isSelected = selectedTypeId === type.id;
          return (
            <Animated.View
              key={type.id}
              entering={reduceMotion ? undefined : FadeInUp.delay(index * 25).duration(200)}
              style={styles.gridSlot}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={type.name}
                accessibilityState={{ selected: isSelected }}
                onPress={() => onSelectType(type)}
                style={[styles.typeCard, isSelected && styles.typeCardSelected]}>
                {isSelected ? (
                  <View style={styles.checkBadge}>
                    <Text style={styles.checkText}>✓</Text>
                  </View>
                ) : null}
                <View style={[styles.typeIconCircle, isSelected && styles.iconCircleSelected]}>
                  <SymbolView
                    name={({ ios: type.iosIcon, android: type.androidIcon, web: type.androidIcon } as any)}
                    size={24}
                    tintColor={isSelected ? QrColors.green : '#334155'}
                  />
                </View>
                <Text numberOfLines={2} style={[styles.typeName, isSelected && styles.typeNameSelected]}>
                  {type.name}
                </Text>
              </Pressable>
            </Animated.View>
          );
        })}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  sectionHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionTitle: {
    color: QrColors.ink,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 18,
    fontWeight: '700',
  },
  typesCount: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 12,
    backgroundColor: QrColors.input,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  gridSlot: {
    width: '31%',
    flexGrow: 1,
    minWidth: 98,
  },
  typeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 110,
    gap: 8,
    boxShadow: '0 2px 6px rgba(11, 28, 48, 0.04)',
    borderWidth: 1.5,
    borderColor: 'transparent',
    position: 'relative',
  },
  typeCardSelected: {
    backgroundColor: '#D9F8EC',
    borderColor: QrColors.green,
  },
  checkBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: QrColors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  typeIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: QrColors.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircleSelected: {
    backgroundColor: '#FFFFFF',
  },
  typeName: {
    color: QrColors.ink,
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 12,
    textAlign: 'center',
  },
  typeNameSelected: {
    fontWeight: '700',
    color: QrColors.green,
  },
});
