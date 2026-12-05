// Runs BEFORE the upload middleware.
// multer writes the file to disk as soon as it receives it, so a stranger
// must be refused first, or they could still fill our disk with pictures.
const questionSetService = require('../services/question-set.service');

async function ownsQuestionSet(req, res, next) {
  req.questionSet = await questionSetService.findOwned(req.params.id, req.user);
  next();
}

module.exports = ownsQuestionSet;