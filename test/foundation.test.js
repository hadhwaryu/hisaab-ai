import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../src/store.js';
test('initializes and versions the database', () => {
  const db = openStore(':memory:');
  assert.equal(db.prepare('PRAGMA user_version').get().user_version, 1);
  db.close();
});
