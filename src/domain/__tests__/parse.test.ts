import { amountLabel, parseAmount } from '../parse';
import { mealForHour } from '../types';

it.each([
  ['1', 1], ['1.5', 1.5], ['0,5', 0.5], ['1/2', 0.5], ['1 1/2', 1.5], ['1½', 1.5], ['¼', 0.25], ['.5', 0.5], ['2.', 2],
  ['', NaN], ['abc', NaN], ['1/0', NaN], ['-2', NaN], ['5..2', NaN],
])('parses %s', (s, n) => expect(parseAmount(s)).toBe(n));

it('writes amounts naturally', () => {
  expect(amountLabel(2, 'piece')).toBe('2 pieces');
  expect(amountLabel(0.5, 'katori')).toBe('0.5 katori');
  expect(amountLabel(2, 'glass')).toBe('2 glasses');
  expect(amountLabel(100, 'g')).toBe('100 g');
});

it('guesses the meal from the time', () => {
  expect([8, 13, 17, 21, 1].map(mealForHour)).toEqual(['breakfast', 'lunch', 'snack', 'dinner', 'dinner']);
});
