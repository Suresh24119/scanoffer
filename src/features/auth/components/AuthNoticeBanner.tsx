import { StyleSheet, Text } from 'react-native';

type Props = {
  error?: string;
  notice?: string;
  centered?: boolean;
};

export function AuthNoticeBanner({ error, notice, centered = false }: Props) {
  if (!error && !notice) return null;

  return (
    <>
      {error ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.errorText, centered && styles.centered]}>
          {error}
        </Text>
      ) : null}
      {notice ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.noticeText, centered && styles.centered]}>
          {notice}
        </Text>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  errorText: {
    color: '#BA1A1A',
    backgroundColor: '#FFDAD6',
    borderRadius: 12,
    padding: 11,
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 12,
    lineHeight: 18,
  },
  noticeText: {
    color: '#006C49',
    backgroundColor: '#E1F7EF',
    borderRadius: 12,
    padding: 11,
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 12,
    lineHeight: 18,
  },
  centered: {
    textAlign: 'center',
  },
});
