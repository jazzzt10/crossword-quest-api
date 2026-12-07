// The only file that queries clues. No rules here.
const { sequelize, Clue } = require('../models');
const { toOffset } = require('../utils/paginate');

// One unit of work. Every call inside it gets the same { transaction }.
function inTransaction(work) {
  return sequelize.transaction(work);
}

function findPage({ setId, sort = 'clue_id', order = 'asc', page, limit }) {
  return Clue.findAndCountAll({
    where: { set_id: setId },
    order: [[sort, order.toUpperCase()], ['clue_id', 'ASC']],
    ...toOffset({ page, limit }),
  });
}

// Every clue of a set, in order. A game reads them all at once.
function findAllBySet(setId) {
  return Clue.findAll({ where: { set_id: setId }, order: [['clue_id', 'ASC']] });
}

function countBySet(setId) {
  return Clue.count({ where: { set_id: setId } });
}

function findInSet(setId, clueId, transaction) {
  return Clue.findOne({ where: { set_id: setId, clue_id: clueId }, transaction });
}

function create(data, transaction) {
  return Clue.create(data, { transaction });
}

function update(clue, changes, transaction) {
  return clue.update(changes, { transaction });
}

function remove(clue, transaction) {
  return clue.destroy({ transaction });
}

module.exports = { inTransaction, findPage, findAllBySet, countBySet, findInSet, create, update, remove };