import { StyleSheet, type StyleProp, type TextStyle } from 'react-native';

/**
 * Keeps a text's line tall enough when the consumer resizes it.
 *
 * Text components fix `lineHeight` from the theme tokens. If a consumer
 * passes a larger `fontSize` through `style` without a `lineHeight`, the
 * glyphs grow past the fixed line and get clipped (the top of the digits of
 * a big total, for example). This returns the `lineHeight` that keeps the
 * component's own ratio (`base.lineHeight / base.fontSize`) for the new size,
 * or `undefined` when there is nothing to fix: no override, no new
 * `fontSize`, or a `lineHeight` the consumer already chose.
 */
export function fitLineHeight(base: TextStyle, override: StyleProp<TextStyle>): TextStyle | undefined {
  if (!override || base.fontSize == null || base.lineHeight == null) return undefined;
  const flat = StyleSheet.flatten(override);
  if (flat?.fontSize == null || flat.lineHeight != null) return undefined;
  return { lineHeight: Math.round(flat.fontSize * (base.lineHeight / base.fontSize)) };
}
