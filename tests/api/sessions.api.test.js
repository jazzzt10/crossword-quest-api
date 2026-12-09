// HTTP tests of a whole game, from the lobby to /results. Every request goes through every layer.
const { app, request, bearer } = require('../setup/helpers');
const { sequelize } = require('../../src/models');

jest.setTimeout(60000);
afterAll(() => sequelize.close());

const API = '/api/v1';
const ACCOUNTS = ['2099-0001', '2099-0003', '2099-0002', '2099-1001', '2099-1002', '2099-1003', '2099-1004'];
const auth = {};

beforeAll(async () => {
  for (const id of ACCOUNTS) auth[id] = await bearer(id);
});

const post = (url, who, body) => {
  const r = request(app).post(`${API}${url}`);
  return (who ? r.set('Authorization', auth[who]) : r).send(body);
};
const get = (url, who) => {
  const r = request(app).get(`${API}${url}`);
  return who ? r.set('Authorization', auth[who]) : r;
};
const patch = (url, who, body) => request(app).patch(`${API}${url}`).set('Authorization', auth[who]).send(body);

const MARIA = '2099-0001';
const BEN = '2099-0003';
const RINA = '2099-1001';
const DALE = '2099-1002';
const PAO = '2099-1003';
const BEA = '2099-1004';

describe('the lobby', () => {
  let code;

  test('a host starts a game with a six-digit code, and it waits', async () => {
    const res = await post('/sessions', MARIA, { set_id: 1 });
    expect(res.status).toBe(201);
    expect(res.body.code).toMatch(/^[1-9][0-9]{5}$/);
    expect(res.body.status).toBe('WAITING');
    code = res.body.code;
  });

  test('a set that does not exist, a player, and another host are all refused', async () => {
    expect((await post('/sessions', MARIA, { set_id: 999999 })).body.error.code).toBe('QUESTION_SET_NOT_FOUND');
    expect((await post('/sessions', RINA, { set_id: 1 })).status).toBe(403);
    expect((await post('/sessions', BEN, { set_id: 1 })).status).toBe(403);
    expect((await post('/sessions', MARIA, {})).status).toBe(400);
  });

  test('a game is read by its code, with no login', async () => {
    const res = await get(`/sessions/${code}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ code, player_count: 0, max_players: 6 });
  });

  test('a code of five digits answers 400, and a code with no game answers 404', async () => {
    expect((await get('/sessions/12345')).status).toBe(400);
    const none = await get('/sessions/999999');
    expect(none.status).toBe(404);
    expect(none.body.error.code).toBe('SESSION_NOT_FOUND');
  });

  test('joining needs a login and a valid nickname', async () => {
    expect((await post(`/sessions/${code}/players`, null, { nickname: 'Nobody' })).status).toBe(401);
    expect((await post(`/sessions/${code}/players`, RINA, { nickname: 'a' })).status).toBe(400);
    expect((await post(`/sessions/${code}/players`, RINA, {})).status).toBe(400);
  });

  test('the first join is 201, and joining again is 200 with the same seat', async () => {
    const first = await post(`/sessions/${code}/players`, RINA, { nickname: 'Rina' });
    expect(first.status).toBe(201);
    expect(first.body).toMatchObject({ rejoined: false, player_color: 'RED' });
    expect(first.text).not.toMatch(/school_id|token|email/);

    const again = await post(`/sessions/${code}/players`, RINA, { nickname: 'Rina' });
    expect(again.status).toBe(200);
    expect(again.body.rejoined).toBe(true);
    expect(again.body.player_id).toBe(first.body.player_id);

    const other = await post(`/sessions/${code}/players`, RINA, { nickname: 'Another' });
    expect(other.body.player_id).toBe(first.body.player_id);
    expect(other.body.nickname).toBe('Rina');
  });

  test('a nickname that is taken answers 409 NICKNAME_TAKEN', async () => {
    const res = await post(`/sessions/${code}/players`, DALE, { nickname: 'Rina' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('NICKNAME_TAKEN');
  });

  test('a game can not start with one player', async () => {
    const res = await patch(`/sessions/${code}`, MARIA, { status: 'PLAYING' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('NOT_ENOUGH_PLAYERS');
  });

  test('the list of players shows nicknames, colors and scores only', async () => {
    await post(`/sessions/${code}/players`, DALE, { nickname: 'Dale' });
    const res = await get(`/sessions/${code}/players`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.text).not.toMatch(/school_id|token|email/);
  });

  test('another host and a bad status are refused', async () => {
    expect((await patch(`/sessions/${code}`, BEN, { status: 'PLAYING' })).status).toBe(403);
    expect((await patch(`/sessions/${code}`, MARIA, { status: 'DONE' })).status).toBe(400);
  });
});

describe('a whole game, from the first word to /results', () => {
  let code;
  const clue = {};

  beforeAll(async () => {
    code = (await post('/sessions', MARIA, { set_id: 1 })).body.code;
    await post(`/sessions/${code}/players`, RINA, { nickname: 'Rina' });
    await post(`/sessions/${code}/players`, DALE, { nickname: 'Dale' });
    await post(`/sessions/${code}/players`, PAO, { nickname: 'Pao' });
  });

  test('the board is closed until the game is running', async () => {
    const res = await get(`/sessions/${code}/clues`, RINA);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SESSION_NOT_RUNNING');
  });

  test('the host starts the game, and a new player can no longer join', async () => {
    const start = await patch(`/sessions/${code}`, MARIA, { status: 'PLAYING' });
    expect(start.status).toBe(200);
    expect(start.body.status).toBe('PLAYING');
    expect(start.body.started_at).not.toBeNull();

    const late = await post(`/sessions/${code}/players`, BEA, { nickname: 'Bea' });
    expect(late.status).toBe(409);
    expect(late.body.error.code).toBe('SESSION_NOT_JOINABLE');

    const back = await post(`/sessions/${code}/players`, RINA, { nickname: 'Rina' });
    expect(back.status).toBe(200);
  });

  test('the board shows each clue and the length of its answer, never the answer', async () => {
    const res = await get(`/sessions/${code}/clues`, RINA);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(5);
    expect(res.text).not.toMatch(/answer_text/);
    res.body.data.forEach((c) => expect(c).toHaveProperty('answer_length'));
    const byText = {
      'A building full of books you can borrow': 'library',
      'Take a book home for a while': 'borrow',
      'You read this, and it has pages': 'book',
      'A person who reads': 'reader',
      'Where books are placed in a row': 'shelf',
    };
    res.body.data.forEach((c) => { if (byText[c.clue_text]) clue[byText[c.clue_text]] = c.id; });
    expect(Object.keys(clue)).toHaveLength(5);
  });

  test('the board needs a login and a seat', async () => {
    expect((await get(`/sessions/${code}/clues`)).status).toBe(401);
    expect((await get(`/sessions/${code}/clues`, BEA)).status).toBe(403);
  });

  test('a wrong word is not saved and earns nothing', async () => {
    const res = await post(`/sessions/${code}/answers`, RINA, { clue_id: clue.library, answer: 'table' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ correct: false, points_awarded: 0 });
  });

  test('a right word answers 201, and the server decides the points', async () => {
    const res = await post(`/sessions/${code}/answers`, RINA, { clue_id: clue.library, answer: 'library' });
    expect(res.status).toBe(201);
    expect(res.body.correct).toBe(true);
    expect(res.body.points_awarded).toBeGreaterThanOrEqual(70);   // 7 letters x 10
    expect(res.body.points_awarded).toBeLessThanOrEqual(105);     // with the full speed bonus
    expect(res.body.score).toBe(res.body.points_awarded);
  });

  test('a clue that was already solved answers 409 CLUE_ALREADY_SOLVED', async () => {
    const res = await post(`/sessions/${code}/answers`, DALE, { clue_id: clue.library, answer: 'library' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CLUE_ALREADY_SOLVED');
  });

  test('other players solve other clues, and a word may be typed in any capitals', async () => {
    expect((await post(`/sessions/${code}/answers`, DALE, { clue_id: clue.borrow, answer: 'borrow' })).status).toBe(201);
    expect((await post(`/sessions/${code}/answers`, PAO, { clue_id: clue.shelf, answer: 'ShElF' })).status).toBe(201);
    const second = await post(`/sessions/${code}/answers`, PAO, { clue_id: clue.book, answer: 'book' });
    expect(second.status).toBe(201);
    expect(second.body.score).toBeGreaterThan(second.body.points_awarded);   // the score holds both words
  });

  test('bad answers are refused', async () => {
    expect((await post(`/sessions/${code}/answers`, RINA, { clue_id: clue.reader, answer: 're4der' })).status).toBe(400);
    expect((await post(`/sessions/${code}/answers`, RINA, { answer: 'reader' })).status).toBe(400);
    expect((await post(`/sessions/${code}/answers`, RINA, { clue_id: 999999, answer: 'reader' })).body.error.code).toBe('CLUE_NOT_FOUND');
  });

  test('the host, a player with no seat and a stranger can not answer', async () => {
    expect((await post(`/sessions/${code}/answers`, MARIA, { clue_id: clue.reader, answer: 'reader' })).status).toBe(403);
    expect((await post(`/sessions/${code}/answers`, BEA, { clue_id: clue.reader, answer: 'reader' })).status).toBe(403);
    expect((await post(`/sessions/${code}/answers`, null, { clue_id: clue.reader, answer: 'reader' })).status).toBe(401);
  });

  test('the board shows who solved what', async () => {
    const res = await get(`/sessions/${code}/clues`, DALE);
    expect(res.body.meta.solved).toBe(4);
    const solvers = res.body.data.filter((c) => c.solved).map((c) => c.solved_by).sort();
    expect(solvers).toEqual(['Dale', 'Pao', 'Pao', 'Rina']);
  });

  test('the leaderboard is public, and ranks follow the scores', async () => {
    const res = await get(`/sessions/${code}/leaderboard`);
    expect(res.status).toBe(200);
    expect(res.body.data[0]).toMatchObject({ nickname: 'Pao', rank: 1, words_solved: 2 });
    for (let i = 1; i < res.body.data.length; i += 1) {
      expect(res.body.data[i].score).toBeLessThanOrEqual(res.body.data[i - 1].score);
    }
    expect(res.body.meta.total).toBe(3);
  });

  test('the leaderboard accepts a limit between 1 and 50', async () => {
    const two = await get(`/sessions/${code}/leaderboard?limit=2`);
    expect(two.body.data).toHaveLength(2);
    expect(two.body.meta.total).toBe(3);
    expect((await get(`/sessions/${code}/leaderboard?limit=0`)).status).toBe(400);
    expect((await get('/sessions/999999/leaderboard')).status).toBe(404);
  });

  test('the host finishes the game, and then nobody can answer, join or restart it', async () => {
    const end = await patch(`/sessions/${code}`, MARIA, { status: 'FINISHED' });
    expect(end.status).toBe(200);
    expect(end.body.ended_at).not.toBeNull();
    expect((await patch(`/sessions/${code}`, MARIA, { status: 'PLAYING' })).body.error.code).toBe('INVALID_STATUS_CHANGE');
    expect((await post(`/sessions/${code}/answers`, RINA, { clue_id: clue.reader, answer: 'reader' })).body.error.code).toBe('SESSION_NOT_RUNNING');
    expect((await post(`/sessions/${code}/players`, BEA, { nickname: 'Bea' })).body.error.code).toBe('SESSION_ENDED');
  });

  test('the Hub reads the finished game in /results, but only with its key', async () => {
    expect((await get('/results')).body.error.code).toBe('HUB_KEY_REQUIRED');

    const res = await get('/results').set('X-Hub-Key', process.env.HUB_API_KEY);
    expect(res.status).toBe(200);
    const game = res.body.results.find((g) => g.session_code === code);
    expect(game).toBeDefined();
    expect(game.podium[0].nickname).toBe('Pao');
    const pao = game.players.find((p) => p.nickname === 'Pao');
    expect(pao).toMatchObject({ completed: true, rank: 1 });
  });

  test('/results ?since= keeps only the games that ended after it', async () => {
    const future = await get('/results?since=2999-01-01T00:00:00Z').set('X-Hub-Key', process.env.HUB_API_KEY);
    expect(future.status).toBe(200);
    expect(future.body.results).toEqual([]);
    const bad = await get('/results?since=yesterday').set('X-Hub-Key', process.env.HUB_API_KEY);
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('INVALID_SINCE');
  });
});

describe('a full game', () => {
  test('six players may sit, and the seventh answers 409 SESSION_FULL', async () => {
    const code = (await post('/sessions', MARIA, { set_id: 1 })).body.code;
    const six = [RINA, DALE, PAO, BEA, MARIA, BEN];
    for (let i = 0; i < six.length; i += 1) {
      const res = await post(`/sessions/${code}/players`, six[i], { nickname: `Player${i + 1}` });
      expect(res.status).toBe(201);
    }
    const seventh = await post(`/sessions/${code}/players`, '2099-0002', { nickname: 'Player7' });
    expect(seventh.status).toBe(409);
    expect(seventh.body.error.code).toBe('SESSION_FULL');
  });
});