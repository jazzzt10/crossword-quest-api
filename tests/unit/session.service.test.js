// The rules of a game session, alone. Every repository is a mock.
jest.mock('../../src/repositories/session.repository', () => ({
  findByCode: jest.fn(),
  createWithGrid: jest.fn(),
  update: jest.fn(),
}));
jest.mock('../../src/repositories/player.repository', () => ({ countBySession: jest.fn() }));
jest.mock('../../src/repositories/question-set.repository', () => ({ findById: jest.fn() }));
jest.mock('../../src/repositories/clue.repository', () => ({ countBySet: jest.fn() }));

const sessionRepository = require('../../src/repositories/session.repository');
const playerRepository = require('../../src/repositories/player.repository');
const clueRepository = require('../../src/repositories/clue.repository');
const sessionService = require('../../src/services/session.service');

const HOST = { user_id: 10, role: 'HOST' };
const OTHER_HOST = { user_id: 99, role: 'HOST' };

const gameIn = (status) => ({ session_id: 1, host_id: 10, set_id: 1, status });

describe('session.service changeStatus', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    sessionRepository.update.mockImplementation(async (session, changes) => ({ ...session, ...changes }));
  });

  test('a game that does not exist answers 404', async () => {
    sessionRepository.findByCode.mockResolvedValue(null);
    await expect(sessionService.changeStatus('123456', 'PLAYING', HOST)).rejects.toMatchObject({ status: 404, code: 'SESSION_NOT_FOUND' });
  });

  test('another host can not change the status of my game', async () => {
    sessionRepository.findByCode.mockResolvedValue(gameIn('WAITING'));
    await expect(sessionService.changeStatus('123456', 'PLAYING', OTHER_HOST)).rejects.toMatchObject({ status: 403 });
    expect(sessionRepository.update).not.toHaveBeenCalled();
  });

  test('a game only moves forward: FINISHED can not become PLAYING', async () => {
    sessionRepository.findByCode.mockResolvedValue(gameIn('FINISHED'));
    await expect(sessionService.changeStatus('123456', 'PLAYING', HOST)).rejects.toMatchObject({ status: 409, code: 'INVALID_STATUS_CHANGE' });
    expect(sessionRepository.update).not.toHaveBeenCalled();
  });

  test('a question set with no clues can not be played', async () => {
    sessionRepository.findByCode.mockResolvedValue(gameIn('WAITING'));
    clueRepository.countBySet.mockResolvedValue(0);
    await expect(sessionService.changeStatus('123456', 'PLAYING', HOST)).rejects.toMatchObject({ status: 409, code: 'SET_HAS_NO_CLUES' });
    expect(sessionRepository.update).not.toHaveBeenCalled();
  });

  test('a game with one player can not start', async () => {
    sessionRepository.findByCode.mockResolvedValue(gameIn('WAITING'));
    clueRepository.countBySet.mockResolvedValue(5);
    playerRepository.countBySession.mockResolvedValue(1);
    await expect(sessionService.changeStatus('123456', 'PLAYING', HOST)).rejects.toMatchObject({ status: 409, code: 'NOT_ENOUGH_PLAYERS' });
    expect(sessionRepository.update).not.toHaveBeenCalled();
  });

  test('a game with clues and two players starts, and the start time is saved', async () => {
    sessionRepository.findByCode.mockResolvedValue(gameIn('WAITING'));
    clueRepository.countBySet.mockResolvedValue(5);
    playerRepository.countBySession.mockResolvedValue(2);
    const result = await sessionService.changeStatus('123456', 'PLAYING', HOST);
    expect(result.status).toBe('PLAYING');
    expect(sessionRepository.update.mock.calls[0][1].started_at).toBeInstanceOf(Date);
  });

  test('finishing a game saves the end time', async () => {
    sessionRepository.findByCode.mockResolvedValue(gameIn('PLAYING'));
    const result = await sessionService.changeStatus('123456', 'FINISHED', HOST);
    expect(result.status).toBe('FINISHED');
    expect(sessionRepository.update.mock.calls[0][1].ended_at).toBeInstanceOf(Date);
  });
});