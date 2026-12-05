// Thin: read the validated input, call one service function, pick the status.
const { matchedData } = require('express-validator');
const questionSetService = require('../services/question-set.service');
const { toJson: clueToJson } = require('./clue.controller');
const { envelope } = require('../utils/paginate');

// Only these fields leave the API.
function toJson(questionSet) {
  return {
    id: Number(questionSet.set_id),
    name: questionSet.name,
    host_id: Number(questionSet.host_id),
    cover: questionSet.cover,
    created_at: questionSet.created_at,
  };
}

async function list(req, res) {
  const options = matchedData(req, { locations: ['query'] });
  const { rows, count } = await questionSetService.list(req.user, options);
  res.status(200).json(envelope(rows.map(toJson), count, options));
}

async function get(req, res) {
  const { id, include } = matchedData(req, { locations: ['params', 'query'] });
  const questionSet = await questionSetService.get(id, req.user, include);
  const json = toJson(questionSet);
  if (include === 'clues') json.clues = questionSet.clues.map(clueToJson);
  res.status(200).json(json);
}

async function create(req, res) {
  const data = matchedData(req, { locations: ['body'] });
  const questionSet = await questionSetService.create(data, req.user);
  res.status(201).json(toJson(questionSet));
}

async function update(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  const changes = matchedData(req, { locations: ['body'] });
  const questionSet = await questionSetService.update(id, changes, req.user);
  res.status(200).json(toJson(questionSet));
}

// The upload middleware already saved the picture. req.questionSet was read by ownsQuestionSet.
async function uploadCover(req, res) {
  const questionSet = await questionSetService.setCover(req.questionSet, req.file.filename);
  res.status(200).json(toJson(questionSet));
}

async function remove(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  await questionSetService.remove(id, req.user);
  res.status(204).end();
}

module.exports = { list, get, create, update, remove, uploadCover, toJson };