// The ranking rule, alone: equal scores share a rank and the next rank skips.
const { rankPlayers } = require('../../src/services/ranking');

const rankOf = (players) => Object.fromEntries(rankPlayers(players).map((p) => [p.nickname, p.rank]));

describe('rankPlayers', () => {
  test('the highest score gets rank 1', () => {
    expect(rankOf([{ nickname: 'A', score: 10 }, { nickname: 'B', score: 50 }])).toEqual({ B: 1, A: 2 });
  });

  test('equal scores share a rank and the next rank skips: 1, 2, 2, 4', () => {
    const ranks = rankOf([
      { nickname: 'A', score: 40 },
      { nickname: 'B', score: 100 },
      { nickname: 'C', score: 85 },
      { nickname: 'D', score: 85 },
    ]);
    expect(ranks).toEqual({ B: 1, C: 2, D: 2, A: 4 });
  });

  test('players with no points all share rank 1', () => {
    expect(rankOf([{ nickname: 'A', score: 0 }, { nickname: 'B', score: 0 }])).toEqual({ A: 1, B: 1 });
  });

  test('players with the same score are listed by nickname', () => {
    const names = rankPlayers([{ nickname: 'Zed', score: 5 }, { nickname: 'Abe', score: 5 }]).map((p) => p.nickname);
    expect(names).toEqual(['Abe', 'Zed']);
  });

  test('an empty list gives an empty list', () => {
    expect(rankPlayers([])).toEqual([]);
  });
});