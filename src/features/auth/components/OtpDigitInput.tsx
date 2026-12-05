import { useRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { QrColors } from '@/shared/constants/theme';

type Props = {
  value: string;
  onChangeText: (text: string) => void;
};

export function OtpDigitInput({ value, onChangeText }: Props) {
  const inputRef = useRef<any>(null);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Enter 6-digit verification code"
        onPress={() => inputRef.current?.focus()}
        style={styles.otpBoxesRow}>
        {[0, 1, 2, 3, 4, 5].map((index) => {
          const digit = value[index] || '';
          const isFocused = value.length === index;
          return (
            <View
              key={index}
              style={[
                styles.otpBox,
                digit ? styles.otpBoxFilled : null,
                isFocused ? styles.otpBoxFocused : null,
              ]}>
              <Text style={styles.otpDigit}>{digit}</Text>
            </View>
          );
        })}
      </Pressable>

      <TextInput
        ref={inputRef as any}
        accessibilityLabel="6-digit verification code"
        autoFocus
        keyboardType="number-pad"
        maxLength={6}
        onChangeText={onChangeText}
        style={styles.hiddenInput}
        value={value}
      />
    </>
  );
}

const styles = StyleSheet.create({
  otpBoxesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginVertical: 8,
  },
  otpBox: {
    flex: 1,
    height: 58,
    borderRadius: 14,
    backgroundColor: QrColors.input,
    borderWidth: 1.5,
    borderColor: '#D3E4FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpBoxFilled: {
    borderColor: QrColors.green,
    backgroundColor: '#FFFFFF',
  },
  otpBoxFocused: {
    borderColor: '#006C49',
    backgroundColor: '#FFFFFF',
  },
  otpDigit: {
    color: QrColors.ink,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 24,
    fontWeight: '700',
  },
  hiddenInput: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
  },
});
