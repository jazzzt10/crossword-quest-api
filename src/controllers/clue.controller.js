// Thin: read the validated input, call one service function, pick the status.
const { matchedData } = require('express-validator');
const clueService = require('../services/clue.service');
const { envelope } = require('../utils/paginate');

// Only these fields leave the API. Only the host and admins ever see this.
function toJson(clue) {
  return {
    id: Number(clue.clue_id),
    set_id: Number(clue.set_id),
    direction: clue.direction,
    start_row: clue.start_row,
    start_col: clue.start_col,
    clue_text: clue.clue_text,
    answer_text: clue.answer_text,
    answer_length: clue.answer_length,
  };
}

async function list(req, res) {
  const { id, ...options } = matchedData(req, { locations: ['params', 'query'] });
  const { rows, count } = await clueService.list(id, options, req.user);
  res.status(200).json(envelope(rows.map(toJson), count, options));
}

async function create(req, res) {
  const { id, ...data } = matchedData(req, { locations: ['params', 'body'] });
  const clue = await clueService.create(id, data, req.user);
  res.status(201).json(toJson(clue));
}

async function update(req, res) {
  const { id, clueId, ...changes } = matchedData(req, { locations: ['params', 'body'] });
  const clue = await clueService.update(id, clueId, changes, req.user);
  res.status(200).json(toJson(clue));
}

async function remove(req, res) {
  const { id, clueId } = matchedData(req, { locations: ['params'] });
  await clueService.remove(id, clueId, req.user);
  res.status(204).end();
}

module.exports = { list, create, update, remove, toJson };