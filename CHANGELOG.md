# Changelog

All notable changes, newest first. The current release version matches `package.json`.

## [1.0.0] - 2026-12-17

SE1 final backend release.

### Added

- Account registration, login, JWT authentication, and admin role management.
- Host-owned question sets, crossword clues, cover uploads, and list filtering.
- Game sessions, player seats, answer checking, server-side scoring, and leaderboards.
- Library Game Hub health, game-info, and finished-game results endpoints.
- OpenAPI 3 specification and Swagger UI.
- Render Blueprint deployment, migrations, initial-admin setup, and automated tests.
- Technical specification, generated API reference and data dictionary, user guide, SE2 handoff, and architecture diagrams.

### Security

- bcrypt password hashes, role and ownership checks, request validation, CORS allow-list, and Hub-key protection for results.

### Known limitations

- The current free Render plan is for demonstration: its web filesystem is ephemeral and its free PostgreSQL database expires. See the [SE2 handoff](docs/se2-handoff.md).
