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

test('persistent projection retries after restart, marks deletion stale and explicitly reposts',async()=>{
  const { mkdtempSync, rmSync }=await import('node:fs');
  const { join }=await import('node:path');
  const { tmpdir }=await import('node:os');
  const folder=mkdtempSync(join(tmpdir(),'hisab-test-'));
  const path=join(folder,'ledger.db');
  let db=openStore(path);
  try {
    let r=repository(db),i=identity(r),l=ledger(r,i);
    const g=i.create('1',{name:'Crew',timezone:'UTC'});
    const a=i.actor('1',g.id),m=i.add('1',g.id,'Friend');
    i.settings('1',g.id,{chat:'mock:-42'});
    const e=l.confirm('1',l.draft('1',g.id,{title:'Dinner',total:9000,payer:a.id,participants:[a.id,m.id]}).id);
    const now=Date.now();
    telegram(r,l,()=>{throw Object.assign(new Error('Rate limited'),{retryAfter:3000});}).tick(now);
    assert.equal(r.get('job',e.id).attempts,1);
    db.close();
    db=openStore(path);
    r=repository(db);i=identity(r);l=ledger(r,i);
    const t=telegram(r,l);
    t.tick(now+5000);
    const previous=t.messages(g.id)[0];
    r.put('message',{...previous,deleted:true});
    l.pay('1',l.shares(e).find(s=>s.member===m.id).id,{cents:1000,attest:true});
    t.tick(now+6000);
    assert.equal(r.get('job',e.id).state,'stale');
    l.repost('1',e.id);
    t.tick(now+7000);
    assert.notEqual(t.messages(g.id)[0].id,previous.id);
  } finally {db.close();rmSync(folder,{recursive:true,force:true});}
});

test('Mini App validates signature, freshness and duplicate fields',async()=>{
  const { createHmac }=await import('node:crypto');
  const token='fixture-token', now=1700000000000;
  const params=new URLSearchParams({auth_date:String(now/1000),user:'{"id":19}'});
  const key=createHmac('sha256','WebAppData').update(token).digest();
  params.set('hash',createHmac('sha256',key).update([...params].map(([k,v])=>k+'='+v).join('\n')).digest('hex'));
  assert.equal(verifyInitData(params.toString(),token,now),'19');
  assert.throws(()=>verifyInitData(params.toString(),token,now+360000));
  assert.throws(()=>verifyInitData(params.toString()+'&user=%7B%22id%22%3A20%7D',token,now));
});

test('digest combines expenses, separates pending amounts, dedupes and excludes disputes',()=>{
  const r=repository(openStore(':memory:')), i=identity(r), l=ledger(r,i), t=telegram(r,l);
  const group=i.create('1',{name:'Crew',timezone:'UTC'}), g=group.id;
  const a=i.actor('1',g), m=i.add('1',g,'Friend');
  i.settings('1',g,{chat:'mock:-101'});
  const bill=title=>l.confirm('1',l.draft('1',g,{title,total:4500,payer:a.id,participants:[m.id]}).id);
  const first=l.shares(bill('Dinner'))[0], second=l.shares(bill('Coffee'))[0];
  const disputed=l.shares(bill('Disputed bill'))[0];
  l.pay('1',first.id,{cents:2000});
  l.pay('1',second.id,{cents:1500,attest:true});
  l.dispute('1',disputed.id,true);
  const noon=Date.parse(new Date().toISOString().slice(0,10)+'T12:00:00Z')+86400000;
  assert.equal(t.remind(g,noon-8*3600000).reason,'Quiet hours');
  assert.equal(t.remind(g,noon).sent,true);
  assert.equal(t.remind(g,noon).sent,false);
  const [message]=t.messages(g);
  assert.equal(message.chat,'mock:-101');
  assert.match(message.text,/Yet to send \$55\.00/);
  assert.match(message.text,/Awaiting confirmation \$20\.00/);
  assert.doesNotMatch(message.text,/Friend|Dinner|Disputed bill/);
});
