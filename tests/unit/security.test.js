// Password hashing and login tokens, alone. The real bcrypt and the real jsonwebtoken.
const jwt = require('jsonwebtoken');
const env = require('../../src/config/env');
const password = require('../../src/security/password');
const token = require('../../src/security/token');

describe('password', () => {
  test('the stored value is a bcrypt hash, never the password', async () => {
    const stored = await password.hash('Plain-Pass-2026');
    expect(stored).not.toContain('Plain-Pass-2026');
    expect(stored).toHaveLength(60);
    expect(stored.startsWith('$2')).toBe(true);
  });

  test('the same password gets a different hash every time, because of the salt', async () => {
    const first = await password.hash('Same-Pass-2026');
    const second = await password.hash('Same-Pass-2026');
    expect(first).not.toBe(second);
  });

  test('the right password matches and a wrong one does not', async () => {
    const stored = await password.hash('Right-Pass-2026');
    expect(await password.matches('Right-Pass-2026', stored)).toBe(true);
    expect(await password.matches('Wrong-Pass-2026', stored)).toBe(false);
  });

  test('an account with no password hash can never log in', async () => {
    expect(await password.matches('anything-at-all-1', null)).toBe(false);
  });
});

describe('token', () => {
  test('a token holds the user id and the role', () => {
    const payload = token.verify(token.issue({ user_id: 7, role: 'HOST' }));
    expect(payload.sub).toBe('7');
    expect(payload.role).toBe('HOST');
  });

  test('a token that was changed is refused', () => {
    const good = token.issue({ user_id: 7, role: 'PLAYER' });
    const changed = good.slice(0, -2) + (good.endsWith('aa') ? 'bb' : 'aa');
    expect(() => token.verify(changed)).toThrow();
  });

  test('a token signed with another secret is refused', () => {
    const forged = jwt.sign({ sub: '1', role: 'ADMIN' }, 'not-the-real-secret', { algorithm: 'HS256' });
    expect(() => token.verify(forged)).toThrow();
  });

  test('an expired token is refused', () => {
    const old = jwt.sign({ sub: '1', role: 'PLAYER' }, env.jwt.secret, { algorithm: 'HS256', expiresIn: -10 });
    expect(() => token.verify(old)).toThrow(/expired/i);
  });
});