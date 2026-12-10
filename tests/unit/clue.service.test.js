// The rules of clues, alone. Every repository is a mock.
jest.mock('../../src/repositories/question-set.repository', () => ({
  findById: jest.fn(),
  findByIdForUpdate: jest.fn(),
}));
jest.mock('../../src/repositories/session.repository', () => ({ countBySet: jest.fn() }));
jest.mock('../../src/repositories/clue.repository', () => ({
  inTransaction: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  findInSet: jest.fn(),
  remove: jest.fn(),
  findPage: jest.fn(),
}));

const questionSetRepository = require('../../src/repositories/question-set.repository');
const sessionRepository = require('../../src/repositories/session.repository');
const clueRepository = require('../../src/repositories/clue.repository');
const clueService = require('../../src/services/clue.service');

const OWNER = { user_id: 10, role: 'HOST' };
const STRANGER = { user_id: 99, role: 'HOST' };
const ADMIN = { user_id: 98, role: 'ADMIN' };
const TRANSACTION = { fakeTransaction: true };

const clue = (overrides = {}) => ({
  direction: 'ACROSS',
  start_row: 0,
  start_col: 0,
  clue_text: 'A building full of books',
  answer_text: 'library',
  ...overrides,
});

describe('clue.service', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    clueRepository.inTransaction.mockImplementation((work) => work(TRANSACTION));
    clueRepository.create.mockImplementation(async (data) => data);
    questionSetRepository.findByIdForUpdate.mockResolvedValue({ set_id: 1, host_id: 10 });
    sessionRepository.countBySet.mockResolvedValue(0);
  });

  test('the server capitalizes the answer and counts its letters', async () => {
    const saved = await clueService.create(1, clue(), OWNER);
    expect(saved.answer_text).toBe('LIBRARY');
    expect(saved.answer_length).toBe(7);
    expect(saved.set_id).toBe(1);
    expect(clueRepository.create).toHaveBeenCalledWith(expect.anything(), TRANSACTION);
  });

  test('an answer that fits the grid exactly is accepted, and one cell more is refused', async () => {
    await expect(clueService.create(1, clue({ direction: 'DOWN', start_row: 6, answer_text: 'book' }), OWNER)).resolves.toBeDefined();
    await expect(clueService.create(1, clue({ direction: 'DOWN', start_row: 7, answer_text: 'book' }), OWNER))
      .rejects.toMatchObject({ status: 400, code: 'CLUE_OUT_OF_GRID' });
  });

  test('an ACROSS answer that leaves the grid is refused and nothing is saved', async () => {
    clueRepository.create.mockClear();
    await expect(clueService.create(1, clue({ start_col: 5 }), OWNER)).rejects.toMatchObject({ status: 400, code: 'CLUE_OUT_OF_GRID' });
    expect(clueRepository.create).not.toHaveBeenCalled();
  });

  test('a question set that a game used is frozen', async () => {
    sessionRepository.countBySet.mockResolvedValue(1);
    await expect(clueService.create(1, clue(), OWNER)).rejects.toMatchObject({ status: 409, code: 'QUESTION_SET_FROZEN' });
    expect(clueRepository.create).not.toHaveBeenCalled();
  });

  test('another host can not change the clues of my set', async () => {
    await expect(clueService.create(1, clue(), STRANGER)).rejects.toMatchObject({ status: 403 });
    expect(clueRepository.create).not.toHaveBeenCalled();
  });

  test('an admin may change the clues of any set', async () => {
    await expect(clueService.create(1, clue(), ADMIN)).resolves.toBeDefined();
  });

  test('a question set that does not exist answers 404', async () => {
    questionSetRepository.findByIdForUpdate.mockResolvedValue(null);
    await expect(clueService.create(1, clue(), OWNER)).rejects.toMatchObject({ status: 404, code: 'QUESTION_SET_NOT_FOUND' });
  });

  test('a change with nothing in it is refused before any transaction starts', async () => {
    await expect(clueService.update(1, 5, {}, OWNER)).rejects.toMatchObject({ status: 400, code: 'VALIDATION_FAILED' });
    expect(clueRepository.inTransaction).not.toHaveBeenCalled();
  });

  test('a change is checked on the clue as it will be, so a longer answer can leave the grid', async () => {
    clueRepository.findInSet.mockResolvedValue({
      clue_id: 5, direction: 'ACROSS', start_row: 0, start_col: 8, clue_text: 'Short', answer_text: 'AB',
    });
    await expect(clueService.update(1, 5, { answer_text: 'library' }, OWNER)).rejects.toMatchObject({ status: 400, code: 'CLUE_OUT_OF_GRID' });
    expect(clueRepository.update).not.toHaveBeenCalled();
  });
});