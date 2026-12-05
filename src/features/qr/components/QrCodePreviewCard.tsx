import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import Animated, { FadeInDown, FadeInUp, useReducedMotion } from 'react-native-reanimated';
import QRCode from 'react-native-qrcode-svg';

type Props = {
  fullUrl: string;
  shortUrl: string;
  isActive: boolean;
  isArchived?: boolean;
  toggling: boolean;
  copied: boolean;
  onCopy: () => void;
  onShareLink: () => void;
  onToggleStatus?: (value: boolean) => void;
  onShare: () => void;
  onDownload: () => void;
  onPrint: () => void;
  qrRef?: any;
};

export function QrCodePreviewCard({
  fullUrl,
  shortUrl,
  isActive,
  isArchived = false,
  toggling,
  copied,
  onCopy,
  onShareLink,
  onToggleStatus,
  onShare,
  onDownload,
  onPrint,
  qrRef,
}: Props) {
  const reduceMotion = useReducedMotion();

  return (
    <>
      <Animated.View
        entering={reduceMotion ? undefined : FadeInDown.duration(260)}
        style={styles.permanentPill}>
        <SymbolView
          name={({ ios: 'checkmark.shield.fill', android: 'verified_user', web: 'verified_user' } as any)}
          size={14}
          tintColor="#111827"
        />
        <Text style={styles.permanentText}>
          Permanent QR • Print Once, Update Content Anytime
        </Text>
      </Animated.View>

      <Animated.View
        entering={reduceMotion ? undefined : FadeInUp.delay(60).duration(280)}
        style={styles.qrCard}>
        {/* QR Code Container */}
        <View style={styles.qrCodeWrapper}>
          <QRCode
            value={fullUrl}
            size={180}
            color="#111827"
            backgroundColor="#FFFFFF"
            getRef={qrRef}
          />
        </View>

        {/* ── 3 Action Buttons: Share, Download, Print ── */}
        <View style={styles.actionRow}>
          {/* Share Button */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Share QR code"
            onPress={onShare}
            style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}>
            <View style={[styles.actionIconBox, styles.shareIconBox]}>
              <SymbolView
                name={({ ios: 'square.and.arrow.up', android: 'share', web: 'share' } as any)}
                size={17}
                tintColor="#111827"
              />
            </View>
            <Text style={styles.actionLabel}>Share</Text>
          </Pressable>

          {/* Download Button */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Download QR image"
            onPress={onDownload}
            style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}>
            <View style={[styles.actionIconBox, styles.downloadIconBox]}>
              <SymbolView
                name={({ ios: 'arrow.down.to.line', android: 'file_download', web: 'file_download' } as any)}
                size={17}
                tintColor="#111827"
              />
            </View>
            <Text style={styles.actionLabel}>Download PNG</Text>
          </Pressable>

          {/* Print Button */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Print QR code"
            onPress={onPrint}
            style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}>
            <View style={[styles.actionIconBox, styles.printIconBox]}>
              <SymbolView
                name={({ ios: 'printer.fill', android: 'print', web: 'print' } as any)}
                size={17}
                tintColor="#111827"
              />
            </View>
            <Text style={styles.actionLabel}>Print Decal</Text>
          </Pressable>
        </View>

        {/* Link & Copy Row */}
        <View style={styles.linkRow}>
          <SymbolView
            name={({ ios: 'link', android: 'link', web: 'link' } as any)}
            size={14}
            tintColor="#64748B"
          />
          <Text numberOfLines={1} style={styles.linkText}>
            {shortUrl}
          </Text>
          <View style={styles.linkActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Copy permanent QR link"
              onPress={onCopy}
              style={({ pressed }) => [styles.copyBtn, pressed && styles.pressed]}>
              <SymbolView
                name={({
                  ios: copied ? 'checkmark' : 'doc.on.doc',
                  android: copied ? 'check' : 'content_copy',
                  web: copied ? 'check' : 'content_copy',
                } as any)}
                size={13}
                tintColor={copied ? '#15803D' : '#111827'}
              />
              <Text style={[styles.copyBtnText, copied && styles.copyBtnTextDone]}>
                {copied ? 'Copied' : 'Copy'}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Share permanent QR link"
              onPress={onShareLink}
              style={({ pressed }) => [styles.copyBtn, pressed && styles.pressed]}>
              <SymbolView
                name={({ ios: 'square.and.arrow.up', android: 'share', web: 'share' } as any)}
                size={13}
                tintColor="#111827"
              />
              <Text style={styles.copyBtnText}>Share</Text>
            </Pressable>
          </View>
        </View>

        {/* Status Toggle Row */}
        <View style={styles.statusToggleRow}>
          <View style={styles.statusCopy}>
            <View style={styles.statusLabelLine}>
              <View style={[styles.liveDot, !isActive && styles.pausedDot]} />
              <Text style={styles.statusTitle}>
                {isArchived ? 'QR is Archived' : isActive ? 'QR is Active' : 'QR is Paused'}
              </Text>
            </View>
            <Text style={styles.statusSub}>
              {isArchived
                ? 'The permanent URL is preserved. Restore this QR to show its content.'
                : isActive
                  ? 'Customers see the published content when scanning'
                  : 'Scans temporarily show an unavailable page'}
            </Text>
          </View>
          <Switch
            accessibilityLabel="Toggle QR code active status"
            value={isActive}
            onValueChange={onToggleStatus}
            disabled={toggling || isArchived || !onToggleStatus}
            trackColor={{ false: '#CBD5E1', true: '#BEF264' }}
            thumbColor={isActive ? '#111827' : '#F8FAFC'}
          />
        </View>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  permanentPill: {
    backgroundColor: '#BEF264',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#84CC16',
  },
  permanentText: {
    color: '#111827',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 11.5,
    fontWeight: '700',
  },
  qrCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#DDE7ED',
    padding: 14,
    alignItems: 'center',
    gap: 12,
  },
  qrCodeWrapper: {
    padding: 14,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  /* 3 Action Buttons Row */
  actionRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 8,
    justifyContent: 'space-between',
  },
  actionBtn: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#DDE7ED',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  actionIconBox: {
    width: 32,
    height: 32,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareIconBox: { backgroundColor: '#F7FEE7' },
  downloadIconBox: {
    backgroundColor: '#F7FEE7',
  },
  printIconBox: {
    backgroundColor: '#F7FEE7',
  },
  actionLabel: {
    color: '#0F172A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 11.5,
    fontWeight: '700',
  },
  linkRow: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderRadius: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#DDE7ED',
  },
  linkText: {
    flex: 1,
    color: '#0F172A',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 12,
  },
  linkActions: { flexDirection: 'row', gap: 4 },
  copyBtn: {
    backgroundColor: '#FFFFFF',
    minHeight: 48,
    minWidth: 66,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: '#DDE7ED',
  },
  copyBtnText: {
    color: '#0F172A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 11,
  },
  copyBtnTextDone: {
    color: '#10B981',
  },
  statusToggleRow: {
    width: '100%',
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#EDF2F7',
    gap: 12,
  },
  statusCopy: { flex: 1, gap: 2 },
  statusLabelLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#10B981' },
  pausedDot: { backgroundColor: '#94A3B8' },
  statusTitle: { color: '#0F172A', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13, fontWeight: '700' },
  statusSub: { color: '#64748B', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11 },
  pressed: { opacity: 0.75 },
});
