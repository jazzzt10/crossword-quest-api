// The rules of playing a game. No req, no res, no queries here.
const sessionService = require('./session.service');
const playerRepository = require('../repositories/player.repository');
const clueRepository = require('../repositories/clue.repository');
const solvedWordRepository = require('../repositories/solved-word.repository');
const { forbidden, conflict } = require('../errors/app-error');

// Rule: the seated players, the host of the game and an admin may look at the board.
async function requireParticipant(session, user) {
  const seat = await playerRepository.findSeat(session.session_id, user.user_id);
  const isHost = Number(session.host_id) === Number(user.user_id) || user.role === 'ADMIN';
  if (!seat && !isHost) throw forbidden('You have no seat in this game.');
  return seat;
}

// Rule: the board only exists while the game is being played.
function requireRunning(session) {
  if (session.status !== 'PLAYING') {
    throw conflict('SESSION_NOT_RUNNING', 'This game is not being played right now.');
  }
}

// Every clue of the game, and who solved it. The answer is not read out here at all.
async function listClues(code, user) {
  const session = await sessionService.findOrFail(code);
  await requireParticipant(session, user);
  requireRunning(session);

  const clues = await clueRepository.findAllBySet(session.set_id);
  const solved = await solvedWordRepository.findBySession(session.session_id);
  const players = await playerRepository.listBySession(session.session_id);

  const nicknameOf = new Map(players.map((p) => [Number(p.player_id), p.nickname]));
  const solverOf = new Map(solved.map((s) => [Number(s.clue_id), nicknameOf.get(Number(s.player_id)) || null]));

  return clues.map((clue) => ({
    clue,
    solved: solverOf.has(Number(clue.clue_id)),
    solvedBy: solverOf.get(Number(clue.clue_id)) || null,
  }));
}

module.exports = { listClues, requireParticipant, requireRunning };