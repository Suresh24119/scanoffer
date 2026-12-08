import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getNearbyOffers } from '@/features/offers/services/merchantModulesApi';
import { AppHeader } from '@/shared/components/app-header';
import { router } from '@/shared/utils/navigation';

export default function ExploreScreen() {
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const offersQuery = useQuery({ queryKey: ['customer-offers'], queryFn: getNearbyOffers });
  const offers = offersQuery.data?.data || [];
  const categories = useMemo(() => ['All', ...new Set(offers.map((offer) => offer.category).filter(Boolean))], [offers]);
  const filtered = offers.filter((offer) => {
    const matchesCategory = category === 'All' || offer.category === category;
    const haystack = `${offer.title} ${offer.description} ${offer.businessName} ${offer.category} ${offer.location}`.toLowerCase();
    return matchesCategory && haystack.includes(search.trim().toLowerCase());
  });

  return (
    <View style={styles.page}>
      <AppHeader title="Explore offers" showBack />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]}>
        <View style={styles.hero}>
          <Text style={styles.eyebrow}>SCAN OFFER Â· DISCOVER LOCAL</Text>
          <Text style={styles.title}>Offers from local shops</Text>
          <Text style={styles.heroBody}>Search shops, offers, and listed areas. Location permission is not needed.</Text>
        </View>

        <TextInput
          accessibilityLabel="Search local offers"
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setSearch}
          placeholder="Search shops, offers, or listed area"
          placeholderTextColor="#6B7280"
          returnKeyType="search"
          style={styles.search}
          value={search}
        />

        {offersQuery.isLoading ? (
          <View style={styles.stateCard}><ActivityIndicator size="large" color="#365314" /><Text style={styles.stateText}>Finding active offersâ€¦</Text></View>
        ) : offersQuery.isError ? (
          <Pressable accessibilityRole="button" onPress={() => void offersQuery.refetch()} style={styles.stateCard}>
            <Text style={styles.stateTitle}>Couldnâ€™t load offers</Text>
            <Text style={styles.stateText}>Tap to retry when your connection is available.</Text>
          </Pressable>
        ) : offers.length === 0 ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>No active offers yet</Text>
            <Text style={styles.stateText}>Check again later as shops publish new offers.</Text>
          </View>
        ) : (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
              {categories.map((item) => (
                <Pressable
                  key={item}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: category === item }}
                  onPress={() => setCategory(item)}
                  style={[styles.categoryChip, category === item && styles.categoryChipActive]}>
                  <Text style={[styles.categoryText, category === item && styles.categoryTextActive]}>{item}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <View style={styles.resultsHeader}>
              <Text style={styles.sectionTitle}>{search || category !== 'All' ? 'Matching offers' : 'Live now'}</Text>
              <Text style={styles.resultCount}>{filtered.length} shown</Text>
            </View>
            {filtered.length === 0 ? (
              <View style={styles.stateCard}>
                <Text style={styles.stateTitle}>No matching offers</Text>
                <Text style={styles.stateText}>Try another search or category.</Text>
              </View>
            ) : filtered.map((offer) => (
              <Pressable
                key={offer.offerId}
                accessibilityRole="button"
                accessibilityLabel={`${offer.title}, ${formatDiscount(offer.discountType, offer.discountValue)} at ${offer.businessName}`}
                onPress={() => router.push({ pathname: '/offer-details', params: { id: offer.offerId } })}
                style={({ pressed }) => [styles.offerCard, pressed && styles.pressed]}>
                <View style={styles.offerArt}>
                  <Text style={styles.offerBadge}>{formatDiscount(offer.discountType, offer.discountValue)}</Text>
                  <Text style={styles.artLabel}>LOCAL OFFER</Text>
                </View>
                <View style={styles.offerCopy}>
                  <Text numberOfLines={2} style={styles.offerTitle}>{offer.title}</Text>
                  <Text numberOfLines={2} style={styles.offerDescription}>{offer.description || 'Open to see the offer details and terms.'}</Text>
                  <View style={styles.shopRow}>
                    <View style={styles.shopCopy}>
                      <Text numberOfLines={1} style={styles.shopName}>{offer.businessName}</Text>
                      <Text numberOfLines={1} style={styles.shopMeta}>{[offer.category, offer.location].filter(Boolean).join(' Â· ') || 'Local business'}</Text>
                    </View>
                    <Text style={styles.arrow}>â€º</Text>
                  </View>
                </View>
              </Pressable>
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function formatDiscount(type: string, value: number) {
  if (type === 'bogo') return 'Buy 1 Get 1';
  if (type === 'fixed' || type === 'flat') return `â‚¹${Number(value || 0).toLocaleString('en-IN')} OFF`;
  if (type === 'custom') return 'SPECIAL OFFER';
  return `${Number(value || 0)}% OFF`;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7FEE7' },
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: 20, gap: 14 },
  hero: { gap: 8, padding: 20, borderRadius: 22, backgroundColor: '#111827' },
  eyebrow: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10, letterSpacing: 1 },
  title: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 23, lineHeight: 30 },
  heroBody: { color: '#E5E7EB', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, lineHeight: 19 },
  search: { minHeight: 52, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 14, paddingHorizontal: 15, backgroundColor: '#FFFFFF', color: '#111827', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 14 },
  categoryRow: { gap: 8, paddingRight: 8 },
  categoryChip: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 14, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 99, backgroundColor: '#FFFFFF' },
  categoryChipActive: { borderColor: '#111827', backgroundColor: '#111827' },
  categoryText: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  categoryTextActive: { color: '#BEF264' },
  resultsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 17 },
  resultCount: { color: '#4B5563', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 11 },
  offerCard: { overflow: 'hidden', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 20, backgroundColor: '#FFFFFF' },
  offerArt: { minHeight: 106, justifyContent: 'space-between', alignItems: 'flex-start', padding: 16, backgroundColor: '#111827' },
  offerBadge: { overflow: 'hidden', borderRadius: 99, backgroundColor: '#BEF264', paddingHorizontal: 12, paddingVertical: 8, color: '#111827', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 12 },
  artLabel: { color: '#CBD5E1', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 9, letterSpacing: 1.2 },
  offerCopy: { gap: 8, padding: 16 },
  offerTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 17, lineHeight: 23 },
  offerDescription: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, lineHeight: 18 },
  shopRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: '#E5E7EB', paddingTop: 12, marginTop: 2 },
  shopCopy: { flex: 1, gap: 3 },
  shopName: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  shopMeta: { color: '#6B7280', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 10 },
  arrow: { color: '#365314', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 24 },
  stateCard: { minHeight: 145, alignItems: 'center', justifyContent: 'center', gap: 9, padding: 20, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 18, backgroundColor: '#FFFFFF' },
  stateTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15, textAlign: 'center' },
  stateText: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, lineHeight: 18, textAlign: 'center' },
  pressed: { opacity: 0.75 },
});
