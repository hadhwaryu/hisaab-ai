const shell=document.querySelector('#shell'), modal=document.querySelector('#modal'), notice=document.querySelector('#notice');
const tabs=['Home','Expenses','Pay next','Analytics','Group'];
const icons=['⌂','≡','↻','▥','♧'];
let tab='Home', group=null, view=null, groups=[], config={}, page=0, draw=null, filtered=null, showBot=false, draft=null;
let openedExpense=null, replacing=null, linkedExpense=null;
let startParam=new URLSearchParams(location.search).get('tgWebAppStartParam');
const findExpense=key=>view?.expenses.find(expense=>expense.id===key) ?? (linkedExpense?.id===key?linkedExpense:null);
const localLink=param=>'/?'+new URLSearchParams({tgWebAppStartParam:param});
function mockButtons(message) {
  const buttons=message.reply_markup?.inline_keyboard.flat() ?? [];
  return buttons.map(item=>item.url
    ? `<a class="message-link" href="${localLink(new URL(item.url).searchParams.get('startapp')??'')}">${esc(item.text)}</a>`
    : button(esc(item.text),'callback','',message.id)).join('');
}
let token=sessionStorage.getItem('hisab-session')||'';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const usd=cents=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
const name=id=>esc(view.members.find(m=>m.id===id)?.name||'Member');
const admin=()=>view?.actor.role==='admin';
const route=path=>'/groups/'+group+path;
const button=(text,action,style='',key='')=>`<button type="button" class="${style}" data-action="${action}" data-key="${esc(key)}">${text}</button>`;
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:view.group.timezone}).format();
function cents(text) {
  if(!/^\d{1,7}(\.\d{1,2})?$/.test(text)) throw new Error('Use dollars and up to two decimal places.');
  const [whole,decimal='']=text.split('.');
  return Number(whole)*100+Number(decimal.padEnd(2,'0'));
}
async function api(path,data,method) {
  const res=await fetch('/v1'+path,{method:method||(data?'POST':'GET'),
    headers:{...(token?{Authorization:'Bearer '+token}:{}),...(data?{'Content-Type':'application/json','Idempotency-Key':crypto.randomUUID()}:{})},
    body:data?JSON.stringify(data):undefined});
  const body=await res.json();
  if(!res.ok) throw new Error(body.error||'Request failed');
  return body;
}
function flash(message) {
  notice.textContent=message;
  notice.classList.add('visible');
  clearTimeout(flash.timer);
  flash.timer=setTimeout(()=>notice.classList.remove('visible'),5500);
}
async function signIn(path,data) {
  const signed=await api(path,data);
  token=signed.token;
  if(path==='/auth/telegram') startParam=signed.startParam;
  sessionStorage.setItem('hisab-session',token);
  await enter();
}
async function enter() {
  await sync();
  if(startParam) {
    const param=startParam;
    startParam=null;
    try { await openLaunch(param); } catch(error) { flash(error.message); }
  }
}
async function openLaunch(param) {
  const target=await api('/mini-app/launch?'+new URLSearchParams({start:param}));
  group=target.group; tab=target.expense?'Expenses':'Home'; page=0; filtered=null; draw=null; openedExpense=null; linkedExpense=target.expense ?? null;
  await sync();
  if(target.expense) details(target.expense.id);
  if(target.share) await handle('pay',target.share);
}
async function sync() {
  groups=await api('/groups');
  if(!groups.some(g=>g.id===group)) group=groups[0]?.id??null;
  view=group?await api(route('?page='+page)):null;
  if(linkedExpense?.group===group && !view.expenses.some(e=>e.id===linkedExpense.id)) {
    linkedExpense=(await api('/mini-app/launch?start=expense_'+linkedExpense.id)).expense;
  } else linkedExpense=null;
  render();
}
function heading(title,description,actions='') {
  return `<div class="heading"><div><h1>${title}</h1><p>${description}</p></div>${actions}</div>`;
}
function stats(a) {
  return `<div class="stat-grid">${[['Group spend',usd(a.total),'Recorded expenses'],['Confirmed repayments',usd(a.collected),'Received by payers'],['Outings',a.outings,a.bills+' recorded bills']].map(([label,value,detail])=>
    `<article class="panel stat"><span>${label}</span><strong>${value}</strong><small>${detail}</small></article>`).join('')}</div>`;
}
function bills() {
  if(!view.expenses.length) return '<p class="empty">No expenses yet. Record a bill to start tracking repayments.</p>';
  return view.expenses.map(e=>`<button type="button" class="bill" data-action="detail" data-key="${e.id}">
    <span class="bill-icon" aria-hidden="true">${e.category==='Travel'?'↗':e.category==='Activities'?'✧':'◇'}</span>
    <span class="bill-title"><strong>${esc(e.title)}</strong><small>${name(e.payer)} paid · ${esc(view.events.find(event=>event.id===e.event)?.date||'')}</small></span>
    <span class="bill-total"><strong>${usd(e.total)}</strong><small>${e.state==='void'?'Voided':e.notification==='delivered'?'Group post updated':e.shares.length+' shares'}</small></span><span aria-hidden="true">›</span></button>`).join('');
}
function home() {
  const a=view.analytics, me=a.members.find(m=>m.id===view.actor.id);
  return heading('Group overview','See what the group spent and what still needs settling.',button('+ Add expense','new','primary'))+
    `<section class="hero"><div><span class="hero-label">Group outstanding</span><strong>${usd(a.outstanding)}</strong>
    <p>${usd(a.pending)} awaiting confirmation</p></div><div class="hero-balances"><div><small>You owe</small><b>${usd(me.owes)}</b></div>
    <div><small>To collect</small><b>${usd(me.collect)}</b></div></div></section>`+stats(a)+
    `<section class="panel"><div class="section-title"><h2>Recent expenses</h2>${button('View all →','tab','text','Expenses')}</div>${bills()}</section>`;
}
function memberChecks(kind,custom=false) {
  return `<div class="checks">${view.members.filter(m=>m.active).map(m=>`<label class="check"><input type="checkbox" name="${kind}" value="${m.id}" checked><span>${esc(m.name)}</span>
    ${custom?`<input type="text" inputmode="decimal" aria-label="Custom share for ${esc(m.name)}" name="share-${m.id}" placeholder="0.00" hidden>`:''}</label>`).join('')}</div>`;
}
function expenseForm(original) {
  const payer=original?.payer||view.actor.id;
  return `<form data-form="draft"><div class="fields">
    <label>Expense name<input name="title" maxlength="80" required placeholder="Saturday dinner" value="${esc(original?.title)}"></label>
    <label>Amount in USD<input name="amount" inputmode="decimal" placeholder="0.00" required value="${original?(original.total/100).toFixed(2):''}"></label>
    <label>Paid by<select name="payer">${view.members.filter(m=>m.active&&(admin()||m.id===view.actor.id)).map(m=>`<option value="${m.id}" ${m.id===payer?'selected':''}>${esc(m.name)}</option>`).join('')}</select></label>
    <label>Category<select name="category">${['Food & drink','Travel','Activities','Other'].map(c=>`<option ${c===original?.category?'selected':''}>${esc(c)}</option>`).join('')}</select></label>
    <label>Outing<select name="event"><option value="">Create from this expense</option>${view.events.map(e=>`<option value="${e.id}" ${e.id===original?.event?'selected':''}>${esc(e.title)} · ${esc(e.date)}</option>`).join('')}</select></label>
    <label>Date<input name="date" type="date" value="${today()}" required></label>
    <label>Venue <small>(optional)</small><input name="venue" maxlength="80"></label>
    <label>Split<select name="split"><option value="equal">Equal split</option><option value="custom">Custom amounts</option></select></label>
    </div><h3>Who’s splitting it?</h3>${memberChecks('participants',true)}
    ${config.ai?`<details class="ai-controls"><summary>Draft with local AI</summary><label>Describe the expense<textarea name="aiText" maxlength="1000"></textarea></label><label>Or attach audio<input type="file" name="voice" accept="audio/*"></label>${button('Fill suggested details','ai')}</details>`:''}
    <button class="primary submit">Review split</button></form>`;
}
function details(key) {
  const e=findExpense(key);
  if(!e) return;
  openedExpense=key;
  const creditor=admin()||e.payer===view.actor.id;
  const rows=e.shares.map(s=>{
    const own=s.member===view.actor.id, payer=s.member===e.payer;
    const status=payer?'Original payer':s.disputed?'Disputed':!s.remaining?'✓ Confirmed':s.pending?'◷ Awaiting confirmation':s.confirmed?'Partially paid':'Yet to pay';
    const actions=e.state==='void'||payer?'':[
      s.remaining>s.pending&&!s.disputed&&(admin()||own)?button('Record payment','pay','',''+s.id):'',
      s.remaining&&(admin()||own||creditor)&&(!s.disputed||admin())?button(s.disputed?'Resolve dispute':'Dispute','dispute','',s.id):''
    ].join('');
    const payments=s.payments.filter(p=>p.state==='reported'||p.state==='confirmed').map(p=>`<div class="payment"><small>${usd(p.cents)} ${p.state}</small>
      ${e.state==='void'?'':p.state==='reported'&&creditor?button('Confirm','confirmPay','',p.id)+button('Reject','rejectPay','',p.id):
        admin()&&p.state==='confirmed'?button('Reverse','reversePay','',p.id):''}</div>`).join('');
    return `<div class="share"><div class="split-row"><span><strong>${name(s.member)}</strong><small>${status}</small></span><b>${usd(s.cents)}</b></div>
      ${!payer&&s.remaining?`<small>${usd(s.remaining)} remaining</small>`:''}<div class="toolbar">${actions}</div>${payments}</div>`;
  }).join('');
  dialog(esc(e.title),`<p class="detail-intro">${usd(e.total)} · Paid by ${name(e.payer)} · ${esc(e.category)}</p>
    ${e.state==='void'?'<p class="empty">Voided expense</p>':''}${rows}
    <div class="toolbar">${admin()?(e.state==='void'?button('Create replacement','replace','',e.id):button('Void expense','void','',e.id))+
    (e.notification==='stale'?button('Repost to group','repost','',e.id):''):''}</div>`);
}
function expenses() {
  return heading('Expenses','Review bills, confirm receipts and track every share.',button('+ Add expense','new','primary'))+
    `<section class="panel"><h2>Expense history</h2>${bills()}<div class="toolbar">
    ${page?button('Previous page','previous'):''}${view.hasMore?button('Next page','more'):''}</div></section>`;
}
function rotation() {
  return heading('Pay next','Pick who fronts the next bill from the friends who are coming.')+
    `<div class="columns"><section class="panel"><h2>Choose attendees</h2><form data-form="draw">
    <div class="checks">${view.members.map(m=>`<label class="check"><input type="checkbox" name="attendees" value="${m.id}" ${m.optOut||!m.active?'disabled':'checked'}>
    <span>${esc(m.name)}</span><small>${m.optOut?'Unavailable':m.turns+' turns'}</small></label>`).join('')}</div>
    <label>Selection method<select name="mode"><option value="fair">Fair · based on attendance</option><option value="random">Random · equal chance</option></select></label>
    ${admin()?'<details><summary>Override selection</summary><label>Person<select name="override"><option value="">No override</option>'+
      view.members.filter(m=>m.active&&!m.optOut).map(m=>`<option value="${m.id}">${esc(m.name)}</option>`).join('')+'</select></label><label>Reason<input name="reason"></label></details>':''}
    <button class="primary submit">Draw payer</button></form></section>
    <section class="panel draw"><span class="draw-icon" aria-hidden="true">↻</span><h2>${draw?esc(draw.name):'Ready when you are'}</h2>
    <p>${draw?'Suggested payer. Record the actual payer when you enter the bill.':'The fair draw weighs each person’s payer turns against the outings they attended.'}</p>
    ${draw?button('Record their bill','new','primary',draw.selected):''}</section></div>
    <section class="panel"><h2>Outings</h2>${view.events.map(e=>`<div class="split-row"><span>${esc(e.title)}<small>${esc(e.date)}</small></span><b>${e.attendees.length} attending</b></div>`).join('')||'<p class="empty">Outings appear here when you record a bill or add one yourself.</p>'}${button('Add outing','event')}</section>`;
}
function analytics() {
  const a=filtered||view.analytics;
  const chart=(title,rows)=>`<section class="panel"><h2>${title}</h2>${rows.length?rows.map(([key,value])=>
    `<div class="split-row"><span>${esc(key)}</span><b>${usd(value)}</b></div><meter max="${Math.max(1,a.total)}" value="${value}">${usd(value)}</meter>`).join(''):'<p class="empty">No recorded spending.</p>'}</section>`;
  return heading('Analytics','Explore spending, attendance and payer history.')+
    `<form data-form="filter" class="panel filter"><label>From<input name="from" type="date" value="${esc(filtered?.from)}"></label>
    <label>To<input name="to" type="date" value="${esc(filtered?.to)}"></label><button class="primary">Apply dates</button>
    ${button('This month','month')}${button('This year','year')}${button('All time','all')}</form>`+
    stats(a)+`<div class="columns">${chart('Spending by category',a.categories)}${chart('Spending by venue',a.venues)}</div>
    <section class="panel"><h2>Payer history</h2><p>Average outing spend ${usd(a.average)} · ${usd(a.outstanding)} outstanding</p>
    <div class="table"><table><thead><tr><th>Member</th><th>Outings</th><th>Turns</th><th>Advanced</th><th>Personal spend</th><th>To collect</th></tr></thead>
    <tbody>${a.members.map(m=>`<tr><td>${esc(m.name)}</td><td>${m.attendance}</td><td>${m.turns}</td><td>${usd(m.advanced)}</td><td>${usd(m.personal)}</td><td>${usd(m.collect)}</td></tr>`).join('')}</tbody></table></div></section>
    <section class="panel recap"><h2>${filtered?.from?'Period Wrapped':'Group Wrapped'}</h2>
    <p>${a.bills} shared bills across ${a.outings} outings.</p>${a.awards.map(([title,winner])=>`<p><strong>${esc(title)}</strong> · ${esc(winner)}</p>`).join('')}</section>`;
}
function groupPage() {
  const g=view.group;
  return heading('Group','Manage your crew and its Telegram connection.',admin()?button('+ Add member','addMember','primary'):'')+
    `<div class="columns"><section class="panel"><h2>Members</h2>${view.members.map(m=>`<div class="split-row">
    <span><strong>${esc(m.name)}</strong><small>${m.role==='admin'?'Administrator':m.linked?'Activated':'Invited later · placeholder'}${m.optOut?' · unavailable':''}</small></span>
    ${admin()&&!m.linked?button('Invite','invite','',m.id):m.id===view.actor.id?button(m.optOut?'Opt in':'Opt out','availability','',m.id):''}</div>`).join('')}
    ${view.claims.map(c=>`<div class="split-row"><span>Claim for ${name(c.member)}<small>Mock / Telegram user ${esc(c.user)}</small></span>${button('Approve','approve','',c.id)}</div>`).join('')}
    </section><div>${admin()?`<section class="panel"><h2>Telegram group</h2><form data-form="settings">
    <label>Mock group chat ID<input name="chat" placeholder="mock:-1001" value="${esc(g.chat)}"></label>
    <label class="check"><input type="checkbox" name="named" ${g.named?'checked':''}> Group agreed to show names and amounts</label>
    <label>Minimum bill for a payer turn (USD)<input name="threshold" inputmode="decimal" value="${(g.threshold/100).toFixed(2)}" required></label>
    <button class="primary">Save settings</button></form>
    <p>Reminders go to the bound group during 8 a.m.–10 p.m. local time.</p>
    <div class="toolbar">${button('Remind now','remind')}${button('Refresh posts','refresh')}</div></section>`:''}${config.mock?`<section class="panel"><h2>Mock bot</h2><form data-form="bot"><label>Private command<input name="text" placeholder="/help" required></label><button>Send to mock bot</button></form>
    ${showBot?`<pre>${esc(showBot.reply)}</pre><div class="toolbar">${mockButtons(showBot)}</div>`:''}</section>`:''}</div></div>
    ${config.mock?`<section class="panel"><div class="section-title"><h2>Mock group messages</h2>${button('Refresh posts','refresh','text')}</div>${view.messages.length?view.messages.map(m=>`<article class="mock-message"><pre>${esc(m.text)}</pre><div class="toolbar">${mockButtons(m)}</div></article>`).join(''):'<p class="empty">Bind a mock chat and confirm an expense to see its group post.</p>'}</section>`:''}
    ${admin()?`<section class="panel"><h2>Recent audit activity</h2>${view.audit.map(a=>`<div class="split-row"><span>${esc(a.action.replaceAll('.',' '))}<small>${name(a.actor)}</small></span><small>${esc(a.at.slice(0,10))}</small></div>`).join('')||'<p class="empty">No changes recorded.</p>'}</section>`:''}`;
}
function render() {
  if(!view) {
    shell.innerHTML=`<main class="welcome"><div class="brand"><span class="mark">H</span> Hisab AI</div>
    <section class="panel"><h1>${token?'Start a group':'Sign in to Hisab AI'}</h1>
    ${token?'<p>Add your friends after creating the group.</p><form data-form="group"><label>Group name<input name="name" required></label><label>Your name<input name="adminName" required></label><button class="primary">Create group</button></form>'+
    '<form data-form="claim"><label>Have an invitation?<input name="token" required></label><button>Request activation</button></form>'+button('Refresh access','refresh'):
    config.mock?'<form data-form="login"><label>Local mock user ID<input name="user" value="1" inputmode="numeric" required></label><button class="primary">Sign in locally</button></form>':
    '<p>Open the Mini App from Telegram to sign in.</p>'}${token?button('Sign out','logout','text'):''}</section></main>`;
    return;
  }
  const content={Home:home,Expenses:expenses,'Pay next':rotation,Analytics:analytics,Group:groupPage};
  const navigation=tabs.map((t,index)=>`<button class="nav-item ${tab===t?'selected':''}" type="button" data-action="tab" data-key="${t}" ${tab===t?'aria-current="page"':''}>
    <span aria-hidden="true">${icons[index]}</span>${t}</button>`).join('');
  shell.innerHTML=`<div class="layout"><aside><div class="brand"><span class="mark">H</span> Hisab AI</div><nav aria-label="Main navigation">${navigation}</nav>
    <div class="sidebar-end"><span class="avatar">${esc(view.actor.name.slice(0,1))}</span><div><b>${esc(view.actor.name)}</b><small>${admin()?'Administrator':'Activated member'}</small></div></div></aside>
    <div class="workspace"><header class="top"><div><span class="mobile-mark">H</span><label class="sr" for="groupPicker">Group</label>
    <select id="groupPicker" aria-label="Group">${groups.map(g=>`<option value="${g.id}" ${g.id===group?'selected':''}>${esc(g.name)}</option>`).join('')}</select></div>
    <div class="toolbar">${config.mock?'<span class="badge"><i></i> Mock Telegram</span>':''}${button('Group actions','groupActions','text')}</div></header>
    <main id="content">${content[tab]()}</main></div></div>`;
}
function dialog(title,html) {
  modal.innerHTML=`<div class="section-title"><h2>${title}</h2>${button('Close','close','text')}</div>${html}`;
  if(!modal.open) modal.showModal();
}
async function handle(action,key) {
  const e=findExpense(openedExpense);
  const share=e?.shares.find(s=>s.id===key);
  if(action==='callback') {
    const message=view.messages.find(m=>m.id===key);
    const data=message?.reply_markup.inline_keyboard.flat().find(item=>item.callback_data)?.callback_data;
    const answer=await api('/mock/callback',{message:key,data});
    return dialog('Telegram callback',`<p>${esc(answer.text)}</p><div class="toolbar">${mockButtons(answer)}</div>`);
  }
  if(action==='tab') {tab=key;page=0;await sync();window.scrollTo(0,0);return;}
  if(action==='logout') {sessionStorage.removeItem('hisab-session');location.reload();return;}
  if(action==='close') {modal.close();return;}
  if(action==='groupActions') return dialog('Group actions',button('Create group','create')+button('Redeem invitation','claim')+button('Sign out','logout'));
  if(action==='create') return dialog('Create group','<form data-form="group"><label>Group name<input name="name" required></label><label>Your name<input name="adminName" required></label><button class="primary">Create group</button></form>');
  if(action==='claim') return dialog('Redeem invitation','<form data-form="claim"><label>Invitation token<input name="token" required></label><button class="primary">Request activation</button></form>');
  if(action==='new'||action==='replace') {
    openedExpense=null; replacing=action==='replace'?key:null;
    dialog(replacing?'Replace expense':'Add expense',expenseForm(replacing?view.expenses.find(x=>x.id===key):null));
    if(key&&!replacing) modal.querySelector('[name=payer]').value=key;
    return;
  }
  if(action==='detail') return details(key);
  if(action==='addMember') return dialog('Add member','<form data-form="member"><label>Name<input name="name" maxlength="80" required></label><button class="primary">Add member</button></form>');
  if(action==='event') return dialog('Add outing',`<form data-form="event"><label>Name<input name="title" maxlength="80" required></label><label>Date<input name="date" type="date" required value="${today()}"></label><label>Venue<input name="venue" maxlength="80"></label>${memberChecks('attendees')}<button class="primary submit">Save outing</button></form>`);
  if(action==='pay') return dialog('Record payment',`<form data-form="pay" data-key="${key}"><p>${name(share.member)} → ${name(e.payer)}</p>
    <label>Amount in USD<input name="amount" inputmode="decimal" required value="${((share.remaining-share.pending)/100).toFixed(2)}"></label>
    ${admin()?'<label class="check"><input type="checkbox" name="attest"> I attest the payer received this amount</label>':''}
    <button class="primary">Save payment</button></form>`);
  if(action==='void') return dialog('Void expense','<form data-form="void"><label>Reason<input name="reason" maxlength="80" required></label><button class="primary">Void expense</button></form>');
  if(action==='invite') {
    const {token:invitation}=await api(route('/members/'+key+'/invites'),{});
    return dialog('Invite '+name(key),`<p>Share this token with the friend. Approve the claim once you verify their identity.</p><input aria-label="Invitation token" readonly value="${esc(invitation)}">`);
  }
  if(action==='ai') {
    const form=modal.querySelector('form');
    const text=form.elements.aiText.value, file=form.elements.voice.files[0];
    let audio;
    if(file) {
      if(file.size>150000) throw new Error('Choose an audio clip under 150 KB.');
      audio=btoa(Array.from(new Uint8Array(await file.arrayBuffer()),byte=>String.fromCharCode(byte)).join(''));
    }
    const result=await api(route('/ai'),{text,...(audio?{audio}:{})});
    form.elements.title.value=result.title;
    form.elements.amount.value=(result.cents/100).toFixed(2);
    flash('Review payer and participants before confirming.');return;
  }
  if(action==='month'||action==='year'||action==='all') {
    const date=today();
    const from=action==='month'?date.slice(0,7)+'-01':action==='year'?date.slice(0,4)+'-01-01':'';
    await filter(from,action==='all'?'':date);return;
  }
  if(action==='previous'||action==='more') page+=action==='previous'?-1:1;
  if(action==='remind') {const result=await api(route('/remind'),{});flash(result.sent?'Mock group digest posted':result.reason);}
  if(action==='approve') {await api('/claims/'+key+'/approve',{});flash('Member activated');}
  if(action==='availability') await api(route('/availability'),{optOut:!view.actor.optOut});
  if(action==='dispute') await api('/shares/'+key+'/dispute',{disputed:!share.disputed});
  if(action==='repost') await api('/expenses/'+key+'/repost',{});
  if(['confirmPay','rejectPay','reversePay'].includes(action)) {
    if(action==='reversePay'&&!window.confirm('Reverse this receipt and reopen the balance?')) return;
    await api('/settlements/'+key+'/'+action.replace('Pay',''),{});
  }
  await sync();
  if(modal.open&&openedExpense) details(openedExpense);
}
async function filter(from,to) {
  filtered={...await api(route('/analytics?'+new URLSearchParams({from,to}))),from,to};
  render();
}
async function submit(form) {
  const data=new FormData(form), values=Object.fromEntries(data);
  switch(form.dataset.form) {
    case 'login': return signIn('/auth/mock',{user:values.user});
    case 'group': group=(await api('/groups',values)).id;tab='Home';page=0;draw=null;filtered=null;break;
    case 'claim': await api('/claims',{token:values.token});flash('Claim submitted. Ask your administrator to verify and approve it.');break;
    case 'member': await api(route('/members'),{name:values.name});break;
    case 'event': await api(route('/events'),{...values,attendees:data.getAll('attendees')});break;
    case 'draft': {
      const participants=data.getAll('participants');
      const custom=values.split==='custom'?Object.fromEntries(participants.map(id=>[id,cents(values['share-'+id]||'0')])):undefined;
      draft=await api(route('/expenses/drafts'),{title:values.title,total:cents(values.amount),payer:values.payer,
        category:values.category,date:values.date,venue:values.venue,event:values.event||undefined,participants,custom,replaces:replacing});
      dialog('Review split',`<p class="detail-intro">${esc(draft.title)} · ${usd(draft.total)} · Paid by ${name(draft.payer)}</p>
        ${draft.rows.map(s=>`<div class="split-row"><span>${name(s.member)}</span><b>${usd(s.cents)}</b></div>`).join('')}
        <form data-form="confirm"><button class="primary submit">Confirm expense</button></form>`);
      return;
    }
    case 'confirm': await api('/expenses/'+draft.id+'/confirm',{});draft=null;tab='Expenses';page=0;flash('Expense recorded');break;
    case 'pay': await api('/shares/'+form.dataset.key+'/settlements',{cents:cents(values.amount),attest:values.attest==='on'});break;
    case 'void': await api('/expenses/'+openedExpense+'/void',{reason:values.reason});break;
    case 'draw': draw=await api(route('/payer-selection'),{mode:values.mode,attendees:data.getAll('attendees'),override:values.override,reason:values.reason});render();return;
    case 'filter': return filter(values.from,values.to);
    case 'settings': {
      const chat=values.chat.trim()||null;
      await api(route('/settings'),{chat,threshold:cents(values.threshold),...(chat===view.group.chat?{named:values.named==='on'}:{})},'PATCH');
      flash(chat!==view.group.chat?'Chat updated. Save visibility consent separately.':'Settings saved');
      break;
    }
    case 'bot': showBot=await api('/mock/bot',{text:values.text,group});break;
  }
  if(modal.open) modal.close();
  await sync();
  if(['pay','void'].includes(form.dataset.form)) details(openedExpense);
}
document.addEventListener('click',async event=>{
  const target=event.target.closest('[data-action]');
  if(!target||target.disabled) return;
  target.disabled=true;
  try {await handle(target.dataset.action,target.dataset.key);} catch(error) {flash(error.message);}
  finally {target.disabled=false;}
});
document.addEventListener('submit',async event=>{
  event.preventDefault();
  if(event.target.dataset.busy) return;
  event.target.dataset.busy='true';
  try {await submit(event.target);} catch(error) {flash(error.message);}
  finally {delete event.target.dataset.busy;}
});
document.addEventListener('change',async event=>{
  if(event.target.name==='split') {
    for(const input of modal.querySelectorAll('[name^=share-]')) input.hidden=event.target.value!=='custom';
  }
  if(event.target.id==='groupPicker') {
    group=event.target.value;page=0;tab='Home';draw=null;filtered=null;
    try {await sync();} catch(error) {flash(error.message);}
  }
});
try {
  config=await api('/config');
  if(!config.mock) startParam=null;
  if(!config.mock && !window.Telegram?.WebApp) {
    await new Promise(resolve=>{const script=document.createElement('script');script.src='https://telegram.org/js/telegram-web-app.js';
      script.onload=resolve;script.onerror=resolve;document.head.append(script);});
  }
  if(window.Telegram?.WebApp?.initData) {
    window.Telegram.WebApp.ready();
    if(window.Telegram.WebApp.colorScheme==='dark') document.documentElement.dataset.theme='dark';
    await signIn('/auth/telegram',{initData:window.Telegram.WebApp.initData});
  } else if(token) {
    try {await enter();} catch {token='';sessionStorage.removeItem('hisab-session');render();}
  } else render();
} catch(error) {render();flash(error.message);}
