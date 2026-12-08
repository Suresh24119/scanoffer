import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { QrColors } from '@/shared/constants/theme';
import { ProfileMenuSection } from './ProfileMenuSection';

type Props = {
  language: 'English' | 'Hindi';
  onChangeLanguage: (lang: 'English' | 'Hindi') => void;
  languageDisabled?: boolean;
};

export function PreferencesCard({
  language,
  onChangeLanguage,
  languageDisabled = false,
}: Props) {
  return (
    <ProfileMenuSection title="PREFERENCES">
      <View style={styles.rowItem}>
        <View style={[styles.iconBox, { backgroundColor: '#FEF3C7' }]}>
          <SymbolView
            name={({ ios: 'bell.fill', android: 'notifications', web: 'notifications' } as any)}
            size={18}
            tintColor="#B45309"
          />
        </View>
        <View style={styles.rowCopy}>
          <Text style={styles.rowTitle}>Push Notifications</Text>
          <Text style={styles.rowSub}>Notifications are not configured in this prototype.</Text>
        </View>
      </View>

      <View style={styles.rowDivider} />

      <View style={styles.rowItem}>
        <View style={[styles.iconBox, { backgroundColor: '#F3E8FF' }]}>
          <SymbolView
            name={({ ios: 'globe', android: 'language', web: 'language' } as any)}
            size={18}
            tintColor="#6B21A8"
          />
        </View>
        <View style={styles.rowCopy}>
          <Text style={styles.rowTitle}>Language Selection</Text>
          <Text style={styles.rowSub}>App interface language</Text>
        </View>
        <View style={styles.langPills}>
          <Pressable
            accessibilityRole="button"
            disabled={languageDisabled}
            accessibilityState={{ selected: language === 'English' }}
            onPress={() => onChangeLanguage('English')}
            style={[styles.langChip, language === 'English' && styles.langChipActive]}>
            <Text style={[styles.langText, language === 'English' && styles.langTextActive]}>English</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={languageDisabled}
            accessibilityState={{ selected: language === 'Hindi' }}
            onPress={() => onChangeLanguage('Hindi')}
            style={[styles.langChip, language === 'Hindi' && styles.langChipActive]}>
            <Text style={[styles.langText, language === 'Hindi' && styles.langTextActive]}>हिंदी</Text>
          </Pressable>
        </View>
      </View>
    </ProfileMenuSection>
  );
}

const styles = StyleSheet.create({
  rowItem: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
  },
  rowDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginLeft: 60,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowCopy: { flex: 1, gap: 2 },
  rowTitle: { color: QrColors.ink, fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  rowSub: { color: '#64748B', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11 },
  langPills: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    padding: 3,
  },
  langChip: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  langChipActive: { backgroundColor: QrColors.green },
  langText: { color: '#64748B', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 11 },
  langTextActive: { color: '#FFFFFF' },
});
