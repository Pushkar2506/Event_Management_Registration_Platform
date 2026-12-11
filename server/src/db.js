import pg from 'pg';

export function databaseOptions(connectionString) {
  return {
    connectionString,
    connectionTimeoutMillis: 15_000,
  };
}

export function createDatabasePool(connectionString) {
  if (!connectionString) return null;

  const pool = new pg.Pool({
    ...databaseOptions(connectionString),
    query_timeout: 15_000,
  });

  pool.on('error', (error) => {
    console.error('An idle database connection failed.', error.code ?? error.name);
  });

  return pool;
}
