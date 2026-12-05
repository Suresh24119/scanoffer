import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { QrColors } from '@/shared/constants/theme';

type FormFieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  helper?: string;
  inputProps?: Pick<
    TextInputProps,
    'autoCapitalize' | 'autoComplete' | 'keyboardType' | 'maxLength' | 'multiline' | 'numberOfLines' | 'secureTextEntry'
  >;
};

export function FormField({
  label,
  value,
  onChangeText,
  placeholder,
  helper,
  inputProps,
}: FormFieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        autoCorrect={false}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#707974"
        style={styles.input}
        value={value}
        {...inputProps}
      />
      {helper ? <Text style={styles.helper}>{helper}</Text> : null}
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
  input: {
    minHeight: 52,
    backgroundColor: QrColors.input,
    borderColor: QrColors.line,
    borderRadius: 14,
    borderWidth: 1,
    color: QrColors.ink,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 15,
    paddingHorizontal: 15,
  },
  helper: {
    color: QrColors.muted,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 12,
    lineHeight: 18,
    paddingLeft: 4,
  },
});
