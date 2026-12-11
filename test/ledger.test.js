import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore, repository } from '../src/store.js';
import { identity } from '../src/identity.js';
import { ledger, split } from '../src/ledger.js';

test('integer cents reconcile in stable order and custom totals are enforced',()=>{
  assert.deepEqual(split(10000,['c','a','b']).map(s=>s.cents),[3334,3333,3333]);
  assert.deepEqual(split(42000,Array.from({length:8},(_,i)=>String(i))).map(s=>s.cents),Array(8).fill(5250));
  assert.throws(()=>split(100,['a'],{a:60}));
  assert.throws(()=>split(0,['a']));
});

test('excluded payer, partial receipt, overpayment, reversal and duplicate confirmation',()=>{
  const r=repository(openStore(':memory:'));
  const i=identity(r), l=ledger(r,i);
  const g=i.create('1',{name:'Crew'});
  const payer=i.add('1',g.id,'Sam'), debtor=i.add('1',g.id,'Taylor');
  const draft=l.draft('1',g.id,{title:'Dinner',payer:payer.id,total:4500,participants:[debtor.id]});
  const expense=l.confirm('1',draft.id);
  assert.equal(l.confirm('1',draft.id).id,expense.id);
  const share=l.shares(expense)[0];
  const row=l.pay('1',share.id,{cents:2000,attest:true});
  assert.equal(l.balance(share).remaining,2500);
  assert.throws(()=>l.pay('1',share.id,{cents:2501,attest:true}));
  l.change('1',row.id,'reverse');
  assert.equal(l.balance(share).remaining,4500);
  assert.throws(()=>l.pay('5',share.id,{cents:4500}));
});
