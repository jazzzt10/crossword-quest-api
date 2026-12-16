# Data dictionary

Generated from the database by `npm run docs:dictionary` on 2026-12-16, then described by hand.

### `clues`

Description: Crossword entries authored for a question set. Answers are stored in uppercase; the gameplay board never returns them.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `clue_id` | bigint | no | auto number | PK | Unique database id for this clue. |
| `set_id` | bigint | no |  | FK REFERENCES question_sets(set_id) ON DELETE CASCADE; UNIQUE (uq_clue_position) | Question set that owns the clue. |
| `direction` | character varying(10) | no |  | CHECK (ck_clues_direction); UNIQUE (uq_clue_position) | Whether the answer runs ACROSS or DOWN. |
| `start_row` | integer | no |  | UNIQUE (uq_clue_position) | Zero-based starting row; the API accepts 0 through 9. |
| `start_col` | integer | no |  | UNIQUE (uq_clue_position) | Zero-based starting column; the API accepts 0 through 9. |
| `clue_text` | text | no |  |  | Prompt shown to a player; 3 to 300 characters through the API. |
| `answer_text` | character varying(100) | no |  |  | Correct answer, normalized to uppercase by the service. |
| `answer_length` | integer | no |  |  | Number of letters in the normalized answer. |

### `crossword_grids`

Description: One crossword grid assigned to a game session; the current game uses a 10 by 10 grid.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `grid_id` | bigint | no | auto number | PK | Unique database id for the grid. |
| `size` | integer | no | `10` |  | Grid width and height in cells. |

### `device_info`

Description: Optional device and browser details associated with a player seat; this table is not currently exposed by an API endpoint.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `device_id` | bigint | no | auto number | PK | Unique database id for this device record. |
| `player_id` | bigint | no |  | FK REFERENCES players(player_id) ON DELETE CASCADE | Player seat associated with the device. |
| `platform` | character varying(20) | yes |  |  | Device platform, when supplied. |
| `browser` | character varying(50) | yes |  |  | Browser name or version, when supplied. |
| `last_seen` | timestamp with time zone | no | `now()` |  | Time this device record was last seen. |

### `game_sessions`

Description: A hosted game, its join code, selected question set, grid, lifecycle status, and timestamps.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `session_id` | bigint | no | auto number | PK | Unique database id for this game. |
| `host_id` | bigint | no |  | FK REFERENCES users(user_id) ON DELETE CASCADE | Account that created and controls the game. |
| `set_id` | bigint | no |  | FK REFERENCES question_sets(set_id) | Question set used to create the game. |
| `grid_id` | bigint | no |  | UNIQUE (game_sessions_grid_id_key); FK REFERENCES crossword_grids(grid_id) ON DELETE CASCADE | The game's dedicated crossword grid; one session per grid. |
| `join_code` | character(6) | no |  | UNIQUE (game_sessions_join_code_key) | Six-digit code players enter to find the game. |
| `shareable_link` | character varying(255) | no |  |  | Link generated for sharing the join code. |
| `status` | character varying(20) | no | `'WAITING'` |  | Lifecycle state: WAITING, PLAYING, or FINISHED. |
| `started_at` | timestamp with time zone | yes |  |  | Time the host started the game; null before start. |
| `ended_at` | timestamp with time zone | yes |  |  | Time the host finished the game; null before finish. |
| `created_at` | timestamp with time zone | no | `now()` |  | Time the session row was created. |

### `players`

Description: One account's seat in one game, including its nickname, assigned color, score, and join time.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `player_id` | bigint | no | auto number | PK | Unique database id for this seat. |
| `session_id` | bigint | no |  | FK REFERENCES game_sessions(session_id) ON DELETE CASCADE; UNIQUE (unique_session_nickname); UNIQUE (unique_session_color); UNIQUE (uq_one_seat) | Game this seat belongs to. |
| `user_id` | bigint | no |  | FK REFERENCES users(user_id) ON DELETE CASCADE; UNIQUE (uq_one_seat) | Account occupying the seat; an account can occupy one seat per game. |
| `nickname` | character varying(30) | no |  | UNIQUE (unique_session_nickname) | Name displayed to other players; unique within this game. |
| `player_color` | character varying(10) | no |  | UNIQUE (unique_session_color) | Server-assigned color; unique within this game. |
| `token` | character varying(255) | no |  | UNIQUE (players_token_key) | Server-generated unique seat token; omitted from public player responses. |
| `score` | integer | no | `0` |  | Accumulated points awarded for correct answers. |
| `streak` | integer | no | `0` |  | Consecutive-answer streak value, initialized to zero. |
| `device_platform` | character varying(20) | yes |  |  | Optional platform value associated with the seat. |
| `joined_at` | timestamp with time zone | no | `now()` |  | Time the player joined the game. |

### `question_sets`

Description: Host-owned collections of crossword clues, optionally with a cover image.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `set_id` | bigint | no | auto number | PK | Unique database id for this question set. |
| `name` | character varying(100) | no |  | UNIQUE (question_sets_name_key) | Host-chosen set name, unique across the database. |
| `created_at` | timestamp with time zone | no | `now()` |  | Time the set was created. |
| `host_id` | bigint | no |  | FK REFERENCES users(user_id) ON DELETE CASCADE | Account that owns the set. |
| `cover` | character varying(255) | yes |  |  | Relative cover-image URL; null when no cover is set. |

### `solved_words`

Description: Correctly solved clues, with the player, game, awarded points, and solve time; a clue can be solved once per game.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `id` | bigint | no | auto number | PK | Unique database id for this solve record. |
| `player_id` | bigint | no |  | FK REFERENCES players(player_id) ON DELETE CASCADE | Player who submitted the first correct answer. |
| `session_id` | bigint | no |  | FK REFERENCES game_sessions(session_id) ON DELETE CASCADE; UNIQUE (unique_session_clue) | Game in which the clue was solved. |
| `clue_id` | bigint | no |  | FK REFERENCES clues(clue_id) ON DELETE CASCADE; UNIQUE (unique_session_clue) | Solved clue; unique with session_id so only one player wins it. |
| `points_awarded` | integer | no |  |  | Points awarded for the correct answer. |
| `solved_at` | timestamp with time zone | no | `now()` |  | Time the correct answer was recorded. |

### `users`

Description: Registered accounts and their assigned API roles; password hashes are never returned by the API.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `user_id` | bigint | no | auto number | PK | Unique database id for the account. |
| `school_id` | character varying(20) | no |  | UNIQUE (users_school_id_key) | SorSU school identifier used to log in. |
| `full_name` | character varying(100) | no |  |  | Account holder's display name. |
| `email` | character varying(255) | no |  | UNIQUE (users_email_key) | Account email address, unique across users. |
| `role` | character varying(20) | no | `'PLAYER'` | CHECK (ck_users_role) | Authorization role: PLAYER, HOST, or ADMIN. |
| `created_at` | timestamp with time zone | no | `now()` |  | Time the account was created. |
| `password_hash` | character varying(60) | yes |  |  | bcrypt password hash; nullable for legacy accounts without a password. |

