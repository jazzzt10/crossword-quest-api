'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface) {
    await queryInterface.addConstraint('clues', {
      type: 'check',
      name: 'ck_clues_direction',
      fields: ['direction'],
      where: { direction: ['ACROSS', 'DOWN'] }
    });
    // Two clues of one set cannot start in the same cell in the same direction.
    await queryInterface.addConstraint('clues', {
      type: 'unique',
      name: 'uq_clue_position',
      fields: ['set_id', 'direction', 'start_row', 'start_col']
    });
  },

  async down (queryInterface) {
    await queryInterface.removeConstraint('clues', 'uq_clue_position');
    await queryInterface.removeConstraint('clues', 'ck_clues_direction');
  }
};