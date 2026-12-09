// The scoring rule, alone. No database and no mock: it is a pure function.
const { pointsFor, GAME_SECONDS, POINTS_PER_LETTER } = require('../../src/services/scoring');

describe('pointsFor', () => {
  const base = (letters) => letters * POINTS_PER_LETTER;

  test('an answer at 0 ms gets the full speed bonus, 1.5 times the base', () => {
    expect(pointsFor(7, 0)).toBe(105);
  });

  test('half-way through the limit gets 1.25 times the base', () => {
    expect(pointsFor(7, (GAME_SECONDS * 1000) / 2)).toBe(88); // 70 x 1.25 = 87.5, rounded
  });

  test('an answer exactly at the limit gets 1.0 times the base', () => {
    expect(pointsFor(7, GAME_SECONDS * 1000)).toBe(base(7));
  });

  test('one millisecond after the limit still gets the base, never less', () => {
    expect(pointsFor(7, GAME_SECONDS * 1000 + 1)).toBe(base(7));
    expect(pointsFor(7, 60 * 60 * 1000)).toBe(base(7));
  });

  test('a time before the game started counts as 0 ms', () => {
    expect(pointsFor(7, -5)).toBe(105);
  });

  test('a longer word is worth more at the same time', () => {
    expect(pointsFor(7, 1000)).toBeGreaterThan(pointsFor(4, 1000));
  });

  test('the speed bonus lasts ten minutes', () => {
    expect(GAME_SECONDS).toBe(600);
  });
});