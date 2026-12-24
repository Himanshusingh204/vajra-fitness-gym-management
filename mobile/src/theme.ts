// Mirrors the web tokens: one burgundy accent, neutral graphite and off-white surfaces.
// Text and accent pairs are checked for WCAG AA (4.5:1) on both surface and background.

const light = {
  background: '#fdfaf6',
  surface: '#ffffff',
  surfaceMuted: '#f5eedf',
  border: '#e5ddd0',
  text: '#17181a',
  textMuted: '#585c63',
  accent: '#800020',
  onAccent: '#ffffff',
  accentSoft: '#f6e6ea',
  success: '#1d6b3f',
  successSoft: '#e3f2e8',
  warning: '#9a4300',
  warningSoft: '#fbefd9',
  danger: '#b42318',
  dangerSoft: '#fde8e6',
  info: '#1f5f8b',
  infoSoft: '#e2eef7',
};

export type Palette = typeof light;

const dark: Palette = {
  background: '#0d0d0d',
  surface: '#161616',
  surfaceMuted: '#222222',
  border: '#303030',
  text: '#f2f1ee',
  textMuted: '#a7aab0',
  accent: '#f87171',
  onAccent: '#1a0505',
  accentSoft: '#3a1a1a',
  success: '#6fd49a',
  successSoft: '#173323',
  warning: '#f2c063',
  warningSoft: '#3a2c12',
  danger: '#ff8a80',
  dangerSoft: '#3d1a18',
  info: '#8cc4ee',
  infoSoft: '#16293a',
};

export const palettes = { light, dark };

export const radius = { control: 10, card: 14, hero: 22, pill: 999 };

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export const fonts = {
  regular: 'Outfit_400Regular',
  medium: 'Outfit_500Medium',
  semibold: 'Outfit_600SemiBold',
  bold: 'Outfit_700Bold',
  extrabold: 'Outfit_800ExtraBold',
  display: 'BebasNeue_400Regular',
};

// Text and layers that sit on a photo look the same in both themes.
export const onPhoto = { text: '#ffffff', soft: '#f3e9ea', shade: 'rgba(12,10,10,0.5)', brand: 'rgba(92,0,24,0.78)' };

export const type = {
  display: { fontFamily: fonts.display, fontSize: 38, lineHeight: 38, letterSpacing: 0.6, textTransform: 'uppercase' as const },
  title: { fontFamily: fonts.extrabold, fontSize: 28, lineHeight: 34, letterSpacing: -0.5 },
  heading: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 25 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23 },
  label: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 20 },
  small: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
};

export const minTouch = 44;

// Content stops growing past this on tablets so lines stay readable.
export const maxContentWidth = 640;
export const wideContentWidth = 980;

export type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'accent';
