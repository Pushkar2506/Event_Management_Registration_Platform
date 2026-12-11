import { fileURLToPath } from 'node:url';
import { runner } from 'node-pg-migrate';
import { databaseOptions } from '../src/db.js';

const connectionString = process.env.DATABASE_MIGRATION_URL || process.env.DATABASE_URL;

if (!connectionString) {
  console.error('Set DATABASE_URL or DATABASE_MIGRATION_URL in server/.env to run migrations.');
  process.exitCode = 1;
} else {
  try {
    await runner({
      databaseUrl: databaseOptions(connectionString),
      dir: fileURLToPath(new URL('../migrations/', import.meta.url)),
      direction: 'up',
      migrationsTable: 'schema_migrations',
      checkOrder: true,
      singleTransaction: true,
    });
  } catch (error) {
    console.error('Database migration failed.', error.code ?? error.name);
    process.exitCode = 1;
  }
}
