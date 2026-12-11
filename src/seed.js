import { readFileSync } from 'node:fs';
import { openStore, repository } from './store.js';
import { identity } from './identity.js';

export function seed(r, roster) {
  return r.atomic(()=>{
    const existing=r.all('group').find(g=>g.seeded);
    if (existing) return existing;
    const admin=roster.members.find(m=>m.role==='admin');
    const i=identity(r);
    const g=i.create('1',{name:roster.group_name,timezone:roster.timezone,adminName:admin.name});
    for (const member of roster.members) if (member!==admin) i.add('1',g.id,member.name);
    return r.put('group',{...g,seeded:true});
  });
}

if (process.argv[1] && import.meta.url===new URL(process.argv[1],'file:').href) {
  const path=process.argv[2];
  if (path && !process.env.HISAB_DB) throw new Error('Set HISAB_DB to a separate ignored database before seeding a roster');
  process.umask(0o077);
  const db=openStore();
  const roster=path ? JSON.parse(readFileSync(path,'utf8')) : {
    group_name:'The Weekend Crew',timezone:'America/Denver',
    members:['Alex','Sam','Taylor','Jordan','Morgan','Casey','Jamie','Avery','Riley','Drew']
      .map((name,index)=>({name,role:index===0?'admin':'member'}))
  };
  const group=seed(repository(db),roster);
  console.log('Seeded group with %d members',repository(db).all('member',group.id).length);
  db.close();
}
