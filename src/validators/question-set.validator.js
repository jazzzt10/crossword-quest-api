// What a well-formed request looks like. Rules come from the data dictionary.
const { body, param, query } = require('express-validator');
const { pageRules, sortRules } = require('./list.validator');

const name = () => body('name')
  .exists().withMessage('name is required')
  .bail()
  .isString().withMessage('name must be text')
  .bail()
  .trim()
  .isLength({ min: 3, max: 100 }).withMessage('name must be 3 to 100 characters long');

const idParam = [
  param('id')
    .isInt({ min: 1, max: 2147483647 }).withMessage('id must be a positive whole number')
    .toInt(),
];

// ?include=clues adds the clues of the set to the answer.
const getRules = [
  ...idParam,
  query('include').optional().isIn(['clues']).withMessage('include must be clues'),
];

// ?page, ?limit, ?sort, ?order and the search word ?q.
// sort may only name one of these two columns, so nobody can sort by something else.
const listRules = [
  ...pageRules,
  ...sortRules(['name', 'created_at']),
  query('q').optional().isString().withMessage('q must be text').bail()
    .trim().isLength({ max: 100 }).withMessage('q must be at most 100 characters long'),
];

const createRules = [name()];
const updateRules = [...idParam, name()];

module.exports = { idParam, getRules, listRules, createRules, updateRules };