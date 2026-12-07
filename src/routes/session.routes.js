// One line, one row of the API endpoint table.
const { Router } = require('express');
const requireUser = require('../middlewares/require-user');
const validate = require('../middlewares/validate');
const rules = require('../validators/session.validator');
const sessionController = require('../controllers/session.controller');
const playerController = require('../controllers/player.controller');
const playController = require('../controllers/play.controller');

const router = Router();

router.post('/', requireUser('HOST', 'ADMIN'), rules.createRules, validate, sessionController.create);
router.get('/:code', rules.codeParam, validate, sessionController.get);
router.patch('/:code', requireUser('HOST', 'ADMIN'), rules.statusRules, validate, sessionController.changeStatus);

// Players are a part of a session, so their URLs sit under it.
router.post('/:code/players', requireUser(), rules.joinRules, validate, playerController.join);
router.get('/:code/players', rules.codeParam, validate, playerController.list);

// Gameplay: the board of a running game without the answers, and the answers of the players.
router.get('/:code/clues', requireUser(), rules.codeParam, validate, playController.clues);
router.post('/:code/answers', requireUser(), rules.answerRules, validate, playController.answer);

// The ranking is public, like the list of players.
router.get('/:code/leaderboard', rules.leaderboardRules, validate, playController.leaderboard);

module.exports = router;