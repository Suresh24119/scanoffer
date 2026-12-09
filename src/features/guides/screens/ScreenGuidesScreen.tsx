import { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { guideCategories, screenGuides, type GuideCategory, type ScreenGuide } from '@/features/guides/data/screenGuides';
import { AppButton } from '@/shared/components/app-button';
import { MerchantHeader } from '@/shared/components/merchant-header';
import { QrColors } from '@/shared/constants/theme';
import { router, useLocalSearchParams } from '@/shared/utils/navigation';

const SEARCH_STOP_WORDS = new Set(['a', 'an', 'and', 'for', 'how', 'in', 'my', 'of', 'open', 'screen', 'the', 'to', 'your']);

function searchTerms(value: string) {
  return value.toLowerCase().split(/\s+/).filter((term) => term && !SEARCH_STOP_WORDS.has(term));
}

export default function ScreenGuidesScreen() {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const routeParams = useLocalSearchParams<{ search?: string }>();
  const contextualSearch = typeof routeParams.search === 'string' ? routeParams.search.trim() : '';
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | GuideCategory>('All');
  const [expandedId, setExpandedId] = useState<string | null>('create-qr');

  useEffect(() => {
    if (!contextualSearch) return;
    const terms = searchTerms(contextualSearch);
    const matchingGuide = [...screenGuides].sort((left, right) => {
      const score = (guide: ScreenGuide) => {
        const title = guide.title.toLowerCase();
        const searchable = [guide.title, guide.summary, ...guide.steps].join(' ').toLowerCase();
        return terms.reduce((total, term) => total + (title.includes(term) ? 3 : searchable.includes(term) ? 1 : 0), 0);
      };
      return score(right) - score(left);
    }).find((guide) => {
      const searchable = [guide.title, guide.summary, ...guide.steps].join(' ').toLowerCase();
      return terms.length === 0 || terms.some((term) => searchable.includes(term));
    });
    setSearch(contextualSearch);
    setCategory('All');
    setExpandedId(matchingGuide?.id ?? null);
  }, [contextualSearch]);

  const filteredGuides = useMemo(() => {
    const query = search.trim().toLowerCase();
    return screenGuides.filter((guide) => {
      const matchesCategory = category === 'All' || guide.category === category;
      const terms = searchTerms(query);
      const searchable = [guide.title, guide.summary, ...guide.steps].join(' ').toLowerCase();
      const matchesQuery = terms.length === 0 || terms.every((term) => searchable.includes(term));
      return matchesCategory && matchesQuery;
    });
  }, [category, search]);

  return (
    <View style={styles.page}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 14) }]}>
        <MerchantHeader title="All Screen Guides" showBack showGuideButton={false} />
      </View>

      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: 28 + insets.bottom }]}>
        <View style={styles.hero}>
          <Text style={styles.heroKicker}>SCANOFFER HELP CENTER</Text>
          <Text style={styles.heroTitle}>Learn every screen, step by step</Text>
          <Text style={styles.heroText}>
            Search the app guide or expand a screen to see what it does, how to use it, and where to open it.
          </Text>
          <View style={styles.heroActions}>
            <AppButton label="Start a Dynamic QR" variant="secondary" onPress={() => router.push('/create-qr')} containerStyle={styles.heroButton} />
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/my-qr')}
              style={({ pressed }) => [styles.heroSecondary, pressed && styles.pressed]}>
              <Text style={styles.heroSecondaryText}>My QR Codes</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.flowCard}>
          <View style={styles.sectionTitleRow}>
            <View style={styles.flowIcon}><Text style={styles.flowIconText}>↗</Text></View>
            <View style={styles.flowTitleWrap}>
              <Text style={styles.flowTitle}>Create, publish & manage a QR</Text>
              <Text style={styles.flowSubtitle}>The complete ScanOffer QR journey</Text>
            </View>
          </View>
          <FlowStep number="1" title="Choose a QR" detail="Select Dynamic QR and choose an offer, website, menu, PDF, WhatsApp, or another supported content type." />
          <FlowStep number="2" title="Add your content" detail="Enter the title, destination, and required fields. For files or menus, finish the upload or menu setup first." />
          <FlowStep number="3" title="Check the design" detail="Choose colors and a frame, then review the preview and contrast. Keep the QR code clear and easy to scan." />
          <FlowStep number="4" title="Generate & share" detail="Generate after validation. Copy the permanent link, download, share, print, or use Test Scan." />
          <FlowStep number="5" title="Manage in Details" detail="From My QR, open a code to see its status, destination, scan activity, edit actions, and History." />
          <FlowStep number="6" title="Review or restore history" detail="Open Details → History → Open full version history. Inspect an earlier version and restore it directly or as a draft." last />
          <View style={styles.qrNote}>
            <Text style={styles.qrNoteTitle}>Your printed QR stays the same</Text>
            <Text style={styles.qrNoteText}>A Dynamic QR keeps its permanent address. Publishing new content changes what customers see after they scan it.</Text>
          </View>
        </View>

        <View style={styles.libraryHeading}>
          <View style={{ flex: 1 }}>
            <Text style={styles.libraryTitle}>Browse all screens</Text>
            <Text style={styles.librarySubtitle}>
              {search.trim() || category !== 'All'
                ? `${filteredGuides.length} matching guides`
                : `${screenGuides.length} practical screen guides`}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => setExpandedId(null)}
            style={styles.collapseAllButton}>
            <Text style={styles.collapseAllText}>Close all</Text>
          </Pressable>
        </View>

        <View style={styles.searchBox}>
          <Text style={styles.searchGlyph}>⌕</Text>
          <TextInput
            accessibilityLabel="Search screen guides"
            placeholder="Search screens, QR history, products…"
            placeholderTextColor="#64748B"
            returnKeyType="search"
            value={search}
            onChangeText={setSearch}
            style={styles.searchInput}
          />
          {search ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Clear guide search" onPress={() => setSearch('')} style={styles.clearSearch}>
              <Text style={styles.clearSearchText}>×</Text>
            </Pressable>
          ) : null}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
          {guideCategories.map((item) => {
            const selected = category === item;
            return (
              <Pressable
                key={item}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setCategory(item)}
                style={[styles.categoryChip, selected && styles.categoryChipSelected]}>
                <Text style={[styles.categoryText, selected && styles.categoryTextSelected]}>{item}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.guideList}>
          {filteredGuides.map((guide) => (
            <GuideCard
              key={guide.id}
              guide={guide}
              expanded={expandedId === guide.id}
              reduceMotion={reduceMotion}
              onToggle={() => setExpandedId((current) => current === guide.id ? null : guide.id)}
            />
          ))}
          {filteredGuides.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No matching guide</Text>
              <Text style={styles.emptyText}>Try another screen name or choose a different category.</Text>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

function FlowStep({ number, title, detail, last = false }: { number: string; title: string; detail: string; last?: boolean }) {
  return (
    <View style={styles.flowStep}>
      <View style={styles.flowStepLeft}>
        <View style={styles.stepCircle}><Text style={styles.stepNumber}>{number}</Text></View>
        {!last ? <View style={styles.stepConnector} /> : null}
      </View>
      <View style={styles.flowStepCopy}>
        <Text style={styles.flowStepTitle}>{title}</Text>
        <Text style={styles.flowStepDetail}>{detail}</Text>
      </View>
    </View>
  );
}

function GuideCard({
  guide,
  expanded,
  reduceMotion,
  onToggle,
}: {
  guide: ScreenGuide;
  expanded: boolean;
  reduceMotion: boolean | null;
  onToggle: () => void;
}) {
  return (
    <View style={[styles.guideCard, expanded && styles.guideCardExpanded]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={onToggle}
        style={styles.guideTop}>
        <View style={styles.guideTopCopy}>
          <View style={styles.guideMetaRow}>
            <Text style={styles.guideCategory}>{guide.category}</Text>
            <Text style={styles.guideStepMeta}>{guide.steps.length} tips</Text>
          </View>
          <Text style={styles.guideTitle}>{guide.title}</Text>
          <Text style={styles.guideSummary}>{guide.summary}</Text>
        </View>
        <View style={[styles.expandIcon, expanded && styles.expandIconOpen]}>
          <Text style={[styles.expandGlyph, expanded && styles.expandGlyphOpen]}>{expanded ? '−' : '+'}</Text>
        </View>
      </Pressable>

      {expanded ? (
        <Animated.View entering={reduceMotion ? undefined : FadeIn.duration(160)} style={styles.guideDetails}>
          {guide.steps.map((step, index) => (
            <View key={`${guide.id}-${index}`} style={styles.guideStepRow}>
              <View style={styles.guideBullet}><Text style={styles.guideBulletText}>{index + 1}</Text></View>
              <Text selectable style={styles.guideStepText}>{step}</Text>
            </View>
          ))}
          {guide.openRoute ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(guide.openRoute!)}
              style={({ pressed }) => [styles.openGuideButton, pressed && styles.pressed]}>
              <Text style={styles.openGuideText}>{guide.openLabel || 'Open screen'} <Text style={styles.openArrow}>›</Text></Text>
            </Pressable>
          ) : null}
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { backgroundColor: '#FFFFFF' },
  content: { paddingHorizontal: 20, paddingTop: 16, gap: 16 },
  hero: { padding: 20, borderRadius: 22, gap: 10, backgroundColor: '#111827' },
  heroKicker: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10, letterSpacing: 1 },
  heroTitle: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 23, lineHeight: 30 },
  heroText: { color: '#CBD5E1', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, lineHeight: 20 },
  heroActions: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 3 },
  heroButton: { flex: 1, minHeight: 48, backgroundColor: '#BEF264', borderColor: '#BEF264', borderRadius: 13 },
  heroSecondary: { minHeight: 48, paddingHorizontal: 13, alignItems: 'center', justifyContent: 'center', borderRadius: 13, borderWidth: 1, borderColor: '#475569' },
  heroSecondaryText: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  flowCard: { padding: 18, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', gap: 14 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 2 },
  flowIcon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ECFCCB' },
  flowIconText: { color: '#365314', fontSize: 22, fontWeight: '800' },
  flowTitleWrap: { flex: 1, gap: 2 },
  flowTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 15 },
  flowSubtitle: { color: '#64748B', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 11 },
  flowStep: { flexDirection: 'row', gap: 11, minHeight: 58 },
  flowStepLeft: { width: 28, alignItems: 'center' },
  stepCircle: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F7FEE7', borderWidth: 1, borderColor: '#BEF264' },
  stepNumber: { color: '#365314', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 11 },
  stepConnector: { width: 1, flex: 1, backgroundColor: '#D9F99D', marginVertical: 3 },
  flowStepCopy: { flex: 1, gap: 3, paddingBottom: 8 },
  flowStepTitle: { color: '#14283D', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  flowStepDetail: { color: '#64748B', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, lineHeight: 18 },
  qrNote: { padding: 13, borderRadius: 13, backgroundColor: '#F7FEE7', gap: 4 },
  qrNoteTitle: { color: '#365314', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  qrNoteText: { color: '#4D7C0F', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11, lineHeight: 17 },
  libraryHeading: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 3 },
  libraryTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 18 },
  librarySubtitle: { color: '#64748B', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12, marginTop: 2 },
  collapseAllButton: { minHeight: 48, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  collapseAllText: { color: '#365314', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  searchBox: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, borderRadius: 15, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE7ED' },
  searchGlyph: { color: '#64748B', fontSize: 23 },
  searchInput: { flex: 1, minHeight: 48, color: '#111827', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13, paddingVertical: 8 },
  clearSearch: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  clearSearchText: { color: '#64748B', fontSize: 22 },
  categoryRow: { gap: 8, paddingRight: 20 },
  categoryChip: { minHeight: 40, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', borderRadius: 99, borderWidth: 1, borderColor: '#DDE7ED', backgroundColor: '#FFFFFF' },
  categoryChipSelected: { backgroundColor: '#111827', borderColor: '#111827' },
  categoryText: { color: '#475569', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 11 },
  categoryTextSelected: { color: '#FFFFFF' },
  guideList: { gap: 10 },
  guideCard: { borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', overflow: 'hidden' },
  guideCardExpanded: { borderColor: '#A3E635' },
  guideTop: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 15, paddingVertical: 14 },
  guideTopCopy: { flex: 1, gap: 5 },
  guideMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  guideCategory: { color: '#4D7C0F', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10 },
  guideStepMeta: { color: '#94A3B8', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 10 },
  guideTitle: { color: '#14283D', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  guideSummary: { color: '#64748B', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11, lineHeight: 17 },
  expandIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F9' },
  expandIconOpen: { backgroundColor: '#ECFCCB' },
  expandGlyph: { color: '#475569', fontSize: 21, lineHeight: 24 },
  expandGlyphOpen: { color: '#365314' },
  guideDetails: { paddingHorizontal: 15, paddingBottom: 15, gap: 12 },
  guideStepRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  guideBullet: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F9' },
  guideBulletText: { color: '#334155', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10 },
  guideStepText: { flex: 1, color: '#475569', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, lineHeight: 19 },
  openGuideButton: { minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, borderRadius: 13, backgroundColor: '#F7FEE7', borderWidth: 1, borderColor: '#D9F99D' },
  openGuideText: { color: '#365314', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  openArrow: { fontSize: 17 },
  emptyCard: { padding: 20, borderRadius: 16, backgroundColor: '#FFFFFF', alignItems: 'center', gap: 6 },
  emptyTitle: { color: '#14283D', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  emptyText: { color: '#64748B', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, textAlign: 'center' },
  pressed: { opacity: 0.78 },
});
