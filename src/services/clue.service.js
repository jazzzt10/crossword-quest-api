// The rules of clues. No req, no res, no queries here.
const questionSetRepository = require('../repositories/question-set.repository');
const sessionRepository = require('../repositories/session.repository');
const clueRepository = require('../repositories/clue.repository');
const questionSetService = require('./question-set.service');
const { notFound, forbidden, conflict, badRequest } = require('../errors/app-error');

// crossword_grids.size defaults to 10.
const GRID_SIZE = 10;

// Rule: the answer is kept in capitals and the server counts its letters.
// Rule: the answer must fit inside the grid, going across or down from its first cell.
function shape(clue) {
  const answer = clue.answer_text.trim().toUpperCase();
  const length = answer.length;
  const lastCell = (clue.direction === 'ACROSS' ? clue.start_col : clue.start_row) + length;
  if (lastCell > GRID_SIZE) {
    throw badRequest(
      'CLUE_OUT_OF_GRID',
      `A ${length}-letter ${clue.direction} answer from row ${clue.start_row}, column ${clue.start_col} does not fit in a ${GRID_SIZE} by ${GRID_SIZE} grid.`
    );
  }
  return { ...clue, answer_text: answer, answer_length: length };
}

// Runs one change to a set's clues inside a transaction.
// The set row is locked first, so a game cannot start using the set while we change it.
// Rule: a set that a game already used is frozen, so a played game never changes under its players.
function changeClues(setId, user, work) {
  return clueRepository.inTransaction(async (t) => {
    const set = await questionSetRepository.findByIdForUpdate(setId, t);
    if (!set) throw notFound('QUESTION_SET_NOT_FOUND', `No question set has the id ${setId}.`);
    if (!questionSetService.isOwner(set, user)) throw forbidden('This question set belongs to another host.');
    if ((await sessionRepository.countBySet(set.set_id, t)) > 0) {
      throw conflict('QUESTION_SET_FROZEN', 'A game already used this question set, so its clues can no longer change.');
    }
    return work(set, t);
  });
}

async function list(setId, options, user) {
  const set = await questionSetService.findOwned(setId, user);
  return clueRepository.findPage({ setId: set.set_id, ...options });
}

function create(setId, data, user) {
  return changeClues(setId, user, (set, t) =>
    clueRepository.create({ ...shape(data), set_id: set.set_id }, t)
  );
}

async function update(setId, clueId, changes, user) {
  if (Object.keys(changes).length === 0) {
    throw badRequest('VALIDATION_FAILED', 'Send at least one of: direction, start_row, start_col, clue_text, answer_text.');
  }
  return changeClues(setId, user, async (set, t) => {
    const clue = await clueRepository.findInSet(set.set_id, clueId, t);
    if (!clue) throw notFound('CLUE_NOT_FOUND', `No clue ${clueId} in question set ${setId}.`);
    // Start from the clue as it is, apply the changes, and check the rules on the result.
    const merged = shape({
      direction: clue.direction,
      start_row: clue.start_row,
      start_col: clue.start_col,
      clue_text: clue.clue_text,
      answer_text: clue.answer_text,
      ...changes,
    });
    return clueRepository.update(clue, merged, t);
  });
}

async function remove(setId, clueId, user) {
  return changeClues(setId, user, async (set, t) => {
    const clue = await clueRepository.findInSet(set.set_id, clueId, t);
    if (!clue) throw notFound('CLUE_NOT_FOUND', `No clue ${clueId} in question set ${setId}.`);
    await clueRepository.remove(clue, t);
  });
}

module.exports = { list, create, update, remove };