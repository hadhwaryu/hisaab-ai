import { randomInt } from 'node:crypto';
import { audit, id, label, requireThat } from './identity.js';

export function choose(candidates,mode,draw=randomInt) {
  let pool=candidates.filter(member=>!member.optOut && member.active!==false);
  requireThat(pool.length,'Select eligible attendees');
  requireThat(['fair','random'].includes(mode),'Invalid selection mode');
  if(mode==='fair') {
    const compare=(a,b)=>a.turns*Math.max(b.attendance,1)-b.turns*Math.max(a.attendance,1) || a.last-b.last;
    pool.sort(compare);
    pool=pool.filter(member=>compare(member,pool[0])===0);
  }
  return pool[draw(pool.length)];
}
export function history(r,group) {
  const g=r.get('group',group), events=r.all('event',group);
  const expenses=r.all('expense',group).filter(e=>e.state==='confirmed');
  return r.all('member',group).map(member=>{
    const advances=expenses.filter(e=>e.payer===member.id);
    const qualifying=advances.filter(e=>e.total>=g.threshold);
    return {...member,attendance:events.filter(e=>e.attendees.includes(member.id)).length,
      turns:new Set(qualifying.map(e=>e.event)).size,last:Math.max(0,...qualifying.map(e=>e.at)),
      advanced:advances.reduce((sum,e)=>sum+e.total,0)};
  });
}
export function select(r,i,user,group,input) {
  const a=i.actor(user,group);
  const event=input.event ? r.get('event',input.event):null;
  requireThat(!input.event || event?.group===group,'Invalid event');
  const candidates=input.attendees ?? event?.attendees;
  requireThat(Array.isArray(candidates) && candidates.length<=50 && new Set(candidates).size===candidates.length,'Invalid attendees');
  const pool=history(r,group).filter(m=>candidates.includes(m.id) && !m.optOut && m.active);
  requireThat(pool.every(m=>!event || event.attendees.includes(m.id)),'Select event attendees');
  let selected=choose(pool,input.mode);
  let reason=null;
  if(input.override) {
    i.actor(user,group,true);
    selected=pool.find(m=>m.id===input.override);
    requireThat(selected,'Choose an eligible override');
    reason=label(input.reason);
  }
  const row=r.put('selection',{id:id(),group,event:event?.id ?? null,candidates:pool.map(m=>m.id),mode:input.mode,selected:selected.id,reason,at:Date.now()});
  audit(r,group,a.id,reason?'rotation.override':'rotation.draw',row.id);
  return {...row,name:selected.name};
}
