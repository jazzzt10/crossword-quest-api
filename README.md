# Crossword Quest API

[![CS 313 check](https://github.com/jazzzt10/crossword-quest-api/actions/workflows/check.yml/badge.svg)](https://github.com/jazzzt10/crossword-quest-api/actions/workflows/check.yml)

Backend API for Crossword Quest, a tournament game for the SorSU Bulan Campus library.
CS 313 Software Engineering 1, A.Y. 2026-2027.

- Developer: Justine B. Belo (jazzzt10), BSCS [3-1](https://crossword-quest-belo.onrender.com)
- Group and game concept: Group 6

Live API: https://crossword-quest-belo.onrender.com/api/v1
Swagger UI: [Crossword Quest API docs](https://crossword-quest-belo.onrender.com/api/v1/docs/)

This is my own build of my group's game concept. Every commit in this repository was made by me, with Git, on my own computer or in my own Codespace.

## Portfolio documentation

- [Technical specification](docs/technical-spec.md)
- [Data dictionary](docs/data-dictionary.md)
- [API reference](docs/api-reference.md)
- [User guide](docs/user-guide.md)
- [SE2 handoff](docs/se2-handoff.md)
- [Changelog](CHANGELOG.md)

## Tech stack

| Layer | Tool |
|---|---|
| Runtime | Node.js 22 LTS or newer |
| Web framework | Express 5 |
| Database | PostgreSQL 16 or newer |
| ORM and migrations | Sequelize 6 with sequelize-cli |
| Passwords and login | bcryptjs and jsonwebtoken |
| Picture uploads | multer |

## Setup

```
git clone https://github.com/jazzzt10/crossword-quest-api
cd crossword-quest-api
npm install
```

Copy `.env.example` to `.env`, then put your own PostgreSQL password in `DB_PASSWORD` and a long random text in `JWT_SECRET`.

```
npm run db:create     (first time only)
npm run db:migrate
npm run db:seed
npm run db:check
npm run dev
```

## Environment variables

| Key | Example | Purpose |
|---|---|---|
| NODE_ENV | development | Which config block to use |
| PORT | 3001 | Port the API listens on (the library assigns the final port at deployment) |
| DB_HOST | 127.0.0.1 | PostgreSQL host |
| DB_PORT | 5432 | PostgreSQL port |
| DB_NAME | your_game_slug | Database name: your game slug, with underscores |
| DB_USER | postgres | Database user |
| DB_PASSWORD | (your own) | Database password. Never commit this. |
| HUB_API_KEY | dev-hub-key | Key the Library Game Hub sends to read results. The library gives the real one at deployment. |
| JWT_SECRET | (64 random characters) | Secret that signs login tokens. Never commit this. |
| JWT_EXPIRES_IN | 1h | How long a login token lives |
| CORS_ORIGINS | http://localhost:5173 | Browser pages that may read the API's answers, separated by commas |

## Accounts and login

Every account has a role: `PLAYER`, `HOST` or `ADMIN`. A person who registers is always a `PLAYER`; only an admin can promote an account.

1. `POST /auth/login` with a school ID and password answers a token.
2. Send that token in every later request: `Authorization: Bearer <token>`.
3. A token lives for one hour. After that, log in again.

Passwords are 8 to 72 characters with at least one letter and one number. Only a bcrypt hash is stored, and it is never sent back. A wrong password and an unknown school ID get the same `401 INVALID_CREDENTIALS`, so the login cannot be used to find out which accounts exist.

## Endpoints (Hub Contract v1.3)

Base URL: `http://localhost:3001/api/v1`

| Method | Path | Purpose | Who may call | Success |
|---|---|---|---|---|
| GET | /health | Is the API up and can it reach the database? | Anyone | 200 (503 when the database is down) |
| GET | /game-info | Slug, name, group, developer, description, player limits, version | Anyone | 200 |
| GET | /results | Finished games, every player, and the top 3. Needs the `X-Hub-Key` header. Optional `?since=` | The Library Game Hub | 200 (401 without the key, 400 for a bad `since`) |
| POST | /auth/register | Create an account; the role is always PLAYER | Anyone | 201 |
| POST | /auth/login | Exchange a school ID and password for a token | Anyone | 200 |
| GET | /auth/me | The account of the token | Any logged-in account | 200 |
| GET | /users | List every account | ADMIN | 200 |
| PATCH | /users/:id/role | Change the role of an account (not your own) | ADMIN | 200 (409 for your own account) |
| GET | /question-sets | List my question sets (an admin sees all). Paged: `?page`, `?limit`; search `?q`; `?sort` (name or created_at) and `?order` | HOST, ADMIN | 200 as `{ data, meta }` |
| POST | /question-sets | Create a question set; the caller becomes the owner | HOST, ADMIN | 201 |
| GET | /question-sets/:id | Read one question set. `?include=clues` adds its clues in one query | Owner, ADMIN | 200 |
| PATCH | /question-sets/:id | Rename a question set | Owner, ADMIN | 200 |
| DELETE | /question-sets/:id | Delete a question set that no game has used | Owner, ADMIN | 204 (409 if a game used it) |
| PUT | /question-sets/:id/cover | Upload one PNG or JPEG picture up to 1 MB as the cover; the server names the file and deletes the old picture | Owner, ADMIN | 200 (400 wrong type, 413 too big) |
| GET | /question-sets/:id/clues | List the clues of a set, paged, sorted by `answer_length`, `direction`, `start_row` or `start_col` | Owner, ADMIN | 200 as `{ data, meta }` |
| POST | /question-sets/:id/clues | Add a clue; the server capitalizes the answer and counts its letters | Owner, ADMIN | 201 |
| PATCH | /question-sets/:id/clues/:clueId | Change a clue | Owner, ADMIN | 200 |
| DELETE | /question-sets/:id/clues/:clueId | Delete a clue | Owner, ADMIN | 204 |
| POST | /sessions | Start a game from a question set; the server makes the six-digit code | HOST, ADMIN | 201 |
| GET | /sessions/:code | Read a game and its player count | Anyone | 200 |
| PATCH | /sessions/:code | Move a game WAITING, then PLAYING, then FINISHED | The game's host, ADMIN | 200 |
| POST | /sessions/:code/players | Join with a nickname; joining again returns the same seat | Any logged-in account | 201 first time, 200 rejoin |
| GET | /sessions/:code/players | List the players (nickname, color, score) | Anyone | 200 |
| GET | /sessions/:code/clues | The board of a running game: each clue with the length of its answer and who solved it, never the answer | A seated player, the host, ADMIN | 200 (409 when the game is not PLAYING) |
| POST | /sessions/:code/answers | Answer one clue with `clue_id` and `answer`; the server decides the points | A seated player | 201 for a right word, 200 for a wrong word |
| GET | /sessions/:code/leaderboard | The ranking of the game, with shared ranks. `?limit` is 1 to 50, 10 when not given | Anyone | 200 |

The cover pictures are served at `GET /uploads/covers/<file>`, outside `/api/v1`.

Every error answers with the same shape: `{ "error": { "code": "...", "message": "..." } }`.

| Status | Codes |
|---|---|
| 400 | VALIDATION_FAILED, INVALID_JSON, INVALID_SINCE, CLUE_OUT_OF_GRID, INVALID_FILE_TYPE, COVER_REQUIRED |
| 401 | AUTH_REQUIRED, INVALID_TOKEN, INVALID_CREDENTIALS, HUB_KEY_REQUIRED |
| 403 | FORBIDDEN |
| 404 | NOT_FOUND, USER_NOT_FOUND, QUESTION_SET_NOT_FOUND, CLUE_NOT_FOUND, SESSION_NOT_FOUND |
| 409 | SCHOOL_ID_TAKEN, EMAIL_TAKEN, CANNOT_CHANGE_OWN_ROLE, QUESTION_SET_NAME_TAKEN, QUESTION_SET_IN_USE, QUESTION_SET_FROZEN, CLUE_POSITION_TAKEN, NICKNAME_TAKEN, NOT_ENOUGH_PLAYERS, SET_HAS_NO_CLUES, SESSION_NOT_JOINABLE, SESSION_ENDED, SESSION_FULL, SESSION_NOT_RUNNING, INVALID_STATUS_CHANGE, CLUE_ALREADY_SOLVED |
| 413 | FILE_TOO_LARGE |

## Demo accounts

All demo data is fictitious. School IDs start with 2099 and emails end in `.test`. Every demo account has the same password: `Crossword-Demo-2026`. It only exists in the seed data on a development computer.

| School ID | Role | Name |
|---|---|---|
| 2099-0001 | HOST | Maria Host Santos |
| 2099-0003 | HOST | Ben Castro |
| 2099-0002 | ADMIN | Admin Demo |
| 2099-1001 | PLAYER | Rina Dela Cruz |
| 2099-1002 | PLAYER | Dale Reyes |
| 2099-1003 | PLAYER | Pao Garcia |
| 2099-1004 | PLAYER | Bea Lopez (never joins a game, on purpose) |

## How a game is played

1. A host starts a game from a question set (`POST /sessions`) and shares the six-digit code.
2. Players log in and join with a nickname (`POST /sessions/:code/players`). A game needs at least 2 players and has at most 6.
3. The host starts the game (`PATCH`, status `PLAYING`). A set with no clues cannot be played.
4. Players read the board (`GET /sessions/:code/clues`) and answer a clue with its `clue_id` and the word (`POST /sessions/:code/answers`).
5. The host finishes the game (`FINISHED`). It then appears in `/results` and no one can answer any more.

A clue can be solved once per game: the first right answer wins, and the second player gets `409 CLUE_ALREADY_SOLVED`. A wrong word is not saved, so the player may try again.

## Scoring

The server measures the time from the start of the game and decides the points; the client never sends time or points. A right word earns 10 points for each letter, times a speed bonus that falls from 1.5 at the start of the game to 1.0 after 10 minutes. For example, a 7-letter word solved at once earns 105 points, and 70 points after 10 minutes. Players with the same score share a rank: scores 100, 85, 85 and 40 get the ranks 1, 2, 2 and 4.

## What "completed" means in my game

A player completed a game if they solved at least one word in it (at least one row for that player in `solved_words`). Crossword Quest is a free-for-all, so no player solves every clue.

## Game statuses

A game moves only forward: `WAITING` (players may join), `PLAYING` (the game runs), `FINISHED` (the game is over and appears in `/results`).

## Question sets and clues

A host owns question sets, and each set holds clues. A clue has a direction (`ACROSS` or `DOWN`), a start cell, a text and an answer of 2 to 10 letters. The server keeps the answer in capitals and counts its letters. The grid is 10 by 10, so an answer must fit inside it, and two clues cannot start in the same cell in the same direction. When a game has used a question set, the set is frozen: its clues can no longer change.

## Tables

In the order of the migrations:

1. `users`: every account, with a role (PLAYER, HOST or ADMIN) and a bcrypt password hash.
2. `question_sets`: a named set of clues, owned by a host (`host_id`), with an optional cover picture.
3. `clues`: one crossword clue and its answer, in a question set.
4. `crossword_grids`: the grid of one game.
5. `game_sessions`: one game, with its join code, status and timestamps.
6. `players`: one account's seat in one game, with nickname, color, token and score.
7. `device_info`: the device a player used.
8. `solved_words`: which player solved which clue in which game, and the points awarded.

## Database scripts

| Command | What it does |
|---|---|
| npm run db:migrate | Runs migrations that have not run yet |
| npm run db:migrate:status | Lists every migration as up or down |
| npm run db:seed | Loads the seed data |
| npm run db:check | Counts the rows in every table |
| npm run db:reset | Empties the database, rebuilds every table and reloads the seed data |
| npm run docs:dictionary | Generates the data dictionary from the migrated database and preserves descriptions |
| npm run docs:api | Generates the API reference from the OpenAPI specification |
| npm run check | Runs the same automatic check that GitHub runs after every push |

## How to run the tests

The tests use a database of their own, named like the development one with `_test` at the end (for example `crossword_quest_test`). It is built again from the migrations and the seed data every time, so your own data is never touched. PostgreSQL must be running and `.env` must be filled in.

```
npm test                  # every test
npm run test:coverage     # every test, and a coverage report
```

- Unit tests (`tests/unit/`) check one rule at a time. The repositories are replaced with `jest.mock`, so they need no database and run in milliseconds.
- HTTP tests (`tests/api/`) use supertest: a real request goes through the route, validator, controller, service and repository to the test database.
- The coverage report shows how much of `src/` the tests ran. The verified run contains 137 tests and reports 97.96% line coverage. Coverage shows what ran, not what is correct.

## Testing with Postman

The collection is in `postman/crossword-quest-week11.postman_collection.json`: 178 requests in six folders (log in, accounts, question sets, the question bank, sessions and players, and a whole game played to the end). The first folder logs in the demo accounts and saves their tokens, so run the whole collection from the top, from the root of the project (the upload requests read the pictures in `postman/fixtures`).

```
npm run db:reset
npm start
npx newman run postman/crossword-quest-week11.postman_collection.json --env-var "hubKey=<the HUB_API_KEY of your .env>"
```

The last requests read `/results` with the Hub key, so give newman the key that is in your `.env`.