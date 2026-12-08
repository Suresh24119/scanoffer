import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { useDashboard } from '@/features/home/hooks/useDashboard';
import { PreferencesCard } from '@/features/profile/components/PreferencesCard';
import { ProfileMenuRow, ProfileMenuSection } from '@/features/profile/components/ProfileMenuSection';
import { ProfileSummaryCard } from '@/features/profile/components/ProfileSummaryCard';
import {
  confirmAccountDeletion,
  createMerchantBusiness,
  createSupportTicket,
  getMerchantProfile,
  getSecurityPinStatus,
  listMerchantBusinesses,
  requestAccountDeletion,
  setSecurityPin,
  switchMerchantBusiness,
  updateAppPreferences,
  updateMerchantProfile,
  verifySecurityPin,
} from '@/features/profile/services/profileApi';
import { getSubscriptionUsage } from '@/features/plans/services/subscriptionApi';
import { clearSessionToken, readSessionToken } from '@/services/auth/session';
import { checkForOtaUpdate } from '@/services/updates/otaUpdate';
import { AppButton } from '@/shared/components/app-button';
import { MerchantBottomBar } from '@/shared/components/merchant-bottom-bar';
import { MerchantHeader } from '@/shared/components/merchant-header';
import { QrColors } from '@/shared/constants/theme';
import { router } from '@/shared/utils/navigation';
import { extractErrorMessage } from '@/shared/utils/normalize';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [hasToken, setHasToken] = useState<boolean | null>(null);
  const [lang, setLang] = useState<'English' | 'Hindi'>('English');
  const [languageSaving, setLanguageSaving] = useState(false);

  const [activeModal, setActiveModal] = useState<'edit_profile' | 'shops' | 'usage' | 'pin' | 'support' | 'delete' | null>(null);
  const [editName, setEditName] = useState('');
  const [newShopName, setNewShopName] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [supportSubject, setSupportSubject] = useState('');
  const [supportMessage, setSupportMessage] = useState('');
  const [deleteReason, setDeleteReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const profileQuery = useQuery({
    queryKey: ['merchant-profile'],
    queryFn: getMerchantProfile,
    enabled: hasToken === true,
  });

  useEffect(() => {
    const savedLanguage = profileQuery.data?.data?.preferences?.language;
    if (savedLanguage) setLang(savedLanguage === 'hi' ? 'Hindi' : 'English');
  }, [profileQuery.data]);

  const businessesQuery = useQuery({
    queryKey: ['merchant-businesses'],
    queryFn: listMerchantBusinesses,
    enabled: hasToken === true && activeModal === 'shops',
  });

  const usageQuery = useQuery({
    queryKey: ['subscription-usage'],
    queryFn: getSubscriptionUsage,
    enabled: hasToken === true && activeModal === 'usage',
  });

  const pinStatusQuery = useQuery({
    queryKey: ['security-pin-status'],
    queryFn: getSecurityPinStatus,
    enabled: hasToken === true && activeModal === 'pin',
  });

  useEffect(() => {
    readSessionToken().then((token) => {
      if (!token) {
        router.replace('/login');
      } else {
        setHasToken(true);
      }
    });
  }, []);

  const { data, isLoading: loading } = useDashboard({ enabled: hasToken === true });

  const performLogout = async () => {
    await clearSessionToken();
    router.replace('/login');
  };

  const handleLogout = async () => {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm('Log out of your ScanOffer merchant account?')) {
        await performLogout();
      }
      return;
    }

    Alert.alert('Sign Out', 'Are you sure you want to log out of your ScanOffer merchant account?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: performLogout,
      },
    ]);
  };

  const businessName = data?.business?.name || 'ScanOffer Merchant';
  const category = data?.business?.category || 'Retail Shop';
  const email = data?.user?.email || 'merchant@scanoffer.app';
  const phone = data?.user?.phone || '+91 98765 43210';
  const planLabel = (data?.plan || 'free').replace(/^[a-z]/, (c) => c.toUpperCase());
  const activeQrCount = data?.metrics?.activeQrCodes ?? 0;
  const totalScans = data?.metrics?.totalScans ?? 0;
  const activeShops = data?.metrics?.activeShops ?? 1;

  return (
    <View style={styles.page}>
      <View style={[styles.headerContainer, { paddingTop: Math.max(insets.top, 14) }]}>
        <MerchantHeader title="Profile" />
      </View>

      {loading && !data ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={QrColors.green} />
          <Text style={styles.loadingText}>Loading profile...</Text>
        </View>
      ) : (
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={[styles.content, { paddingBottom: 110 + insets.bottom }]}>
          <ProfileSummaryCard
            businessName={businessName}
            email={email}
            category={category}
            planLabel={planLabel}
            activeQrCount={activeQrCount}
            totalScans={totalScans}
            activeShops={activeShops}
          />

          <ProfileMenuSection title="BUSINESS & BILLING">
            <ProfileMenuRow
              title="Edit Profile"
              subtitle={profileQuery.data?.data?.full_name || 'Update your name and personal details'}
              iosIcon="person.crop.circle"
              androidIcon="person"
              iconBg="#ECFCCB"
              iconColor="#365314"
              onPress={() => {
                setEditName(profileQuery.data?.data?.full_name || '');
                setActiveModal('edit_profile');
              }}
            />
            <ProfileMenuRow
              showDivider
              title="Manage Shops & Branches"
              subtitle={`${activeShops} active business â€¢ Switch or add shop`}
              iosIcon="building.2.fill"
              androidIcon="storefront"
              iconBg="#E0E7FF"
              iconColor="#3730A3"
              onPress={() => setActiveModal('shops')}
            />
            <ProfileMenuRow
              showDivider
              title="Storage & Usage"
              subtitle="QR slots, shops & media storage limits"
              iosIcon="internaldrive"
              androidIcon="storage"
              iconBg="#F1F5F9"
              iconColor="#334155"
              onPress={() => setActiveModal('usage')}
            />
            <ProfileMenuRow
              showDivider
              title="Subscription & Plans"
              subtitle="Upgrade for custom branding & unlimited scans"
              iosIcon="rosette"
              androidIcon="workspace_premium"
              iconBg="#D1FAE5"
              iconColor="#00714D"
              onPress={() => router.push('/plans')}
            />
            <ProfileMenuRow
              showDivider
              title="Manage Subscription & Billing"
              subtitle="QR usage, invoices, restore & renewal settings"
              iosIcon="creditcard.fill"
              androidIcon="credit_card"
              iconBg="#FEF3C7"
              iconColor="#D97706"
              onPress={() => router.push('/manage-subscription')}
            />
            <ProfileMenuRow
              showDivider
              title="Business Information"
              subtitle={`${businessName} â€¢ ${category} â€¢ ${phone}`}
              iosIcon="building.2"
              androidIcon="store"
              iconBg="#EFF6FF"
              iconColor="#1D4ED8"
              onPress={() => router.push('/business-profile')}
            />
          </ProfileMenuSection>

          <PreferencesCard
            language={lang}
            languageDisabled={languageSaving}
            onChangeLanguage={(next) => {
              if (languageSaving || next === lang) return;
              const previousLanguage = lang;
              setLang(next);
              setLanguageSaving(true);
              void updateAppPreferences({ language: next === 'Hindi' ? 'hi' : 'en' })
                .then(() => {
                  void queryClient.invalidateQueries({ queryKey: ['merchant-profile'] });
                })
                .catch((err) => {
                  setLang(previousLanguage);
                  Toast.show({
                    type: 'error',
                    text1: 'Language Not Saved',
                    text2: extractErrorMessage(err, 'Please check your connection and retry.'),
                  });
                })
                .finally(() => setLanguageSaving(false));
            }}
          />

          <ProfileMenuSection title="MERCHANT TOOLS">
            <ProfileMenuRow
              title="Offers & Coupons"
              subtitle="Create discounts, promo codes & redeem coupons"
              iosIcon="tag.fill"
              androidIcon="sell"
              iconBg="#FFF4EB"
              iconColor="#E87722"
              onPress={() => router.push('/offers')}
            />
            <ProfileMenuRow
              showDivider
              title="Product Catalogue"
              subtitle="Manage store items, prices & stock"
              iosIcon="bag.fill"
              androidIcon="inventory_2"
              iconBg="#EFF6FF"
              iconColor="#1D4ED8"
              onPress={() => router.push('/products')}
            />
            <ProfileMenuRow
              showDivider
              title="Loyalty & Rewards"
              subtitle="Customer stamp cards & repeat rewards"
              iosIcon="gift.fill"
              androidIcon="card_giftcard"
              iconBg="#FEF3C7"
              iconColor="#D97706"
              onPress={() => router.push('/loyalty')}
            />
            <ProfileMenuRow
              title="Customer CRM & Follow-ups"
              subtitle="Manage customer profiles, groups, notes & reminders"
              iosIcon="person.text.rectangle"
              androidIcon="contacts"
              iconBg="#ECFCCB"
              iconColor="#365314"
              onPress={() => router.push('/CustomersCRM' as any)}
            />
            <ProfileMenuRow
              showDivider
              title="Customer enquiries"
              subtitle="Read and reply to questions from your public catalogue"
              iosIcon="person.2.fill"
              androidIcon="group"
              iconBg="#ECFCCB"
              iconColor="#365314"
              onPress={() => router.push('/customers')}
            />
            <ProfileMenuRow
              title="Explore public offers"
              subtitle="Browse active offers from local businesses"
              iosIcon="sparkles"
              androidIcon="explore"
              iconBg="#EFF6FF"
              iconColor="#1D4ED8"
              onPress={() => router.push('/explore')}
            />
            <ProfileMenuRow
              showDivider
              title="Notifications"
              subtitle="Scan alerts & Expo push notification history"
              iosIcon="bell.fill"
              androidIcon="notifications"
              iconBg="#F3E8FF"
              iconColor="#7C3AED"
              onPress={() => router.push('/notifications')}
            />
          </ProfileMenuSection>

          <ProfileMenuSection title="SECURITY & SUPPORT">
            <ProfileMenuRow
              title="Security PIN (MPIN)"
              subtitle={profileQuery.data?.data?.security_pin_enabled ? '4-digit PIN enabled' : 'Set a 4-digit security PIN'}
              iosIcon="lock.shield.fill"
              androidIcon="security"
              iconBg="#FEF3C7"
              iconColor="#B45309"
              onPress={() => {
                setPinInput('');
                setActiveModal('pin');
              }}
            />
            <ProfileMenuRow
              showDivider
              title="Check for App Updates (OTA)"
              subtitle="Download latest features without reinstalling"
              iosIcon="arrow.triangle.2.circlepath"
              androidIcon="system_update"
              iconBg="#ECFDF5"
              iconColor="#047857"
              onPress={() => void checkForOtaUpdate({ silent: false })}
            />
            <ProfileMenuRow
              showDivider
              title="Help & Support"
              subtitle="saraswatibalniketan96@gmail.com â€¢ +91 7014148326"
              iosIcon="questionmark.circle"
              androidIcon="help"
              iconBg="#F1F5F9"
              iconColor="#475569"
              onPress={() => setActiveModal('support')}
            />
            <ProfileMenuRow
              showDivider
              title="Privacy Policy & Terms"
              subtitle="View data safety, privacy policy & account deletion info"
              iosIcon="doc.text"
              androidIcon="policy"
              iconBg="#ECFCCB"
              iconColor="#365314"
              onPress={() => {
                const apiBase = String(process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000/api').replace(/\/api(\/v1)?\/?$/, '');
                void Linking.openURL(`${apiBase}/privacy-policy`);
              }}
            />
            <ProfileMenuRow
              showDivider
              title="Delete Account"
              subtitle="Verified account deletion & data removal"
              iosIcon="trash.fill"
              androidIcon="delete_forever"
              iconBg="#FEE2E2"
              iconColor="#DC2626"
              onPress={() => setActiveModal('delete')}
            />
          </ProfileMenuSection>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Log out"
            onPress={handleLogout}
            style={({ pressed }) => [styles.logoutBtn, pressed && styles.pressed]}>
            <SymbolView
              name={({ ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' } as any)}
              size={18}
              tintColor="#DC2626"
            />
            <Text style={styles.logoutText}>Log Out</Text>
          </Pressable>

          <Text style={styles.versionText}>ScanOffer Business â€¢ v2.4.0</Text>
        </ScrollView>
      )}

      <MerchantBottomBar activeTab="profile" />

      <Modal transparent visible={activeModal !== null} animationType="slide" onRequestClose={() => setActiveModal(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            {activeModal === 'edit_profile' ? (
              <>
                <Text style={styles.modalTitle}>Edit Profile</Text>
                <TextInput value={editName} onChangeText={setEditName} placeholder="Full Name" style={styles.input} />
                <Text style={styles.modalSub}>Email: {email} Â· Mobile: {phone}</Text>
                <AppButton
                  disabled={submitting}
                  label={submitting ? 'Savingâ€¦' : 'Save Changes'}
                  onPress={async () => {
                    if (!editName.trim()) return;
                    setSubmitting(true);
                    try {
                      await updateMerchantProfile({ full_name: editName.trim() });
                      void queryClient.invalidateQueries({ queryKey: ['merchant-profile'] });
                      Toast.show({ type: 'success', text1: 'Profile Updated' });
                      setActiveModal(null);
                    } catch {
                      Toast.show({ type: 'error', text1: 'Update Failed' });
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                />
              </>
            ) : activeModal === 'shops' ? (
              <>
                <Text style={styles.modalTitle}>Manage Businesses</Text>
                {businessesQuery.isLoading ? <ActivityIndicator color="#111827" /> : (
                  <>
                    <Text style={styles.modalSub}>
                      {businessesQuery.data?.data?.shops_used ?? 1} / {businessesQuery.data?.data?.shop_limit ?? 1} Shops Used
                    </Text>
                    <ScrollView style={{ maxHeight: 220 }} contentContainerStyle={{ gap: 8 }}>
                      {(businessesQuery.data?.data?.businesses || []).map((b) => (
                        <Pressable
                          key={b.id}
                          onPress={async () => {
                            await switchMerchantBusiness(b.id);
                            void queryClient.invalidateQueries();
                            Toast.show({ type: 'success', text1: 'Switched Business', text2: b.name });
                            setActiveModal(null);
                          }}
                          style={[styles.branchCard, b.isSelected && styles.branchCardActive]}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.branchTitle}>{b.name}</Text>
                            <Text style={styles.modalSub}>{b.category} Â· {b.qrCount} QRs</Text>
                          </View>
                          <Text style={styles.branchTag}>{b.isSelected ? 'Selected' : 'Switch'}</Text>
                        </Pressable>
                      ))}
                    </ScrollView>
                    <TextInput value={newShopName} onChangeText={setNewShopName} placeholder="New Shop / Branch Name" style={styles.input} />
                    <AppButton
                      disabled={submitting}
                      label={submitting ? 'Addingâ€¦' : 'Add New Business'}
                      onPress={async () => {
                        if (!newShopName.trim()) return;
                        setSubmitting(true);
                        try {
                          await createMerchantBusiness({ name: newShopName.trim() });
                          setNewShopName('');
                          void queryClient.invalidateQueries({ queryKey: ['merchant-businesses'] });
                          Toast.show({ type: 'success', text1: 'Business Added' });
                        } catch (err: any) {
                          Toast.show({ type: 'error', text1: 'Limit Reached', text2: err?.response?.data?.error || 'Could not add business.' });
                        } finally {
                          setSubmitting(false);
                        }
                      }}
                    />
                  </>
                )}
              </>
            ) : activeModal === 'usage' ? (
              <>
                <Text style={styles.modalTitle}>Storage & Usage</Text>
                {usageQuery.isLoading ? <ActivityIndicator color="#111827" /> : (
                  <View style={{ gap: 8 }}>
                    <Text style={styles.modalSub}>Plan: {(usageQuery.data?.data?.plan_name || planLabel)}</Text>
                    <Text style={styles.branchTitle}>QR Codes: {usageQuery.data?.data?.qr_codes_used ?? activeQrCount} / {usageQuery.data?.data?.qr_limit ?? 1}</Text>
                    <Text style={styles.branchTitle}>Remaining QR Slots: {usageQuery.data?.data?.qr_remaining ?? 0}</Text>
                    <AppButton label="Upgrade Plan" onPress={() => { setActiveModal(null); router.push('/plans'); }} />
                  </View>
                )}
              </>
            ) : activeModal === 'pin' ? (
              <>
                <Text style={styles.modalTitle}>
                  {pinStatusQuery.data?.data?.pin_exists ? 'Verify or Update Security PIN' : 'Set 4-Digit Security PIN'}
                </Text>
                <TextInput
                  value={pinInput}
                  onChangeText={setPinInput}
                  keyboardType="numeric"
                  maxLength={4}
                  secureTextEntry
                  placeholder="Enter 4-digit PIN"
                  style={styles.input}
                />
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  {pinStatusQuery.data?.data?.pin_exists ? (
                    <AppButton
                      disabled={submitting}
                      label="Verify PIN"
                      variant="secondary"
                      containerStyle={{ flex: 1 }}
                      onPress={async () => {
                        setSubmitting(true);
                        try {
                          await verifySecurityPin(pinInput);
                          Toast.show({ type: 'success', text1: 'PIN Verified' });
                          setActiveModal(null);
                        } catch {
                          Toast.show({ type: 'error', text1: 'Incorrect PIN' });
                        } finally {
                          setSubmitting(false);
                        }
                      }}
                    />
                  ) : null}
                  <AppButton
                    disabled={submitting}
                    label={pinStatusQuery.data?.data?.pin_exists ? 'Update PIN' : 'Set PIN'}
                    containerStyle={{ flex: 1 }}
                    onPress={async () => {
                      setSubmitting(true);
                      try {
                        await setSecurityPin(pinInput);
                        void queryClient.invalidateQueries({ queryKey: ['merchant-profile'] });
                        Toast.show({ type: 'success', text1: 'Security PIN Saved' });
                        setActiveModal(null);
                      } catch {
                        Toast.show({ type: 'error', text1: 'Enter a valid 4-digit PIN' });
                      } finally {
                        setSubmitting(false);
                      }
                    }}
                  />
                </View>
              </>
            ) : activeModal === 'support' ? (
              <>
                <Text style={styles.modalTitle}>Help & Support</Text>
                <TextInput value={supportSubject} onChangeText={setSupportSubject} placeholder="Subject" style={styles.input} />
                <TextInput value={supportMessage} onChangeText={setSupportMessage} placeholder="Describe your issueâ€¦" multiline style={[styles.input, { minHeight: 90, textAlignVertical: 'top' }]} />
                <AppButton
                  disabled={submitting}
                  label={submitting ? 'Submittingâ€¦' : 'Submit Support Ticket'}
                  onPress={async () => {
                    if (!supportSubject.trim() || !supportMessage.trim()) return;
                    setSubmitting(true);
                    try {
                      await createSupportTicket(supportSubject.trim(), supportMessage.trim());
                      setSupportSubject('');
                      setSupportMessage('');
                      Toast.show({ type: 'success', text1: 'Ticket Submitted' });
                      setActiveModal(null);
                    } catch {
                      Toast.show({ type: 'error', text1: 'Could not submit ticket' });
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                />
              </>
            ) : activeModal === 'delete' ? (
              <>
                <Text style={[styles.modalTitle, { color: '#DC2626' }]}>Delete Account?</Text>
                <Text style={styles.modalSub}>
                  Deleting your account revokes all sessions and push tokens. Existing printed QR codes and historical files may become unavailable.
                </Text>
                <TextInput value={deleteReason} onChangeText={setDeleteReason} placeholder="Optional reason" style={styles.input} />
                <AppButton
                  disabled={submitting}
                  label={submitting ? 'Processingâ€¦' : 'Confirm Account Deletion'}
                  onPress={async () => {
                    setSubmitting(true);
                    try {
                      await requestAccountDeletion(deleteReason);
                      await confirmAccountDeletion();
                      await performLogout();
                    } catch {
                      Toast.show({ type: 'error', text1: 'Deletion Failed' });
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                />
              </>
            ) : null}
            <Pressable onPress={() => setActiveModal(null)} style={styles.cancelLink}><Text style={styles.cancelText}>Close</Text></Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: QrColors.page },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { color: QrColors.muted, fontFamily: 'PlusJakartaSans_500Medium', fontSize: 14 },
  headerContainer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EAF0F7',
  },
  content: {
    padding: 20,
    gap: 18,
  },
  logoutBtn: {
    backgroundColor: '#FEE2E2',
    minHeight: 52,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 6,
  },
  logoutText: {
    color: '#DC2626',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 15,
    fontWeight: '700',
  },
  versionText: {
    color: '#94A3B8',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
  },
  pressed: { opacity: 0.78 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 12 },
  modalHandle: { width: 42, height: 4, borderRadius: 99, backgroundColor: '#CBD5E1', alignSelf: 'center' },
  modalTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 18 },
  modalSub: { color: '#475569', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12 },
  input: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: '#D1D5DB', paddingHorizontal: 14, paddingVertical: 10, fontFamily: 'PlusJakartaSans_500Medium', fontSize: 14 },
  branchCard: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#F8FAFC' },
  branchCardActive: { borderColor: '#65A30D', backgroundColor: '#F7FEE7' },
  branchTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  branchTag: { color: '#365314', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  cancelLink: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: '#475569', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
});
