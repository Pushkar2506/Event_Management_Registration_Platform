export const up = (pgm) => {
  pgm.addColumn('organizations', {
    logo_image: { type: 'bytea' },
  });

  pgm.createTable('organization_sessions', {
    token_hash: { type: 'bytea', primaryKey: true },
    organization_id: {
      type: 'uuid',
      notNull: true,
      references: 'organizations',
      onDelete: 'CASCADE',
    },
    expires_at: { type: 'timestamptz', notNull: true },
  });

  pgm.createIndex('organization_sessions', ['organization_id', 'expires_at']);
};

export const down = (pgm) => {
  pgm.dropTable('organization_sessions');
  pgm.dropColumn('organizations', 'logo_image');
};
