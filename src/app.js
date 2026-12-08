// Builds the Express app. Does NOT start listening - server.js does that.
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const routes = require('./routes');
const notFound = require('./middlewares/not-found');
const errorHandler = require('./middlewares/error-handler');

const app = express();

// On Render the API sits behind a proxy. Without this, every request looks like it
// comes from the proxy's address instead of the real visitor.
app.set('trust proxy', 1);

// Middleware runs in this order for every request.
// helmet adds safe headers. crossOriginResourcePolicy "cross-origin" lets another page show our pictures.
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// CORS: a browser page may read our answers only if its origin is listed in CORS_ORIGINS.
// A request with no Origin (curl, Postman, the Hub) is not a browser, so it is not blocked here;
// /results is protected by the Hub key, not by CORS.
app.use(cors({ origin: (origin, done) => done(null, !origin || env.corsOrigins.includes(origin)) }));

if (env.nodeEnv !== 'test') app.use(morgan('dev'));   // one log line per request
app.use(express.json());                              // turn the JSON body into req.body

// The cover pictures. A browser opens /uploads/covers/<file>. This is not part of /api/v1.
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// Hub Contract: every endpoint lives under /api/v1
app.use('/api/v1', routes);

app.use(notFound);                                    // no route matched
app.use(errorHandler);                                // something was thrown

module.exports = app;