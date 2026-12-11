import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore, repository } from '../src/store.js';
import { identity } from '../src/identity.js';
import { ledger } from '../src/ledger.js';
import { telegram } from '../src/telegram.js';
import { launch, reportCallback } from '../src/launch.js';

test('group message buttons open the expense and only an owing member can launch their payment form',()=>{
  const db=openStore(':memory:');
  try {
    const r=repository(db), i=identity(r), l=ledger(r,i), t=telegram(r,l);
    const group=i.create('1',{name:'Test Crew'});
    const payer=i.actor('1',group.id), friend=i.add('1',group.id,'Friend');
    i.approve('1',i.claim('2',i.invite('1',group.id,friend.id).token).id);
    i.settings('1',group.id,{chat:'mock:-1001'});
    const e=l.confirm('1',l.draft('1',group.id,{title:'Dinner',payer:payer.id,total:1000,participants:[friend.id]}).id);
    t.tick();
    const [message]=t.messages(group.id);
    const [open,report]=message.reply_markup.inline_keyboard[0];
    assert.equal(launch(r,i,l,'2',new URL(open.url).searchParams.get('startapp')).expense.id,e.id);
    const query={id:'query',from:{id:2},message:{message_id:message.telegramId,chat:{id:-1001,type:'supergroup'}},data:report.callback_data};
    const handle=(updates={})=>reportCallback(r,i,l,{...query,...updates},message.at+1000);
    const answer=handle();
    const target=launch(r,i,l,'2',answer.startParam);
    assert.equal(target.share,l.shares(e)[0].id);
    assert.throws(()=>launch(r,i,l,'1',answer.startParam));
    assert.throws(()=>launch(r,i,l,'3','expense_'+e.id));
    assert.throws(()=>handle({from:{id:1}}));
    assert.throws(()=>handle({from:{id:3}}));
    assert.throws(()=>handle({message:{...query.message,chat:{id:-1002,type:'supergroup'}}}));
    assert.throws(()=>handle({message:{...query.message,message_id:message.telegramId+1}}));
    assert.throws(()=>reportCallback(r,i,l,query,message.at+8*86400000));
    assert.equal(l.balance(l.shares(e)[0]).pending,0);
    l.pay('2',target.share,{cents:1000});
    assert.throws(()=>launch(r,i,l,'2',answer.startParam));
    assert.throws(()=>handle());
    i.settings('1',group.id,{chat:'mock:-1002'});
    assert.throws(()=>handle());
  } finally { db.close(); }
});

test('webhook acknowledges a callback, deduplicates updates and returns the signed launch parameter',async t=>{
  const {app}=await import('../src/server.js');
  const {createHmac}=await import('node:crypto');
  const db=openStore(':memory:');
  const r=repository(db), i=identity(r), l=ledger(r,i), transport=telegram(r,l);
  const group=i.create('1',{name:'Test Crew'});
  const payer=i.actor('1',group.id), friend=i.add('1',group.id,'Friend');
  i.approve('1',i.claim('2',i.invite('1',group.id,friend.id).token).id);
  i.settings('1',group.id,{chat:'mock:-1001'});
  const expense=l.confirm('1',l.draft('1',group.id,{title:'Dinner',payer:payer.id,total:1000,participants:[friend.id]}).id);
  transport.tick();
  const [post]=transport.messages(group.id);
  const server=app(db,{mock:true,webhookSecret:'test-secret',botToken:'test-token'});
  await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
  t.after(()=>new Promise(resolve=>server.close(()=>{db.close();resolve();})));
  const root='http://127.0.0.1:'+server.address().port+'/v1';
  const request=(path,body,headers={})=>fetch(root+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
  const update={update_id:17,callback_query:{id:'test-query',from:{id:2},
    message:{message_id:post.telegramId,chat:{type:'supergroup',id:-1001}},
    data:post.reply_markup.inline_keyboard[0][1].callback_data}};
  const webhook=await request('/telegram/webhook',update,{'X-Telegram-Bot-Api-Secret-Token':'test-secret'});
  assert.equal(webhook.status,200);
  const answer=await webhook.json();
  assert.equal(answer.callbackQueryId,'test-query');
  const duplicate=await request('/telegram/webhook',update,{'X-Telegram-Bot-Api-Secret-Token':'test-secret'});
  assert.deepEqual(await duplicate.json(),answer);
  assert.equal((await request('/telegram/webhook',update)).status,401);

  const params=new URLSearchParams({auth_date:String(Math.floor(Date.now()/1000)),start_param:answer.startParam,user:'{"id":2}'});
  const key=createHmac('sha256','WebAppData').update('test-token').digest();
  params.set('hash',createHmac('sha256',key).update([...params].map(([name,value])=>name+'='+value).join('\n')).digest('hex'));
  const auth=await request('/auth/telegram',{initData:params.toString()});
  assert.equal(auth.status,200);
  const {token,startParam}=await auth.json();
  assert.equal(startParam,answer.startParam);
  const target=await fetch(root+'/mini-app/launch?start='+startParam,{headers:{Authorization:'Bearer '+token}});
  assert.equal((await target.json()).expense.id,expense.id);
  assert.equal((await fetch(root+'/mini-app/launch?start='+startParam)).status,401);
  params.set('start_param','group_'+group.id);
  assert.equal((await request('/auth/telegram',{initData:params.toString()})).status,401);
});
