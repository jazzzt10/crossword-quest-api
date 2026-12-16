# User guide: Crossword Quest API

The production API is `https://crossword-quest-belo.onrender.com/api/v1`. Open the [Swagger UI](https://crossword-quest-belo.onrender.com/api/v1/docs/) to inspect requests and try the endpoints. Every API error uses `{ "error": { "code": "...", "message": "..." } }`.

## Players

1. Register with `POST /auth/register`, sending `school_id`, `full_name`, `email`, and `password`. Registration always creates a `PLAYER`. A successful registration returns `201`; duplicate school IDs or emails return `409 SCHOOL_ID_TAKEN` or `409 EMAIL_TAKEN`.
2. Log in with `POST /auth/login`. Keep the returned token private and send it on protected requests as `Authorization: Bearer <token>`. A wrong password or unknown school ID returns `401 INVALID_CREDENTIALS`.
3. Ask the host for the six-digit game code, then join with `POST /sessions/{code}/players` and a `nickname`. The first join returns `201`; joining again with the same account returns `200` and the existing seat.
4. Read the board with `GET /sessions/{code}/clues`. It shows clue text, answer length, solved state, and solver nickname, but never the answer. Submit `{ "clue_id": 1, "answer": "library" }` to `POST /sessions/{code}/answers`. Correct answers return `201` and awarded points; wrong answers return `200` with zero points and may be retried.
5. View scores with `GET /sessions/{code}/leaderboard`. Equal scores share a rank. The host does not take a player seat and cannot answer clues.

A player counts as having completed a game after solving at least one clue. The Hub's result record includes every player and a `completed` flag; only completed players appear on the podium.

## Hosts

1. An admin must first assign the account the `HOST` role. Create a set with `POST /question-sets`, then create clues with `POST /question-sets/{id}/clues`. A clue has direction, a zero-based row and column, clue text, and a 2-to-10-letter answer. Use `PUT /question-sets/{id}/cover` to upload one PNG or JPEG up to 1 MB.
2. Start a game with `POST /sessions` and the set's `set_id`. Share the returned six-digit `code` with players. Check the lobby using `GET /sessions/{code}/players`.
3. Change the status with `PATCH /sessions/{code}`: set `PLAYING` after at least two players have joined and the set has at least one clue; set `FINISHED` when the game ends. A question set is frozen as soon as a game uses it, so its clues cannot be changed or deleted afterward.

Hosts can manage only their own question sets and games. Admins can manage all sets and games.

## Admins

The first server admin is created during `npm run start:render` when `ADMIN_SCHOOL_ID` and `ADMIN_PASSWORD` are configured. The password must be at least 12 characters. Log in through `POST /auth/login`, list accounts with `GET /users`, and change another account's role with `PATCH /users/{id}/role` and `{ "role": "HOST" }` (or `PLAYER`/`ADMIN`). An admin cannot change their own role. A non-admin receives `403 FORBIDDEN`; an unauthenticated request receives `401 AUTH_REQUIRED`.

## The Library Game Hub

The Hub may call `GET /health` and `GET /game-info` without a key. Call `GET /results` with the `X-Hub-Key` header configured by the service operator. Add `?since=2026-12-01T00:00:00Z` to filter to games finished after a date and time. Invalid dates return `400 INVALID_SINCE`. Results contain finished games, all participating players, completion flags, ranks, and the top-three podium; a player completes a game after solving at least one clue.

## When something goes wrong

| Response | Meaning and next step |
|---|---|
| `400 VALIDATION_FAILED` | Check required fields, IDs, list limits, clue positions, and accepted values in Swagger. |
| `401 AUTH_REQUIRED` or `INVALID_TOKEN` | Log in again and send the token as a Bearer token. |
| `401 INVALID_CREDENTIALS` | Check both school ID and password; the API deliberately does not say which one was wrong. |
| `403 FORBIDDEN` | The account is logged in but lacks the required role, ownership, or game seat. |
| `404 QUESTION_SET_NOT_FOUND`, `CLUE_NOT_FOUND`, or `SESSION_NOT_FOUND` | Check the set ID, clue ID, or six-digit game code. |
| `409 NICKNAME_TAKEN` | Choose another nickname in that game. |
| `409 SESSION_NOT_JOINABLE`, `SESSION_ENDED`, or `SESSION_FULL` | Ask the host for a game that is waiting and has an open seat. |
| `409 CLUE_ALREADY_SOLVED` | Another player submitted the first correct answer for this clue. |
| `409 QUESTION_SET_FROZEN` | The set has already been used by a game and can no longer be edited. |
| `413 FILE_TOO_LARGE` | Upload a PNG or JPEG no larger than 1 MB. |
| `503` from `/health` | The API is running but cannot reach PostgreSQL; retry later or contact the operator. |
