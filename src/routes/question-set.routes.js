// One line, one row of the API endpoint table.
const { Router } = require('express');
const requireUser = require('../middlewares/require-user');
const validate = require('../middlewares/validate');
const ownsQuestionSet = require('../middlewares/owns-question-set');
const uploadCover = require('../middlewares/upload-cover');
const rules = require('../validators/question-set.validator');
const controller = require('../controllers/question-set.controller');

const router = Router();

// Every question-set endpoint is for hosts.
router.use(requireUser('HOST', 'ADMIN'));

router.get('/', rules.listRules, validate, controller.list);
router.post('/', rules.createRules, validate, controller.create);
router.get('/:id', rules.getRules, validate, controller.get);
router.patch('/:id', rules.updateRules, validate, controller.update);
router.delete('/:id', rules.idParam, validate, controller.remove);

// The order matters: who you are, a valid id, your own set, and only then the picture.
router.put('/:id/cover', rules.idParam, validate, ownsQuestionSet, uploadCover, controller.uploadCover);

// The clues of a set.
router.use('/:id/clues', require('./clue.routes'));

module.exports = router;