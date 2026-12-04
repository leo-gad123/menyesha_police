import { forwardRef, useState } from 'react';
import type { ComponentProps } from 'react';
import { StyleSheet, View, type ViewInstance } from 'react-native';
import { HelperText, TextInput } from 'react-native-paper';

import { colors, radius, spacing } from '@/constants/theme';

import { AppText } from './AppText';

interface TextFieldProps extends ComponentProps<typeof TextInput> {
  errorText?: string;
  helperText?: string;
  required?: boolean;
}

export const TextField = forwardRef<ViewInstance, TextFieldProps>(function TextField(
  { errorText, helperText, required, label, style, ...props },
  ref,
) {
  return (
    <View style={styles.wrapper} ref={ref}>
      <TextInput
        mode="outlined"
        dense
        label={typeof label === 'string' && required ? `${label} *` : label}
        error={Boolean(errorText)}
        outlineColor={colors.border}
        activeOutlineColor={colors.primary}
        textColor={colors.text}
        style={[styles.input, style]}
        contentStyle={styles.content}
        theme={{ roundness: radius.md, colors: { background: colors.surface } }}
        {...props}
      />
      {errorText ? (
        <HelperText type="error" visible padding="none" style={styles.helper}>
          {errorText}
        </HelperText>
      ) : helperText ? (
        <AppText variant="small" style={styles.helperText}>
          {helperText}
        </AppText>
      ) : null}
    </View>
  );
});

interface PasswordFieldProps extends Omit<TextFieldProps, 'secureTextEntry' | 'right'> {}

export const PasswordField = forwardRef<ViewInstance, PasswordFieldProps>(function PasswordField(
  props,
  ref,
) {
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      {...props}
      ref={ref}
      secureTextEntry={!visible}
      autoCapitalize="none"
      autoCorrect={false}
      right={
        <TextInput.Icon
          icon={visible ? 'eye-off-outline' : 'eye-outline'}
          onPress={() => setVisible((current) => !current)}
          accessibilityLabel={visible ? 'Hide password' : 'Show password'}
        />
      }
    />
  );
});

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: spacing.sm,
  },
  input: {
    backgroundColor: colors.surface,
    fontSize: 15,
  },
  content: {
    minHeight: 52,
  },
  helper: {
    marginLeft: 2,
  },
  helperText: {
    marginTop: 4,
    marginLeft: 4,
  },
});
