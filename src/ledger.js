import { id, label, requireThat, audit } from './identity.js';

export function integer(value,min=1,max=100000000) {
  requireThat(Number.isSafeInteger(value) && value>=min && value<=max,'Invalid amount or range');
  return value;
}
export function split(total,participants,custom) {
  integer(total);
  requireThat(Array.isArray(participants) && participants.length>0 && participants.length<=50 &&
    participants.every(p=>typeof p==='string') && new Set(participants).size===participants.length,'Select distinct participants');
  const ordered=[...participants].sort();
  if (custom!==undefined) requireThat(custom && Object.keys(custom).length===ordered.length,'Enter each custom share');
  const rows=ordered.map((member,index)=>({member,cents:custom===undefined
    ? Math.floor(total/ordered.length)+Number(index<total%ordered.length)
    : integer(custom[member],0)}));
  requireThat(rows.reduce((sum,row)=>sum+row.cents,0)===total,'Shares must sum to the expense total');
  return rows;
}

export function ledger(r,i) {
  const shares=e=>r.all('share',e.group).filter(s=>s.expense===e.id);
  const payments=s=>r.all('payment',s.group).filter(p=>p.share===s.id);
  const expense=(user,key)=> {
    const e=r.get('expense',key);
    requireThat(e,'Expense unavailable',404);
    return [e,i.actor(user,e.group)];
  };
  const obligation=(user,key)=>{
    const s=r.get('share',key);
    requireThat(s,'Share unavailable',404);
    const [e,a]=expense(user,s.expense);
    requireThat(e.state==='confirmed' && s.member!==e.payer,'Share unavailable',404);
    return [s,e,a];
  };
  function refresh(e) {
    const old=r.get('job',e.id);
    r.put('expense',{...e,revision:e.revision+1});
    r.put('job',{id:e.id,group:e.group,expense:e.id,state:old?.state==='stale'?'stale':'ready',due:Date.now(),attempts:0,
      chat:old?.chat ?? null,message:old?.message ?? null});
  }
  function balance(s) {
    const rows=payments(s);
    const confirmed=rows.filter(p=>p.state==='confirmed').reduce((sum,p)=>sum+p.cents,0);
    const pending=rows.filter(p=>p.state==='reported').reduce((sum,p)=>sum+p.cents,0);
    return {confirmed,pending,remaining:s.cents-confirmed};
  }
  return {
    shares,payments,balance,
    event(user,group,input) {
      i.actor(user,group);
      requireThat(Array.isArray(input.attendees) && input.attendees.length && new Set(input.attendees).size===input.attendees.length &&
        input.attendees.every(key=>{const m=r.get('member',key);return m?.group===group && m.active;}),'Invalid attendees');
      const date=input.date ?? new Intl.DateTimeFormat('sv-SE',{timeZone:r.get('group',group).timezone}).format();
      requireThat(typeof date==='string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) &&
        new Date(date).toISOString().slice(0,10)===date,'Invalid event date');
      return r.put('event',{id:id(),group,title:label(input.title),date,venue:input.venue ? label(input.venue):'',attendees:input.attendees});
    },
    draft(user,group,input) {
      const a=i.actor(user,group);
      const payer=r.get('member',input.payer);
      requireThat(payer?.group===group && payer.active,'Invalid payer');
      requireThat(a.role==='admin' || a.id===payer.id,'Members can only record their own advances',403);
      const rows=split(input.total,input.participants,input.custom);
      requireThat(rows.every(row=>{const m=r.get('member',row.member);return m?.group===group && m.active;}),'Invalid participant');
      const event=input.event ? r.get('event',input.event):null;
      requireThat(!input.event || event?.group===group,'Invalid event');
      const title=label(input.title);
      if (input.replaces) {
        const original=r.get('expense',input.replaces);
        requireThat(a.role==='admin' && original?.group===group && original.state==='void','Voided expense required');
      }
      return r.put('expense',{id:id(),group,title,payer:payer.id,total:input.total,rows,author:a.id,state:'draft',
        event:event?.id ?? null, date:input.date ?? null, venue:input.venue ? label(input.venue):'',
        category:label(input.category ?? 'Food & drink',40),revision:0,replaces:input.replaces ?? null});
    },
    confirm(user,key) {
      const [e,a]=expense(user,key);
      requireThat(e.author===a.id,'Only the draft author can confirm',403);
      if(e.state==='confirmed') return e;
      requireThat(e.state==='draft','Expense cannot be confirmed',409);
      requireThat(!e.replaces || !r.all('expense',e.group).some(x=>x.replaces===e.replaces && x.state==='confirmed'),'Expense already replaced',409);
      const event=e.event ? r.get('event',e.event) : this.event(user,e.group,{title:e.title,date:e.date ?? undefined,venue:e.venue,attendees:[...new Set([e.payer,...e.rows.map(x=>x.member)])]});
      for(const s of e.rows) r.put('share',{...s,id:id(),group:e.group,expense:e.id,disputed:false});
      const saved={...e,event:event.id,state:'confirmed',at:Date.now()};
      refresh(saved);
      audit(r,e.group,a.id,'expense.confirm',e.id);
      return r.get('expense',e.id);
    },
    pay(user,key,{cents,attest=false}) {
      const [s,e,a]=obligation(user,key);
      requireThat(a.role==='admin' || (a.id===s.member && !attest),'Payment access denied',403);
      requireThat(typeof attest==='boolean' && !s.disputed,'Resolve the dispute first',409);
      const current=balance(s);
      integer(cents,1,current.remaining-current.pending);
      const p=r.put('payment',{id:id(),group:s.group,share:s.id,cents,state:attest?'confirmed':'reported',
        reportedBy:a.id,confirmedBy:attest?a.id:null,at:Date.now(),confirmedAt:attest?Date.now():null});
      audit(r,s.group,a.id,attest?'payment.admin_attested':'payment.report',p.id,{cents});
      refresh(e);
      return p;
    },
    change(user,key,action) {
      const p=r.get('payment',key);
      requireThat(p,'Payment unavailable',404);
      const [s,e,a]=obligation(user,p.share);
      requireThat(a.role==='admin' || (a.id===e.payer && action!=='reverse'),'Creditor or administrator required',403);
      const transitions={confirm:['reported','confirmed'],reject:['reported','rejected'],reverse:['confirmed','reversed']};
      const transition=Object.hasOwn(transitions,action) ? transitions[action] : null;
      requireThat(transition && transition[0]===p.state,'Invalid payment transition',409);
      requireThat(action!=='confirm' || (!s.disputed && p.cents<=balance(s).remaining),'Cannot confirm payment',409);
      const updated=r.put('payment',{...p,state:transition[1],
        ...(action==='confirm' ? {confirmedBy:a.id,confirmedAt:Date.now()}:{})});
      audit(r,s.group,a.id,'payment.'+action,p.id,{before:p.state,after:updated.state,cents:p.cents});
      refresh(e);
      return updated;
    },
    dispute(user,key,disputed) {
      const [s,e,a]=obligation(user,key);
      requireThat(typeof disputed==='boolean','Invalid dispute');
      requireThat(a.role==='admin' || (disputed && (a.id===s.member || a.id===e.payer)),'Dispute access denied',403);
      audit(r,s.group,a.id,disputed?'share.disputed':'share.resolved',s.id);
      refresh(e);
      return r.put('share',{...s,disputed});
    },
    void(user,key,reason) {
      const [e,a]=expense(user,key);
      requireThat(a.role==='admin','Administrator required',403);
      requireThat(e.state==='confirmed' && shares(e).every(s=>{const b=balance(s);return !b.confirmed && !b.pending;}),'Reconcile repayments before voiding',409);
      audit(r,e.group,a.id,'expense.void',e.id,{reason:label(reason)});
      refresh({...e,state:'void'});
      return r.get('expense',e.id);
    },
    repost(user,key) {
      const [e,a]=expense(user,key);
      requireThat(a.role==='admin' && r.get('job',key)?.state==='stale','Stale group post required',403);
      refresh(e);
      const j=r.get('job',key);
      r.put('job',{...j,message:null,state:'ready'});
      audit(r,e.group,a.id,'expense.repost',e.id);
      return {queued:true};
    }
  };
}
