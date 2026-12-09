// HTTP tests of the question sets, their clues and their cover. Every request goes through every layer.
const fs = require('fs');
const path = require('path');
const { app, request, bearer } = require('../setup/helpers');
const { sequelize } = require('../../src/models');

jest.setTimeout(30000);
afterAll(() => sequelize.close());

const API = '/api/v1';
const COVERS = path.join(__dirname, '..', '..', 'uploads', 'covers');
const PNG = 'postman/fixtures/cover.png';

let maria;
let ben;
let rina;
let mariaId;
let counter = 0;
const uniqueName = (label) => `${label}-${Date.now()}-${(counter += 1)}`;

const makeSet = async (token = maria) => (await request(app).post(`${API}/question-sets`).set('Authorization', token).send({ name: uniqueName('Set') })).body;
const clueBody = (overrides = {}) => ({
  direction: 'ACROSS', start_row: 0, start_col: 0, clue_text: 'A building full of books', answer_text: 'library', ...overrides,
});

beforeAll(async () => {
  maria = await bearer('2099-0001');
  ben = await bearer('2099-0003');
  rina = await bearer('2099-1001');
  mariaId = (await request(app).get(`${API}/auth/me`).set('Authorization', maria)).body.user.id;
});

describe('question sets', () => {
  test('a host creates a set and becomes its owner, whatever host_id the body says', async () => {
    const res = await request(app).post(`${API}/question-sets`).set('Authorization', maria).send({ name: uniqueName('Own'), host_id: 99 });
    expect(res.status).toBe(201);
    expect(res.body.host_id).toBe(mariaId);
    expect(res.body).toHaveProperty('id');
  });

  test('the same name again answers 409 QUESTION_SET_NAME_TAKEN', async () => {
    const name = uniqueName('Twice');
    await request(app).post(`${API}/question-sets`).set('Authorization', maria).send({ name });
    const res = await request(app).post(`${API}/question-sets`).set('Authorization', maria).send({ name });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('QUESTION_SET_NAME_TAKEN');
  });

  test('a name that is too short answers 400', async () => {
    const res = await request(app).post(`${API}/question-sets`).set('Authorization', maria).send({ name: 'ab' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  test('a player gets 403 and no token gets 401', async () => {
    const asPlayer = await request(app).post(`${API}/question-sets`).set('Authorization', rina).send({ name: uniqueName('Nope') });
    expect(asPlayer.status).toBe(403);
    const noToken = await request(app).get(`${API}/question-sets`);
    expect(noToken.status).toBe(401);
  });

  test('the list is paged in a { data, meta } envelope', async () => {
    await makeSet();
    await makeSet();
    const res = await request(app).get(`${API}/question-sets?limit=1`).set('Authorization', maria);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.meta).toMatchObject({ page: 1, limit: 1 });
    expect(res.body.meta.pages).toBe(res.body.meta.total);
  });

  test('a search finds the set by its name, and a search with no match is an empty 200', async () => {
    const set = await makeSet();
    const found = await request(app).get(`${API}/question-sets?q=${set.name}`).set('Authorization', maria);
    expect(found.body.meta.total).toBe(1);
    expect(found.body.data[0].id).toBe(set.id);
    const none = await request(app).get(`${API}/question-sets?q=zzzzqxqx`).set('Authorization', maria);
    expect(none.status).toBe(200);
    expect(none.body.data).toEqual([]);
  });

  test('sort may only name an allowed column, and limit has a ceiling', async () => {
    const badSort = await request(app).get(`${API}/question-sets?sort=password_hash`).set('Authorization', maria);
    expect(badSort.status).toBe(400);
    const bigLimit = await request(app).get(`${API}/question-sets?limit=500`).set('Authorization', maria);
    expect(bigLimit.status).toBe(400);
    const pageZero = await request(app).get(`${API}/question-sets?page=0`).set('Authorization', maria);
    expect(pageZero.status).toBe(400);
  });

  test('another host can not read, rename or delete my set', async () => {
    const set = await makeSet();
    expect((await request(app).get(`${API}/question-sets/${set.id}`).set('Authorization', ben)).status).toBe(403);
    expect((await request(app).patch(`${API}/question-sets/${set.id}`).set('Authorization', ben).send({ name: uniqueName('Hack') })).status).toBe(403);
    expect((await request(app).delete(`${API}/question-sets/${set.id}`).set('Authorization', ben)).status).toBe(403);
  });

  test('a set that does not exist answers 404 QUESTION_SET_NOT_FOUND', async () => {
    const res = await request(app).get(`${API}/question-sets/999999`).set('Authorization', maria);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('QUESTION_SET_NOT_FOUND');
  });

  test('the owner renames a set, and an empty body answers 400', async () => {
    const set = await makeSet();
    const newName = uniqueName('Renamed');
    const res = await request(app).patch(`${API}/question-sets/${set.id}`).set('Authorization', maria).send({ name: newName });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe(newName);
    const empty = await request(app).patch(`${API}/question-sets/${set.id}`).set('Authorization', maria).send({});
    expect(empty.status).toBe(400);
  });

  test('a set that a game used can not be deleted: 409 QUESTION_SET_IN_USE', async () => {
    const res = await request(app).delete(`${API}/question-sets/1`).set('Authorization', maria);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('QUESTION_SET_IN_USE');
  });

  test('the owner deletes a set with 204, and then it is 404', async () => {
    const set = await makeSet();
    const gone = await request(app).delete(`${API}/question-sets/${set.id}`).set('Authorization', maria);
    expect(gone.status).toBe(204);
    const again = await request(app).get(`${API}/question-sets/${set.id}`).set('Authorization', maria);
    expect(again.status).toBe(404);
  });
});

describe('the clues of a set', () => {
  let set;
  let clue;

  beforeAll(async () => {
    set = await makeSet();
  });

  const url = () => `${API}/question-sets/${set.id}/clues`;

  test('the server capitalizes the answer and counts its letters', async () => {
    const res = await request(app).post(url()).set('Authorization', maria).send(clueBody());
    expect(res.status).toBe(201);
    expect(res.body.answer_text).toBe('LIBRARY');
    expect(res.body.answer_length).toBe(7);
    clue = res.body;
  });

  test('two clues can not start in the same cell and direction: 409 CLUE_POSITION_TAKEN', async () => {
    const res = await request(app).post(url()).set('Authorization', maria).send(clueBody({ answer_text: 'shelf' }));
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CLUE_POSITION_TAKEN');
  });

  test('the same cell in the other direction is allowed', async () => {
    const res = await request(app).post(url()).set('Authorization', maria).send(clueBody({ direction: 'DOWN', answer_text: 'book' }));
    expect(res.status).toBe(201);
  });

  test('an answer that does not fit the grid answers 400 CLUE_OUT_OF_GRID', async () => {
    const res = await request(app).post(url()).set('Authorization', maria).send(clueBody({ start_row: 3, start_col: 5 }));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('CLUE_OUT_OF_GRID');
  });

  test('an answer with a digit answers 400 VALIDATION_FAILED', async () => {
    const res = await request(app).post(url()).set('Authorization', maria).send(clueBody({ start_row: 5, answer_text: 'abc1' }));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  test('another host can not add or list clues of my set', async () => {
    expect((await request(app).post(url()).set('Authorization', ben).send(clueBody({ start_row: 8 }))).status).toBe(403);
    expect((await request(app).get(url()).set('Authorization', ben)).status).toBe(403);
  });

  test('the list of clues is paged in an envelope', async () => {
    const res = await request(app).get(url()).set('Authorization', maria);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(2);
    expect(res.body.meta.total).toBe(2);
  });

  test('the set can be read with its clues in one answer, and only with a known include', async () => {
    const res = await request(app).get(`${API}/question-sets/${set.id}?include=clues`).set('Authorization', maria);
    expect(res.status).toBe(200);
    expect(res.body.clues).toHaveLength(2);
    const plain = await request(app).get(`${API}/question-sets/${set.id}`).set('Authorization', maria);
    expect(plain.body).not.toHaveProperty('clues');
    const unknown = await request(app).get(`${API}/question-sets/${set.id}?include=choices`).set('Authorization', maria);
    expect(unknown.status).toBe(400);
  });

  test('changing an answer changes its length too', async () => {
    const res = await request(app).patch(`${url()}/${clue.id}`).set('Authorization', maria).send({ answer_text: 'shelf' });
    expect(res.status).toBe(200);
    expect(res.body.answer_text).toBe('SHELF');
    expect(res.body.answer_length).toBe(5);
  });

  test('a change that leaves the grid is refused, and an empty change answers 400', async () => {
    const out = await request(app).patch(`${url()}/${clue.id}`).set('Authorization', maria).send({ start_col: 8 });
    expect(out.status).toBe(400);
    expect(out.body.error.code).toBe('CLUE_OUT_OF_GRID');
    const empty = await request(app).patch(`${url()}/${clue.id}`).set('Authorization', maria).send({});
    expect(empty.status).toBe(400);
  });

  test('a clue that does not exist answers 404 CLUE_NOT_FOUND', async () => {
    const res = await request(app).patch(`${url()}/999999`).set('Authorization', maria).send({ clue_text: 'Nothing here' });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('CLUE_NOT_FOUND');
  });

  test('deleting a clue answers 204, and deleting it again answers 404', async () => {
    expect((await request(app).delete(`${url()}/${clue.id}`).set('Authorization', maria)).status).toBe(204);
    const again = await request(app).delete(`${url()}/${clue.id}`).set('Authorization', maria);
    expect(again.status).toBe(404);
    expect(again.body.error.code).toBe('CLUE_NOT_FOUND');
  });

  test('the seeded set that a game used is frozen: 409 QUESTION_SET_FROZEN', async () => {
    const res = await request(app).post(`${API}/question-sets/1/clues`).set('Authorization', maria).send(clueBody({ start_row: 9 }));
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('QUESTION_SET_FROZEN');
  });

  test('a set becomes frozen as soon as a game uses it', async () => {
    const game = await request(app).post(`${API}/sessions`).set('Authorization', maria).send({ set_id: set.id });
    expect(game.status).toBe(201);
    const add = await request(app).post(url()).set('Authorization', maria).send(clueBody({ start_row: 7 }));
    expect(add.status).toBe(409);
    expect(add.body.error.code).toBe('QUESTION_SET_FROZEN');
    const del = await request(app).delete(`${API}/question-sets/${set.id}`).set('Authorization', maria);
    expect(del.status).toBe(409);
    expect(del.body.error.code).toBe('QUESTION_SET_IN_USE');
  });
});

describe('the cover picture', () => {
  let set;
  const url = () => `${API}/question-sets/${set.id}/cover`;

  beforeAll(async () => {
    set = await makeSet();
  });

  test('a text file answers 400 INVALID_FILE_TYPE', async () => {
    const res = await request(app).put(url()).set('Authorization', maria)
      .attach('cover', Buffer.from('hello'), { filename: 'notes.txt', contentType: 'text/plain' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_FILE_TYPE');
  });

  test('a request with no file answers 400 COVER_REQUIRED', async () => {
    const res = await request(app).put(url()).set('Authorization', maria);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('COVER_REQUIRED');
  });

  test('a picture over 1 MB answers 413 FILE_TOO_LARGE', async () => {
    const res = await request(app).put(url()).set('Authorization', maria)
      .attach('cover', Buffer.alloc(1200000), { filename: 'big.png', contentType: 'image/png' });
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('FILE_TOO_LARGE');
  });

  test('a stranger is refused before any file is written to the disk', async () => {
    const before = fs.readdirSync(COVERS).length;
    const res = await request(app).put(url()).set('Authorization', ben).attach('cover', PNG);
    expect(res.status).toBe(403);
    expect(fs.readdirSync(COVERS).length).toBe(before);
  });

  test('a picture is saved under a name chosen by the server, and a new one replaces the old one', async () => {
    const first = await request(app).put(url()).set('Authorization', maria).attach('cover', PNG);
    expect(first.status).toBe(200);
    expect(first.body.cover).toMatch(new RegExp(`^/uploads/covers/set-${set.id}-.+\\.png$`));

    const shown = await request(app).get(first.body.cover);
    expect(shown.status).toBe(200);
    expect(shown.headers['content-type']).toMatch(/image\/png/);

    const second = await request(app).put(url()).set('Authorization', maria).attach('cover', PNG);
    expect(second.status).toBe(200);
    expect(second.body.cover).not.toBe(first.body.cover);
    expect((await request(app).get(first.body.cover)).status).toBe(404);

    fs.unlinkSync(path.join(COVERS, path.basename(second.body.cover)));   // leave the folder as we found it
  });
});