import { telegramLink } from './launch.js';
import { requireThat } from './identity.js';
import { select } from './rotation.js';
import { money } from './telegram.js';

export function bot(r,i,l,t,update,mockGroup) {
  const message=update?.message;
  const user=String(message?.from?.id);
  requireThat(Number.isSafeInteger(message?.from?.id) && message.from.id>0 && typeof message.text==='string' && message.text.length<=1200,'Unsupported update');
  const [command,...args]=message.text.trim().split(/\s+/);
  const action=command.split('@')[0];
  if(action==='/start' && args[0]) {
    requireThat(message.chat?.type==='private','Redeem invitations in private',403);
    i.claim(user,args[0]); return 'Claim submitted for administrator approval.';
  }
  if(['/start','/help'].includes(action)) return '/add 42.00 Dinner · /confirm · /next · /random · /balance · /settle · /pending · /stats · /dashboard';
  const groups=r.all('group').filter(g=>r.all('member',g.id).some(m=>m.active && m.user===user));
  const group=message.chat?.type==='private'
    ? (mockGroup ? groups.find(g=>g.id===mockGroup) : groups.length===1?groups[0]:null)
    : groups.find(g=>g.chat==='mock:'+message.chat?.id);
  if(action==='/dashboard' && !group) {
    return {reply:'Open Hisab AI to choose a group.',reply_markup:{inline_keyboard:[[{text:'Open dashboard',url:telegramLink('')}]]}};
  }
  requireThat(group,'No matching group membership',404);
  const actor=i.actor(user,group.id);
  if(action==='/dashboard') return {reply:'Open the group dashboard.',reply_markup:{inline_keyboard:[
    [{text:'Open dashboard',url:telegramLink('group_'+group.id)}]
  ]}};
  const publicReply=message.chat?.type!=='private';
  if(publicReply && !group.named && ['/next','/random','/balance','/pending','/add','/confirm','/settle'].includes(action)) {
    return 'Open Hisab AI for this action.';
  }
  const expenses=r.all('expense',group.id).filter(e=>e.state==='confirmed');
  if(action==='/next' || action==='/random') return select(r,i,user,group.id,{attendees:r.all('member',group.id).map(m=>m.id),mode:action==='/next'?'fair':'random'}).name+' is suggested.';
  if(action==='/stats') return expenses.length+' bills · '+money(expenses.reduce((sum,e)=>sum+e.total,0))+' spent';
  if(action==='/balance' || action==='/pending') {
    const rows=expenses.flatMap(e=>l.shares(e).filter(s=>s.member!==e.payer).map(s=>({...l.balance(s),member:s.member,payer:e.payer})));
    return 'Your outstanding: '+money(rows.filter(s=>s.member===actor.id).reduce((total,s)=>total+s.remaining,0))+
      ' · To collect: '+money(rows.filter(s=>s.payer===actor.id).reduce((total,s)=>total+s.remaining,0));
  }
  if(action==='/add') {
    requireThat(!publicReply,'Draft expenses in a private chat or the Mini App',403);
    requireThat(/^\d{1,6}(\.\d{1,2})?$/.test(args[0]),'Use /add 42.00 Dinner');
    const [whole,decimal='']=args.shift().split('.');
    const draft=l.draft(user,group.id,{title:args.join(' '),total:Number(whole)*100+Number(decimal.padEnd(2,'0')),
      payer:actor.id,participants:r.all('member',group.id).filter(m=>m.active).map(m=>m.id)});
    r.put('conversation',{id:user,group:group.id,draft:draft.id,expires:Date.now()+300000});
    return draft.title+' · '+money(draft.total)+' · '+draft.rows.length+' equal shares. Reply /confirm within five minutes.';
  }
  if(action==='/confirm') {
    requireThat(!publicReply,'Confirm in a private chat or the Mini App',403);
    const pending=r.get('conversation',user);
    requireThat(pending?.group===group.id && pending.expires>Date.now(),'No current draft');
    l.confirm(user,pending.draft); return 'Expense recorded.';
  }
  if(action==='/settle') return 'Open the Mini App, find the expense and report an external payment.';
  return 'Use /help for commands.';
}
