// The only file that queries solved_words. No rules here.
const { SolvedWord } = require('../models');

function findBySession(sessionId, transaction) {
  return SolvedWord.findAll({ where: { session_id: sessionId }, transaction });
}

function findByClue(sessionId, clueId, transaction) {
  return SolvedWord.findOne({ where: { session_id: sessionId, clue_id: clueId }, transaction });
}

function create(data, transaction) {
  return SolvedWord.create(data, { transaction });
}

module.exports = { findBySession, findByClue, create };