// Loads .env once and fails fast when a required key is missing.
require('dotenv').config({ quiet: true });

// On Render the database address comes as one text, DATABASE_URL. On your computer it
// comes as five separate keys. When DATABASE_URL is set, the five keys are not needed.
const databaseUrl = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL) : null;

const REQUIRED = [
  ...(databaseUrl ? [] : ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD']),
  'HUB_API_KEY',
  'JWT_SECRET',
  'CORS_ORIGINS',
];
const missing = REQUIRED.filter((key) => !process.env[key]);

if (missing.length > 0) {
  throw new Error(
    `Missing required .env keys: ${missing.join(', ')}. ` +
      'Copy .env.example to .env and fill in your own values.'
  );
}

const nodeEnv = process.env.NODE_ENV || 'development';

const db = databaseUrl
  ? {
      host: databaseUrl.hostname,
      port: Number(databaseUrl.port) || 5432,
      name: databaseUrl.pathname.replace(/^\//, ''),
      user: decodeURIComponent(databaseUrl.username),
      password: decodeURIComponent(databaseUrl.password),
    }
  : {
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT),
      name: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
    };

// The tests use a database of their own, so your own data is never touched.
if (nodeEnv === 'test') db.name = `${db.name}_test`;

// Some hosted databases only accept an encrypted connection: set DB_SSL=true there.
db.ssl = process.env.DB_SSL === 'true';

module.exports = {
  nodeEnv,
  port: Number(process.env.PORT) || 3001,
  hubApiKey: process.env.HUB_API_KEY,
  // bcrypt cost factor. 10 means 2^10 rounds of hashing.
  bcryptRounds: 10,
  // Login tokens are signed with this secret.
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
  },
  // The only browser pages allowed to read our answers.
  corsOrigins: process.env.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean),
  db,
};