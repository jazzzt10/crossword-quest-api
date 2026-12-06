// The rules: who may do what. No req, no res, no queries here.
const fs = require('fs/promises');
const path = require('path');
const questionSetRepository = require('../repositories/question-set.repository');
const { notFound, forbidden } = require('../errors/app-error');

const COVERS_DIR = path.join(__dirname, '..', '..', 'uploads', 'covers');

async function findOrFail(id) {
  const questionSet = await questionSetRepository.findById(id);
  if (!questionSet) {
    throw notFound('QUESTION_SET_NOT_FOUND', `No question set has the id ${id}.`);
  }
  return questionSet;
}

// Number(): PostgreSQL BIGINT can arrive as text, so compare as numbers.
function isOwner(questionSet, user) {
  return Number(questionSet.host_id) === Number(user.user_id) || user.role === 'ADMIN';
}

async function findOwned(id, user) {
  const questionSet = await findOrFail(id);
  if (!isOwner(questionSet, user)) {
    throw forbidden('This question set belongs to another host.');
  }
  return questionSet;
}

// An admin sees every set. A host sees their own.
function list(user, options) {
  const hostId = user.role === 'ADMIN' ? null : user.user_id;
  return questionSetRepository.findPage({ hostId, ...options });
}

// With include "clues" the set and its clues come in one query. The owner rule still applies.
async function get(id, user, include) {
  const questionSet = include === 'clues'
    ? await questionSetRepository.findByIdWithClues(id)
    : await questionSetRepository.findById(id);
  if (!questionSet) {
    throw notFound('QUESTION_SET_NOT_FOUND', `No question set has the id ${id}.`);
  }
  if (!isOwner(questionSet, user)) {
    throw forbidden('This question set belongs to another host.');
  }
  return questionSet;
}

// Rule: the owner is the caller. A client never chooses it.
function create(data, user) {
  return questionSetRepository.create({ ...data, host_id: user.user_id });
}

async function update(id, changes, user) {
  const questionSet = await findOwned(id, user);
  return questionSetRepository.update(questionSet, changes);
}

async function remove(id, user) {
  const questionSet = await findOwned(id, user);
  await questionSetRepository.remove(questionSet);
}

// Removes a picture from the disk. A file that is already gone is not a problem.
function removeFile(filename) {
  return fs.unlink(path.join(COVERS_DIR, path.basename(filename))).catch(() => {});
}

// Rule: a set has one cover. A new picture replaces the old one, and the old file is deleted.
// If saving fails, the new file is deleted too, so no picture is left without a row.
async function setCover(questionSet, filename) {
  const previous = questionSet.cover;
  let updated;
  try {
    updated = await questionSetRepository.update(questionSet, { cover: `/uploads/covers/${filename}` });
  } catch (error) {
    await removeFile(filename);
    throw error;
  }
  if (previous) await removeFile(previous);
  return updated;
}

module.exports = { list, get, create, update, remove, setCover, findOrFail, findOwned, isOwner };