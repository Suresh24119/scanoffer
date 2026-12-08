import { useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeIn, FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';

import { markOnboardingComplete } from '@/services/onboarding';
import { AppButton } from '@/shared/components/app-button';
import { ScanOfferLogo } from '@/shared/components/scanoffer-logo';
import { DS } from '@/shared/constants/theme';
import { router } from '@/shared/utils/navigation';

const SLIDES = [
  {
    eyebrow: 'ONE QR · MANY DESTINATIONS',
    title: 'Create once. Share everywhere.',
    description: 'Make one permanent QR for your shop, offers, menu, website, and more.',
    icon: { ios: 'qrcode', android: 'qr_code_2', web: 'qr_code_2' },
    accent: DS.orangeSoft,
    example: 'Your shop, one simple scan',
  },
  {
    eyebrow: 'YOUR QR STAYS THE SAME',
    title: 'Update it whenever you need.',
    description: 'Change the content behind a dynamic QR without replacing the printed code.',
    icon: { ios: 'arrow.triangle.2.circlepath', android: 'sync', web: 'sync' },
    accent: '#E8F3FF',
    example: 'Offer today · Menu tomorrow',
  },
  {
    eyebrow: 'TOOLS FOR LOCAL BUSINESS',
    title: 'See what brings customers in.',
    description: 'Manage offers, products, enquiries, and scan activity from one workspace.',
    icon: { ios: 'chart.bar.fill', android: 'bar_chart', web: 'bar_chart' },
    accent: '#E9F7EF',
    example: 'QRs · Offers · Customers',
  },
] as const;

export default function OnboardingScreen() {
  const reduceMotion = useReducedMotion();
  const [slideIndex, setSlideIndex] = useState(0);
  const [finishing, setFinishing] = useState(false);
  const finishStarted = useRef(false);
  const slide = SLIDES[slideIndex];
  const isLastSlide = slideIndex === SLIDES.length - 1;

  const finishOnboarding = async () => {
    if (finishStarted.current) return;
    finishStarted.current = true;
    setFinishing(true);
    await markOnboardingComplete();
    router.replace('/login');
  };

  const advance = () => {
    if (isLastSlide) {
      void finishOnboarding();
      return;
    }
    setSlideIndex((current) => Math.min(current + 1, SLIDES.length - 1));
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.page}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <View style={styles.brand}>
            <ScanOfferLogo size={30} />
            <Text style={styles.brandName}>ScanOffer</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Skip introduction"
            disabled={finishing}
            onPress={() => void finishOnboarding()}
            style={({ pressed }) => [styles.skipButton, pressed && styles.pressed]}>
            <Text style={styles.skipText}>Skip</Text>
          </Pressable>
        </View>

        <View accessibilityLabel={`Slide ${slideIndex + 1} of ${SLIDES.length}`} style={styles.progressRow}>
          {SLIDES.map((item, index) => (
            <View
              key={item.eyebrow}
              style={[styles.progressTrack, index <= slideIndex && styles.progressActive]}
            />
          ))}
        </View>

        <Animated.View
          key={slide.eyebrow}
          entering={reduceMotion ? undefined : FadeIn.duration(220)}
          style={styles.slide}>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.illustration}>
            <View style={[styles.orbit, { backgroundColor: slide.accent }]} />
            <View style={styles.illustrationCard}>
              <View style={styles.qrTile}>
                <SymbolView name={slide.icon as any} size={72} tintColor={DS.navy} />
              </View>
              <Text numberOfLines={1} style={styles.exampleText}>{slide.example}</Text>
              <View style={styles.exampleFooter}>
                <View style={styles.exampleDot} />
                <Text style={styles.exampleStatus}>Ready to share</Text>
              </View>
            </View>
            <View style={styles.floatDot} />
            <View style={styles.floatBadge}>
              <SymbolView
                name={({ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' } as any)}
                size={20}
                tintColor={DS.success}
              />
              <Text style={styles.floatBadgeText}>Made for your business</Text>
            </View>
          </View>

          <Animated.View entering={reduceMotion ? undefined : FadeInDown.delay(60).duration(260)} style={styles.copy}>
            <Text style={styles.eyebrow}>{slide.eyebrow}</Text>
            <Text accessibilityRole="header" style={styles.title}>{slide.title}</Text>
            <Text style={styles.description}>{slide.description}</Text>
          </Animated.View>
        </Animated.View>

        <View style={styles.footer}>
          <View accessibilityLabel={`Page ${slideIndex + 1} of ${SLIDES.length}`} style={styles.dots}>
            {SLIDES.map((item, index) => (
              <View key={item.eyebrow} style={[styles.dot, index === slideIndex && styles.dotActive]} />
            ))}
          </View>
          <AppButton
            disabled={finishing}
            label={finishing ? 'Getting things ready…' : isLastSlide ? 'Get Started' : 'Continue'}
            trailing={isLastSlide ? '✓' : '→'}
            onPress={advance}
          />
          <Text style={styles.footerNote}>You can explore ScanOffer at your own pace.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: DS.pageBg },
  page: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 20,
    gap: 16,
  },
  topBar: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  brandName: { color: DS.textPrimary, fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16, fontWeight: '700' },
  skipButton: { minWidth: 56, minHeight: 48, alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: 4 },
  skipText: { color: DS.textSub, fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14, fontWeight: '600' },
  progressRow: { flexDirection: 'row', gap: 7, paddingTop: 2 },
  progressTrack: { flex: 1, height: 4, borderRadius: 4, backgroundColor: DS.slate200 },
  progressActive: { backgroundColor: DS.orange },
  slide: { flexGrow: 1, justifyContent: 'center', gap: 20, paddingVertical: 8 },
  illustration: { width: '100%', minHeight: 285, alignItems: 'center', justifyContent: 'center' },
  orbit: { position: 'absolute', width: 250, height: 250, borderRadius: 125, opacity: 0.9 },
  illustrationCard: {
    width: 230,
    minHeight: 234,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 15,
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: DS.border,
    backgroundColor: DS.card,
    boxShadow: '0 12px 28px rgba(22, 45, 74, 0.10)',
  },
  qrTile: {
    width: 122,
    height: 122,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: DS.border,
  },
  exampleText: { maxWidth: '100%', color: DS.textPrimary, fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13, fontWeight: '700' },
  exampleFooter: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  exampleDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: DS.success },
  exampleStatus: { color: DS.textSub, fontFamily: 'PlusJakartaSans_500Medium', fontSize: 11 },
  floatDot: { position: 'absolute', width: 14, height: 14, borderRadius: 7, top: 25, right: '18%', backgroundColor: DS.orangeLight },
  floatBadge: {
    position: 'absolute',
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 10,
    paddingHorizontal: 13,
    borderRadius: 999,
    backgroundColor: DS.card,
    borderWidth: 1,
    borderColor: DS.border,
    boxShadow: '0 6px 18px rgba(22, 45, 74, 0.08)',
  },
  floatBadgeText: { color: DS.textPrimary, fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 11, fontWeight: '600' },
  copy: { alignItems: 'center', gap: 10, paddingHorizontal: 2 },
  eyebrow: { color: DS.orangeDark, fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11, fontWeight: '700', letterSpacing: 1.2, textAlign: 'center' },
  title: { maxWidth: 420, color: DS.textPrimary, fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 28, fontWeight: '800', letterSpacing: -0.7, lineHeight: 35, textAlign: 'center' },
  description: { maxWidth: 390, color: DS.textSub, fontFamily: 'PlusJakartaSans_400Regular', fontSize: 15, lineHeight: 23, textAlign: 'center' },
  footer: { gap: 12, paddingTop: 2 },
  dots: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: 12 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: DS.slate300 },
  dotActive: { width: 22, backgroundColor: DS.navy },
  footerNote: { color: DS.textMuted, fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11, lineHeight: 17, textAlign: 'center' },
  pressed: { opacity: 0.72 },
});
