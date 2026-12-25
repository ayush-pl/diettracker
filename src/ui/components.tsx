import { useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Switch, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { fontFor, Icon, Txt, type IconName } from './text';
import { useColors } from './theme';

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const c = useColors();
  return <View style={[styles.card, { backgroundColor: c.card }, style]}>{children}</View>;
}

export function Title({ children }: { children: ReactNode }) {
  const c = useColors();
  return (
    <Txt accessibilityRole="header" style={[styles.title, { color: c.text }]}>
      {children}
    </Txt>
  );
}

export function Label({ children }: { children: ReactNode }) {
  const c = useColors();
  return <Txt style={[styles.label, { color: c.text }]}>{children}</Txt>;
}

export function Body({ children, muted, style }: { children: ReactNode; muted?: boolean; style?: object }) {
  const c = useColors();
  return <Txt style={[{ color: muted ? c.muted : c.text, fontSize: 16, lineHeight: 22 }, style]}>{children}</Txt>;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  icon,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  icon?: IconName;
}) {
  const c = useColors();
  const bg = variant === 'primary' ? c.primary : variant === 'secondary' ? c.primarySoft : 'transparent';
  const fg = variant === 'primary' ? c.primaryText : variant === 'danger' ? c.danger : c.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.button, { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.75 : 1 }]}
    >
      {icon && <Icon name={icon} size={20} color={fg} />}
      <Txt style={[styles.buttonText, { color: fg }]}>{title}</Txt>
    </Pressable>
  );
}

/** Round icon-only control with a full-size touch target. */
export function IconButton({
  icon, label, onPress, color, filled, size = 24,
}: { icon: IconName; label: string; onPress: () => void; color?: string; filled?: boolean; size?: number }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, { backgroundColor: filled ? c.primarySoft : 'transparent', opacity: pressed ? 0.6 : 1 }]}
    >
      <Icon name={icon} size={size} color={color ?? c.primary} />
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, icon }: { label: string; selected?: boolean; onPress: () => void; icon?: IconName }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, { borderColor: selected ? c.primary : c.border, backgroundColor: selected ? c.primary : c.card }]}
    >
      {icon && <Icon name={icon} size={16} color={selected ? c.primaryText : c.primary} />}
      <Txt style={{ color: selected ? c.primaryText : c.text, fontSize: 15, fontWeight: selected ? '600' : '400' }}>{label}</Txt>
    </Pressable>
  );
}

export function ChipGroup<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.chipRow}>
      {options.map((o) => (
        <Chip key={o.value} label={o.label} selected={o.value === value} onPress={() => onChange(o.value)} />
      ))}
    </View>
  );
}

/** Equal-width choices on one line, for short labels. */
export function Segmented<T extends string>({
  options, value, onChange, label,
}: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label?: string }) {
  const c = useColors();
  return (
    <View accessibilityLabel={label} style={[styles.segments, { backgroundColor: c.track }]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="button"
            accessibilityLabel={label ? `${label}: ${o.label}` : o.label}
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[styles.segment, on && { backgroundColor: c.primary }]}
          >
            <Txt numberOfLines={1} style={{ color: on ? c.primaryText : c.text, fontSize: 15, fontWeight: on ? '600' : '400' }}>{o.label}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export function TextBox({ style, ...props }: TextInputProps) {
  const c = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      placeholderTextColor={c.muted}
      {...props}
      onFocus={(e) => {
        setFocused(true);
        props.onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        props.onBlur?.(e);
      }}
      style={[styles.input, { color: c.text, borderColor: focused ? c.primary : c.border, backgroundColor: c.card }, style]}
    />
  );
}

export function Field({ label, hint, ...props }: TextInputProps & { label: string; hint?: string }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Label>{label}</Label>
      <TextBox accessibilityLabel={label} {...props} />
      {hint ? <Body muted style={styles.hint}>{hint}</Body> : null}
    </View>
  );
}

export function ProgressBar({ value, max, color }: { value: number; max: number; color: string }) {
  const c = useColors();
  const pct = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <View style={[styles.track, { backgroundColor: c.track }]}>
      <View style={{ width: `${pct * 100}%`, backgroundColor: color, height: '100%', borderRadius: 4 }} />
    </View>
  );
}

/** − 1 + with an editable number in the middle. */
export function Stepper({
  value, onChange, step = 0.5, label = 'Quantity',
}: { value: string; onChange: (v: string) => void; step?: number; label?: string }) {
  const current = parseFloat(value.replace(',', '.')) || 0;
  const bump = (d: number) => onChange(String(Math.max(step, Math.round((current + d) * 100) / 100)));
  return (
    <View style={[styles.row, { gap: 8 }]}>
      <IconButton icon="remove" label={`Less ${label.toLowerCase()}`} onPress={() => bump(-step)} filled />
      <TextBox
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        keyboardType="decimal-pad"
        selectTextOnFocus
        style={{ flex: 1, minWidth: 0, textAlign: 'center', fontSize: 22, fontFamily: fontFor('700') }}
      />
      <IconButton icon="add" label={`More ${label.toLowerCase()}`} onPress={() => bump(step)} filled />
    </View>
  );
}

export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const c = useColors();
  return (
    <Switch
      accessibilityLabel={label}
      value={value}
      onValueChange={onChange}
      trackColor={{ false: c.rim, true: c.primary }}
      thumbColor="#FFFFFF"
      {...(Platform.OS === 'web' ? { activeThumbColor: '#FFFFFF' } : null)}
    />
  );
}

/** Main action pinned under a scrolling form, so it is always reachable. */
export function BottomBar({ children }: { children: ReactNode }) {
  const c = useColors();
  return <View style={[styles.bottomBar, { backgroundColor: c.card, borderColor: c.border }]}>{children}</View>;
}

export const styles = StyleSheet.create({
  screen: { padding: 16, paddingBottom: 40, width: '100%', maxWidth: 640, alignSelf: 'center' },
  card: { borderRadius: 18, padding: 16, marginBottom: 12 },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '700', marginBottom: 6 },
  label: { fontSize: 15, lineHeight: 20, marginBottom: 6, fontWeight: '600' },
  hint: { fontSize: 14, lineHeight: 19, marginTop: 4 },
  button: { borderRadius: 14, minHeight: 50, paddingVertical: 10, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  buttonText: { fontSize: 17, fontWeight: '600', textAlign: 'center', flexShrink: 1 },
  iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  chip: { borderRadius: 22, borderWidth: 1, minHeight: 44, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  segments: { flexDirection: 'row', borderRadius: 14, padding: 3 },
  segment: { flex: 1, minHeight: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  input: { borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, minHeight: 48, fontSize: 17, fontFamily: fontFor(), outlineWidth: 0 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center' },
  bottomBar: { padding: 12, paddingHorizontal: 16, borderTopWidth: 1 },
});
