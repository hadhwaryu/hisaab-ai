import { requireThat } from './identity.js';
import { history } from './rotation.js';
const sum=(rows,key)=>rows.reduce((n,row)=>n+row[key],0);
export function report(r,l,group,{from='',to=''}={}) {
  requireThat([from,to].every(v=>v==='' || /^\d{4}-\d\d-\d\d$/.test(v)) && (!from || !to || from<=to),'Invalid report period');
  const events=new Map(r.all('event',group).map(e=>[e.id,e]));
  const inPeriod=e=>e && (!from || e.date>=from) && (!to || e.date<=to);
  const expenses=r.all('expense',group).filter(e=>e.state==='confirmed' && inPeriod(events.get(e.event)));
  const rows=expenses.flatMap(expense=>l.shares(expense).map(share=>({...share,...l.balance(share),payer:expense.payer})));
  const grouped=key=>Object.entries(expenses.reduce((out,e)=>{
    const name=key(e); out[name]=(out[name]??0)+e.total;return out;
  },Object.create(null))).sort((a,b)=>b[1]-a[1]);
  const receivables=rows.filter(s=>s.member!==s.payer);
  const periodEvents=new Set(expenses.map(e=>e.event));
  const total=sum(expenses,'total');
  const members=history(r,group).map(m=>{
    const fronted=expenses.filter(e=>e.payer===m.id), owed=receivables.filter(s=>s.member===m.id), collect=receivables.filter(s=>s.payer===m.id);
    const personal=sum(rows.filter(s=>s.member===m.id),'cents');
    const advanced=sum(fronted,'total');
    return {id:m.id,name:m.name,turns:new Set(fronted.filter(e=>e.total>=r.get('group',group).threshold).map(e=>e.event)).size,
      attendance:[...events.values()].filter(e=>inPeriod(e)&&e.attendees.includes(m.id)).length,personal,advanced,
      owes:sum(owed,'remaining'),collect:sum(collect,'remaining'),
      net:advanced-personal+sum(owed,'confirmed')-sum(collect,'confirmed')};
  });
  const payments=receivables.flatMap(s=>l.payments(s).filter(p=>p.state==='confirmed').map(p=>p.confirmedAt-p.at));
  return {total,outstanding:sum(receivables,'remaining'),collected:sum(receivables,'confirmed'),pending:sum(receivables,'pending'),
    bills:expenses.length,outings:periodEvents.size,average:periodEvents.size?Math.round(total/periodEvents.size):0,
    categories:grouped(e=>e.category),venues:grouped(e=>events.get(e.event).venue||'No venue'),
    members,averageConfirmationMs:payments.length?Math.round(payments.reduce((a,b)=>a+b,0)/payments.length):null,
    awards:expenses.length?[['Most outings', [...members].sort((a,b)=>b.attendance-a.attendance)[0].name],
      ['Most advanced', [...members].sort((a,b)=>b.advanced-a.advanced)[0].name]]:[]};
}
