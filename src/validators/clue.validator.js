// What a well-formed clue request looks like.
const { body, param } = require('express-validator');
const { pageRules, sortRules } = require('./list.validator');

// One definition for each field. "required" and "optional" below reuse it.
const FIELDS = {
  direction: (chain) => chain
    .isString().withMessage('direction must be text').bail()
    .trim().toUpperCase()
    .isIn(['ACROSS', 'DOWN']).withMessage('direction must be ACROSS or DOWN'),
  start_row: (chain) => chain
    .isInt({ min: 0, max: 9 }).withMessage('start_row must be a whole number from 0 to 9').toInt(),
  start_col: (chain) => chain
    .isInt({ min: 0, max: 9 }).withMessage('start_col must be a whole number from 0 to 9').toInt(),
  clue_text: (chain) => chain
    .isString().withMessage('clue_text must be text').bail()
    .trim()
    .isLength({ min: 3, max: 300 }).withMessage('clue_text must be 3 to 300 characters long'),
  answer_text: (chain) => chain
    .isString().withMessage('answer_text must be text').bail()
    .trim()
    .matches(/^[A-Za-z]{2,10}$/).withMessage('answer_text must be 2 to 10 letters, A to Z only'),
};

const required = (name) => FIELDS[name](body(name).exists().withMessage(`${name} is required`).bail());
const optional = (name) => FIELDS[name](body(name).optional());

const setIdParam = param('id')
  .isInt({ min: 1, max: 2147483647 }).withMessage('id must be a positive whole number')
  .toInt();

const clueIdParam = param('clueId')
  .isInt({ min: 1, max: 2147483647 }).withMessage('clueId must be a positive whole number')
  .toInt();

const listRules = [
  setIdParam,
  ...pageRules,
  ...sortRules(['answer_length', 'direction', 'start_row', 'start_col']),
];

const createRules = [
  setIdParam,
  ...['direction', 'start_row', 'start_col', 'clue_text', 'answer_text'].map(required),
];

// A change may send any of the fields. The service refuses a change that sends none.
const updateRules = [
  setIdParam,
  clueIdParam,
  ...['direction', 'start_row', 'start_col', 'clue_text', 'answer_text'].map(optional),
];

const removeRules = [setIdParam, clueIdParam];

module.exports = { listRules, createRules, updateRules, removeRules };