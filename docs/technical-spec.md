# Technical specification: Crossword Quest API

Version 1.0.0, SE1 final build. Developer: Justine B. Belo (jazzzt10), BSCS 3-1. Group: Group 6.

## 1. Purpose and scope

Crossword Quest is a multiplayer crossword game for the SorSU Bulan Campus library. A host prepares a question set and starts a game; players join with a six-digit code, answer clues, and compete on a leaderboard. The Library Game Hub reads game metadata and finished-game results.

SE1 delivers the Express and PostgreSQL backend, authentication, host and player workflows, scoring, the Hub Contract endpoints, and the OpenAPI contract. SE2 will build the browser client that uses these endpoints. The backend decides identity, permissions, whether an answer is correct, and how many points it earns; clients do not submit scores or solve times.

## 2. Architecture

![Architecture](diagrams/architecture.png)

A request enters Express through Helmet, CORS, JSON parsing, and the `/api/v1` router. The route selects middleware and validation rules; the controller reads validated input and calls a service. Services enforce game and authorization rules through repositories, which use Sequelize models to read or change PostgreSQL rows. The error handler turns expected failures into the shared `{ error: { code, message } }` response.

| Layer | Folder | Responsibility | Never |
|---|---|---|---|
| Routes | `src/routes` | Map HTTP methods and paths to middleware and controllers. | Contain database queries or game rules. |
| Validators | `src/validators` | Check and normalize path, query, and JSON input. | Read the database or decide access rights. |
| Controllers | `src/controllers` | Translate validated input into service calls and HTTP status/body. | Implement business rules or SQL. |
| Services | `src/services` | Enforce ownership, game state, scoring, and multi-step workflows. | Depend on Express request/response objects. |
| Repositories | `src/repositories` | Query and persist data through Sequelize. | Decide HTTP statuses or authorization policy. |
| Models | `src/models` | Describe Sequelize tables and associations. | Serialize API responses or validate HTTP input. |

## 3. Data

The database has eight application tables. The generated [data dictionary](data-dictionary.md) lists every column and database constraint. The [ERD](diagrams/erd.png) shows their relationships.

![ERD](diagrams/erd.png)

PostgreSQL enforces primary and foreign keys, unique school IDs and emails, unique question-set names, one join code and grid per game, unique player nickname and color per game, one seat per account per game, one solved record per clue per game, and the allowed account roles and clue directions. The migrations name important constraints; `src/errors/constraint-map.js` translates selected conflicts into stable API codes such as `SCHOOL_ID_TAKEN`, `CLUE_POSITION_TAKEN`, and `CLUE_ALREADY_SOLVED`. Other database constraint failures become `409 CONFLICT`.

The API also checks rules that are not database constraints: clue coordinates and answers must fit the 10 by 10 grid, a game needs at least two players and one clue to start, and a question set becomes immutable after a game uses it. `device_info` exists in the schema but is not currently exposed by an API route.

## 4. Security

| Concern | Decision |
|---|---|
| Passwords | bcryptjs hashes passwords with cost factor 10; only the hash is stored and it is excluded from normal user queries and JSON responses. |
| Login and tokens | Login returns a signed JWT. Protected requests use `Authorization: Bearer <token>`; missing, invalid, or expired tokens are rejected. Unknown school IDs and wrong passwords share `401 INVALID_CREDENTIALS`. |
| Roles | New registrations are always `PLAYER`. `HOST` and `ADMIN` privileges are checked in middleware and services; only an admin can change another user's role. |
| Input | express-validator checks IDs, allowed sort fields, string lengths, roles, answers, and other request values before controllers run. Uploads accept one PNG/JPEG file up to 1 MB with a server-generated name. |
| Trust boundary | The server checks answer text, records solve time, and computes points. The client cannot award itself points or change another player's seat. |
| Browsers (CORS) | Only origins listed in `CORS_ORIGINS` may read responses from browser JavaScript. Requests without an `Origin` header, including the Hub, are not blocked by CORS. |
| The Hub | `/results` requires the shared `X-Hub-Key`; the key is not exposed to browser clients. Helmet adds security headers and the app trusts one Render proxy hop. |

## 5. Quality

The verified Jest run contains 137 tests across unit and HTTP suites and reports 97.96% line coverage. The Postman collection runs 178 requests with 357 assertions; the latest recorded run had zero failures. `npm run check` also runs migrations, the API, contract checks, Postman, Jest, and the documentation scorecard. Re-run it after this portfolio is committed to capture the final scorecard.

## 6. Deployment

The Render Blueprint is [render.yaml](../render.yaml). It builds with `npm ci` and starts with `npm run start:render`, which runs pending migrations, creates the initial admin when `ADMIN_SCHOOL_ID` and `ADMIN_PASSWORD` are set, and starts the server on Render's `PORT`. `DATABASE_URL` connects to the Blueprint's PostgreSQL database; `/api/v1/health` is the health check.

- Live API: <https://crossword-quest-belo.onrender.com/api/v1>
- Swagger UI: <https://crossword-quest-belo.onrender.com/api/v1/docs/>

The Blueprint currently uses Render's free web service and PostgreSQL. Free web instances can spin down while idle, uploaded cover files are on an ephemeral filesystem, and free PostgreSQL databases expire after 30 days. This is suitable for a class demo, not durable production storage. The Render dashboard must also provide `HUB_API_KEY`, `CORS_ORIGINS`, `ADMIN_SCHOOL_ID`, and `ADMIN_PASSWORD`.

## 7. Decisions and their reasons

| Decision | Reason | Alternative not taken | Cost accepted |
|---|---|---|---|
| Give unknown school IDs and wrong passwords the same login error. | Stops the login endpoint from revealing which school IDs have accounts. | Return a more specific “account not found” message, which makes account enumeration easier. | Users get less specific login feedback and may need to recheck both values. |
| Make every registered account a `PLAYER`; let an admin promote accounts. | A public registration request must not be able to grant itself host or admin access. | Accept a role in the registration body. | New hosts need an admin to promote their account. |
| Check question-set ownership before processing a cover upload. | Multer writes the file as soon as it accepts the request, so authorization must happen first. | Upload first and remove the file after denying access; that permits unauthorized disk use. | The authorization check runs before accepting the uploaded file. |
| Freeze a question set after a game uses it. | Existing games keep the same clues and answers for all players. | Allow edits that could change an active or completed game's history. | Hosts must create a new set to revise content already used in a game. |
| Compute correctness and score on the server. | Clients can edit request bodies, so time and points must not be trusted. | Accept client-supplied scores or solve times. | Scoring depends on server-side processing and game timestamps. |
| Keep the first correct solve for a clue in each game. | A database unique constraint makes the winner deterministic under simultaneous requests. | Allow duplicate solves and reconcile scores later. | Later correct answers to a solved clue receive no points. |
| Give Jest a separate `_test` database. | Tests can rebuild their schema without touching development data. | Run HTTP tests against the developer's database. | Developers need a separate PostgreSQL test database configured. |
| Use the free Render plan for the class deployment. | It allows the API to be demonstrated without an ongoing hosting cost. | Pay for always-on compute and persistent storage. | Cold starts, ephemeral uploads, and a database that expires after 30 days. |
