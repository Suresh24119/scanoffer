import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { DS } from '@/shared/constants/theme';

type Props = {
  name: string;
  email: string;
  phone: string;
  business: string;
  category: string;
  location: string;
  onEditStep1: () => void;
  onEditStep2: () => void;
};

export function SignupReviewCard({
  name,
  email,
  phone,
  business,
  category,
  location,
  onEditStep1,
  onEditStep2,
}: Props) {
  return (
    <View style={styles.container}>
      {/* ── Section 1: Personal Details Review ── */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <View style={styles.iconBox}>
              <SymbolView
                name={({ ios: 'person.fill', android: 'person', web: 'person' } as any)}
                size={16}
                tintColor={DS.navy}
              />
            </View>
            <View>
              <Text style={styles.cardTitle}>Account Details</Text>
              <Text style={styles.cardSubtitle}>Step 1 info</Text>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit personal details"
            hitSlop={8}
            onPress={onEditStep1}
            style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}>
            <Text style={styles.editText}>Edit</Text>
          </Pressable>
        </View>

        <View style={styles.divider} />

        <View style={styles.infoList}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Full name</Text>
            <Text style={styles.infoValue}>{name || '—'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Business email</Text>
            <Text style={styles.infoValue}>{email || '—'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Mobile phone</Text>
            <Text style={styles.infoValue}>{phone || '—'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Password</Text>
            <Text style={styles.infoValue}>••••••••••••</Text>
          </View>
        </View>
      </View>

      {/* ── Section 2: Store Identity Review ── */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <View style={[styles.iconBox, styles.storeIconBox]}>
              <SymbolView
                name={({ ios: 'storefront.fill', android: 'storefront', web: 'storefront' } as any)}
                size={16}
                tintColor={DS.orange}
              />
            </View>
            <View>
              <Text style={styles.cardTitle}>Store Profile</Text>
              <Text style={styles.cardSubtitle}>Step 2 info</Text>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit store details"
            hitSlop={8}
            onPress={onEditStep2}
            style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}>
            <Text style={styles.editText}>Edit</Text>
          </Pressable>
        </View>

        <View style={styles.divider} />

        <View style={styles.infoList}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Store name</Text>
            <Text style={styles.infoValueHighlight}>{business || '—'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Category</Text>
            <View style={styles.badgePill}>
              <Text style={styles.badgeText}>{category}</Text>
            </View>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Outlet location</Text>
            <Text style={styles.infoValue}>{location || 'Not specified'}</Text>
          </View>
        </View>
      </View>

      {/* ── Section 3: Account Setup Notice ── */}
      <View style={styles.noticeCard}>
        <View style={styles.noticeHeader}>
          <SymbolView
            name={({ ios: 'checkmark.shield.fill', android: 'verified_user', web: 'verified_user' } as any)}
            size={18}
            tintColor="#10B981"
          />
          <Text style={styles.noticeTitle}>Verify your email to continue</Text>
        </View>
        <Text style={styles.noticeBody}>
          Tapping below sends a 6-digit verification code to{' '}
          <Text style={styles.emailHighlight}>{email}</Text>.
          {' '}Your account will be created after you verify it.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DDE7ED',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 8,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 6,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  storeIconBox: {
    backgroundColor: '#FFF4EB',
  },
  cardTitle: {
    color: '#0F172A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 14,
    fontWeight: '700',
  },
  cardSubtitle: {
    color: '#94A3B8',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 11,
  },
  editBtn: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#DDE7ED',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  editText: {
    color: DS.navy,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 11,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: '#EDF2F7',
    marginVertical: 2,
  },
  infoList: {
    gap: 7,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  infoLabel: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 12,
  },
  infoValue: {
    color: '#0F172A',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 12,
    fontWeight: '600',
    maxWidth: '65%',
    textAlign: 'right',
  },
  infoValueHighlight: {
    color: DS.navy,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 13,
    fontWeight: '700',
    maxWidth: '65%',
    textAlign: 'right',
  },
  badgePill: {
    backgroundColor: '#FFF4EB',
    borderWidth: 1,
    borderColor: '#F38C38',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeText: {
    color: '#D16413',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 11,
    fontWeight: '700',
  },
  noticeCard: {
    backgroundColor: '#EAF7EE',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4,
  },
  noticeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  noticeTitle: {
    color: '#065F46',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 12.5,
    fontWeight: '700',
  },
  noticeBody: {
    color: '#047857',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 11.5,
    lineHeight: 16,
  },
  emailHighlight: {
    fontFamily: 'PlusJakartaSans_700Bold',
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  pressed: {
    opacity: 0.75,
  },
});
