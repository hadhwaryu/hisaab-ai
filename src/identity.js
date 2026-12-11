import { randomBytes, randomUUID, createHash } from 'node:crypto';

export function requireThat(condition,message,status=400) {
  if (!condition) throw Object.assign(new Error(message),{status});
}
export function label(value,max=80) {
  requireThat(typeof value==='string' && value.trim() && value.length<=max && !/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(value),'Enter valid text');
  return value.trim();
}
const hash = value => createHash('sha256').update(value).digest('hex');
export const id = randomUUID;
export const audit = (r,group,actor,action,entity,details={}) =>
  r.put('audit',{id:id(),group,actor,action,entity,details,at:new Date().toISOString()});

export function identity(r) {
  function actor(user,group,admin=false) {
    const member = r.all('member',group).find(m=>m.user===user && m.active);
    requireThat(user && member,'Group access required',404);
    requireThat(!admin || member.role==='admin','Administrator required',403);
    return member;
  }
  function addMember(group,name,role='member',user=null) {
    requireThat(r.all('member',group).length < 50,'Group is full');
    return r.put('member',{id:id(),group,name:label(name),role,user,active:true,optOut:false});
  }
  return {
    actor,
    create(user,{name,timezone='America/Denver',adminName='Administrator'}) {
      try { new Intl.DateTimeFormat('en',{timeZone:timezone}).format(); }
      catch { requireThat(false,'Invalid timezone'); }
      const group = r.put('group',{id:id(),name:label(name),timezone,currency:'USD',threshold:5000,chat:null,named:false});
      addMember(group.id,adminName,'admin',user);
      return group;
    },
    add(user,group,name) {
      actor(user,group,true);
      return addMember(group,name);
    },
    settings(user,group,values) {
      const a=actor(user,group,true);
      const g=r.get('group',group);
      if ('named' in values) {
        requireThat(typeof values.named==='boolean','Invalid consent');
        g.named=values.named;
      }
      if ('chat' in values) {
        requireThat(values.chat===null || /^mock:-[1-9][0-9]{0,17}$/.test(values.chat),'Use a mock group chat ID');
        requireThat(!values.chat || !r.all('group').some(other=>other.id!==group && other.chat===values.chat),'Chat already bound',409);
        if (g.chat!==values.chat) g.named=false;
        g.chat=values.chat;
      }
      if ('threshold' in values) {
        requireThat(Number.isSafeInteger(values.threshold) && values.threshold>0,'Invalid threshold');
        g.threshold=values.threshold;
      }
      audit(r,group,a.id,'group.settings',group);
      return r.put('group',g);
    },
    invite(user,group,member) {
      actor(user,group,true);
      const m=r.get('member',member);
      requireThat(m?.group===group && m.active && !m.user,'Placeholder required',404);
      for (const old of r.all('invite',group).filter(x=>x.member===member && !x.used)) {
        r.put('invite',{...old,used:true});
      }
      const token=randomBytes(24).toString('base64url');
      const expires=Date.now()+86400000;
      r.put('invite',{id:hash(token),group,member,expires,used:false});
      return {token,expires};
    },
    claim(user,token) {
      requireThat(typeof token==='string' && /^[\w-]{32}$/.test(token),'Invalid invitation');
      const invitation=r.get('invite',hash(token));
      requireThat(invitation && !invitation.used && invitation.expires>Date.now(),'Invalid or expired invitation',404);
      requireThat(!r.all('member',invitation.group).some(m=>m.user===user),'Account already linked',409);
      r.put('invite',{...invitation,used:true});
      return r.put('claim',{id:id(),group:invitation.group,member:invitation.member,user,state:'pending',expires:invitation.expires});
    },
    approve(user,claim) {
      const c=r.get('claim',claim);
      requireThat(c,'Claim unavailable',404);
      const a=actor(user,c.group,true);
      const m=r.get('member',c.member);
      requireThat(c.state==='pending' && c.expires>Date.now() && m?.active && !m.user && !r.all('member',c.group).some(other=>other.user===c.user),'Claim no longer available',409);
      r.put('claim',{...c,state:'approved'});
      audit(r,c.group,a.id,'member.activated',m.id);
      r.put('member',{...m,user:c.user});
      return {member:m.id};
    }
  };
}
