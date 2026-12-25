import { AnekLatin_400Regular } from '@expo-google-fonts/anek-latin/400Regular';
import { AnekLatin_600SemiBold } from '@expo-google-fonts/anek-latin/600SemiBold';
import { AnekLatin_700Bold } from '@expo-google-fonts/anek-latin/700Bold';
import glyphs from '@react-native-vector-icons/ionicons/glyphmaps/Ionicons.json';
import Ionicons from '@react-native-vector-icons/ionicons/fonts/Ionicons.ttf';
import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';

export const FONTS = {
  Anek: AnekLatin_400Regular,
  'Anek-SemiBold': AnekLatin_600SemiBold,
  'Anek-Bold': AnekLatin_700Bold,
  Ionicons,
};

/** Each weight is its own font file, so a weight is a family (Android ignores fontWeight on loaded fonts). */
export function fontFor(weight?: TextStyle['fontWeight']): string {
  const w = weight === 'bold' ? 700 : Number(weight ?? 400) || 400;
  return w >= 700 ? 'Anek-Bold' : w >= 500 ? 'Anek-SemiBold' : 'Anek';
}

/** Use instead of React Native's Text everywhere, so the app's typeface applies. */
export function Txt({ style, ...props }: TextProps) {
  const { fontWeight, ...rest } = StyleSheet.flatten(style) ?? {};
  return <Text {...props} style={[{ fontFamily: fontFor(fontWeight) }, rest]} />;
}

export type IconName = keyof typeof glyphs;

/** Decorative: give the control around it the accessibility label. */
export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color: string }) {
  return (
    <Text
      accessibilityElementsHidden
      importantForAccessibility="no"
      allowFontScaling={false}
      style={{ fontFamily: 'Ionicons', fontSize: size, lineHeight: size * 1.1, color }}
    >
      {String.fromCodePoint(glyphs[name])}
    </Text>
  );
}
