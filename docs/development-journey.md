# Development journey: Crossword Quest API

Student: Justine B. Belo · Section: 3-1 · Group: Group 6

One entry per milestone, written the week you did it. Newest at the bottom.

## M1 · Accounts, passwords and tokens
- Dates worked: Nov 17 to Nov 20, 2026 · Time spent: 8 hours
- Goal: Replace the X-Demo-User header with real accounts, so the API knows who is calling from a login token and a role.
- What I built: a migration that adds password_hash to users and a seeder that gives the demo accounts a bcrypt hash; POST /auth/register, POST /auth/login and GET /auth/me; GET /users and PATCH /users/:id/role for admins; and a Postman collection of 90 requests that logs in each demo account first.
- Evidence: https://github.com/jazzzt10/crossword-quest-api/pull/5 · 668ad19 (database) · e73c1de (register, login, me) · 30e2afb (admin routes) · 84f90bf (Postman collection)
- Problem I hit: After I wrote the login, POST /auth/login answered 500 INTERNAL_ERROR. PowerShell only showed "Something went wrong on the server", so I could not tell why. I also found that the kit expects env.jwt and env.bcryptRounds, which my env.js did not have.
- How I solved it: I read the server terminal instead of PowerShell. It said: column "password_hash" does not exist, so the database I was running had no such column. I stopped the server, ran npm run db:reset, started it again and the login worked. I did not find out why the column was missing. I only know that running npm run db:reset fixed it, and that I learned to read the server terminal for the real error. For env.js, I read what password.js and token.js use and added jwt, bcryptRounds and corsOrigins.
- Decision I made and why: A wrong password and an unknown school ID both answer 401 INVALID_CREDENTIALS with the same body, so the login cannot be used to find out which accounts exist. The cost is that a real student with a typo gets a less specific message. Register also has no validation rule for role, so a role sent in the body never reaches the service and every new account is a PLAYER.
- Changes to my design set: users gets a password_hash column. The endpoint table gains /auth/register, /auth/login, /auth/me, /users and /users/:id/role, and X-Demo-User no longer works.
- What I would explain to a classmate: A 401 means the server does not know who you are: there is no token, the token was changed, or the login was wrong. A 403 means the server knows who you are, but your role is not allowed to do this. In my API, a call with no token to GET /users gets 401, but a player with a valid token gets 403, because only an ADMIN may list the accounts.

AI tools: I used an AI assistant (Claude) to explain the kit and to help me write the code and the Postman collection, step by step. I copied the kit files into my repository, installed the packages, made my own JWT secret in .env, ran db:reset and newman, and ran the Week 12 check on my own computer (37 passed).I am going through every file so I can explain it in the validation session.

## M2 · The question bank
- Dates worked: Dec 5 to Dec 6, 2026 · Time spent: 4 hours
- Goal: Let a host build the clues of a crossword inside a question set, with paging, search, sorting and a cover picture, and keep a played set from changing.
- What I built: a migration for the cover column and the clue rules; a Clue model; GET /question-sets with page, limit, q, sort and order in a { data, meta } envelope; GET, POST, PATCH and DELETE under /question-sets/:id/clues; ?include=clues; PUT /question-sets/:id/cover; and a Postman folder of 55 requests (145 in the whole collection).
- Evidence: https://github.com/jazzzt10/crossword-quest-api/pull/7 · 8367fd6 (cover and clue rules) · a62ed32 (clue model) · ceb1194 (Postman folder) · ed9648f (a file over 1 MB for the upload limit)
- Problem I hit: GET /question-sets?page=2&limit=5 answered page 1 with 10 rows, and sort=password_hash answered 200 instead of 400. The answer already had { data, meta }, so the controller and the repository were working.
- How I solved it: I compared what I sent with what came back, and saw that the query part of the URL was ignored, so no validation was running. I searched my routes file for listRules, saw that the route did not use it, replaced question-set.routes.js with the version that has listRules and validate, and restarted the server, because npm start does not reload the code.
- Decision I made and why: The owner is checked before the upload middleware, because multer writes the file to disk as soon as it receives it; a stranger would otherwise fill my disk before getting a 403. The cost is a database read before every upload, even for a file that will be refused. A question set that a game used is frozen, so a played game never changes under its players; the cost is that a host must make a new set to change a played one.
- Changes to my design set: question_sets gets a cover column. clues gets a CHECK on direction and a UNIQUE on set, direction and start cell. The endpoint table gains the clue endpoints, the cover upload and paging on the list.
- What I would explain to a classmate: If I read the clues of every set in a loop, the database runs one query for each set, and that is slow. With include, Sequelize reads the set and its clues together in one query. 

## M3 · Gameplay
- Dates worked: Dec 7 to Dec 8, 2026 · Time spent: 3 hours
- Goal: Let seated players answer the clues of a running game, with the server deciding the time and the points, and show a ranking.
- What I built: a scoring rule; GET /sessions/:code/clues (the board without the answers); POST /sessions/:code/answers; GET /sessions/:code/leaderboard with shared ranks; a rule that a game cannot start with a set that has no clues; and a Postman folder that plays a whole game (178 requests in the collection).
- Evidence: https://github.com/jazzzt10/crossword-quest-api/pull/9 · dc43d74 (scoring) · f73da33 (answering a clue) · 831ac03 (Postman folder that plays a whole game)
- Problem I hit: In my own newman run, the last three requests, which read /results with the Hub key, answered 401 HUB_KEY_REQUIRED, while the official check passed the same line (J). I thought the /results code was broken.
- How I solved it: I compared the two runs. The official check passes the key from my .env to newman, but my collection used a default key, dev-hub-key, and my .env has another key. I did not change the code. I now give newman my own key with --env-var, reading it from .env so that it never appears on the screen.
- Decision I made and why: The client sends only clue_id and answer. The server measures the time from started_at and decides the points, because anything a client sends can be edited. A wrong word is not saved and answers 200, so the player may try again; a right word is saved with the new score in one transaction using increment, and answers 201. A clue can be solved once per game: UNIQUE (session_id, clue_id) gives the second player a 409, so the first right answer wins. The cost is that a player who is a little slower gets nothing for that clue.
- Changes to my design set: the endpoint table gains /sessions/:code/clues, /sessions/:code/answers and /sessions/:code/leaderboard. The host does not play, so only a seated player may answer. A game with no clues cannot start.
- What I would explain to a classmate:- What I would explain to a classmate: A client can edit anything it sends, so if the client sent the time or the points, a player could send the best score. My server measures the time from started_at and decides the points itself, and the client sends only the clue and the word.

AI tools: I used an AI assistant (Claude) to explain the rules and to help me write the code and the Postman collection.

## M4 · Automated tests and server preparation
- Dates worked: Dec 8 to Dec 10, 2026 · Time spent: 4 hours
- Goal: Make the API ready for Render, and prove with automatic tests that its rules work.
- What I built: helmet, a CORS allow-list and trust proxy in app.js; DATABASE_URL and a test database in env.js; a start:render script that migrates, creates the first admin and starts; a named render.yaml; 47 unit tests with jest.mock; 86 HTTP tests with supertest (accounts, question sets, clues, the cover upload, and a whole game to /results).
- Evidence: https://github.com/jazzzt10/crossword-quest-api/pull/11 (server preparation) · https://github.com/jazzzt10/crossword-quest-api/pull/12 (tests) · 7a3b788 (helmet and CORS) · 1873559 (DATABASE_URL and the test database) · 5d81fa6 (unit tests with mocks) · 193a268 (a whole game test)
- Problem I hit: My package.json had sequelize-cli under devDependencies. Render installs without devDependencies, so npm run start:render would have stopped with "sequelize-cli: not found" on the first deploy.
- How I solved it: I moved sequelize-cli to dependencies and ran npm ls sequelize-cli --omit=dev, which now lists it. Then I rehearsed the Render start on my own computer with an empty database, NODE_ENV=production and DATABASE_URL: all 14 migrations ran, the admin could log in, and the demo account 2099-0001 answered 401, because no seed data runs on the server.
- Decision I made and why: The tests use a database of their own, named <DB_NAME>_test, which is built again from the migrations and the seed data on every run, so my own data is never touched. The cost is that the first run is slower. Each HTTP test also makes its own data with a unique name, so no test depends on another one; the cost is that the test database grows during one run.
- Changes to my design set: none. The API now also accepts DATABASE_URL, and env.js requires CORS_ORIGINS and JWT_SECRET.
- What I would explain to a classmate: In a unit test I replace the repository with a mock, so the service never reaches the database and the test runs in milliseconds. I can make the mock answer "this player has no seat" and then check that the solved word was never saved, with expect(create).not.toHaveBeenCalled(). A bug it would catch is saving an answer before checking the seat.

AI tools: I used an AI assistant (Claude) to explain the testing ideas and to help me write the tests.

## M5 · API documentation and deployment

- Dates worked: Not recorded · Time spent: Not recorded
- Goal: Make the API contract usable by the frontend team and verify it against the running service.
- What I built: a 26-operation OpenAPI document, mounted Swagger UI, and API documentation tests. I checked the docs against the request validators and response schemas, then logged in through Swagger and called the protected `GET /auth/me` endpoint.
- Evidence: `src/docs/openapi.yaml` · `tests/api/docs.api.test.js` · `https://crossword-quest-belo.onrender.com/api/v1/docs/`
- Result: the docs test passed, Swagger login returned 200, and the protected endpoint returned 200 after Authorize.
- Changes to my design set: the documented request limits, security requirements, and error responses now match the implemented routes.

## M6 · The SE1 portfolio and the release

- Dates worked: Not recorded · Time spent: Not recorded
- Goal: Give the API a portfolio handoff that can be used without relying on the original project kit.
- What I built: a technical specification, user guide, SE2 handoff, changelog, generated API reference and database dictionary, six implementation-based diagrams, and README links to the portfolio documents. I added `npm run docs:api` and `npm run docs:dictionary` so the generated references can be refreshed.
- Evidence: `docs/technical-spec.md` · `docs/user-guide.md` · `docs/se2-handoff.md` · `docs/api-reference.md` · `docs/data-dictionary.md` · `docs/diagrams/`
- Problem I hit: the first diagram exports clipped their labels because the renderer treated font sizes as points rather than pixels.
- How I solved it: I rendered the text with pixel units, reviewed the PNGs, and corrected the relationships and labels that did not match the implementation.
- Decision I made and why: I generate the API reference from OpenAPI and the data dictionary from the migrated database, so they follow the source contract and schema. The cost is that regenerating the dictionary requires a reachable, migrated database.
- Changes to my design set: none; the diagrams document the current migrations and code rather than the earlier group design.

## M7 · The Test Report
- Dates worked: Not recorded · Time spent: Not recorded
- Goal: Record evidence that the API's main rules work, check the deployed service without changing production data, and be clear about what I did not test.
- What I tested: The unit and HTTP test suites contain 137 tests and report 97.96% line coverage. The Postman collection has 178 requests and 357 assertions; its latest recorded run had zero failures. For the live smoke test, I checked `GET /health` and `GET /game-info`. I also checked public/read-only rejection cases for a missing Hub key, allowed and unlisted CORS origins, malformed JSON, and a changed token.
- Evidence: `npm test` · `npm run test:coverage` · `postman/crossword-quest-week11.postman_collection.json` · [Technical specification, Quality](technical-spec.md#5-quality)
- Problem I hit: A CORS request from an unlisted origin still returned HTTP 200, which looked like a failure at first. The requirement is that the response not include `Access-Control-Allow-Origin`, so the HTTP status alone does not show whether a browser may read the response.
- How I checked it: I inspected the response headers as well as the status. The allowed origin received `Access-Control-Allow-Origin`; the unlisted origin did not. The malformed-JSON request returned `400 INVALID_JSON`, and the changed-token request returned `401 INVALID_TOKEN`, both in the expected error format.
- Decision I made and why: I kept the live checks read-only and did not use production credentials or a Hub key, create accounts, or play a live game. That avoids changing production data; the trade-off is that the full gameplay and `/results` flow was not verified against production. The Hub-key success case was verified with the automated tests, not with a live key.
- Changes to my design set: none. This milestone records test evidence and limits; it does not change the API design or behavior.
- What I would explain to a classmate: Coverage and passing tests are evidence, not proof that every situation works. For CORS, check the response header as well as the status; for production smoke tests, keep the requests read-only unless you have an approved test environment.
- Evidence gaps: I did not run load or concurrency tests, test an SE2 frontend, repeat the full Postman game flow against production, or capture the requested screenshots.