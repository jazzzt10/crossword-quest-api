// The rules of playing a game. No req, no res, no queries here.
const sessionService = require('./session.service');
const { pointsFor } = require('./scoring');
const { rankPlayers } = require('./ranking');
const playerRepository = require('../repositories/player.repository');
const clueRepository = require('../repositories/clue.repository');
const solvedWordRepository = require('../repositories/solved-word.repository');
const { forbidden, conflict, notFound } = require('../errors/app-error');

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

// A player answers one clue. The checks run in this order, and the server decides the points.
async function answer(code, clueId, givenText, user) {
  const session = await sessionService.findOrFail(code);

  // 1. Only a player with a seat can answer. The host runs the game but does not play it.
  const seat = await requireParticipant(session, user);
  if (!seat) throw forbidden('Only a player with a seat can answer.');

  // 2. The game must be running.
  requireRunning(session);

  // 3. The clue must belong to the question set of this game.
  const clue = await clueRepository.findInSet(session.set_id, clueId);
  if (!clue) throw notFound('CLUE_NOT_FOUND', `This game has no clue ${clueId}.`);

  // 4. A clue can be solved once per game: the first correct answer wins.
  if (await solvedWordRepository.findByClue(session.session_id, clue.clue_id)) {
    throw conflict('CLUE_ALREADY_SOLVED', 'Another player already solved this clue in this game.');
  }

  // 5. A wrong word is not saved, so the player may try again.
  const given = givenText.trim().toUpperCase();
  if (given !== clue.answer_text) {
    return { correct: false, clueId: clue.clue_id, points: 0, score: seat.score };
  }

  // 6. The server measures the time and decides the points.
  const elapsedMs = Date.now() - new Date(session.started_at).getTime();
  const points = pointsFor(clue.answer_length, elapsedMs);

  // 7. The solved word and the new score are saved together, or not at all.
  //    If two players solve the same clue at once, UNIQUE (session_id, clue_id) refuses
  //    the second one with a 409, and its points are never added.
  return clueRepository.inTransaction(async (t) => {
    await solvedWordRepository.create({
      player_id: seat.player_id,
      session_id: session.session_id,
      clue_id: clue.clue_id,
      points_awarded: points,
    }, t);
    const updated = await playerRepository.addScore(seat, points, t);
    return { correct: true, clueId: clue.clue_id, points, score: updated.score };
  });
}
// The ranking of a game. Anyone may read it; it holds nicknames and scores only.
async function leaderboard(code, limit = 10) {
  const session = await sessionService.findOrFail(code);
  const players = await playerRepository.listBySession(session.session_id);
  const solved = await solvedWordRepository.findBySession(session.session_id);

  const solvedBy = new Map();
  solved.forEach((s) => solvedBy.set(Number(s.player_id), (solvedBy.get(Number(s.player_id)) || 0) + 1));

  const ranked = rankPlayers(players.map((p) => ({
    nickname: p.nickname,
    player_color: p.player_color,
    score: p.score,
    wordsSolved: solvedBy.get(Number(p.player_id)) || 0,
  })));
  return { rows: ranked.slice(0, limit), total: ranked.length, limit };
}

module.exports = { listClues, answer, leaderboard, requireParticipant, requireRunning };