import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { DS } from '@/shared/constants/theme';

export type CardTemplate = {
  id: string;
  contentType: string;
  name: string;
  emoji: string;
  badge?: string;
  subtitle: string;
  titlePlaceholder: string;
  destPlaceholder: string;
  descPlaceholder: string;
  accentColor: string;
  bgTint: string;
};

type Props = {
  cards: CardTemplate[];
  selectedCardId: string;
  onSelectCard: (card: CardTemplate) => void;
};

export function CardTypeSelector({ cards, selectedCardId, onSelectCard }: Props) {
  const reduceMotion = useReducedMotion();

  return (
    <Animated.View
      entering={reduceMotion ? undefined : FadeInUp.duration(220)}
      style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.heading}>Select Card Type</Text>
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{cards.length} Card Types</Text>
        </View>
      </View>
      <Text style={styles.subHeading}>
        Choose a card style (Shop Card, Business Card, Shadi Card, Event & more). You can also upload a card photo or PDF below.
      </Text>

      <View style={styles.grid}>
        {cards.map((card) => {
          const isSelected = selectedCardId === card.id;
          return (
            <Pressable
              key={card.id}
              accessibilityRole="button"
              accessibilityLabel={`${card.name} - ${card.subtitle}`}
              accessibilityState={{ selected: isSelected }}
              onPress={() => onSelectCard(card)}
              style={({ pressed }) => [
                styles.cardItem,
                isSelected && { borderColor: card.accentColor, backgroundColor: card.bgTint },
                pressed && styles.pressed,
              ]}>
              <View style={styles.cardTopRow}>
                <Text style={styles.emoji}>{card.emoji}</Text>
                {isSelected ? (
                  <View style={[styles.selectedDot, { backgroundColor: card.accentColor }]}>
                    <Text style={styles.selectedCheck}>✓</Text>
                  </View>
                ) : null}
              </View>
              <Text numberOfLines={1} style={[styles.cardName, isSelected && { color: card.accentColor }]}>
                {card.name}
              </Text>
              <Text numberOfLines={2} style={styles.cardSub}>
                {card.subtitle}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DDE7ED',
    padding: 16,
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heading: {
    color: DS.navy,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 16,
    fontWeight: '700',
  },
  countBadge: {
    backgroundColor: '#FFF4EB',
    borderWidth: 1,
    borderColor: '#F38C38',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  countText: {
    color: '#D16413',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 11,
    fontWeight: '700',
  },
  subHeading: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 12,
    lineHeight: 17,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  cardItem: {
    width: '48.5%',
    flexGrow: 1,
    minWidth: 135,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 12,
    gap: 4,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  emoji: {
    fontSize: 22,
  },
  selectedDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedCheck: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  cardName: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 13.5,
    fontWeight: '700',
  },
  cardSub: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 11,
    lineHeight: 15,
  },
  pressed: {
    opacity: 0.78,
  },
});
