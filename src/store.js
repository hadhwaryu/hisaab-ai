import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export function openStore(path = process.env.HISAB_DB || 'data/demo.db') {
  if (path !== ':memory:') mkdirSync(dirname(path), {recursive:true, mode:0o700});
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000');
  if (!db.prepare('PRAGMA user_version').get().user_version) db.exec(`
    BEGIN IMMEDIATE;
    CREATE TABLE IF NOT EXISTS records (kind TEXT, id TEXT, data TEXT NOT NULL, PRIMARY KEY(kind,id));
    CREATE TABLE IF NOT EXISTS idempotency (scope TEXT PRIMARY KEY, request TEXT NOT NULL, response TEXT NOT NULL);
    PRAGMA user_version=1;
    COMMIT;
  `);
  return db;
}

export function repository(db) {
  return {
    get: (kind,id) => JSON.parse(db.prepare('SELECT data FROM records WHERE kind=? AND id=?').get(kind,id)?.data ?? 'null'),
    all: (kind,group) => db.prepare("SELECT data FROM records WHERE kind=? AND (? IS NULL OR json_extract(data,'$.group')=?)")
      .all(kind,group ?? null,group ?? null).map(row => JSON.parse(row.data)),
    put(kind, value) {
      db.prepare('INSERT INTO records VALUES (?,?,?) ON CONFLICT(kind,id) DO UPDATE SET data=excluded.data')
        .run(kind,value.id,JSON.stringify(value));
      return value;
    },
    atomic(run) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const result = run();
        db.exec('COMMIT');
        return result;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    request(scope, request, run) {
      if (!scope) return run();
      const existing = db.prepare('SELECT * FROM idempotency WHERE scope=?').get(scope);
      if (existing) {
        if (existing.request !== request) throw Object.assign(new Error('Idempotency key already used'), {status:409});
        return JSON.parse(existing.response);
      }
      const result = run();
      db.prepare('INSERT INTO idempotency VALUES (?,?,?)').run(scope,request,JSON.stringify(result));
      return result;
    }
  };
}
