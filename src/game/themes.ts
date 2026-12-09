import { TetrominoType, ThemeId } from './types';

export interface PieceStyle {
  fill: string;
  light: string;
  dark: string;
  pattern?: 'solid' | 'dot' | 'hatch' | 'hollow';
}

export interface RetroTheme {
  id: ThemeId;
  name: string;
  shortName: string;
  cabinetBg: string;
  bezelBg: string;
  bezelBorder: string;
  screenBg: string;
  gridLine: string;
  textPrimary: string;
  textMuted: string;
  accent: string;
  accentText: string;
  danger: string;
  ghostStroke: string;
  ghostFill: string;
  pieces: Record<TetrominoType, PieceStyle>;
}

export const RETRO_THEMES: Record<ThemeId, RetroTheme> = {
  arcade: {
    id: 'arcade',
    name: '1989 CRT 컬러',
    shortName: 'CRT 컬러',
    cabinetBg: '#0E1015',
    bezelBg: '#171B24',
    bezelBorder: '#2B3242',
    screenBg: '#090C10',
    gridLine: '#151B26',
    textPrimary: '#F1F5F9',
    textMuted: '#94A3B8',
    accent: '#F59E0B',
    accentText: '#0F172A',
    danger: '#EF4444',
    ghostStroke: 'rgba(226, 232, 240, 0.35)',
    ghostFill: 'rgba(226, 232, 240, 0.06)',
    pieces: {
      I: { fill: '#22D3EE', light: '#A5F3FC', dark: '#0E7490', pattern: 'solid' },
      O: { fill: '#FACC15', light: '#FEF08A', dark: '#A16207', pattern: 'solid' },
      T: { fill: '#A855F7', light: '#E9D5FF', dark: '#6B21A8', pattern: 'solid' },
      S: { fill: '#22C55E', light: '#BBF7D0', dark: '#15803D', pattern: 'solid' },
      Z: { fill: '#EF4444', light: '#FECACA', dark: '#991B1B', pattern: 'solid' },
      J: { fill: '#3B82F6', light: '#BFDBFE', dark: '#1D4ED8', pattern: 'solid' },
      L: { fill: '#F97316', light: '#FED7AA', dark: '#C2410C', pattern: 'solid' },
    },
  },
  pocket: {
    id: 'pocket',
    name: '포켓 LCD 그린',
    shortName: '포켓 LCD',
    cabinetBg: '#1D221B',
    bezelBg: '#4A5240',
    bezelBorder: '#69725C',
    screenBg: '#9BBC0F',
    gridLine: '#8BAC0F',
    textPrimary: '#0F380F',
    textMuted: '#306230',
    accent: '#0F380F',
    accentText: '#9BBC0F',
    danger: '#0F380F',
    ghostStroke: 'rgba(15, 56, 15, 0.45)',
    ghostFill: 'rgba(15, 56, 15, 0.08)',
    pieces: {
      I: { fill: '#306230', light: '#8BAC0F', dark: '#0F380F', pattern: 'hollow' },
      O: { fill: '#0F380F', light: '#8BAC0F', dark: '#0F380F', pattern: 'solid' },
      T: { fill: '#306230', light: '#9BBC0F', dark: '#0F380F', pattern: 'dot' },
      S: { fill: '#306230', light: '#8BAC0F', dark: '#0F380F', pattern: 'hatch' },
      Z: { fill: '#0F380F', light: '#306230', dark: '#0F380F', pattern: 'dot' },
      J: { fill: '#306230', light: '#9BBC0F', dark: '#0F380F', pattern: 'solid' },
      L: { fill: '#0F380F', light: '#8BAC0F', dark: '#0F380F', pattern: 'hollow' },
    },
  },
  amber: {
    id: 'amber',
    name: '앰버 터미널',
    shortName: '앰버 CRT',
    cabinetBg: '#110D07',
    bezelBg: '#1F170D',
    bezelBorder: '#3D2D18',
    screenBg: '#0C0803',
    gridLine: '#231708',
    textPrimary: '#FFB000',
    textMuted: '#B37400',
    accent: '#FFB000',
    accentText: '#110D07',
    danger: '#FF5E00',
    ghostStroke: 'rgba(255, 176, 0, 0.4)',
    ghostFill: 'rgba(255, 176, 0, 0.06)',
    pieces: {
      I: { fill: '#FFB000', light: '#FFE082', dark: '#8C5800', pattern: 'hollow' },
      O: { fill: '#FF9500', light: '#FFD180', dark: '#7A4200', pattern: 'solid' },
      T: { fill: '#FFC433', light: '#FFF0B3', dark: '#996B00', pattern: 'dot' },
      S: { fill: '#E69900', light: '#FFD266', dark: '#6E4600', pattern: 'hatch' },
      Z: { fill: '#FF7B00', light: '#FFBA73', dark: '#803800', pattern: 'dot' },
      J: { fill: '#FFB000', light: '#FFE082', dark: '#805000', pattern: 'solid' },
      L: { fill: '#FF9E1B', light: '#FFD79A', dark: '#804B00', pattern: 'hollow' },
    },
  },
};
