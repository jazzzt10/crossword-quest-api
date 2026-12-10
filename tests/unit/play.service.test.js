// The rules of answering a clue, alone. Every repository is a mock, so nothing is written anywhere.
jest.mock('../../src/services/session.service', () => ({ findOrFail: jest.fn() }));
jest.mock('../../src/repositories/player.repository', () => ({
  findSeat: jest.fn(),
  listBySession: jest.fn(),
  addScore: jest.fn(),
}));
jest.mock('../../src/repositories/clue.repository', () => ({
  findInSet: jest.fn(),
  findAllBySet: jest.fn(),
  inTransaction: jest.fn(),
}));
jest.mock('../../src/repositories/solved-word.repository', () => ({
  findByClue: jest.fn(),
  findBySession: jest.fn(),
  create: jest.fn(),
}));

const sessionService = require('../../src/services/session.service');
const playerRepository = require('../../src/repositories/player.repository');
const clueRepository = require('../../src/repositories/clue.repository');
const solvedWordRepository = require('../../src/repositories/solved-word.repository');
const playService = require('../../src/services/play.service');

const PLAYER = { user_id: 20, role: 'PLAYER' };
const HOST = { user_id: 10, role: 'HOST' };
const SEAT = { player_id: 5, score: 0 };
const LIBRARY = { clue_id: 1, answer_text: 'LIBRARY', answer_length: 7 };

// A game that started ten minutes ago, so the speed bonus is used up and the points are exact.
const runningGame = () => ({ session_id: 1, host_id: 10, set_id: 1, status: 'PLAYING', started_at: new Date(Date.now() - 600000) });

describe('play.service answer', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    clueRepository.inTransaction.mockImplementation((work) => work({ fakeTransaction: true }));
    sessionService.findOrFail.mockResolvedValue(runningGame());
    playerRepository.findSeat.mockResolvedValue(SEAT);
    clueRepository.findInSet.mockResolvedValue(LIBRARY);
    solvedWordRepository.findByClue.mockResolvedValue(null);
  });

  test('an answer is refused when the caller has no seat, and nothing is saved', async () => {
    playerRepository.findSeat.mockResolvedValue(null);
    await expect(playService.answer('123456', 1, 'library', PLAYER)).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });
    expect(solvedWordRepository.create).not.toHaveBeenCalled();
    expect(playerRepository.addScore).not.toHaveBeenCalled();
  });

  test('the host runs the game but can not answer', async () => {
    playerRepository.findSeat.mockResolvedValue(null);
    await expect(playService.answer('123456', 1, 'library', HOST)).rejects.toMatchObject({ status: 403 });
    expect(solvedWordRepository.create).not.toHaveBeenCalled();
  });

  test('an answer is refused when the game is not running', async () => {
    sessionService.findOrFail.mockResolvedValue({ ...runningGame(), status: 'WAITING' });
    await expect(playService.answer('123456', 1, 'library', PLAYER)).rejects.toMatchObject({ status: 409, code: 'SESSION_NOT_RUNNING' });
    expect(solvedWordRepository.create).not.toHaveBeenCalled();
  });

  test('a clue that is not in the set of this game answers 404', async () => {
    clueRepository.findInSet.mockResolvedValue(null);
    await expect(playService.answer('123456', 999, 'library', PLAYER)).rejects.toMatchObject({ status: 404, code: 'CLUE_NOT_FOUND' });
  });

  test('a clue that was already solved answers 409 and saves nothing', async () => {
    solvedWordRepository.findByClue.mockResolvedValue({ id: 1 });
    await expect(playService.answer('123456', 1, 'library', PLAYER)).rejects.toMatchObject({ status: 409, code: 'CLUE_ALREADY_SOLVED' });
    expect(solvedWordRepository.create).not.toHaveBeenCalled();
  });

  test('a wrong word is not saved and the player may try again', async () => {
    const result = await playService.answer('123456', 1, 'table', PLAYER);
    expect(result).toMatchObject({ correct: false, points: 0 });
    expect(clueRepository.inTransaction).not.toHaveBeenCalled();
    expect(solvedWordRepository.create).not.toHaveBeenCalled();
  });

  test('a right word is saved with the points the server decides, in one transaction', async () => {
    playerRepository.addScore.mockResolvedValue({ score: 70 });
    const result = await playService.answer('123456', 1, '  Library ', PLAYER);

    expect(result).toMatchObject({ correct: true, points: 70, score: 70 });
    expect(solvedWordRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ player_id: 5, session_id: 1, clue_id: 1, points_awarded: 70 }),
      { fakeTransaction: true }
    );
    // the score is added inside the same transaction
    expect(playerRepository.addScore).toHaveBeenCalledWith(SEAT, 70, { fakeTransaction: true });
  });
});