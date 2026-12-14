import { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { QrColors } from '@/shared/constants/theme';

export type CountryCodeOption = {
  iso: string;
  name: string;
  dialCode: string;
  flag: string;
};

export const COUNTRY_CODES: CountryCodeOption[] = [
  { iso: 'IN', name: 'India', dialCode: '+91', flag: '🇮🇳' },
  { iso: 'US', name: 'United States', dialCode: '+1', flag: '🇺🇸' },
  { iso: 'GB', name: 'United Kingdom', dialCode: '+44', flag: '🇬🇧' },
  { iso: 'AE', name: 'United Arab Emirates', dialCode: '+971', flag: '🇦🇪' },
  { iso: 'SG', name: 'Singapore', dialCode: '+65', flag: '🇸🇬' },
  { iso: 'AU', name: 'Australia', dialCode: '+61', flag: '🇦🇺' },
  { iso: 'CA', name: 'Canada', dialCode: '+1', flag: '🇨🇦' },
  { iso: 'SA', name: 'Saudi Arabia', dialCode: '+966', flag: '🇸🇦' },
  { iso: 'QA', name: 'Qatar', dialCode: '+974', flag: '🇶🇦' },
  { iso: 'KW', name: 'Kuwait', dialCode: '+965', flag: '🇰🇼' },
  { iso: 'OM', name: 'Oman', dialCode: '+968', flag: '🇴🇲' },
  { iso: 'MY', name: 'Malaysia', dialCode: '+60', flag: '🇲🇾' },
  { iso: 'ID', name: 'Indonesia', dialCode: '+62', flag: '🇮🇩' },
  { iso: 'DE', name: 'Germany', dialCode: '+49', flag: '🇩🇪' },
  { iso: 'FR', name: 'France', dialCode: '+33', flag: '🇫🇷' },
  { iso: 'JP', name: 'Japan', dialCode: '+81', flag: '🇯🇵' },
  { iso: 'BD', name: 'Bangladesh', dialCode: '+880', flag: '🇧🇩' },
  { iso: 'NP', name: 'Nepal', dialCode: '+977', flag: '🇳🇵' },
  { iso: 'LK', name: 'Sri Lanka', dialCode: '+94', flag: '🇱🇰' },
  { iso: 'ZA', name: 'South Africa', dialCode: '+27', flag: '🇿🇦' },
];

export const DEFAULT_COUNTRY = COUNTRY_CODES[0];

export function combinePhoneWithCountryCode(dialCode: string, rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('+')) return trimmed;
  const digits = trimmed.replace(/\D/g, '').replace(/^0+/, '');
  if (!digits) return '';
  return `${dialCode} ${digits}`;
}

type ModalProps = {
  visible: boolean;
  selected: CountryCodeOption;
  onSelect: (country: CountryCodeOption) => void;
  onClose: () => void;
};

export function CountryCodeModal({ visible, selected, onSelect, onClose }: ModalProps) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return COUNTRY_CODES;
    return COUNTRY_CODES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.dialCode.includes(q) ||
        c.iso.toLowerCase().includes(q),
    );
  }, [search]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Country Code</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close country picker"
              onPress={onClose}
              style={styles.closeBtn}
            >
              <Text style={styles.closeText}>✕</Text>
            </Pressable>
          </View>

          <TextInput
            accessibilityLabel="Search country or dial code"
            autoCapitalize="none"
            autoCorrect={false}
            onChangeText={setSearch}
            placeholder="Search country or +91"
            placeholderTextColor="#707974"
            style={styles.searchInput}
            value={search}
          />

          <FlatList
            data={filtered}
            keyExtractor={(item) => `${item.iso}-${item.dialCode}`}
            keyboardShouldPersistTaps="handled"
            style={styles.list}
            renderItem={({ item }) => {
              const isSelected =
                item.iso === selected.iso && item.dialCode === selected.dialCode;
              return (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    onSelect(item);
                    setSearch('');
                    onClose();
                  }}
                  style={[styles.countryRow, isSelected && styles.countryRowActive]}
                >
                  <Text style={styles.flagText}>{item.flag}</Text>
                  <Text style={styles.countryName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={[styles.dialCodeText, isSelected && styles.dialCodeActive]}>
                    {item.dialCode}
                  </Text>
                </Pressable>
              );
            }}
          />
        </View>
      </View>
    </Modal>
  );
}

type CountryPhoneInputProps = {
  label: string;
  country: CountryCodeOption;
  onSelectCountry: (country: CountryCodeOption) => void;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  helper?: string;
};

export function CountryPhoneInput({
  label,
  country,
  onSelectCountry,
  value,
  onChangeText,
  placeholder = '98765 43210',
  helper,
}: CountryPhoneInputProps) {
  const [pickerVisible, setPickerVisible] = useState(false);

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.phoneRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Select country code, current ${country.name} ${country.dialCode}`}
          onPress={() => setPickerVisible(true)}
          style={styles.countryButton}
        >
          <Text style={styles.flagText}>{country.flag}</Text>
          <Text style={styles.selectedDialText}>{country.dialCode}</Text>
          <Text style={styles.chevron}>▾</Text>
        </Pressable>

        <View style={styles.divider} />

        <TextInput
          accessibilityLabel={label}
          autoCorrect={false}
          keyboardType="phone-pad"
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#707974"
          style={styles.phoneInput}
          value={value}
        />
      </View>
      {helper ? <Text style={styles.helper}>{helper}</Text> : null}

      <CountryCodeModal
        visible={pickerVisible}
        selected={country}
        onSelect={onSelectCountry}
        onClose={() => setPickerVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 7 },
  label: {
    color: '#404944',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 13,
    fontWeight: '600',
    paddingLeft: 4,
  },
  phoneRow: {
    minHeight: 52,
    backgroundColor: QrColors.input,
    borderColor: QrColors.line,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  countryButton: {
    minHeight: 52,
    minWidth: 88,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  flagText: {
    fontSize: 18,
  },
  selectedDialText: {
    color: QrColors.ink,
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 14,
    fontWeight: '600',
  },
  chevron: {
    color: '#64748B',
    fontSize: 12,
  },
  divider: {
    width: 1,
    height: 26,
    backgroundColor: QrColors.line,
  },
  phoneInput: {
    flex: 1,
    minHeight: 52,
    color: QrColors.ink,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 15,
    paddingHorizontal: 14,
  },
  helper: {
    color: QrColors.muted,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 12,
    lineHeight: 18,
    paddingLeft: 4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '75%',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    color: QrColors.ink,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 17,
    fontWeight: '700',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    color: '#475569',
    fontSize: 14,
    fontWeight: '700',
  },
  searchInput: {
    minHeight: 46,
    backgroundColor: QrColors.input,
    borderColor: QrColors.line,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    color: QrColors.ink,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
  },
  list: {
    maxHeight: 340,
  },
  countryRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderRadius: 12,
    gap: 10,
  },
  countryRowActive: {
    backgroundColor: '#ECFDF5',
  },
  countryName: {
    flex: 1,
    color: QrColors.ink,
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 14,
  },
  dialCodeText: {
    color: '#475569',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 14,
  },
  dialCodeActive: {
    color: '#006C49',
    fontWeight: '700',
  },
});
