import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeInDown, FadeOut } from 'react-native-reanimated';
import { useSafeInsets } from './use-safe-insets';

import { colors, elevation, motion, ramp, spacing } from '@/core/theme/tokens';
import { AppText } from './AppText';
import { Icon, type IconName } from './icons';

export interface ToastProps {
  message: string;
  icon?: IconName;
  /** e.g. "Undo" — shown as a teal link on the right. */
  actionLabel?: string;
  onAction?: () => void;
  testID?: string;
}

/** Dark confirmation toast with an optional Undo action. Usually shown through `useToast().show()`. */
export function Toast({ message, icon = 'check-circle', actionLabel, onAction, testID = 'toast' }: ToastProps) {
  return (
    <View style={styles.toast} testID={testID} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Icon name={icon} size={22} color={ramp.teal[200]} />
      <AppText variant="callout" color="#FFFFFF" style={styles.msg}>{message}</AppText>
      {actionLabel && onAction ? (
        <Pressable accessibilityRole="button" accessibilityLabel={actionLabel} onPress={onAction} hitSlop={12} style={styles.action} testID={`${testID}-action`}>
          <AppText variant="subhead" weight="bold" color={ramp.teal[200]}>{actionLabel}</AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

export interface ShowToast extends ToastProps {
  /** ms before it hides; default 4 s. */
  duration?: number;
}

interface ToastApi {
  show: (toast: ShowToast) => void;
  hide: () => void;
}

const ToastContext = createContext<ToastApi>({ show: () => undefined, hide: () => undefined });

export function useToast(): ToastApi {
  return useContext(ToastContext);
}

/** Hosts one toast at a time above the tab bar. Mounted once in the root layout. */
export function ToastProvider({ children, bottomOffset = 84 }: { children: ReactNode; bottomOffset?: number }) {
  const insets = useSafeInsets();
  const [toast, setToast] = useState<(ShowToast & { key: number }) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);

  const hide = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setToast(null);
  }, []);

  const show = useCallback((next: ShowToast) => {
    if (timer.current) clearTimeout(timer.current);
    seq.current += 1;
    setToast({ ...next, key: seq.current });
    timer.current = setTimeout(() => setToast(null), next.duration ?? motion.toastVisible);
  }, []);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const api = useMemo(() => ({ show, hide }), [show, hide]);
  return (
    <ToastContext.Provider value={api}>
      {children}
      {toast ? (
        <Animated.View
          key={toast.key}
          entering={FadeInDown.duration(motion.toast).easing(Easing.bezier(...motion.ease))}
          exiting={FadeOut.duration(motion.scrimFade)}
          style={[styles.host, { bottom: insets.bottom + bottomOffset }]}
          pointerEvents="box-none"
        >
          <Toast
            {...toast}
            onAction={
              toast.onAction
                ? () => {
                    toast.onAction?.();
                    hide();
                  }
                : undefined
            }
          />
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: spacing.lg, right: spacing.lg },
  toast: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: 18,
    paddingVertical: 14, paddingHorizontal: spacing.lg, backgroundColor: colors.toast, ...elevation[3],
  },
  msg: { flex: 1 },
  action: { minHeight: 32, justifyContent: 'center' },
});
