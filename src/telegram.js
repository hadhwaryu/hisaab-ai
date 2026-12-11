import { telegramLink } from './launch.js';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { id, requireThat } from './identity.js';
export const money=cents=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
export function safeEqual(left,right) {
  if(typeof left!=='string' || typeof right!=='string') return false;
  const a=Buffer.from(left),b=Buffer.from(right);
  return a.length===b.length && timingSafeEqual(a,b);
}
export function verifyInitData(input,token,now=Date.now()) {
  requireThat(token && typeof input==='string' && input.length<=8192,'Invalid Telegram credentials',401);
  const p=new URLSearchParams(input);
  requireThat(new Set(p.keys()).size===Array.from(p.keys()).length,'Duplicate Telegram fields',401);
  const signature=p.get('hash');
  p.delete('hash');
  p.sort();
  const key=createHmac('sha256','WebAppData').update(token).digest();
  const expected=createHmac('sha256',key).update([...p].map(([k,v])=>k+'='+v).join('\n')).digest('hex');
  const auth=Number(p.get('auth_date'))*1000;
  requireThat(safeEqual(expected,signature) && auth<=now+30000 && auth>=now-300000,'Invalid or expired Telegram data',401);
  let user;
  try { user=JSON.parse(p.get('user')); } catch { requireThat(false,'Invalid Telegram user',401); }
  requireThat(Number.isSafeInteger(user?.id) && user.id>0,'Invalid Telegram user',401);
  return String(user.id);
}

export function telegram(r,l,deliver) {
  const messages=group=>r.all('message',group).filter(m=>!m.deleted).sort((a,b)=>a.at-b.at);
  function send(g,kind,text,original=null,expense=null) {
    requireThat(/^mock:-[1-9][0-9]{0,17}$/.test(g.chat),'No bound mock group');
    const current=original && r.get('message',original);
    if(original && (!current || current.deleted || current.chat!==g.chat)) throw Object.assign(new Error('Message unavailable'),{stale:true});
    const key=original || id();
    const sequence=r.get('message-sequence',g.chat);
    const telegramId=current?.telegramId ?? (sequence?.last ?? 0)+1;
    const startParam=expense && r.get('expense',expense)?.state==='confirmed'?'expense_'+expense:'group_'+g.id;
    const row=[{text:'Open dashboard',url:telegramLink(startParam)}];
    if(startParam.startsWith('expense_')) row.push({text:'Report my payment',callback_data:'report:'+key});
    const message={id:key,telegramId,group:g.id,chat:g.chat,kind,text,expense,at:current?.at ?? Date.now(),
      reply_markup:{inline_keyboard:[row]}};
    if(!current?.telegramId) r.put('message-sequence',{id:g.chat,last:telegramId});
    deliver?.(message);
    return r.put('message',message);
  }
  function text(g,e) {
    if(e.state==='void') return 'Expense voided';
    const name=key=>r.get('member',key)?.name;
    const rows=l.shares(e).filter(s=>s.member!==e.payer).map(s=>({...s,...l.balance(s)}));
    const collected=rows.reduce((sum,s)=>sum+s.confirmed,0);
    const outstanding=rows.reduce((sum,s)=>sum+s.remaining,0);
    const headline=g.named ? e.title : 'Group expense';
    const details=g.named ? ['💳 '+name(e.payer)+' · original payer',...rows.map(s=>
      (s.disputed?'⚑':!s.remaining?'✅':s.pending?'🕒':'○')+' '+name(s.member)+' · '+
      (s.disputed?'Disputed':!s.remaining?money(s.confirmed)+' confirmed':money(s.remaining)+' remaining'+
        (s.pending?' · '+money(s.pending)+' awaiting confirmation':'')))]:[];
    return [headline+' · '+money(e.total),...details,'Collected '+money(collected)+' · outstanding '+money(outstanding)].join('\n');
  }
  function remind(group,now=Date.now(),scheduled=false) {
    const g=r.get('group',group);
    if(!g?.chat) return {sent:false,reason:'No bound group'};
    const local=new Intl.DateTimeFormat('en-CA',{timeZone:g.timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(now);
    const parts=Object.fromEntries(local.map(p=>[p.type,p.value]));
    if(+parts.hour<8 || +parts.hour>=22) return {sent:false,reason:'Quiet hours'};
    const bucket=group+parts.year+parts.month+parts.day;
    if(r.get('digest',bucket)) return {sent:false,reason:'Digest already sent today'};
    const rows=[];
    const due=[];
    for(const e of r.all('expense',group).filter(x=>x.state==='confirmed')) {
      const age=Math.floor((now-e.at)/86400000);
      const window=age<1?0:age<3?1:age<7?3:7+7*Math.floor((age-7)/7);
      const marker=e.id+':'+window;
      const open=l.shares(e).filter(s=>s.member!==e.payer && !s.disputed).map(s=>({...s,...l.balance(s),e})).filter(s=>s.remaining>0);
      rows.push(...open);
      if(open.length && window && !r.get('digest-window',marker)) due.push(marker);
    }
    if(!rows.length || (scheduled && !due.length)) return {sent:false,reason:'Nothing due'};
    const dueNow=rows.reduce((sum,s)=>sum+s.remaining-s.pending,0);
    const pending=rows.reduce((sum,s)=>sum+s.pending,0);
    const name=key=>r.get('member',key).name;
    const details=g.named ? rows.slice(0,30).map(s=>name(s.member)+' → '+name(s.e.payer)+' · '+s.e.title+' · '+
      money(s.remaining-s.pending)+' due'+(s.pending?' · '+money(s.pending)+' awaiting confirmation':'')):[];
    send(g,'digest',['Outstanding settlements',...details,'Yet to send '+money(dueNow),'Awaiting confirmation '+money(pending)].join('\n'));
    r.put('digest',{id:bucket,group,at:now});
    for(const marker of due) r.put('digest-window',{id:marker,group});
    return {sent:true};
  }
  return {
    messages,remind,
    requeue(group) {
      const g=r.get('group',group);
      for(const j of r.all('job',group)) {
        if(!g.named && j.message) {
          const previous=r.get('message',j.message);
          if(previous) r.put('message',{...previous,text:'Group expense'});
        }
        if(j.state!=='stale') r.put('job',{...j,state:'ready',attempts:0,due:Date.now()});
      }
      if(!g.named) {
        for(const m of messages(group).filter(row=>row.kind==='digest')) r.put('message',{...m,text:'Group settlement reminder'});
      }
    },
    tick(now=Date.now()) {
      for(const candidate of r.all('job').filter(j=>(j.state==='ready' && j.due<=now) || (j.state==='delivered' && j.message && !r.get('message',j.message)?.reply_markup))) r.atomic(()=>{
        const j=r.get('job',candidate.id);
        if(j.state==='ready' ? j.due>now : j.state!=='delivered' || r.get('message',j.message)?.reply_markup) return;
        const g=r.get('group',j.group),e=r.get('expense',j.expense);
        if(!g.chat) {
          if(j.message) {
            const old=r.get('message',j.message);
            if(old) r.put('message',{...old,text:'Group expense'});
          }
          return r.put('job',{...j,state:'unbound'});
        }
        try {
          if(j.chat && j.chat!==g.chat && j.message) {
            const old=r.get('message',j.message);
            if(old) r.put('message',{...old,text:'Group expense'});
          }
          const m=send(g,'expense',text(g,e),j.chat===g.chat?j.message:null,e.id);
          r.put('job',{...j,state:'delivered',chat:m.chat,message:m.id,revision:e.revision});
        } catch(error) {
          const attempts=j.attempts+1;
          r.put('job',{...j,attempts,state:error.stale?'stale':attempts>=5?'failed':'ready',
            due:now+Math.max(error.retryAfter ?? 0,1000*2**attempts)});
        }
      });
      for(const g of r.all('group').filter(g=>g.chat)) r.atomic(()=>remind(g.id,now,true));
    }
  };
}
