import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { createHmac, randomBytes } from 'node:crypto';
import { openStore, repository } from './store.js';
import { identity, requireThat, audit } from './identity.js';
import { ledger } from './ledger.js';
import { history, select } from './rotation.js';
import { telegram, verifyInitData, safeEqual } from './telegram.js';
import { expenseView, launch, reportCallback } from './launch.js';
import { bot } from './bot.js';
import { report } from './reports.js';
import { assistant } from './ai.js';

const files={'/':['index.html','text/html'],'/app.js':['app.js','text/javascript'],'/style.css':['style.css','text/css']};
const json='application/json; charset=utf-8';
async function readBody(req) {
  requireThat(req.headers['content-type']?.split(';')[0]==='application/json','JSON required',415);
  let size=0;
  const chunks=[];
  for await(const chunk of req) {
    size+=chunk.length;
    if(size>240000) {
      req.resume();
      throw Object.assign(new Error('Request too large'),{status:413});
    }
    chunks.push(chunk);
  }
  let body;
  try { body=JSON.parse(Buffer.concat(chunks)); } catch { requireThat(false,'Invalid JSON'); }
  requireThat(body && typeof body==='object' && !Array.isArray(body),'JSON object required');
  return body;
}
export function app(db,options={}) {
  const r=repository(db),i=identity(r),l=ledger(r,i),t=telegram(r,l);
  const secret=randomBytes(32), rate=new Map();
  const sign=value=>createHmac('sha256',secret).update(value).digest('base64url');
  const session=user=>{
    const claims=Buffer.from(JSON.stringify({user,exp:Date.now()+3600000})).toString('base64url');
    return {token:claims+'.'+sign(claims)};
  };
  function authenticate(req) {
    const [,claims,signature]=/^Bearer ([\w-]+)\.([\w-]+)$/.exec(req.headers.authorization ?? '') ?? [];
    requireThat(claims && safeEqual(signature,sign(claims)),'Sign in required',401);
    const {user,exp}=JSON.parse(Buffer.from(claims,'base64url'));
    requireThat(exp>Date.now(),'Session expired',401);
    return user;
  }
  function view(user,g,query) {
    const actor=i.actor(user,g), group=r.get('group',g), admin=actor.role==='admin';
    const page=Math.max(0,Math.min(10000,Number.parseInt(query.get('page')||'0',10)||0));
    const expenses=r.all('expense',g).filter(e=>e.state!=='draft').sort((a,b)=>b.at-a.at);
    return {group,actor,members:history(r,g).map(({user,...m})=>({...m,linked:Boolean(user)})),
      expenses:expenses.slice(page*30,(page+1)*30).map(e=>expenseView(r,l,e)),
      hasMore:expenses.length>(page+1)*30,
      claims:admin?r.all('claim',g).filter(c=>c.state==='pending' && c.expires>Date.now()):[],
      messages:options.mock?t.messages(g).filter(m=>m.chat===group.chat).slice(-20):[],audit:admin?r.all('audit',g).slice(-30).reverse():[],
      analytics:report(r,l,g),events:r.all('event',g).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,30)};
  }
  function botReply(update,mockGroup) {
    const reply=bot(r,i,l,t,update,mockGroup);
    return typeof reply==='string'?{reply}:reply;
  }
  async function dispatch(req,url) {
    const path=url.pathname.replace(/^\/v1\//,'');
    const method=req.method;
    if(path==='config' && method==='GET') return {mock:Boolean(options.mock),ai:Boolean(options.ai)};
    const body=method==='POST'||method==='PATCH' ? await readBody(req):{};
    if(path==='auth/mock' && method==='POST' && options.mock) {
      requireThat(typeof body.user==='string' && /^[1-9]\d{0,14}$/.test(body.user),'Invalid mock identity');
      return session(body.user);
    }
    if(path==='auth/telegram' && method==='POST') {
      const user=verifyInitData(body.initData,options.botToken);
      return {...session(user),startParam:new URLSearchParams(body.initData).get('start_param')};
    }
    if(path==='telegram/webhook' && method==='POST') {
      requireThat(options.webhookSecret && safeEqual(req.headers['x-telegram-bot-api-secret-token'],options.webhookSecret),'Invalid webhook secret',401);
      requireThat(Number.isSafeInteger(body.update_id) && body.update_id>=0,'Invalid update ID');
      return r.atomic(()=>r.request('telegram:'+body.update_id,JSON.stringify(body),()=>body.callback_query ? reportCallback(r,i,l,body.callback_query) : botReply(body)));
    }
    const user=authenticate(req);
    if(path==='mini-app/launch' && method==='GET') return launch(r,i,l,user,url.searchParams.get('start'));
    if(path==='mock/callback' && method==='POST' && options.mock) {
      const message=r.get('message',body.message);
      requireThat(message?.telegramId,'This button is unavailable',404);
      return reportCallback(r,i,l,{id:randomBytes(12).toString('hex'),from:{id:Number(user)},data:body.data,
        message:{message_id:message.telegramId,chat:{type:'supergroup',id:Number(message.chat.slice(5))}}});
    }
    if(path==='mock/bot' && method==='POST' && options.mock) {
      return r.atomic(()=>botReply({message:{from:{id:Number(user)},chat:{type:'private'},text:body.text}},body.group));
    }
    const [resource,key,action,sub,tail]=path.split('/');
    if(resource==='groups' && method==='GET') {
      if(!key) return r.all('group').filter(g=>r.all('member',g.id).some(m=>m.active && m.user===user));
      i.actor(user,key);
      if(action==='analytics') return report(r,l,key,Object.fromEntries(url.searchParams));
      if(action==='balances') return report(r,l,key).members;
      if(!action) return view(user,key,url.searchParams);
    }
    if(resource==='groups' && key && action==='ai' && method==='POST') {
      i.actor(user,key);
      requireThat(options.ai,'Optional AI is disabled. Use manual entry.',503);
      return options.ai(body);
    }
    requireThat(method==='POST'||method==='PATCH','Route unavailable',404);
    const requestKey=req.headers['idempotency-key'];
    requireThat(requestKey===undefined || /^[\w-]{1,100}$/.test(requestKey),'Invalid idempotency key');
    const result=r.atomic(()=>r.request(requestKey ? JSON.stringify([user,method,path,requestKey]):null,JSON.stringify(body),()=>{
      if(resource==='claims') return key && action==='approve'?i.approve(user,key):!key?i.claim(user,body.token):null;
      if(resource==='groups') {
        if(!key) return i.create(user,body);
        i.actor(user,key);
        if(action==='members') {
          if(sub && tail==='invites') return i.invite(user,key,sub);
          if(!sub) return i.add(user,key,body.name);
        }
        if(action==='events') return l.event(user,key,body);
        if(action==='expenses' && sub==='drafts') return l.draft(user,key,body);
        if(action==='payer-selection') return select(r,i,user,key,body);
        if(action==='settings') {
          const saved=i.settings(user,key,body);
          t.requeue(key);
          return saved;
        }
        if(action==='remind') {
          i.actor(user,key,true);
          return t.remind(key);
        }
        if(action==='availability') {
          const a=i.actor(user,key,Boolean(body.member));
          const m=body.member?r.get('member',body.member):a;
          requireThat(m?.group===key && typeof body.optOut==='boolean','Invalid availability');
          audit(r,key,a.id,'member.availability',m.id);
          r.put('member',{...m,optOut:body.optOut});
          return {updated:true};
        }
      }
      if(resource==='events' && action==='payer-selection') {
        const event=r.get('event',key);
        requireThat(event,'Event unavailable',404);
        return select(r,i,user,event.group,{...body,event:key});
      }
      if(resource==='expenses' && action==='confirm') return l.confirm(user,key);
      if(resource==='expenses' && action==='void') return l.void(user,key,body.reason);
      if(resource==='expenses' && action==='repost') return l.repost(user,key);
      if(resource==='shares' && action==='settlements') return l.pay(user,key,body);
      if(resource==='shares' && action==='dispute') return l.dispute(user,key,body.disputed);
      if(resource==='settlements') return l.change(user,key,action);
      requireThat(false,'Route unavailable',404);
    }));
    return result;
  }
  const server=createServer({requestTimeout:15000,headersTimeout:10000},async(req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' https://telegram.org; style-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'");
    try {
      const addr=req.socket.remoteAddress;
      const minute=Math.floor(Date.now()/60000);
      const count=rate.get(addr);
      const hits=count?.minute===minute?count.hits+1:1;
      rate.set(addr,{minute,hits});
      requireThat(hits<=250,'Too many requests',429);
      const url=new URL(req.url,'http://localhost');
      if(req.method==='GET' && Object.hasOwn(files,url.pathname)) {
        const [file,type]=files[url.pathname];
        res.writeHead(200,{'Content-Type':type+'; charset=utf-8'});
        return res.end(readFileSync(new URL('../public/'+file,import.meta.url)));
      }
      requireThat(url.pathname.startsWith('/v1/'),'Route unavailable',404);
      const value=await dispatch(req,url);
      res.writeHead(200,{'Content-Type':json});
      res.end(JSON.stringify(value));
    } catch(error) {
      res.writeHead(error.status || 500,{'Content-Type':json});
      res.end(JSON.stringify({error:error.status ? error.message:'Unexpected server error'}));
    }
  });
  const timer=setInterval(()=>{
    for(const [addr,count] of rate) if(count.minute<Math.floor(Date.now()/60000)-1) rate.delete(addr);
    try { t.tick(); } catch { console.error('Telegram mock worker could not finish its pass'); }
  },500).unref();
  server.on('close',()=>clearInterval(timer));
  return server;
}
if(process.argv[1] && import.meta.url===new URL(process.argv[1],'file:').href) {
  process.umask(0o077);
  const host=process.env.HOST || '127.0.0.1';
  const port=Number(process.env.PORT || '3000');
  app(openStore(),{mock:process.env.HISAB_MOCK!=='0',botToken:process.env.TELEGRAM_BOT_TOKEN,
    webhookSecret:process.env.TELEGRAM_WEBHOOK_SECRET,
    ai:process.env.HISAB_OLLAMA_MODEL ? assistant({model:process.env.HISAB_OLLAMA_MODEL,voice:process.env.HISAB_VOICE==='1'}):null}).listen(port,host,()=>console.log('Hisab AI at http://%s:%d',host,port));
}
