// The server decides the points. A client never sends time or points.
const GAME_SECONDS = 600;       // the speed bonus lasts the first 10 minutes of a game
const POINTS_PER_LETTER = 10;

// answerLength: letters in the answer. elapsedMs: time since the game started.
// 1.5 times the base at the start, falling to 1.0 at the limit and after it.
function pointsFor(answerLength, elapsedMs) {
  const base = answerLength * POINTS_PER_LETTER;
  const limitMs = GAME_SECONDS * 1000;
  const used = Math.min(Math.max(elapsedMs, 0), limitMs);
  return Math.round(base * (1.5 - 0.5 * (used / limitMs)));
}

module.exports = { pointsFor, GAME_SECONDS, POINTS_PER_LETTER };