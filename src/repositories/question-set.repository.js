// The only file that queries question_sets. No rules here.
const { Op } = require('sequelize');
const { QuestionSet, Clue } = require('../models');
const { toOffset } = require('../utils/paginate');

// One page of sets, with the total. hostId null means every host (an admin).
// "sort" only ever holds a validated column name, or our own default.
function findPage({ hostId, q, sort = 'set_id', order = 'asc', page, limit }) {
  const where = {};
  if (hostId) where.host_id = hostId;
  // The search word is a bound parameter. We escape % and _ so they count as plain letters.
  if (q) where.name = { [Op.iLike]: `%${q.replace(/[\\%_]/g, '\\$&')}%` };

  return QuestionSet.findAndCountAll({
    where,
    // The second column keeps the order stable when two rows tie, so a page never repeats a row.
    order: [[sort, order.toUpperCase()], ['set_id', 'ASC']],
    ...toOffset({ page, limit }),
  });
}

function findById(id) {
  return QuestionSet.findByPk(id);
}

// The set and its clues in ONE query. Reading the clues of each set in a loop
// would run one query per set (the N+1 problem).
function findByIdWithClues(id) {
  return QuestionSet.findByPk(id, {
    include: [{ model: Clue, as: 'clues' }],
    order: [[{ model: Clue, as: 'clues' }, 'clue_id', 'ASC']],
  });
}

// Locks the row until the transaction ends. Nobody else can change it meanwhile.
function findByIdForUpdate(id, transaction) {
  return QuestionSet.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
}

function create(data) {
  return QuestionSet.create(data);
}

function update(questionSet, changes) {
  return questionSet.update(changes);
}

function remove(questionSet) {
  return questionSet.destroy();
}

module.exports = { findPage, findById, findByIdWithClues, findByIdForUpdate, create, update, remove };