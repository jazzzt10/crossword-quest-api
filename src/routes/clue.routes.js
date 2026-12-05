// Clues are a part of a question set, so their URLs sit under it.
// The guard (HOST or ADMIN) comes from the question-set router that mounts this one.
const { Router } = require('express');
const validate = require('../middlewares/validate');
const rules = require('../validators/clue.validator');
const controller = require('../controllers/clue.controller');

// mergeParams lets this router read :id from the parent URL.
const router = Router({ mergeParams: true });

router.get('/', rules.listRules, validate, controller.list);
router.post('/', rules.createRules, validate, controller.create);
router.patch('/:clueId', rules.updateRules, validate, controller.update);
router.delete('/:clueId', rules.removeRules, validate, controller.remove);

module.exports = router;