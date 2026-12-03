import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { StyleSheet, View } from 'react-native';
import { Snackbar, Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '@/constants/theme';

type ToastTone = 'default' | 'success' | 'error';

interface ToastContextValue {
  showToast: (message: string, tone?: ToastTone) => void;
}

interface ToastState {
  message: string;
  tone: ToastTone;
  key: number;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const keyRef = useRef(0);
  const insets = useSafeAreaInsets();

  const showToast = useCallback((message: string, tone: ToastTone = 'default') => {
    keyRef.current += 1;
    setToast({ message, tone, key: keyRef.current });
  }, []);

  const value = useMemo(() => ({ showToast }), [showToast]);

  const backgroundColor =
    toast?.tone === 'error'
      ? colors.danger
      : toast?.tone === 'success'
        ? colors.success
        : colors.primaryDeep;

  return (
    <ToastContext.Provider value={value}>
      {children}
      <View pointerEvents="box-none" style={styles.overlay}>
        <Snackbar
          key={toast?.key}
          visible={Boolean(toast)}
          onDismiss={() => setToast(null)}
          duration={3800}
          style={[styles.snackbar, { backgroundColor, marginBottom: insets.bottom + 72 }]}
        >
          <Text style={styles.text}>{toast?.message}</Text>
        </Snackbar>
      </View>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used inside ToastProvider.');
  }
  return context;
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  snackbar: {
    width: '100%',
    maxWidth: 520,
    borderRadius: 12,
  },
  text: {
    color: colors.white,
    fontSize: 14,
    lineHeight: 20,
  },
});
