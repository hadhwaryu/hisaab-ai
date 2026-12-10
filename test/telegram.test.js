import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore, repository } from '../src/store.js';
import { identity } from '../src/identity.js';
import { ledger } from '../src/ledger.js';
import { telegram, verifyInitData } from '../src/telegram.js';

test('mock edits the original message and respects consent and group-only reminders',()=>{
  const r=repository(openStore(':memory:')), i=identity(r), l=ledger(r,i), t=telegram(r,l);
  const g=i.create('1',{name:'Crew',timezone:'UTC'});
  const payer=i.actor('1',g.id), m=i.add('1',g.id,'Friend');
  i.settings('1',g.id,{chat:'mock:-23'});
  const e=l.confirm('1',l.draft('1',g.id,{title:'Dinner',payer:payer.id,total:9000,participants:[payer.id,m.id]}).id);
  const noon=Date.parse(new Date().toISOString().slice(0,10)+'T12:00:00Z')+86400000;
  t.tick(noon);
  const first=t.messages(g.id)[0];
  assert.equal(first.chat,'mock:-23');
  assert.doesNotMatch(first.text,/Friend/);
  i.settings('1',g.id,{named:true});
  t.requeue(g.id);
  l.pay('1',l.shares(e).find(s=>s.member===m.id).id,{cents:4500,attest:true});
  t.tick(noon);
  assert.equal(t.messages(g.id)[0].id,first.id);
  assert.match(t.messages(g.id)[0].text,/✅ Friend/);
  assert.equal(t.remind(g.id,noon).sent,false);
  assert.throws(()=>verifyInitData('user=%7B%22id%22%3A1%7D&hash=00','mock'));
});
