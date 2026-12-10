// HTTP tests of the accounts. Each request goes through every layer, to the test database.
const { app, request, bearer } = require('../setup/helpers');
const { sequelize } = require('../../src/models');

jest.setTimeout(30000);
afterAll(() => sequelize.close());

const API = '/api/v1';
const PASSWORD = 'Test-Pass-2026';

// Every test makes its own school ID, so no test depends on the data of another one.
let seq = (Date.now() % 800000) + 100000;
const nextAccount = () => {
  seq += 1;
  return { school_id: `2099-${seq}`, full_name: 'Test Person', email: `test.${seq}@crosswordquest.test`, password: PASSWORD };
};
const register = (account) => request(app).post(`${API}/auth/register`).send(account);
const login = (schoolId, password) => request(app).post(`${API}/auth/login`).send({ school_id: schoolId, password });

describe('POST /auth/register', () => {
  test('answers 201 with the account, and never the password or its hash', async () => {
    const account = nextAccount();
    const res = await register(account);
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ school_id: account.school_id, email: account.email });
    expect(res.text).not.toMatch(/password|\$2[aby]\$/i);
  });

  test('a new account is a PLAYER, even when the body asks for ADMIN', async () => {
    const res = await register({ ...nextAccount(), role: 'ADMIN' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('PLAYER');
  });

  test('a taken school ID answers 409 SCHOOL_ID_TAKEN', async () => {
    const account = nextAccount();
    await register(account);
    const res = await register({ ...account, email: `other.${account.email}` });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SCHOOL_ID_TAKEN');
  });

  test('a taken email answers 409 EMAIL_TAKEN', async () => {
    const account = nextAccount();
    await register(account);
    const res = await register({ ...nextAccount(), email: account.email });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  test('a weak password answers 400 and names the field', async () => {
    const res = await register({ ...nextAccount(), password: 'abc' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.details[0].field).toBe('password');
  });

  test('a password with no number answers 400', async () => {
    const res = await register({ ...nextAccount(), password: 'OnlyLettersHere' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });
});

describe('POST /auth/login', () => {
  const account = nextAccount();

  beforeAll(() => register(account));

  test('answers 200 with a token of three parts', async () => {
    const res = await login(account.school_id, PASSWORD);
    expect(res.status).toBe(200);
    expect(res.body.token.split('.')).toHaveLength(3);
    expect(res.body.token_type).toBe('Bearer');
    expect(res.body.user.school_id).toBe(account.school_id);
    expect(res.text).not.toMatch(/password|\$2[aby]\$/i);
  });

  test('a wrong password and an unknown school ID get exactly the same answer', async () => {
    const wrongPassword = await login(account.school_id, 'Wrong-Pass-2026');
    const unknownAccount = await login('2099-99999', 'Wrong-Pass-2026');
    expect(wrongPassword.status).toBe(401);
    expect(wrongPassword.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(unknownAccount.status).toBe(wrongPassword.status);
    expect(unknownAccount.body).toEqual(wrongPassword.body);
  });

  test('a login without a password answers 400', async () => {
    const res = await request(app).post(`${API}/auth/login`).send({ school_id: account.school_id });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });
});

describe('GET /auth/me', () => {
  test('answers 200 with the account of the token', async () => {
    const res = await request(app).get(`${API}/auth/me`).set('Authorization', await bearer('2099-0001'));
    expect(res.status).toBe(200);
    expect(res.body.user.school_id).toBe('2099-0001');
    expect(res.body.user.role).toBe('HOST');
  });

  test('no token answers 401 AUTH_REQUIRED', async () => {
    const res = await request(app).get(`${API}/auth/me`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('AUTH_REQUIRED');
  });

  test('a changed token answers 401 INVALID_TOKEN', async () => {
    const good = (await bearer('2099-0001')).replace('Bearer ', '');
    const changed = good.slice(0, -2) + (good.endsWith('xx') ? 'yy' : 'xx');
    const res = await request(app).get(`${API}/auth/me`).set('Authorization', `Bearer ${changed}`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_TOKEN');
  });

  test('the old X-Demo-User header no longer works', async () => {
    const res = await request(app).get(`${API}/auth/me`).set('X-Demo-User', '2099-0001');
    expect(res.status).toBe(401);
  });
});

describe('/users, for admins only', () => {
  let admin;
  let adminId;
  let newcomerId;

  beforeAll(async () => {
    admin = await bearer('2099-0002');
    adminId = (await request(app).get(`${API}/auth/me`).set('Authorization', admin)).body.user.id;
    newcomerId = (await register(nextAccount())).body.user.id;
  });

  test('a player gets 403 FORBIDDEN', async () => {
    const res = await request(app).get(`${API}/users`).set('Authorization', await bearer('2099-1001'));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  test('no token gets 401', async () => {
    const res = await request(app).get(`${API}/users`);
    expect(res.status).toBe(401);
  });

  test('an admin lists the accounts, with no password hash', async () => {
    const res = await request(app).get(`${API}/users`).set('Authorization', admin);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.text).not.toMatch(/password|\$2[aby]\$/i);
  });

  test('a host can not promote an account', async () => {
    const res = await request(app).patch(`${API}/users/${newcomerId}/role`)
      .set('Authorization', await bearer('2099-0001')).send({ role: 'HOST' });
    expect(res.status).toBe(403);
  });

  test('an admin promotes an account to HOST', async () => {
    const res = await request(app).patch(`${API}/users/${newcomerId}/role`).set('Authorization', admin).send({ role: 'HOST' });
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('HOST');
  });

  test('a role that does not exist answers 400', async () => {
    const res = await request(app).patch(`${API}/users/${newcomerId}/role`).set('Authorization', admin).send({ role: 'TEACHER' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  test('an account that does not exist answers 404 USER_NOT_FOUND', async () => {
    const res = await request(app).patch(`${API}/users/999999/role`).set('Authorization', admin).send({ role: 'HOST' });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('USER_NOT_FOUND');
  });

  test('an admin can not change their own role', async () => {
    const res = await request(app).patch(`${API}/users/${adminId}/role`).set('Authorization', admin).send({ role: 'PLAYER' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CANNOT_CHANGE_OWN_ROLE');
  });
});