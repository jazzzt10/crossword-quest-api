module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'SolvedWord',
    {
      id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
      player_id: { type: DataTypes.BIGINT, allowNull: false },
      session_id: { type: DataTypes.BIGINT, allowNull: false },
      clue_id: { type: DataTypes.BIGINT, allowNull: false },
      points_awarded: { type: DataTypes.INTEGER, allowNull: false },
      solved_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    },
    { tableName: 'solved_words', timestamps: false }
  );