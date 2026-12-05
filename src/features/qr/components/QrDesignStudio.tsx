import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { QrDesignTemplate } from '@/features/qr/types';

const FG_COLORS = ['#111827', '#059669', '#1D4ED8', '#7C3AED', '#DC2626'];
const BG_COLORS = ['#FFFFFF', '#F7FEE7', '#EFF6FF'];

type Props = {
  templates: QrDesignTemplate[];
  selectedTemplateId: string;
  foregroundColor: string;
  backgroundColor: string;
  frameText: string;
  isPaidPlan: boolean;
  previewTitle: string;
  onSelectTemplate: (tpl: QrDesignTemplate) => void;
  onChangeForeground: (color: string) => void;
  onChangeBackground: (color: string) => void;
  onChangeFrameText: (text: string) => void;
  onUpgradePress: () => void;
};

export function QrDesignStudio({
  templates,
  selectedTemplateId,
  foregroundColor,
  backgroundColor,
  frameText,
  isPaidPlan,
  previewTitle,
  onSelectTemplate,
  onChangeForeground,
  onChangeBackground,
  onChangeFrameText,
  onUpgradePress,
}: Props) {
  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>QR Design Studio</Text>
      <Text style={styles.sectionSubtitle}>
        Preview how your permanent QR frame & colors will look.
      </Text>
      <Text style={styles.previewNote}>
        Design preview only. The published QR destination appears after creation.
      </Text>

      <View style={[styles.previewBox, { backgroundColor }]}>
        <QRCode
          value={`ScanOffer design preview: ${previewTitle.trim() || 'Untitled'}`}
          size={156}
          color={foregroundColor}
          backgroundColor={backgroundColor}
          quietZone={12}
          ecl="M"
        />
        <View style={styles.frameBanner}>
          <Text style={styles.frameBannerText}>
            {frameText.trim() || 'Scan For Offers'}
          </Text>
        </View>
      </View>

      {templates.length > 0 ? (
        <View style={styles.block}>
          <Text style={styles.label}>Style Template</Text>
          <View style={styles.templateRow}>
            {templates.map((tpl) => {
              const active = tpl.id === selectedTemplateId;
              const locked = tpl.isPremium && !isPaidPlan;
              return (
                <Pressable
                  key={tpl.id}
                  accessibilityRole="button"
                  onPress={() => {
                    if (locked) {
                      onUpgradePress();
                      return;
                    }
                    onSelectTemplate(tpl);
                  }}
                  style={[styles.templateChip, active && styles.templateChipActive]}>
                  <Text style={[styles.templateName, active && styles.templateNameActive]}>
                    {tpl.name}
                  </Text>
                  {locked ? <Text style={styles.proTag}>PRO</Text> : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <View style={styles.block}>
        <Text style={styles.label}>Foreground Color</Text>
        <View style={styles.swatchRow}>
          {FG_COLORS.map((hex) => {
            const active = foregroundColor.toLowerCase() === hex.toLowerCase();
            return (
              <Pressable
                key={hex}
                accessibilityRole="button"
                accessibilityLabel={`Foreground color ${hex}`}
                onPress={() => onChangeForeground(hex)}
                style={[
                  styles.swatch,
                  { backgroundColor: hex },
                  active && styles.swatchActive,
                ]}
              />
            );
          })}
        </View>
      </View>

      <View style={styles.block}>
        <Text style={styles.label}>Background Color</Text>
        <View style={styles.swatchRow}>
          {BG_COLORS.map((hex) => {
            const active = backgroundColor.toLowerCase() === hex.toLowerCase();
            return (
              <Pressable
                key={hex}
                accessibilityRole="button"
                accessibilityLabel={`Background color ${hex}`}
                onPress={() => onChangeBackground(hex)}
                style={[
                  styles.swatch,
                  styles.lightSwatch,
                  { backgroundColor: hex },
                  active && styles.swatchActive,
                ]}
              />
            );
          })}
        </View>
      </View>

      <View style={styles.block}>
        <Text style={styles.label}>Frame Call-to-Action Text</Text>
        <TextInput
          value={frameText}
          onChangeText={onChangeFrameText}
          placeholder="Scan For Offers"
          placeholderTextColor="#94A3B8"
          maxLength={40}
          style={styles.input}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    gap: 14,
  },
  sectionTitle: {
    color: '#0F172A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 16,
  },
  sectionSubtitle: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 12,
    marginTop: -8,
  },
  previewNote: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 11,
  },
  previewBox: {
    alignSelf: 'center',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  frameBanner: {
    backgroundColor: '#0B1220',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  frameBannerText: {
    color: '#BEF264',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 12,
  },
  block: {
    gap: 8,
  },
  label: {
    color: '#1E293B',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 13,
  },
  templateRow: {
    flexDirection: 'row',
    gap: 8,
  },
  templateChip: {
    flex: 1,
    minHeight: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  templateChipActive: {
    backgroundColor: '#0B1220',
    borderColor: '#0B1220',
  },
  templateName: {
    color: '#1E293B',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 12,
  },
  templateNameActive: {
    color: '#FFFFFF',
  },
  proTag: {
    backgroundColor: '#BEF264',
    color: '#0B1220',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 9,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  swatchRow: {
    flexDirection: 'row',
    gap: 12,
  },
  swatch: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  lightSwatch: {
    borderColor: '#CBD5E1',
  },
  swatchActive: {
    borderColor: '#10B981',
    transform: [{ scale: 1.08 }],
  },
  input: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 12,
    color: '#0F172A',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 14,
  },
});
