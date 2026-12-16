# API reference: Crossword Quest API 1.0.0

Generated from `src/docs/openapi.yaml` by `npm run docs:api`. Base URL: `/api/v1`. Try every endpoint in Swagger UI at `/api/v1/docs/`.

Every error answers `{ "error": { "code": "...", "message": "..." } }`. "Login" means the header `Authorization: Bearer <token>`.

## Hub Contract

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| GET | `/health` | Is the API up, and can it reach the database? | nothing | 200, 503 |
| GET | `/game-info` | Describe the game for the Library Game Hub | nothing | 200 |
| GET | `/results` | Finished games, every player, and the podium | X-Hub-Key | 200, 400, 401 |

## Accounts

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| POST | `/auth/register` | Create an account | nothing | 201, 400, 409 |
| POST | `/auth/login` | Log in and get a token | nothing | 200, 400, 401 |
| GET | `/auth/me` | The account of the token | login | 200, 401 |
| GET | `/users` | List every account | login | 200, 401, 403 |
| PATCH | `/users/{id}/role` | Change the role of an account | login | 200, 400, 401, 403, 404, 409 |

## Question sets

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| GET | `/question-sets` | List my question sets | login | 200, 400, 401, 403 |
| POST | `/question-sets` | Create a question set | login | 201, 400, 401, 403, 409 |
| GET | `/question-sets/{id}` | Read one question set | login | 200, 400, 401, 403, 404 |
| PATCH | `/question-sets/{id}` | Rename a question set | login | 200, 400, 401, 403, 404, 409 |
| DELETE | `/question-sets/{id}` | Delete a question set | login | 204, 400, 401, 403, 404, 409 |
| PUT | `/question-sets/{id}/cover` | Upload the cover picture | login | 200, 400, 401, 403, 404, 413 |

## Clues

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| GET | `/question-sets/{id}/clues` | List the clues of a set | login | 200, 400, 401, 403, 404 |
| POST | `/question-sets/{id}/clues` | Add a clue to a set | login | 201, 400, 401, 403, 404, 409 |
| PATCH | `/question-sets/{id}/clues/{clueId}` | Change a clue | login | 200, 400, 401, 403, 404, 409 |
| DELETE | `/question-sets/{id}/clues/{clueId}` | Delete a clue | login | 204, 400, 401, 403, 404, 409 |

## Games

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| POST | `/sessions` | Start a game from a question set | login | 201, 400, 401, 403, 404 |
| GET | `/sessions/{code}` | Read a game and its player count | nothing | 200, 400, 404 |
| PATCH | `/sessions/{code}` | Move a game forward | login | 200, 400, 401, 403, 404, 409 |
| GET | `/sessions/{code}/players` | List the players of a game | nothing | 200, 400, 404 |
| POST | `/sessions/{code}/players` | Join a game, or get your seat back | login | 200, 201, 400, 401, 404, 409 |

## Gameplay

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| GET | `/sessions/{code}/clues` | The board of a running game | login | 200, 400, 401, 403, 404, 409 |
| POST | `/sessions/{code}/answers` | Answer a clue | login | 200, 201, 400, 401, 403, 404, 409 |
| GET | `/sessions/{code}/leaderboard` | The ranking of a game | nothing | 200, 400, 404 |

