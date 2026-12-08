import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getCustomerEnquiries } from '@/features/offers/services/merchantModulesApi';
import type { CustomerEnquiry } from '@/types/merchantModules';
import { AppHeader } from '@/shared/components/app-header';
import { router } from '@/shared/utils/navigation';

const PAGE_SIZE = 20;

export default function CustomerEnquiriesScreen() {
  const insets = useSafeAreaInsets();
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchText.trim()), 250);
    return () => clearTimeout(timer);
  }, [searchText]);

  const enquiriesQuery = useQuery({
    queryKey: ['customer-enquiries', search, page],
    queryFn: () => getCustomerEnquiries({ q: search || undefined, page, limit: PAGE_SIZE }),
  });

  const enquiries = enquiriesQuery.data?.data || [];
  const pagination = enquiriesQuery.data?.pagination;
  const totalPages = Math.max(1, pagination?.totalPages || 1);

  return (
    <View style={styles.page}>
      <AppHeader title="Customer enquiries" showBack />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={enquiriesQuery.isRefetching}
            onRefresh={() => void enquiriesQuery.refetch()}
            tintColor="#365314"
          />
        }
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]}>
        <View style={styles.hero}>
          <Text style={styles.eyebrow}>CUSTOMER CRM</Text>
          <Text style={styles.title}>Enquiries from your shop pages</Text>
          <Text style={styles.heroBody}>
            Reply to questions customers sent through your published catalogue. Their contact details stay within your business account.
          </Text>
          <View style={styles.totalPill}>
            <Text style={styles.totalText}>
              {pagination ? `${pagination.total.toLocaleString()} enquiries` : 'Your enquiry inbox'}
            </Text>
          </View>
        </View>

        <View style={styles.searchCard}>
          <Text style={styles.searchLabel}>Search enquiries</Text>
          <TextInput
            accessibilityLabel="Search customer enquiries"
            autoCapitalize="none"
            autoCorrect={false}
            clearButtonMode="while-editing"
            onChangeText={(value) => {
              setSearchText(value);
              setPage(1);
            }}
            placeholder="Name, phone, or message"
            placeholderTextColor="#6B7280"
            returnKeyType="search"
            style={styles.searchInput}
            value={searchText}
          />
          <Text style={styles.privacyNote}>
            Use contact details only to respond to the customerâ€™s enquiry. Marketing consent is not collected here.
          </Text>
        </View>

        {enquiriesQuery.isLoading ? (
          <View style={styles.stateCard} accessibilityRole="progressbar">
            <ActivityIndicator color="#365314" size="large" />
            <Text style={styles.stateText}>Loading customer enquiriesâ€¦</Text>
          </View>
        ) : enquiriesQuery.isError ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => void enquiriesQuery.refetch()}
            style={({ pressed }) => [styles.stateCard, pressed && styles.pressed]}>
            <Text style={styles.stateTitle}>Couldnâ€™t load your enquiries</Text>
            <Text style={styles.stateText}>Tap to retry. Your inbox will refresh from the server.</Text>
          </Pressable>
        ) : enquiries.length === 0 ? (
          <View style={styles.stateCard}>
            <Text style={styles.emptyIcon}>âœ‰</Text>
            <Text style={styles.stateTitle}>{search ? 'No matching enquiries' : 'Your inbox is clear'}</Text>
            <Text style={styles.stateText}>
              {search
                ? 'Try a different name, phone number, or word from the message.'
                : 'Customer messages sent from your published catalogues will appear here.'}
            </Text>
            {search ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setSearchText('')}
                style={styles.clearButton}>
                <Text style={styles.clearButtonText}>Clear search</Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <View style={styles.list}>
            {enquiries.map((item) => <EnquiryCard key={item.id} item={item} />)}
            <View style={styles.pagination}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: page <= 1 }}
                disabled={page <= 1}
                onPress={() => setPage((current) => Math.max(1, current - 1))}
                style={({ pressed }) => [styles.pageButton, page <= 1 && styles.pageButtonDisabled, pressed && styles.pressed]}>
                <Text style={styles.pageButtonText}>Previous</Text>
              </Pressable>
              <Text accessibilityLiveRegion="polite" style={styles.pageLabel}>
                Page {page} of {totalPages}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: page >= totalPages }}
                disabled={page >= totalPages}
                onPress={() => setPage((current) => Math.min(totalPages, current + 1))}
                style={({ pressed }) => [styles.pageButton, page >= totalPages && styles.pageButtonDisabled, pressed && styles.pressed]}>
                <Text style={styles.pageButtonText}>Next</Text>
              </Pressable>
            </View>
          </View>
        )}

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/products/catalogues')}
          style={({ pressed }) => [styles.websiteLink, pressed && styles.pressed]}>
          <View style={styles.websiteCopy}>
            <Text style={styles.websiteTitle}>Manage your public catalogue</Text>
            <Text style={styles.websiteSub}>Update products and customer page settings</Text>
          </View>
          <Text style={styles.websiteArrow}>â€º</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

function EnquiryCard({ item }: { item: CustomerEnquiry }) {
  const createdAt = new Date(item.createdAt);
  const dateLabel = Number.isNaN(createdAt.getTime()) ? 'Date unavailable' : createdAt.toLocaleString();
  const phone = item.customerPhone.trim();
  const dialTarget = phone.replace(/[^+\d]/g, '');

  const callCustomer = () => {
    if (!dialTarget) return;
    void Linking.openURL(`tel:${dialTarget}`).catch(() => {
      Alert.alert('Could not open the phone app', 'Copy the number and contact the customer from your device.');
    });
  };

  return (
    <View style={styles.enquiryCard}>
      <View style={styles.cardTop}>
        <View style={styles.avatar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Text style={styles.avatarText}>{(item.customerName.trim()[0] || 'C').toUpperCase()}</Text>
        </View>
        <View style={styles.customerCopy}>
          <Text accessibilityRole="header" style={styles.customerName} numberOfLines={1}>
            {item.customerName || 'Customer'}
          </Text>
          {phone ? <Text selectable style={styles.customerPhone}>{phone}</Text> : <Text style={styles.noPhone}>No phone number shared</Text>}
        </View>
        <Text style={styles.enquiryTag}>ENQUIRY</Text>
      </View>
      <Text selectable style={styles.message}>{item.message}</Text>
      <View style={styles.cardBottom}>
        <Text style={styles.date}>{dateLabel}</Text>
        {phone ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`Call ${item.customerName || 'customer'} at ${phone}`}
            onPress={callCustomer}
            style={({ pressed }) => [styles.callButton, pressed && styles.pressed]}>
            <Text style={styles.callButtonText}>Call customer</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7FEE7' },
  content: { padding: 20, gap: 14, alignSelf: 'center', width: '100%', maxWidth: 760 },
  hero: { backgroundColor: '#111827', borderRadius: 22, padding: 20, gap: 8 },
  eyebrow: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10, letterSpacing: 1.1 },
  title: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 23, lineHeight: 30 },
  heroBody: { color: '#E5E7EB', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, lineHeight: 20 },
  totalPill: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 99, backgroundColor: '#273449', marginTop: 2 },
  totalText: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  searchCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 18, padding: 16, gap: 9 },
  searchLabel: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  searchInput: { minHeight: 50, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, paddingHorizontal: 13, color: '#111827', backgroundColor: '#FFFFFF', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 14 },
  privacyNote: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11, lineHeight: 16 },
  list: { gap: 10 },
  enquiryCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 18, padding: 16, gap: 14 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ECFCCB' },
  avatarText: { color: '#365314', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 17 },
  customerCopy: { flex: 1, minWidth: 0, gap: 2 },
  customerName: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  customerPhone: { color: '#4B5563', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12 },
  noPhone: { color: '#6B7280', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11 },
  enquiryTag: { overflow: 'hidden', borderRadius: 99, backgroundColor: '#ECFCCB', paddingHorizontal: 9, paddingVertical: 6, color: '#365314', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 9, letterSpacing: 0.4 },
  message: { color: '#374151', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 14, lineHeight: 21 },
  cardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderTopWidth: 1, borderTopColor: '#E5E7EB', paddingTop: 10 },
  date: { flex: 1, color: '#6B7280', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 10 },
  callButton: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 12, backgroundColor: '#111827' },
  callButtonText: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  stateCard: { minHeight: 150, alignItems: 'center', justifyContent: 'center', gap: 9, padding: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 18 },
  stateTitle: { color: '#111827', textAlign: 'center', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15 },
  stateText: { color: '#4B5563', textAlign: 'center', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, lineHeight: 18 },
  emptyIcon: { color: '#365314', fontSize: 26 },
  clearButton: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 12, backgroundColor: '#ECFCCB', marginTop: 3 },
  clearButtonText: { color: '#365314', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  pagination: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingTop: 4 },
  pageButton: { minWidth: 96, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, backgroundColor: '#FFFFFF' },
  pageButtonDisabled: { opacity: 0.45 },
  pageButtonText: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  pageLabel: { color: '#4B5563', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  websiteLink: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, paddingHorizontal: 16, paddingVertical: 12, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 18, backgroundColor: '#FFFFFF' },
  websiteCopy: { flex: 1, gap: 4 },
  websiteTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  websiteSub: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11, lineHeight: 16 },
  websiteArrow: { color: '#365314', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 24 },
  pressed: { opacity: 0.75 },
});
