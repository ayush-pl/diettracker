import { useEffect, useState } from 'react';
import { Alert, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Txt } from './text';
import { useColors } from './theme';

export interface DialogAction {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

interface DialogRequest {
  title: string;
  message?: string;
  actions: DialogAction[];
}

let show: ((d: DialogRequest) => void) | null = null;

/**
 * Same call shape as `Alert.alert`, shown as a themed bottom sheet. (`Alert` is a no-op on web and looks out of
 * place on Android.) iOS keeps the system alert: a root-level Modal can't be presented above a modal screen there.
 */
export function showDialog(title: string, message?: string, actions: DialogAction[] = [{ text: 'OK' }]) {
  if (Platform.OS === 'ios' || !show) {
    Alert.alert(title, message, actions, { cancelable: true });
    return;
  }
  show({ title, message, actions });
}

/** Mount once, near the root of the app. */
export function DialogHost() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  // A queue, because an action may itself open another dialog
  const [queue, setQueue] = useState<DialogRequest[]>([]);
  useEffect(() => {
    show = (d) => setQueue((q) => [...q, d]);
    return () => {
      show = null;
    };
  }, []);

  const current = queue[0];
  if (!current) return null;
  const close = (action?: DialogAction) => {
    setQueue((q) => q.slice(1));
    action?.onPress?.();
  };
  const cancel = () => close(current.actions.find((a) => a.style === 'cancel'));
  // Cancel always sits at the bottom, closest to the thumb
  const ordered = [...current.actions].sort((a, b) => Number(a.style === 'cancel') - Number(b.style === 'cancel'));

  return (
    <Modal transparent visible animationType="fade" onRequestClose={cancel}>
      <View style={s.fill}>
        <Pressable accessibilityLabel="Dismiss" style={[StyleSheet.absoluteFill, s.scrim]} onPress={cancel} />
        <View style={[s.sheet, { backgroundColor: c.card, paddingBottom: 16 + insets.bottom }]}>
          <Txt accessibilityRole="header" style={[s.title, { color: c.text }]}>{current.title}</Txt>
          {current.message ? <Txt style={[s.message, { color: c.muted }]}>{current.message}</Txt> : null}
          <View style={{ height: 8 }} />
          {ordered.map((a) => (
            <Pressable
              key={a.text}
              accessibilityRole="button"
              onPress={() => close(a)}
              style={({ pressed }) => [s.action, { backgroundColor: pressed ? c.track : c.bg }]}
            >
              <Txt
                style={[
                  s.actionText,
                  { color: a.style === 'destructive' ? c.danger : a.style === 'cancel' ? c.muted : c.primary },
                ]}
              >
                {a.text}
              </Txt>
            </Pressable>
          ))}
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  scrim: { backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, width: '100%', maxWidth: 560, alignSelf: 'center' },
  title: { fontSize: 19, fontWeight: '700' },
  message: { fontSize: 15, lineHeight: 21, marginTop: 6 },
  action: { minHeight: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  actionText: { fontSize: 16, fontWeight: '600' },
});
