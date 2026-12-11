import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { openStore,repository } from '../src/store.js';
import { seed } from '../src/seed.js';
import { app } from '../src/server.js';

const chrome=process.env.CHROME_BIN || (process.platform==='darwin'
  ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'chromium');
const directory=await mkdtemp(join(tmpdir(),'hisab-browser-'));
const db=openStore(':memory:');
const demo=seed(repository(db),{group_name:'The Weekend Crew',timezone:'America/Denver',members:
  ['Alex','Sam','Taylor','Jordan','Morgan','Casey','Jamie','Avery','Riley','Drew'].map((name,index)=>({name,role:index?'member':'admin'}))});
const server=app(db,{mock:true});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
const child=spawn(chrome,['--headless=new','--disable-gpu','--remote-debugging-port=0',
  '--user-data-dir='+directory,'--no-first-run','--no-default-browser-check','about:blank'],{stdio:'ignore'});
let launchError;
child.on('error',error=>{launchError=error;});
let ws;
async function until(run) {
  for(let attempt=0;attempt<100;attempt++) {
    if(launchError) throw launchError;
    const result=await run();
    if(result) return result;
    await delay(100);
  }
  throw new Error('Browser condition timed out');
}
try {
  const port=await until(async()=>{try{return (await readFile(join(directory,'DevToolsActivePort'),'utf8')).split('\n')[0];}catch{return false;}});
  const targets=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  ws=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
  await once(ws,'open');
  let messageId=0;
  const pending=new Map();
  ws.addEventListener('message',event=>{
    const reply=JSON.parse(event.data);
    if(pending.has(reply.id)) {pending.get(reply.id)(reply);pending.delete(reply.id);}
  });
  const command=async(method,params={})=>{
    const id=++messageId;
    const response=await new Promise(resolve=>{pending.set(id,resolve);ws.send(JSON.stringify({id,method,params}));});
    if(response.error) throw new Error(response.error.message);
    return response.result;
  };
  const evaluate=async expression=>{
    const result=await command('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if(result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);
    return result.result.value;
  };
  const click=async selector=>until(()=>evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});if(!el || !el.getClientRects().length || el.disabled) return false;el.click();return true;})()`));
  const fill=async(selector,value)=>evaluate(`document.querySelector(${JSON.stringify(selector)}).value=${JSON.stringify(value)}`);
  const text=async value=>{
    try {await until(()=>evaluate(`document.body.innerText.includes(${JSON.stringify(value)})`));}
    catch(error) {throw new Error('Missing browser text '+value+' · '+(await evaluate('document.body.innerText')).slice(0,450),{cause:error});}
  };
  await command('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await command('Page.navigate',{url:origin});
  await text('Sign in locally');
  await click('form button');
  await text('Group overview');
  await click('[data-action=groupActions]');
  await click('[data-action=create]');
  await fill('dialog [name=name]','Smoke Test Crew');
  await fill('dialog [name=adminName]','Alex');
  await click('dialog form button');
  await until(()=>evaluate("document.querySelector('#groupPicker')?.selectedOptions[0]?.textContent==='Smoke Test Crew' && !document.querySelector('dialog').open"));
  await click('[data-action=tab][data-key=Group]');
  await text('Add member');
  await click('[data-action=addMember]');
  await fill('dialog [name=name]','Sam');
  await click('dialog form button');
  await text('Sam');
  await click('[data-action=invite]');
  const invite=await until(()=>evaluate("document.querySelector('dialog input[readonly]')?.value"));
  await click('dialog [data-action=close]');
  await click('[data-action=tab][data-key=Home]');
  await text('Group overview');
  await click('[data-action=new]');
  await fill('dialog [name=title]','Browser test dinner');
  await fill('dialog [name=amount]','90.00');
  await click('dialog form .submit');
  await click('dialog [data-form=confirm] .submit');
  await text('Browser test dinner');
  await click('[data-action=detail]');
  await text('Record payment');
  await click('dialog [data-action=pay]');
  await click('dialog form .primary');
  await text('Awaiting confirmation');
  await click('dialog [data-action=confirmPay]');
  await text('✓ Confirmed');
  await click('dialog [data-action=close]');
  await click('[data-action=tab][data-key="Pay next"]');
  await text('Draw payer');
  await click('[data-form=draw] .primary');
  await text('Suggested payer');
  await click('[data-action=tab][data-key=Analytics]');
  await text('Group Wrapped');
  await text('$90.00');
  await click('[data-action=groupActions]');
  await click('[data-action=logout]');
  await text('Sign in locally');
  await fill('[name=user]','2');
  await click('form button');
  await text('Request activation');
  await fill('[data-form=claim] [name=token]',invite);
  await click('[data-form=claim] button');
  await text('Claim submitted');
  const api=async(path,body,token)=>{
    const res=await fetch(origin+'/v1'+path,{method:body?'POST':'GET',headers:{
      ...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},
      body:body?JSON.stringify(body):undefined});
    const result=await res.json();
    assert.equal(res.status,200,result.error);
    return result;
  };
  const {token}=await api('/auth/mock',{user:'1'});
  const group= (await api('/groups',null,token)).find(g=>g.name==='Smoke Test Crew');
  const adminView=await api('/groups/'+group.id,null,token);
  await api('/claims/'+adminView.claims[0].id+'/approve',{},token);
  await click('[data-action=refresh]');
  await text('Browser test dinner');
  assert.ok(await evaluate("document.documentElement.scrollWidth <= innerWidth"));
  await api('/groups/'+group.id+'/settings',{chat:'mock:-1024'},token);
  await api('/groups/'+group.id+'/settings',{named:true},token);
  const debtor=adminView.members.find(member=>member.name==='Sam');
  const callbackBill=await api('/groups/'+group.id+'/expenses/drafts',{title:'Callback smoke test',total:1000,
    payer:adminView.actor.id,participants:[debtor.id]},token);
  await api('/expenses/'+callbackBill.id+'/confirm',{},token);
  await until(async()=>(await api('/groups/'+group.id,null,token)).messages.some(m=>m.expense===callbackBill.id));
  await click('[data-action=tab][data-key=Group]');
  await text('Callback smoke test');
  await click(`.mock-message a[href*="expense_${callbackBill.id}"]`);
  await until(()=>evaluate("document.querySelector('dialog[open] h2')?.textContent==='Callback smoke test'"));
  await click('dialog [data-action=close]');
  await click('[data-action=tab][data-key=Group]');
  await text('Callback smoke test');
  const callbackPost=(await api('/groups/'+group.id,null,token)).messages.find(m=>m.expense===callbackBill.id);
  await click(`[data-action=callback][data-key="${callbackPost.id}"]`);
  await click('dialog a[href*="pay_"]');
  await until(()=>evaluate("document.querySelector('dialog[open] h2')?.textContent==='Record payment'"));
  await click('dialog [data-form=pay] .primary');
  await text('Awaiting confirmation');
  await until(async()=>(await api('/groups/'+group.id,null,token)).messages.find(m=>m.id===callbackPost.id)?.text.includes('awaiting confirmation'));
  await click('dialog [data-action=close]');
  await click('[data-action=tab][data-key=Group]');
  await until(()=>evaluate("Boolean(document.querySelector('[data-form=bot]'))"));
  await fill('[data-form=bot] [name=text]','/dashboard');
  await click('[data-form=bot] button');
  await click(`.message-link[href*="group_${group.id}"]`);
  await text('Group overview');
  console.log('Mock Telegram passed: group URL button, payment callback, original post refresh and bot dashboard link');
  console.log('Mobile Chromium passed: group creation, member, invite, expense, report, confirmation, draw, reports and historical access');
  if(process.argv.includes('--screenshots')) {
    async function mutate(path,body) {return api('/groups/'+demo.id+path,body,token);}
    const g=await api('/groups/'+demo.id,null,token);
    const roster=['Alex','Sam','Taylor','Jordan','Morgan','Casey','Jamie','Avery','Riley','Drew'].map(name=>g.members.find(member=>member.name===name));
    await mutate('/settings',{chat:'mock:-1001'});
    await mutate('/settings',{named:true});
    const examples=[
      ['Saturday dinner',45000,'Food & drink','Juniper Table',10],
      ['Cabin weekend groceries',21840,'Travel','Pine Lake',8],
      ['Bowling night',12400,'Activities','Lucky Lanes',6],
      ['Sunday coffee',8200,'Food & drink','Common Ground',5]
    ];
    for(const [index,[title,total,category,venue,count]] of examples.entries()) {
      const d=await mutate('/expenses/drafts',{title,total,category,venue,date:['2026-12-05','2026-12-06','2026-12-08','2026-12-10'][index],payer:roster[index].id,participants:roster.slice(0,count).map(m=>m.id)});
      await api('/expenses/'+d.id+'/confirm',{},token);
    }
    const populated=await api('/groups/'+demo.id,null,token);
    const dinner=populated.expenses.find(e=>e.title==='Saturday dinner');
    const payable=dinner.shares.filter(s=>s.member!==dinner.payer);
    for(const [index,share] of payable.slice(0,5).entries()) await api('/shares/'+share.id+'/settlements',{cents:share.cents,attest:index<4},token);
    await until(async()=>(await api('/groups/'+demo.id,null,token)).messages.filter(m=>m.kind==='expense').length===4);
    await evaluate(`sessionStorage.setItem('hisab-session',${JSON.stringify(token)}); true`);
    await command('Page.reload');
    await text('Group overview');
    await evaluate(`(()=>{const picker=document.querySelector('#groupPicker');picker.value=${JSON.stringify(demo.id)};picker.dispatchEvent(new Event('change',{bubbles:true}));})()`);
    await text('Saturday dinner');
    await mkdir('docs/screenshots',{recursive:true});
    const screenshot=async(name,width,height,mobile)=>{
      await command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
      await evaluate('document.fonts.ready.then(()=>true)');
      const capture=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
      await writeFile('docs/screenshots/'+name+'.png',Buffer.from(capture.data,'base64'));
    };
    await screenshot('overview',1440,1000,false);
    await screenshot('overview-mobile',390,844,true);
    await click('[data-action=detail][data-key="'+dinner.id+'"]');
    await text('Original payer');
    await screenshot('settlements-mobile',390,844,true);
    await click('dialog [data-action=close]');
    await click('[data-action=tab][data-key=Analytics]');
    await text('Spending by venue');
    await screenshot('analytics',1440,1050,false);
  }
} finally {
  ws?.close();
  server.closeAllConnections();
  await new Promise(resolve=>server.close(resolve));
  db.close();
  if(child.pid && child.exitCode===null) {child.kill();await once(child,'exit');}
  await rm(directory,{recursive:true,force:true,maxRetries:4,retryDelay:200});
}
