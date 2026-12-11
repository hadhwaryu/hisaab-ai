import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../src/store.js';
import { app } from '../src/server.js';
test('isolates groups, authenticates webhook and protects ledger writes',async t=>{
  const server=app(openStore(':memory:'),{mock:true,webhookSecret:'fixture-secret'});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const root='http://127.0.0.1:'+server.address().port;
  const post=(path,body,token,key)=>fetch(root+'/v1'+path,{method:'POST',headers:{
    'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(key?{'Idempotency-Key':key}:{})
  },body:JSON.stringify(body)});
  const session=async id=>(await (await post('/auth/mock',{user:id})).json()).token;
  const admin=await session('1'), outsider=await session('2');
  const g=await (await post('/groups',{name:'Crew'},admin)).json();
  assert.equal((await fetch(root+'/v1/groups/'+g.id,{headers:{Authorization:'Bearer '+outsider}})).status,404);
  assert.equal((await post('/groups/'+g.id+'/members',{name:'Sam'},outsider)).status,404);
  assert.equal((await post('/telegram/webhook',{update_id:1})).status,401);
  assert.equal((await post('/groups',{name:'Once'},admin,'once')).status,200);
  assert.equal((await post('/groups',{name:'Changed'},admin,'once')).status,409);
  const authHeaders={Authorization:'Bearer '+admin};
  const view=await (await fetch(root+'/v1/groups/'+g.id,{headers:authHeaders})).json();
  const member=await (await post('/groups/'+g.id+'/members',{name:'Sam'},admin)).json();
  const draft=await (await post('/groups/'+g.id+'/expenses/drafts',{title:'Dinner',payer:view.actor.id,total:9000,participants:[view.actor.id,member.id]},admin)).json();
  const expense=await (await post('/expenses/'+draft.id+'/confirm',{},admin)).json();
  assert.equal((await post('/expenses/'+draft.id+'/confirm',{},admin)).status,200);
  const detail=await (await fetch(root+'/v1/groups/'+g.id,{headers:authHeaders})).json();
  const share=detail.expenses.find(e=>e.id===expense.id).shares.find(s=>s.member===member.id);
  const payments=await Promise.all([post('/shares/'+share.id+'/settlements',{cents:4500,attest:true},admin),post('/shares/'+share.id+'/settlements',{cents:4500,attest:true},admin)]);
  assert.deepEqual(payments.map(response=>response.status).sort(),[200,400]);
  const analytics=await (await fetch(root+'/v1/groups/'+g.id+'/analytics',{headers:authHeaders})).json();
  assert.equal(analytics.total,9000);
  assert.equal(analytics.outstanding,0);
  assert.equal(analytics.members.reduce((total,m)=>total+m.net,0),0);
});
