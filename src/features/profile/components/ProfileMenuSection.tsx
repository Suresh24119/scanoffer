import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { QrColors } from '@/shared/constants/theme';

type SectionProps = {
  title: string;
  children: React.ReactNode;
};

export function ProfileMenuSection({ title, children }: SectionProps) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionHeader}>{title}</Text>
      <View style={styles.cardGroup}>{children}</View>
    </View>
  );
}

type RowProps = {
  title: string;
  subtitle: string;
  iosIcon: string;
  androidIcon: string;
  iconBg: string;
  iconColor: string;
  onPress: () => void;
  showDivider?: boolean;
};

export function ProfileMenuRow({
  title,
  subtitle,
  iosIcon,
  androidIcon,
  iconBg,
  iconColor,
  onPress,
  showDivider = false,
}: RowProps) {
  return (
    <>
      {showDivider ? <View style={styles.rowDivider} /> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        onPress={onPress}
        style={({ pressed }) => [styles.rowItem, pressed && styles.pressed]}>
        <View style={[styles.iconBox, { backgroundColor: iconBg }]}>
          <SymbolView
            name={({ ios: iosIcon, android: androidIcon, web: androidIcon } as any)}
            size={18}
            tintColor={iconColor}
          />
        </View>
        <View style={styles.rowCopy}>
          <Text style={styles.rowTitle}>{title}</Text>
          <Text style={styles.rowSub}>{subtitle}</Text>
        </View>
        <Text style={styles.arrow}>›</Text>
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  sectionHeader: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 11,
    letterSpacing: 0.6,
    paddingLeft: 4,
  },
  cardGroup: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    boxShadow: '0 2px 6px rgba(11, 28, 48, 0.04)',
    overflow: 'hidden',
  },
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
  arrow: { color: '#94A3B8', fontSize: 20 },
  pressed: { opacity: 0.78 },
});
