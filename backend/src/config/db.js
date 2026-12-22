const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
const { newDb } = require('pg-mem');

let activePool = null;
let dbMode = 'postgres';

/**
 * Loads backend/db/schema.sql and executes it against the active database pool.
 */
async function initSchema(pool) {
  const schemaPath = path.join(__dirname, '..', '..', 'db', 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  await pool.query(schemaSql);
}

/**
 * Connects to PostgreSQL via DATABASE_URL.
 * If Postgres is not running locally and ALLOW_IN_MEMORY_FALLBACK is true,
 * falls back to pg-mem so the app can still be demoed without extra installs.
 */
async function connectDB() {
  if (activePool) return activePool;

  const databaseUrl =
    process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/finance_tracker';
  const allowFallback = process.env.ALLOW_IN_MEMORY_FALLBACK !== 'false';

  const pool = new Pool({
    connectionString: databaseUrl,
    connectionTimeoutMillis: 2500,
  });

  try {
    await pool.query('SELECT 1');
    activePool = pool;
    dbMode = 'postgres';
    await initSchema(activePool);
    console.log('[DB] Connected to PostgreSQL');
    return activePool;
  } catch (err) {
    await pool.end().catch(() => {});

    if (!allowFallback) {
      console.error('[DB] Failed to connect to PostgreSQL:', err.message);
      throw err;
    }

    console.warn(
      `[DB] PostgreSQL unavailable (${err.message}). Using in-memory PostgreSQL (pg-mem) for demo.`
    );
    const memDb = newDb({ autoCreateForeignKeyIndices: true });
    const pgMem = memDb.adapters.createPg();
    activePool = new pgMem.Pool();
    dbMode = 'pg-mem';
    await initSchema(activePool);
    return activePool;
  }
}

async function query(text, params) {
  if (!activePool) {
    await connectDB();
  }
  return activePool.query(text, params);
}

function getDbMode() {
  return dbMode;
}

module.exports = {
  connectDB,
  query,
  getDbMode,
};
