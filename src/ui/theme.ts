import { useColorScheme } from 'react-native';

/** Named after what they come from: steel thali, curry leaf, masoor, haldi, beet, palak. */
const light = {
  bg: '#EDF1EF',
  card: '#FFFFFF',
  text: '#16211C',
  muted: '#56655D',
  border: '#D9E0DC',
  primary: '#1F6E4A',
  primaryText: '#FFFFFF',
  primarySoft: '#DCEDE3',
  track: '#E2E8E5',
  rim: '#C9D2CE',
  plate: '#F8FAF9',
  bowl: '#E6ECE9',
  danger: '#B3261E',
  protein: '#D1512D',
  carbs: '#E0A100',
  fat: '#A8326B',
  fiber: '#5A8F29',
  water: '#1C74A8',
  over: '#B8430C',
  star: '#B77900',
  veg: '#2E7D32',
  egg: '#B77900',
  nonveg: '#9C2F1B',
};

const dark: typeof light = {
  bg: '#141A17',
  card: '#1F2824',
  text: '#EDF2EF',
  muted: '#A3B0A9',
  border: '#323D38',
  primary: '#6CCB97',
  primaryText: '#0C2218',
  primarySoft: '#24402F',
  track: '#303B36',
  rim: '#46534D',
  plate: '#1F2824',
  bowl: '#2F3A35',
  danger: '#FF9A90',
  protein: '#EE7A56',
  carbs: '#F0BC3A',
  fat: '#DD74A4',
  fiber: '#93C75C',
  water: '#6DB9E4',
  over: '#FFA36B',
  star: '#F0BC3A',
  veg: '#6FCB73',
  egg: '#F0BC3A',
  nonveg: '#F08A75',
};

export type Colors = typeof light;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}
