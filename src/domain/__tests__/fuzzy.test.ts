import { editDistance, fuzzyScore, soundKey, soundKeys } from '../fuzzy';

describe('fuzzy matching', () => {
  it.each([
    ['sabzi', 'sabji'], ['chawal', 'chaval'], ['daal', 'dal'], ['bhindi', 'bindi'], ['paneer', 'panir'], ['chhole', 'chole'],
    ['phulka', 'fulka'], ['poori', 'puri'], ['idly', 'idli'],
  ])('treats %s and %s as the same', (a, b) => expect(soundKey(a)).toBe(soundKey(b)));

  it('measures typos', () => {
    expect(editDistance('panre', 'paner', 2)).toBe(1); // swapped letters
    expect(editDistance('dosa', 'dosa', 1)).toBe(0);
    expect(editDistance('samosa', 'idli', 2)).toBe(3); // gave up
  });

  it('ranks real matches over typos and rejects unrelated words', () => {
    const score = (q: string, name: string) => fuzzyScore(soundKeys(q), soundKeys(name), []);
    expect(score('masla dosa', 'Masala Dosa').complete).toBe(true);
    expect(score('dosa', 'Dosa').score).toBeGreaterThan(score('dosa', 'Samosa').score);
    expect(score('pizza', 'Idli').complete).toBe(false);
    expect(score('dal', 'Dahi').complete).toBe(false);
  });
});
