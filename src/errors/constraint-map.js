// A database rule was broken -> what the client should hear.
// The key is the constraint name from the migration.
module.exports = {
  question_sets_name_key: {
    status: 409,
    code: 'QUESTION_SET_NAME_TAKEN',
    message: 'A question set with that name already exists.',
  },
  game_sessions_set_id_fkey: {
    status: 409,
    code: 'QUESTION_SET_IN_USE',
    message: 'This question set was used in a game and cannot be deleted.',
  },
  uq_one_seat: {
    status: 409,
    code: 'ALREADY_SEATED',
    message: 'This account already has a seat in this game.',
  },
  unique_session_nickname: {
    status: 409,
    code: 'NICKNAME_TAKEN',
    message: 'That nickname is already used in this game.',
  },
  unique_session_color: {
    status: 409,
    code: 'COLOR_TAKEN',
    message: 'That color is already used in this game.',
  },
    users_school_id_key: {
    status: 409,
    code: 'SCHOOL_ID_TAKEN',
    message: 'An account with that school ID already exists.',
  },
  users_email_key: {
    status: 409,
    code: 'EMAIL_TAKEN',
    message: 'An account with that email already exists.',
  },
    uq_clue_position: {
    status: 409,
    code: 'CLUE_POSITION_TAKEN',
    message: 'Another clue of this set already starts in that cell in the same direction.',
  },
    unique_session_clue: {
    status: 409,
    code: 'CLUE_ALREADY_SOLVED',
    message: 'Another player already solved this clue in this game.',
  },
};