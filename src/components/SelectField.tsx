import { useState, type ComponentProps } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { HelperText, Menu, TextInput } from 'react-native-paper';

import { colors, radius, spacing } from '@/constants/theme';
import { AppText } from '@/components/AppText';

export interface SelectOption<T extends string> {
  label: string;
  value: T;
  description?: string;
}

interface SelectFieldProps<T extends string> {
  label: string;
  value?: T | null;
  placeholder?: string;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
  errorText?: string;
  leftIcon?: ComponentProps<typeof TextInput>['left'];
  searchable?: boolean;
}

export function SelectField<T extends string>({
  label,
  value,
  placeholder,
  options,
  onChange,
  disabled = false,
  errorText,
  leftIcon,
  searchable = false,
}: SelectFieldProps<T>) {
  const [visible, setVisible] = useState(false);
  const [query, setQuery] = useState('');
  const selected = options.find((option) => option.value === value);
  const filtered = query.trim()
    ? options.filter((option) =>
        option.label.toLowerCase().includes(query.trim().toLowerCase()),
      )
    : options;

  const close = () => {
    setVisible(false);
    setQuery('');
  };

  return (
    <Menu
      visible={visible}
      onDismiss={close}
      anchor={
        <View style={styles.wrapper}>
          <TextInput
            mode="outlined"
            dense
            label={label}
            value={selected?.label ?? ''}
            placeholder={placeholder}
            editable={false}
            onPressIn={() => {
              if (!disabled) {
                setVisible(true);
              }
            }}
            error={Boolean(errorText)}
            left={leftIcon}
            right={
              <TextInput.Icon
                icon={visible ? 'chevron-up' : 'chevron-down'}
                onPress={() => {
                  if (!disabled) {
                    setVisible((current) => !current);
                  }
                }}
                disabled={disabled}
                accessibilityLabel={`Choose ${label}`}
              />
            }
            outlineColor={colors.border}
            activeOutlineColor={colors.primary}
            style={styles.input}
            contentStyle={styles.content}
            theme={{ roundness: radius.md, colors: { background: colors.surface } }}
          />
          {errorText ? <HelperText type="error">{errorText}</HelperText> : null}
        </View>
      }
      contentStyle={styles.menu}
    >
        {searchable ? (
          <TextInput
            mode="flat"
            dense
            placeholder="Search"
            value={query}
            onChangeText={setQuery}
            left={<TextInput.Icon icon="magnify" />}
            style={styles.search}
            autoFocus
          />
        ) : null}
        <ScrollView style={styles.menuScroll} keyboardShouldPersistTaps="handled">
          {filtered.length === 0 ? (
            <Menu.Item title="No matches" disabled />
          ) : (
            filtered.map((option) => (
              <Menu.Item
                key={option.value}
                title={
                  <View>
                    <AppText variant="body">{option.label}</AppText>
                    {option.description ? (
                      <AppText variant="caption">{option.description}</AppText>
                    ) : null}
                  </View>
                }
                onPress={() => {
                  onChange(option.value);
                  close();
                }}
                leadingIcon={option.value === value ? 'check' : undefined}
                titleStyle={
                  option.value === value ? styles.selectedTitle : undefined
                }
              />
            ))
          )}
        </ScrollView>
    </Menu>
  );
}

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
  menu: {
    borderRadius: radius.md,
    maxWidth: 360,
  },
  menuScroll: {
    maxHeight: 340,
  },
  search: {
    backgroundColor: colors.surface,
    marginHorizontal: spacing.sm,
    marginTop: spacing.xs,
  },
  selectedTitle: {
    fontWeight: '700',
    color: colors.primary,
  },
});
