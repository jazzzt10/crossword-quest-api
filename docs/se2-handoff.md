# SE2 handoff: building the Crossword Quest frontend

## Connection

| Item | Value |
|---|---|
| Base URL (production) | `https://crossword-quest-belo.onrender.com/api/v1` |
| Base URL (local) | `http://localhost:3001/api/v1` |
| API contract | [OpenAPI document](../src/docs/openapi.yaml) |
| Interactive docs | [Swagger UI](https://crossword-quest-belo.onrender.com/api/v1/docs/) |
| CORS | Set `CORS_ORIGINS` in Render to the exact deployed frontend origin, e.g. `https://your-frontend.example`; use comma-separated origins for multiple sites. Do not include URL paths. |
| Login | `POST /auth/login` returns a JWT. Send `Authorization: Bearer <token>` on protected calls. Do not put the Hub key in the browser. Re-login after `401 INVALID_TOKEN` or token expiry. |
| First request | The free web service may be asleep after 15 minutes without traffic; allow roughly a minute for a cold start. |

## Screens and the endpoints they use

| Screen | Endpoints |
|---|---|
| Register and sign in | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` |
| Host dashboard | `GET /question-sets`, `POST /question-sets` |
| Question-set editor | `GET /question-sets/{id}?include=clues`, `PATCH /question-sets/{id}`, `DELETE /question-sets/{id}`, clue `GET/POST/PATCH/DELETE` under `/question-sets/{id}/clues`, `PUT /question-sets/{id}/cover` |
| Lobby | `POST /sessions`, `GET /sessions/{code}`, `GET /sessions/{code}/players`, `POST /sessions/{code}/players`, `PATCH /sessions/{code}` |
| Crossword game | `GET /sessions/{code}/clues`, `POST /sessions/{code}/answers`, `GET /sessions/{code}/leaderboard` |
| Admin account management | `GET /users`, `PATCH /users/{id}/role` |
| Hub integration (server-to-server) | `GET /health`, `GET /game-info`, `GET /results` with `X-Hub-Key` |

## Known limits

- The board is 10 by 10; clue answers are 2 to 10 letters and must fit from their starting cell.
- A game needs at least two players and one clue to start, and supports up to six players.
- A clue can be solved once per game. The API is request/response only; it has no WebSocket event stream, so the client must refresh or poll for lobby, board, and score changes.
- Cover images are stored on the service filesystem. On Render Free they can disappear on restart, deploy, or idle spin-down. The free PostgreSQL database expires after 30 days. Do not treat this plan as durable production storage.
- The Hub key is a server-side secret. Never bundle it into a browser build.

## SE2 backlog (priority order)

1. **P0 — Build the core client flow:** registration/login, host question-set editing, lobby, playable board, and leaderboard; show API validation and authorization errors next to the relevant controls.
2. **P1 — Handle asynchronous changes:** refresh or poll the lobby, board, and leaderboard while a game is active; add WebSockets only if the product needs push updates.
3. **P1 — Prepare durable hosting before real users:** move uploaded covers to object storage or persistent storage and replace the expiring free database with a backed-up plan.
4. **P2 — Improve client polish:** accessibility and responsive layouts, loading/empty states, and a reusable API client with token-expiry handling.
