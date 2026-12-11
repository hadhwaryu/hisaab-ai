import { requireThat } from './identity.js';

const uuid='[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}';
const targetPattern=new RegExp('^(group|expense|pay)_('+uuid+')$');
const callbackPattern=new RegExp('^report:('+uuid+')$');
const callbackLifetime=7*86400000;
// This placeholder models the registered Main Mini App URL. The mock opens a local URL.
export const telegramLink=startParam=>'https://t.me/HisabLocalMockBot?startapp='+startParam;

export function expenseView(r,l,e) {
  return {...e,notification:r.get('job',e.id)?.state,
    shares:l.shares(e).map(s=>({...s,...l.balance(s),payments:l.payments(s)}))};
}

function payable(l,e,s,actor) {
  if(!s || s.member!==actor.id || s.member===e.payer || s.disputed || !s.cents) return false;
  const {remaining,pending}=l.balance(s);
  return remaining>pending;
}

export function launch(r,i,l,user,param) {
  const match=targetPattern.exec(param ?? '');
  requireThat(match,'Mini App link unavailable',404);
  const [,kind,key]=match;
  if(kind==='group') {
    i.actor(user,key);
    return {group:key};
  }
  const share=kind==='pay'?r.get('share',key):null;
  const e=r.get('expense',share?.expense ?? key);
  requireThat(e && e.state!=='draft' && (kind!=='pay' || (share && share.group===e.group)),'Mini App link unavailable',404);
  const actor=i.actor(user,e.group);
  requireThat(kind!=='pay' || (e.state==='confirmed' && payable(l,e,share,actor)),'No payment to report',409);
  return {group:e.group,expense:expenseView(r,l,e),share:share?.id};
}

export function reportCallback(r,i,l,query,now=Date.now()) {
  const {from,message,data}=query ?? {};
  requireThat(typeof query?.id==='string' && query.id.length>0 && query.id.length<=128 &&
    Number.isSafeInteger(from?.id) && from.id>0 &&
    Number.isSafeInteger(message?.message_id) && message.message_id>0 &&
    Number.isSafeInteger(message.chat?.id) && message.chat.id<0 &&
    ['group','supergroup'].includes(message.chat.type) &&
    typeof data==='string' && data.length<=64,'Invalid callback');
  const key=callbackPattern.exec(data)?.[1];
  const post=key && r.get('message',key);
  const group=post && r.get('group',post.group);
  requireThat(post?.expense && !post.deleted && post.telegramId===message.message_id &&
    post.chat==='mock:'+message.chat.id && post.chat===group?.chat &&
    post.at+callbackLifetime>=now && r.get('job',post.expense)?.message===post.id,
  'This button is unavailable. Open the dashboard for the latest expense.',404);
  const actor=i.actor(String(from.id),group.id);
  const e=r.get('expense',post.expense);
  const share=e?.state==='confirmed' && l.shares(e).find(s=>payable(l,e,s,actor));
  requireThat(share,'No payment to report',409);
  const startParam='pay_'+share.id;
  return {callbackQueryId:query.id,text:'Open the Mini App to review your payment.',startParam,
    reply_markup:{inline_keyboard:[[{text:'Open payment form',url:telegramLink(startParam)}]]}};
}
