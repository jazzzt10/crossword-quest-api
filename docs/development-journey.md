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

## M5 · API documentation and deployment

## M6 · The SE1 portfolio and the release

## M7 · The Test Report