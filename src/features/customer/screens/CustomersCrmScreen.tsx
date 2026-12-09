import { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import {
  addCrmCustomerNote,
  createCrmCustomer,
  createCrmFollowup,
  exportCrmCustomers,
  getCrmCustomerDetails,
  getCrmDashboard,
  listCrmCustomers,
  listCrmFollowups,
  updateCrmFollowupStatus,
} from '@/features/customer/services/customersApi';
import type { CrmCustomer } from '@/types/customers';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { useColorScheme } from '@/shared/hooks/use-color-scheme';
import { CustomerListSkeleton, FollowupListSkeleton } from '@/features/customer/components/CustomerListSkeleton';

const GROUP_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'new', label: 'New' },
  { id: 'regular', label: 'Regular' },
  { id: 'vip', label: 'VIP' },
  { id: 'inactive', label: 'Inactive' },
];

export default function CustomersCrmScreen() {
  const insets = useSafeAreaInsets();
  const darkMode = useColorScheme() === 'dark';
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'customers' | 'followups'>('customers');
  const [group, setGroup] = useState('all');
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [completingFollowupId, setCompletingFollowupId] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [newGroup, setNewGroup] = useState<'new' | 'regular' | 'vip'>('new');

  const [noteInput, setNoteInput] = useState('');
  const [followupTitle, setFollowupTitle] = useState('');

  const dashQuery = useQuery({ queryKey: ['crm', 'dashboard'], queryFn: getCrmDashboard });
  const listQuery = useQuery({
    queryKey: ['crm', 'customers', group, search.trim()],
    queryFn: () => listCrmCustomers({ group, search: search.trim() || undefined }),
  });
  const followupsQuery = useQuery({
    queryKey: ['crm', 'followups'],
    queryFn: listCrmFollowups,
    enabled: tab === 'followups',
  });
  const detailQuery = useQuery({
    queryKey: ['crm', 'customer', selectedId],
    queryFn: () => getCrmCustomerDetails(selectedId!),
    enabled: Boolean(selectedId),
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['crm'] });
  };

  const addMut = useMutation({
    mutationFn: () => createCrmCustomer({ full_name: fullName.trim(), mobile_number: mobile.trim(), email: email.trim() || undefined, customer_group: newGroup }),
    onSuccess: () => {
      setFullName('');
      setMobile('');
      setEmail('');
      setShowAdd(false);
      invalidateAll();
      Toast.show({ type: 'success', text1: 'Customer Added' });
    },
    onError: (err: any) => Toast.show({ type: 'error', text1: 'Error', text2: err?.response?.data?.error || 'Could not add customer.' }),
  });

  const noteMut = useMutation({
    mutationFn: () => addCrmCustomerNote(selectedId!, noteInput.trim()),
    onSuccess: () => {
      setNoteInput('');
      void queryClient.invalidateQueries({ queryKey: ['crm', 'customer', selectedId] });
      Toast.show({ type: 'success', text1: 'Note Saved' });
    },
    onError: () => Toast.show({ type: 'error', text1: 'Could Not Save Note', text2: 'Please try again.' }),
  });

  const followupMut = useMutation({
    mutationFn: () => createCrmFollowup({ customer_id: selectedId!, title: followupTitle.trim() }),
    onSuccess: () => {
      setFollowupTitle('');
      invalidateAll();
      Toast.show({ type: 'success', text1: 'Follow-up Scheduled' });
    },
    onError: () => Toast.show({ type: 'error', text1: 'Could Not Schedule Follow-up', text2: 'Please try again.' }),
  });

  const handleExport = async () => {
    try {
      const res = await exportCrmCustomers();
      await Share.share({ title: res.data.filename, message: res.data.csv });
    } catch {
      Toast.show({ type: 'error', text1: 'Export Failed' });
    }
  };

  const dash = dashQuery.data?.data;
  const customers = listQuery.data?.data?.customers || [];
  const followups = followupsQuery.data?.data || [];
  const detail = detailQuery.data?.data;
  const pageBg = darkMode ? '#0B1220' : '#F7FEE7';

  return (
    <View style={[styles.page, { backgroundColor: pageBg }]}>
      <AppHeader
        title="Customers CRM"
        showBack
        rightAction={
          <Pressable onPress={() => { void handleExport(); }} style={styles.headerChip}>
            <Text style={styles.headerChipText}>Export</Text>
          </Pressable>
        }
      />

      <ScrollView
        refreshControl={<RefreshControl refreshing={dashQuery.isRefetching || listQuery.isRefetching} onRefresh={invalidateAll} tintColor="#111827" />}
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(32, insets.bottom + 24) }]}>
        <View style={styles.heroCard}>
          <Text style={styles.kicker}>CUSTOMER OVERVIEW</Text>
          <View style={styles.statsRow}>
            <View style={styles.statBox}><Text style={styles.statVal}>{dashQuery.data ? dash?.total_customers ?? 0 : '—'}</Text><Text style={styles.statLabel}>Total</Text></View>
            <View style={styles.statBox}><Text style={styles.statVal}>{dashQuery.data ? dash?.active_customers ?? 0 : '—'}</Text><Text style={styles.statLabel}>Active</Text></View>
            <View style={styles.statBox}><Text style={styles.statVal}>{dashQuery.data ? dash?.vip_customers ?? 0 : '—'}</Text><Text style={styles.statLabel}>VIP</Text></View>
            <View style={styles.statBox}><Text style={styles.statVal}>{dashQuery.data ? dash?.repeat_customers ?? 0 : '—'}</Text><Text style={styles.statLabel}>Repeat</Text></View>
          </View>
          <View style={styles.rowGap}>
            <Pressable onPress={() => setShowAdd(true)} style={styles.limeBtn}><Text style={styles.limeBtnText}>+ Add New Customer</Text></Pressable>
            <Pressable onPress={() => setTab(tab === 'customers' ? 'followups' : 'customers')} style={styles.ghostBtn}>
              <Text style={styles.ghostBtnText}>{tab === 'customers' ? `Follow-ups (${dash?.pending_followups ?? 0})` : 'Customer List'}</Text>
            </Pressable>
          </View>
        </View>

        {dashQuery.isError ? (
          <Pressable accessibilityRole="button" onPress={() => { void dashQuery.refetch(); }} style={[styles.card, darkMode && styles.cardDark]}>
            <Text style={styles.muted}>Could not load customer overview. Tap to retry.</Text>
          </Pressable>
        ) : null}

        {tab === 'followups' ? (
          <View style={{ gap: 10 }}>
            {followupsQuery.isLoading ? <FollowupListSkeleton darkMode={darkMode} /> : followupsQuery.isError ? (
              <Pressable accessibilityRole="button" onPress={() => { void followupsQuery.refetch(); }} style={[styles.card, darkMode && styles.cardDark]}><Text style={styles.muted}>Could not load follow-ups. Tap to retry.</Text></Pressable>
            ) : followups.length === 0 ? (
              <View style={[styles.card, darkMode && styles.cardDark]}><Text style={styles.muted}>No follow-up reminders scheduled yet.</Text></View>
            ) : followups.map((f) => (
              <View key={f.id} style={[styles.card, darkMode && styles.cardDark]}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, darkMode && styles.textDark]}>{f.title}</Text>
                    <Text style={styles.muted}>{f.customerName} · {new Date(f.reminderAt).toLocaleString()}</Text>
                  </View>
                  {f.status === 'pending' ? (
                    <Pressable
                      accessibilityRole="button"
                      disabled={completingFollowupId === f.id}
                      onPress={async () => {
                        setCompletingFollowupId(f.id);
                        try {
                          await updateCrmFollowupStatus(f.id, 'completed');
                          invalidateAll();
                          Toast.show({ type: 'success', text1: 'Follow-up Completed' });
                        } catch {
                          Toast.show({ type: 'error', text1: 'Could Not Complete Follow-up', text2: 'Please try again.' });
                        } finally {
                          setCompletingFollowupId(null);
                        }
                      }}
                      style={styles.limeBtn}>
                      <Text style={styles.limeBtnText}>{completingFollowupId === f.id ? 'Saving…' : 'Complete'}</Text>
                    </Pressable>
                  ) : <Text style={styles.badge}>{f.status.toUpperCase()}</Text>}
                </View>
              </View>
            ))}
          </View>
        ) : (
          <>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search name, mobile or code…"
              placeholderTextColor="#64748B"
              style={[styles.input, darkMode && styles.inputDark]}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowGap}>
              {GROUP_FILTERS.map((f) => (
                <Pressable key={f.id} onPress={() => setGroup(f.id)} style={[styles.filterChip, group === f.id && styles.filterChipActive]}>
                  <Text style={[styles.filterText, group === f.id && styles.filterTextActive]}>{f.label}</Text>
                </Pressable>
              ))}
            </ScrollView>

            {listQuery.isLoading ? <CustomerListSkeleton darkMode={darkMode} /> : listQuery.isError ? (
              <Pressable accessibilityRole="button" onPress={() => { void listQuery.refetch(); }} style={[styles.card, darkMode && styles.cardDark]}><Text style={styles.muted}>Could not load customers. Tap to retry.</Text></Pressable>
            ) : customers.length === 0 ? (
              <View style={[styles.card, darkMode && styles.cardDark]}><Text style={styles.muted}>No customers found. Tap "+ Add New Customer" to register one.</Text></View>
            ) : customers.map((c: CrmCustomer) => (
              <Pressable key={c.id} onPress={() => setSelectedId(c.id)} style={[styles.card, darkMode && styles.cardDark]}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, darkMode && styles.textDark]}>{c.fullName}</Text>
                    <Text style={styles.muted}>{c.mobile_number_masked} · {c.customerCode}</Text>
                  </View>
                  <Text style={styles.badge}>{c.customerGroup.toUpperCase()}</Text>
                </View>
                <Text style={styles.muted}>Purchases: {c.totalPurchases} · Lifetime Value: ₹{c.lifetimeOrderValue}</Text>
              </Pressable>
            ))}
          </>
        )}
      </ScrollView>

      <Modal transparent visible={showAdd} animationType="slide" onRequestClose={() => setShowAdd(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, darkMode && styles.cardDark]}>
            <Text style={[styles.cardTitle, darkMode && styles.textDark]}>Add Customer</Text>
            <TextInput value={fullName} onChangeText={setFullName} placeholder="Full Name *" style={styles.input} />
            <TextInput value={mobile} onChangeText={setMobile} keyboardType="phone-pad" placeholder="Mobile Number *" style={styles.input} />
            <TextInput value={email} onChangeText={setEmail} keyboardType="email-address" placeholder="Email (optional)" style={styles.input} />
            <View style={styles.rowGap}>
              {(['new', 'regular', 'vip'] as const).map((g) => (
                <Pressable key={g} onPress={() => setNewGroup(g)} style={[styles.filterChip, newGroup === g && styles.filterChipActive]}>
                  <Text style={[styles.filterText, newGroup === g && styles.filterTextActive]}>{g.toUpperCase()}</Text>
                </Pressable>
              ))}
            </View>
            <AppButton disabled={addMut.isPending} label={addMut.isPending ? 'Saving…' : 'Save Customer'} onPress={() => addMut.mutate()} />
            <Pressable onPress={() => setShowAdd(false)} style={styles.cancelLink}><Text style={styles.muted}>Cancel</Text></Pressable>
          </View>
        </View>
      </Modal>

      <Modal transparent visible={Boolean(selectedId)} animationType="slide" onRequestClose={() => setSelectedId(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, darkMode && styles.cardDark, { maxHeight: '85%' }]}>
            {detailQuery.isLoading ? <ActivityIndicator color="#111827" /> : detailQuery.isError || !detail ? (
              <View style={{ gap: 12, alignItems: 'center' }}>
                <Text style={styles.muted}>Could not load this customer&apos;s details.</Text>
                <AppButton label="Retry" variant="secondary" onPress={() => { void detailQuery.refetch(); }} />
              </View>
            ) : (
              <ScrollView contentContainerStyle={{ gap: 12 }}>
                <Text style={[styles.sectionTitle, darkMode && styles.textDark]}>{detail.fullName}</Text>
                <Text style={styles.muted}>{detail.customerCode} · {detail.mobileE164} · {detail.customerGroup.toUpperCase()}</Text>
                <Text style={styles.muted}>Purchases: {detail.totalPurchases} · Lifetime Value: ₹{detail.lifetimeOrderValue}</Text>

                <Text style={[styles.cardTitle, darkMode && styles.textDark]}>Add Internal Note</Text>
                <TextInput value={noteInput} onChangeText={setNoteInput} placeholder="Customer preference or note…" style={styles.input} />
                <AppButton disabled={noteMut.isPending || !noteInput.trim()} label="Save Note" onPress={() => noteMut.mutate()} />

                {(detail.notes || []).map((n) => (
                  <View key={n.id} style={styles.noteBox}>
                    <Text style={styles.noteText}>{n.note}</Text>
                    <Text style={styles.muted}>{new Date(n.createdAt).toLocaleString()}</Text>
                  </View>
                ))}

                <Text style={[styles.cardTitle, darkMode && styles.textDark]}>Schedule Follow-up</Text>
                <TextInput value={followupTitle} onChangeText={setFollowupTitle} placeholder="Follow-up reminder title…" style={styles.input} />
                <AppButton disabled={followupMut.isPending || !followupTitle.trim()} label="Add Follow-up" variant="secondary" onPress={() => followupMut.mutate()} />
              </ScrollView>
            )}
            <Pressable onPress={() => setSelectedId(null)} style={styles.cancelLink}><Text style={styles.muted}>Close</Text></Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 14, gap: 12, maxWidth: 820, width: '100%', alignSelf: 'center' },
  headerChip: { minHeight: 48, paddingHorizontal: 14, borderRadius: 99, backgroundColor: '#111827', justifyContent: 'center' },
  headerChipText: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  heroCard: { backgroundColor: '#111827', borderRadius: 20, padding: 18, gap: 12 },
  kicker: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10, letterSpacing: 1 },
  statsRow: { flexDirection: 'row', gap: 8 },
  statBox: { flex: 1, backgroundColor: '#1F2937', borderRadius: 12, padding: 10, alignItems: 'center' },
  statVal: { color: '#BEF264', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 18 },
  statLabel: { color: '#D1D5DB', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 11 },
  rowGap: { flexDirection: 'row', gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  limeBtn: { minHeight: 48, paddingHorizontal: 14, borderRadius: 12, backgroundColor: '#BEF264', alignItems: 'center', justifyContent: 'center' },
  limeBtnText: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  ghostBtn: { minHeight: 48, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', alignItems: 'center', justifyContent: 'center' },
  ghostBtnText: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  filterChip: { minHeight: 48, paddingHorizontal: 14, borderRadius: 99, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB', justifyContent: 'center' },
  filterChipActive: { backgroundColor: '#111827', borderColor: '#111827' },
  filterText: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  filterTextActive: { color: '#BEF264' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, gap: 6, borderWidth: 1, borderColor: '#E5E7EB' },
  cardDark: { backgroundColor: '#1F2937', borderColor: '#475569' },
  sectionTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 18 },
  cardTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  muted: { color: '#64748B', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12 },
  textDark: { color: '#F9FAFB' },
  badge: { backgroundColor: '#ECFCCB', color: '#365314', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 10 },
  input: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: '#D1D5DB', backgroundColor: '#FFFFFF', paddingHorizontal: 14, fontFamily: 'PlusJakartaSans_500Medium', fontSize: 14 },
  inputDark: { backgroundColor: '#111827', borderColor: '#475569', color: '#F9FAFB' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 12 },
  noteBox: { backgroundColor: '#F8FAFC', borderRadius: 10, padding: 10, gap: 4 },
  noteText: { color: '#111827', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13 },
  cancelLink: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});
