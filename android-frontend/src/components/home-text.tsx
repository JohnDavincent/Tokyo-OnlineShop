import { StyleSheet, Text as RNText, type TextProps } from 'react-native';

// Android ignores fontWeight on custom fonts, so each weight maps to its own Nunito file.
const nunito: Record<string, string> = {
  '600': 'Nunito_600SemiBold',
  '700': 'Nunito_700Bold',
  bold: 'Nunito_700Bold',
  '800': 'Nunito_800ExtraBold',
  '900': 'Nunito_800ExtraBold',
};

export const bodyFont = (weight?: string | number) => nunito[String(weight)] ?? 'Nunito_500Medium';

/**
 * Home screen text: Nunito unless the style already names a font.
 * Drawn at the design's size: the phone's font-size setting would otherwise enlarge the cards.
 */
export function Text({ style, ...props }: TextProps) {
  const flat = StyleSheet.flatten(style) ?? {};
  return (
    <RNText
      allowFontScaling={false}
      {...props}
      style={flat.fontFamily ? style : [style, { fontFamily: bodyFont(flat.fontWeight), fontWeight: 'normal' }]}
    />
  );
}
