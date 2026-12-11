import { backup } from 'node:sqlite';
import { chmodSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { openStore } from '../src/store.js';

const source=resolve(process.env.HISAB_DB || 'data/demo.db');
const destination=resolve(process.argv[2] || 'data/backup.db');
if(!existsSync(source) || existsSync(destination) || source===destination) {
  throw new Error('An existing database and a new backup path are required');
}
process.umask(0o077);
const db=openStore(source);
try {
  await backup(db,destination);
  chmodSync(destination,0o600);
  console.log('SQLite backup created');
} finally {db.close();}
