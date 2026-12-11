import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore, repository } from '../src/store.js';
import { identity } from '../src/identity.js';

test('admin approves a single-use claim without changing the member identity', () => {
  const r = repository(openStore(':memory:'));
  const i = identity(r);
  const g = i.create('1',{name:'Crew', timezone:'UTC'});
  const m = i.add('1',g.id,'Sam');
  const invite = i.invite('1',g.id,m.id);
  assert.throws(() => i.actor('2',g.id));
  const c = i.claim('2',invite.token);
  assert.throws(() => i.claim('3',invite.token));
  assert.throws(() => i.approve('2',c.id));
  i.approve('1',c.id);
  assert.equal(i.actor('2',g.id).id,m.id);
  assert.throws(() => i.add('2',g.id,'Taylor'));
  assert.throws(() => i.approve('1',c.id));
});
