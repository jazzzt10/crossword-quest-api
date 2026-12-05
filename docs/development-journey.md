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

## M3 · Gameplay

## M4 · Automated tests and server preparation

## M5 · API documentation and deployment

## M6 · The SE1 portfolio and the release

## M7 · The Test Report