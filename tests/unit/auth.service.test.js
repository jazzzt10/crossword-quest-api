// The rules of accounts, alone. The user repository is replaced by a mock,
// so this test needs no database.
jest.mock('../../src/repositories/user.repository', () => ({
  findForLogin: jest.fn(),
  create: jest.fn(),
}));

const userRepository = require('../../src/repositories/user.repository');
const password = require('../../src/security/password');
const token = require('../../src/security/token');
const authService = require('../../src/services/auth.service');

describe('auth.service', () => {
  let storedHash;

  beforeAll(async () => {
    storedHash = await password.hash('Right-Pass-2026');
  });

  beforeEach(() => {
    jest.resetAllMocks();
  });

  test('a wrong password and an unknown school ID throw exactly the same error', async () => {
    userRepository.findForLogin.mockResolvedValueOnce({ user_id: 1, role: 'PLAYER', password_hash: storedHash });
    const wrongPassword = await authService.login('2099-0001', 'Wrong-Pass-2026').catch((e) => e);

    userRepository.findForLogin.mockResolvedValueOnce(null);
    const unknownAccount = await authService.login('2099-9999', 'Wrong-Pass-2026').catch((e) => e);

    expect(wrongPassword.status).toBe(401);
    expect(wrongPassword.code).toBe('INVALID_CREDENTIALS');
    expect(unknownAccount.status).toBe(wrongPassword.status);
    expect(unknownAccount.code).toBe(wrongPassword.code);
    expect(unknownAccount.message).toBe(wrongPassword.message);
  });

  test('an account with no password hash can not log in', async () => {
    userRepository.findForLogin.mockResolvedValueOnce({ user_id: 2, role: 'PLAYER', password_hash: null });
    await expect(authService.login('2099-0002', 'Right-Pass-2026')).rejects.toMatchObject({ status: 401, code: 'INVALID_CREDENTIALS' });
  });

  test('the right password gives a token that holds the user id and the role', async () => {
    userRepository.findForLogin.mockResolvedValueOnce({ user_id: 5, role: 'HOST', password_hash: storedHash });
    const result = await authService.login('2099-0003', 'Right-Pass-2026');
    const payload = token.verify(result.token);
    expect(payload.sub).toBe('5');
    expect(payload.role).toBe('HOST');
    expect(result.expiresIn).toBeGreaterThan(0);
  });

  test('register hashes the password and always makes a PLAYER, even when ADMIN is asked for', async () => {
    userRepository.create.mockImplementation(async (data) => data);
    await authService.register({
      school_id: '2099-7777',
      full_name: 'New Person',
      email: 'new.person@crosswordquest.test',
      password: 'Plain-Pass-2026',
      role: 'ADMIN',
    });
    const saved = userRepository.create.mock.calls[0][0];
    expect(saved.role).toBe('PLAYER');
    expect(saved.password_hash).toHaveLength(60);
    expect(saved.password_hash).not.toBe('Plain-Pass-2026');
    expect(saved).not.toHaveProperty('password');
  });
});