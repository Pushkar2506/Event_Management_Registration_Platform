export const up = (pgm) => {
  pgm.createTable('organizations', {
    id: {
      type: 'uuid',
      primaryKey: true,
      default: pgm.func('gen_random_uuid()'),
    },
    name: { type: 'text', notNull: true },
    email: { type: 'text', notNull: true },
    phone: { type: 'text', notNull: true },
    password_hash: { type: 'text', notNull: true },
    logo_url: { type: 'text' },
    description: { type: 'text', notNull: true },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });

  pgm.createIndex('organizations', 'lower(email)', {
    name: 'organizations_email_lower_unique',
    unique: true,
  });
};

export const down = (pgm) => {
  pgm.dropTable('organizations');
};
