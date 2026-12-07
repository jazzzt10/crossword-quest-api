// Thin: read the validated input, call one service function, pick the status.
const { matchedData } = require('express-validator');
const playService = require('../services/play.service');

// Only these fields leave the API. answer_text is not one of them.
function clueJson({ clue, solved, solvedBy }) {
  return {
    id: Number(clue.clue_id),
    direction: clue.direction,
    start_row: clue.start_row,
    start_col: clue.start_col,
    clue_text: clue.clue_text,
    answer_length: clue.answer_length,
    solved,
    solved_by: solvedBy,
  };
}

async function clues(req, res) {
  const { code } = matchedData(req, { locations: ['params'] });
  const board = await playService.listClues(code, req.user);
  const data = board.map(clueJson);
  res.status(200).json({
    data,
    meta: { total: data.length, solved: data.filter((c) => c.solved).length },
  });
}

// 201 Created when the word was right (a solved word was saved). 200 OK when it was wrong (nothing saved).
async function answer(req, res) {
  const { code, clue_id: clueId, answer: text } = matchedData(req, { locations: ['params', 'body'] });
  const result = await playService.answer(code, clueId, text, req.user);
  res.status(result.correct ? 201 : 200).json({
    correct: result.correct,
    clue_id: Number(result.clueId),
    points_awarded: result.points,
    score: result.score,
  });
}

module.exports = { clues, answer };