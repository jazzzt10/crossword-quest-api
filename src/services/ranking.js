// Ranks the players. Players with the same score share a rank, and the next rank skips:
// scores 100, 85, 85, 40 get the ranks 1, 2, 2, 4.
function rankPlayers(players) {
  const sorted = [...players].sort((a, b) => b.score - a.score || a.nickname.localeCompare(b.nickname));
  return sorted.map((player) => ({
    ...player,
    // one more than the number of players with a higher score
    rank: 1 + sorted.filter((other) => other.score > player.score).length,
  }));
}

module.exports = { rankPlayers };