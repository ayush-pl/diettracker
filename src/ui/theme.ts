import { useColorScheme } from 'react-native';

const light = {
  bg: '#F6F7F4',
  card: '#FFFFFF',
  text: '#1B1F1C',
  muted: '#667068',
  border: '#E2E5E0',
  primary: '#2F855A',
  primaryText: '#FFFFFF',
  track: '#E7EBE5',
  danger: '#C53030',
  protein: '#3B82C4',
  carbs: '#D69E2E',
  fat: '#C05680',
  fiber: '#4C8C4A',
  water: '#2B8CC4',
  over: '#DD6B20',
};

const dark: typeof light = {
  bg: '#111412',
  card: '#1B201D',
  text: '#ECEFEC',
  muted: '#9AA39C',
  border: '#2C332E',
  primary: '#5CC48A',
  primaryText: '#0B1A11',
  track: '#2A312C',
  danger: '#FC8181',
  protein: '#6FB1EA',
  carbs: '#ECC94B',
  fat: '#E58AB0',
  fiber: '#7CC47A',
  water: '#63B3ED',
  over: '#F6AD55',
};

export type Colors = typeof light;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}
