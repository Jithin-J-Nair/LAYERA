const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

async function runMigrations(pool, dir = path.resolve(__dirname, '../../apps/api/migrations'), log = console.log) {
  const lock = await pool.connect();
  try {
    await lock.query("SELECT pg_advisory_lock(hashtext('layera_schema_migrations'))");
    await pool.query('CREATE TABLE IF NOT EXISTS schema_migrations (filename text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())');
    for (const filename of fs.readdirSync(dir).filter(x => /^\d+.*\.sql$/.test(x)).sort()) {
      const sql = fs.readFileSync(path.join(dir, filename), 'utf8');
      const checksum = crypto.createHash('sha256').update(sql).digest('hex');
      const prior = await pool.query('SELECT checksum FROM schema_migrations WHERE filename=$1', [filename]);
      if (prior.rowCount) {
        if (prior.rows[0].checksum !== checksum) throw new Error(`Applied migration ${filename} has changed; create a new migration instead`);
        log(`skip ${filename} (already applied)`);
        continue;
      }
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations(filename,checksum) VALUES($1,$2)', [filename, checksum]);
        await client.query('COMMIT');
        log(`applied ${filename}`);
      } catch (error) { await client.query('ROLLBACK'); throw error; }
      finally { client.release(); }
    }
  } finally {
    try { await lock.query("SELECT pg_advisory_unlock(hashtext('layera_schema_migrations'))"); } finally { lock.release(); }
  }
}

async function main() {
  require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required for migrations');
  const { Pool } = require('pg');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 2, connectionTimeoutMillis: 5000 });
  try { await runMigrations(pool); }
  finally { await pool.end(); }
}
if (require.main === module) main().catch(error => { console.error(`Migration failed: ${error.message}`); process.exitCode = 1; });
module.exports = { runMigrations };
