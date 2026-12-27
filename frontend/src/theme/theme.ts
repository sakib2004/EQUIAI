import { Platform } from 'react-native';

export type ColorPalette = {
  cream: string;
  creamDark: string;
  ink: string;
  muted: string;
  border: string;
  white: string;
  track: string;
  coral: string;
  coralSoft: string;
  teal: string;
  tealSoft: string;
  gold: string;
  amber: string;
  amberSoft: string;
  green: string;
  greenSoft: string;
  red: string;
  redBorder: string;
  field: string;
  tint: string;
  tintBorder: string;
  amberBorder: string;
  greenBorder: string;
  tealBorder: string;
  yellow: string;
};

export const lightColors: ColorPalette = {
  cream: '#F7F3EB',
  creamDark: '#EFE8DC',
  ink: '#1A1A1A',
  muted: '#6B6560',
  border: '#E5DFD5',
  white: '#FFFFFF',
  track: '#F0EBE3',
  coral: '#E07A5F',
  coralSoft: '#F8E8E2',
  teal: '#6BB8A8',
  tealSoft: '#E4F4F0',
  gold: '#E8C07A',
  amber: '#C4922A',
  amberSoft: '#F7EFDC',
  green: '#3D8B6E',
  greenSoft: '#E3F2EC',
  red: '#C45C4A',
  redBorder: '#C45C4A',
  field: '#FBFAF7',
  tint: '#F3F1EC',
  tintBorder: '#E5DFD5',
  amberBorder: '#E5C98A',
  greenBorder: '#3D8B6E',
  tealBorder: '#6BB8A8',
  yellow: '#E8C07A',
};

export const darkColors: ColorPalette = {
  cream: '#12141A',
  creamDark: '#1A1D26',
  ink: '#F2EEE8',
  muted: '#9A9590',
  border: '#2A2E38',
  white: '#1E222C',
  track: '#252A35',
  coral: '#E8917A',
  coralSoft: '#3A2A26',
  teal: '#7BC4B6',
  tealSoft: '#1E3330',
  gold: '#E8C07A',
  amber: '#D4A84B',
  amberSoft: '#3A3220',
  green: '#5BA88A',
  greenSoft: '#1E322C',
  red: '#D47264',
  redBorder: '#D47264',
  field: '#252A35',
  tint: '#252A35',
  tintBorder: '#2A2E38',
  amberBorder: '#5A4A28',
  greenBorder: '#5BA88A',
  tealBorder: '#7BC4B6',
  yellow: '#E8C07A',
};

/** Default export for modules that still import static colors (light). Prefer useTheme(). */
export const colors = lightColors;

export type FontKey = 'reg' | 'med' | 'semi' | 'bold' | 'serif' | 'serifItalic';
export const fonts: Record<FontKey, string> = {
  reg: 'DMSans_400Regular',
  med: 'DMSans_500Medium',
  semi: 'DMSans_600SemiBold',
  bold: 'DMSans_700Bold',
  serif: 'CormorantGaramond_700Bold',
  serifItalic: 'CormorantGaramond_600SemiBold_Italic',
};

export const radius = { sm: 8, md: 12, lg: 16, xl: 20, full: 999, pill: 999 };

export const shadow: any = Platform.select({
  ios: { shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 20, shadowOffset: { width: 0, height: 8 } },
  android: { elevation: 3 },
  default: { boxShadow: '0 12px 40px rgba(0,0,0,0.12), 0 2px 8px rgba(0,0,0,0.06)' },
});

export const shadowSoft: any = Platform.select({
  ios: { shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
  android: { elevation: 1 },
  default: { boxShadow: '0 4px 16px rgba(0,0,0,0.08)' },
});

export const glassLight: any = Platform.select({
  default: {
    backgroundColor: 'rgba(255,255,255,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.55)',
    // @ts-ignore web
    backdropFilter: 'blur(18px)',
    // @ts-ignore web
    WebkitBackdropFilter: 'blur(18px)',
  },
  ios: { backgroundColor: 'rgba(255,255,255,0.85)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)' },
  android: { backgroundColor: 'rgba(255,255,255,0.92)', borderWidth: 1, borderColor: lightColors.border },
});

export const glassDark: any = Platform.select({
  default: {
    backgroundColor: 'rgba(30,34,44,0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    // @ts-ignore web
    backdropFilter: 'blur(20px)',
    // @ts-ignore web
    WebkitBackdropFilter: 'blur(20px)',
  },
  ios: { backgroundColor: 'rgba(30,34,44,0.92)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  android: { backgroundColor: darkColors.white, borderWidth: 1, borderColor: darkColors.border },
});

/** @deprecated use glass from useTheme */
export const glass = glassLight;
