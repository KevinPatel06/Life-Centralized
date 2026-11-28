// DM Sans for everything (Bento look). The font files ship inside the app bundle.
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { DMSans_600SemiBold } from '@expo-google-fonts/dm-sans/600SemiBold';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';

export const FONT_ASSETS = {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
};

export type Weight = 400 | 500 | 600 | 700;

/** Static font files: the weight is chosen by family name, not fontWeight. Display text is the same family, set heavier. */
export function font(kind: 'display' | 'body', weight: Weight): string {
  const w = kind === 'display' ? Math.max(weight, 600) : weight;
  return { 400: 'DMSans_400Regular', 500: 'DMSans_500Medium', 600: 'DMSans_600SemiBold', 700: 'DMSans_700Bold' }[w as Weight];
}
