import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';

import { useBusinessProfile, useUpdateBusinessProfile } from '@/features/profile/hooks/useBusinessProfile';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { FormField } from '@/shared/components/form-field';
import { MediaUploader } from '@/shared/components/media-uploader';
import { DS, QrColors } from '@/shared/constants/theme';
import { router } from '@/shared/utils/navigation';

const CATEGORIES = [
  'Retail',
  'Restaurant',
  'Cafe',
  'Salon & Spa',
  'Grocery',
  'Clothing',
  'Services',
  'Healthcare',
  'Other',
];

export default function BusinessProfileScreen() {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();

  const { data, isLoading, isError, isFetching, refetch } = useBusinessProfile();
  const updateMutation = useUpdateBusinessProfile();

  const [businessName, setBusinessName] = useState('');
  const [category, setCategory] = useState('Retail');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [phone, setPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [email, setEmail] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (data?.business) {
      setBusinessName(data.business.name || '');
      setCategory(data.business.category || 'Retail');
      setLocation(data.business.location || '');
      setDescription(data.business.description || '');
      setPhone(data.business.phone || data.user?.phone || '');
      setWebsite(data.business.website || '');
      setLogoUrl(data.business.logoUrl || '');
    }
    if (data?.user) {
      setOwnerName(data.user.fullName || '');
      setEmail(data.user.email || '');
      if (!phone && data.user.phone) {
        setPhone(data.user.phone);
      }
    }
  }, [data]);

  const handleSave = async () => {
    const cleanName = businessName.trim();
    if (!cleanName) {
      setErrorMessage('Business or shop name is required.');
      return;
    }

    try {
      setErrorMessage('');
      await updateMutation.mutateAsync({
        businessName: cleanName,
        category,
        location: location.trim(),
        description: description.trim(),
        phone: phone.trim(),
        website: website.trim(),
        logoUrl: logoUrl.trim(),
        ownerName: ownerName.trim(),
      });
      setTimeout(() => {
        router.back();
      }, 700);
    } catch (_err) {
      // Error is surfaced by mutation toast
    }
  };

  const isSaving = updateMutation.isPending;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.page}>
      <AppHeader title="Business Profile" showBack />

      {isLoading && !data ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={DS.navy} />
          <Text style={styles.loadingText}>Loading business details...</Text>
        </View>
      ) : isError || !data?.business ? (
        <View style={styles.centerBox}>
          <Text style={styles.loadErrorTitle}>Business details unavailable</Text>
          <Text style={styles.loadingText}>Your saved profile could not be loaded. Retry before editing so existing details are not overwritten.</Text>
          <AppButton
            label={isFetching ? 'Retrying…' : 'Retry'}
            disabled={isFetching}
            onPress={() => { void refetch(); }}
            containerStyle={styles.retryBtn}
          />
        </View>
      ) : (
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={[styles.content, { paddingBottom: 60 + insets.bottom }]}>
          {/* ── Status Pill ── */}
          <Animated.View
            entering={reduceMotion ? undefined : FadeInUp.duration(220)}
            style={styles.statusPill}>
            <SymbolView
              name={({ ios: 'storefront.fill', android: 'storefront', web: 'storefront' } as any)}
              size={16}
              tintColor="#10B981"
            />
            <Text style={styles.statusPillText}>
              ScanOffer Business Profile • {data.business.plan?.toUpperCase() || 'STARTER'} PLAN
            </Text>
          </Animated.View>

          {/* ── 1. Branding & Logo Card ── */}
          <Animated.View
            entering={reduceMotion ? undefined : FadeInUp.delay(60).duration(240)}
            style={styles.card}>
            <Text style={styles.cardSectionTitle}>Shop Branding & Logo</Text>
            <Text style={styles.cardSectionSub}>
              This logo or storefront photo appears on your customer-facing QR offer page.
            </Text>

            <MediaUploader
              value={logoUrl}
              onChange={(url) => setLogoUrl(url)}
              label="Store Logo / Front Photo"
              helperText="Upload a square logo or shop banner photo (PNG, JPG)"
            />
          </Animated.View>

          {/* ── 2. Business Information Card ── */}
          <Animated.View
            entering={reduceMotion ? undefined : FadeInUp.delay(100).duration(240)}
            style={styles.card}>
            <Text style={styles.cardSectionTitle}>Business Details</Text>

            <FormField
              label="Business / Shop Name *"
              value={businessName}
              onChangeText={(text) => {
                setBusinessName(text);
                setErrorMessage('');
              }}
              placeholder="e.g. Royal Cafe & Restro, Sharma Sweets"
            />

            <View style={styles.inputGroup}>
              <Text style={styles.groupLabel}>Business Category</Text>
              <View style={styles.categoryWrap}>
                {CATEGORIES.map((cat) => {
                  const isSelected = category.toLowerCase() === cat.toLowerCase();
                  return (
                    <Pressable
                      key={cat}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      onPress={() => setCategory(cat)}
                      style={({ pressed }) => [
                        styles.catChip,
                        isSelected && styles.catChipActive,
                        pressed && styles.pressed,
                      ]}>
                      <Text
                        style={[
                          styles.catChipText,
                          isSelected && styles.catChipTextActive,
                        ]}>
                        {cat}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <FormField
              label="Shop Address / Location"
              value={location}
              onChangeText={setLocation}
              placeholder="e.g. Shop 14, Main Market, MG Road, Pune"
              helper="Customers can easily locate your store"
            />

            <FormField
              label="About Store / Short Description"
              value={description}
              onChangeText={setDescription}
              placeholder="e.g. Fresh authentic coffee, pastries and daily lunch specials"
              helper="Short tagline shown under your store name"
            />
          </Animated.View>

          {/* ── 3. Contact & Social Information Card ── */}
          <Animated.View
            entering={reduceMotion ? undefined : FadeInUp.delay(140).duration(240)}
            style={styles.card}>
            <Text style={styles.cardSectionTitle}>Contact & Online Presence</Text>

            <FormField
              label="Owner / Contact Person Name"
              value={ownerName}
              onChangeText={setOwnerName}
              placeholder="e.g. Suresh Kumar"
            />

            <FormField
              label="Contact Phone / WhatsApp"
              value={phone}
              onChangeText={setPhone}
              placeholder="+91 98765 43210"
              inputProps={{ keyboardType: 'phone-pad' }}
            />

            <View style={styles.readOnlyBox}>
              <Text style={styles.readOnlyLabel}>Account Login Email</Text>
              <Text style={styles.readOnlyValue}>{email || 'Not available'}</Text>
              <Text style={styles.readOnlySub}>Email is tied to your login security</Text>
            </View>

            <FormField
              label="Website or Social Page Link"
              value={website}
              onChangeText={setWebsite}
              placeholder="https://instagram.com/yourshop or yoursite.com"
              inputProps={{ autoCapitalize: 'none' }}
            />
          </Animated.View>

          {errorMessage ? (
            <Text style={styles.errorText}>{errorMessage}</Text>
          ) : null}

          {/* ── Save Action ── */}
          <AppButton
            label={isSaving ? 'Saving Changes...' : 'Save Business Profile'}
            trailing="✓"
            onPress={handleSave}
            disabled={isSaving}
            containerStyle={styles.saveBtn}
          />
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    padding: 16,
    gap: 14,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 12,
  },
  loadingText: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 21,
  },
  loadErrorTitle: { color: '#162D4A', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 17, textAlign: 'center' },
  retryBtn: { minWidth: 150, marginTop: 4 },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  statusPillText: {
    color: '#065F46',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 12,
    fontWeight: '700',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DDE7ED',
    padding: 16,
    gap: 14,
  },
  cardSectionTitle: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 15,
    fontWeight: '700',
  },
  cardSectionSub: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 12,
    lineHeight: 16,
    marginTop: -8,
  },
  inputGroup: {
    gap: 7,
  },
  groupLabel: {
    color: '#404944',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 13,
    fontWeight: '600',
    paddingLeft: 4,
  },
  categoryWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  catChip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  catChipActive: {
    backgroundColor: '#162D4A',
    borderColor: '#162D4A',
  },
  catChipText: {
    color: '#475569',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 12,
  },
  catChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  readOnlyBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    gap: 3,
  },
  readOnlyLabel: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 11,
  },
  readOnlyValue: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 14,
  },
  readOnlySub: {
    color: '#94A3B8',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 10.5,
  },
  errorText: {
    color: '#BA1A1A',
    backgroundColor: '#FFDAD6',
    borderRadius: 8,
    padding: 12,
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 12,
  },
  saveBtn: {
    marginTop: 6,
    minHeight: 48,
  },
  pressed: {
    opacity: 0.75,
  },
});
