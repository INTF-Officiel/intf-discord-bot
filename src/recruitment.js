// Private recruitment RPC. Discord is only one part of the RH workflow.
const G='1338461153847672856',ADMIN_CHANNEL='1366693255080706050',ANNOUNCE_CHANNEL='1338479509145391105';
const RECRUIT='1338530901566427217',U0='1545044324998185030',INTF='1338770019798089749';
const ORIENTATION={ALPHA:'1338480305916350464',BRAVO:'1549402263934476318'};
const STAFF=['1357259820423450694','1357259886110572564','1338461395443908711'];
const SPECIAL=['692422381385416775','340891176578187265'];
const PROTECTED=['1392437558067073075','1374287046054772827',...STAFF];
const ID=/^\d{17,20}$/;
const NICK=/^U0 \| .+ (?:[1-9]|[12][0-9]|30)U0$/;
const path=id=>'/guilds/'+G+'/members/'+id;
const key=id=>'recruit:accept:v2:'+id;
const announcement=id=>'✅ <@'+id+'>, candidature acceptée ! Bienvenue parmi nous au sein de l’International Nations Task Force. Tu intègres officiellement l’Unité Zéro. 🫡';
const msgPath='/channels/'+ANNOUNCE_CHANNEL+'/messages';
const locks=new Map();
async function locked(id,fn){
 const prior=locks.get(id)||Promise.resolve(),next=prior.catch(()=>{}).then(fn);
 locks.set(id,next);
 try{return await next;}finally{if(locks.get(id)===next)locks.delete(id);}
}
async function request(env,route,method='GET',body){
 const r=await fetch('https://discord.com/api/v10'+route,{method,headers:{Authorization:'Bot '+env.DISCORD_TOKEN,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
 if(!r.ok){const e=Error('Discord '+r.status);e.status=r.status;throw e;}
 return r.status===204?null:r.json();
}
async function authorize(env,actor){
 if(!ID.test(actor||''))throw Error('Recruitment denied');
 const a=await request(env,path(actor));
 if(a.user?.id!==actor||(!SPECIAL.includes(actor)&&!a.roles?.some(x=>STAFF.includes(x))))throw Error('Recruitment denied');
}
function validate(member,actor,nick,unit){
 if(!ID.test(member||'')||member===actor)throw Error('Invalid candidate');
 if(typeof nick!=='string'||nick.length>32||/[\r\n]/.test(nick)||!NICK.test(nick)||!Object.hasOwn(ORIENTATION,unit))throw Error('Invalid integration');
}
function assertCandidate(m,member){
 if(m.user?.id!==member||m.user.bot||SPECIAL.includes(member)||!Array.isArray(m.roles)||m.roles.some(x=>PROTECTED.includes(x)))throw Error('Not an eligible recruit');
}
function exact(m,nick,unit){
 return m.nick===nick&&m.roles.includes(U0)&&m.roles.includes(INTF)&&m.roles.includes(ORIENTATION[unit])&&!m.roles.includes(RECRUIT)&&!m.roles.includes(ORIENTATION[unit==='ALPHA'?'BRAVO':'ALPHA']);
}
function integrated(m){
 if(!m.roles.includes(U0)||m.roles.includes(RECRUIT)||typeof m.nick!=='string'||!NICK.test(m.nick))return null;
 const units=Object.keys(ORIENTATION).filter(u=>m.roles.includes(ORIENTATION[u]));
 return units.length===1&&exact(m,m.nick,units[0])?{nick:m.nick,unit:units[0]}:null;
}
function freshRecord(m,nick,unit,legacy=false){
 return {nick,unit,joinedAt:m.joined_at??null,cycle:crypto.randomUUID().replace(/-/g,'').slice(0,20),legacy,status:'pending',createdAt:Date.now()};
}
async function acceptLocked(env,storage,actor,input){
 const {member,nick,unit}=input;
 validate(member,actor,nick,unit);
 const m=await request(env,path(member));assertCandidate(m,member);
 let record=await storage.get(key(member));
 const same=record&&record.nick===nick&&record.unit===unit&&record.joinedAt===(m.joined_at??null);
 if(exact(m,nick,unit)){
  // An earlier RPC may have applied the Discord PATCH but lost its response.
  if(!same)record=freshRecord(m,nick,unit,true);
  record.status='applied';record.appliedAt??=Date.now();delete record.error;
  await storage.put(key(member),record);
  return {ok:true,alreadyApplied:true};
 }
 if(m.roles.includes(U0)){
  // Repair a partial attempt only when its saved input and current identity agree.
  // Never repurpose this RPC to change an existing U0's callsign/orientation.
  const conflicting=m.roles.includes(ORIENTATION[unit==='ALPHA'?'BRAVO':'ALPHA']);
  if(!same||record.status!=='pending'||conflicting||(m.nick!==nick&&!m.roles.includes(RECRUIT)))throw Error('U0 already integrated or retry data differs');
 }else if(!m.roles.includes(RECRUIT))throw Error('Not an eligible recruit');
 if(!same||record.status==='applied')record=freshRecord(m,nick,unit);
 record.status='pending';delete record.error;
 await storage.put(key(member),record);
 try{
  const roles=[...new Set([...m.roles.filter(x=>![RECRUIT,...Object.values(ORIENTATION)].includes(x)),U0,INTF,ORIENTATION[unit]])];
  const updated=await request(env,path(member),'PATCH',{roles,nick});
  assertCandidate(updated,member);
  if(!exact(updated,nick,unit))throw Error('Discord integration not confirmed');
  record.status='applied';record.appliedAt=Date.now();await storage.put(key(member),record);
  return {ok:true,alreadyApplied:false};
 }catch(e){record.error=String(e.message).slice(0,150);await storage.put(key(member),record);throw e;}
}
export async function recruitDecision(env,storage,actor,input){
 await authorize(env,actor);
 const {member,action,reason}=input||{};
 if(!ID.test(member||'')||member===actor)throw Error('Invalid candidate');
 if(action==='accept')return locked(member,()=>acceptLocked(env,storage,actor,input));
 if(action!=='reject'||typeof reason!=='string'||!reason.trim()||reason.length>1000)throw Error('Reason required');
 return locked(member,async()=>{
  const m=await request(env,path(member));assertCandidate(m,member);
  if(!m.roles.includes(RECRUIT)||m.roles.includes(U0))throw Error('Not an eligible recruit');
  try{const dm=await request(env,'/users/@me/channels','POST',{recipient_id:member});await request(env,'/channels/'+dm.id+'/messages','POST',{content:'Candidature INTF refusée : '+reason,allowed_mentions:{parse:[]}});}catch(e){console.warn('Recruit DM unavailable');}
  await request(env,path(member),'DELETE');await storage.delete(key(member));return {ok:true};
 });
}
async function findAnnouncement(env,member,earliest=null){
 // Used only for legacy/uncertain operations. Match the bot and exact welcome text.
 const self=await request(env,'/users/@me');
 let before='';
 for(let i=0;i<20;i++){
  const messages=await request(env,msgPath+'?limit=100'+(before?'&before='+before:''));
  if(!Array.isArray(messages))throw Error('Historique Discord indisponible');
  const match=messages.find(m=>m.author?.id===self.id&&m.content===announcement(member));
  if(match)return match.id;
  if(messages.length<100||(Number.isFinite(earliest)&&Date.parse(messages.at(-1)?.timestamp)<earliest))return null;
  before=messages.at(-1).id;
 }
 throw Error('Historique Discord trop long : vérifier manuellement l’annonce avant la relance.');
}
async function announceLocked(env,storage,member){
 const m=await request(env,path(member));assertCandidate(m,member);
 const details=integrated(m);
 if(!details)throw Error('Intégration Discord incomplète : relancer l’acceptation.');
 let record=await storage.get(key(member));
 if(!record||record.nick!==details.nick||record.unit!==details.unit||record.joinedAt!==(m.joined_at??null)){
  record=freshRecord(m,details.nick,details.unit,true);record.status='applied';
 }
 // Persist the RH's announcement request before making any external calls.
 const uncertainty=record.legacy||record.announcementRequested;
 record.announcementStartedAt??=Date.now();
 record.announcementRequested=true;record.status='applied';await storage.put(key(member),record);
 if(record.announcementId)return {ok:true,alreadyAnnounced:true};
 if(uncertainty){
  const found=await findAnnouncement(env,member,record.legacy?null:record.announcementStartedAt-60000);
  if(found){record.announcementId=found;await storage.put(key(member),record);return {ok:true,alreadyAnnounced:true};}
 }
 const result=await request(env,msgPath,'POST',{content:announcement(member),allowed_mentions:{parse:[],users:[member]},nonce:'rec'+record.cycle,enforce_nonce:true});
 if(!result?.id)throw Error('Annonce Discord non confirmée');
 record.announcementId=result.id;await storage.put(key(member),record);
 return {ok:true,alreadyAnnounced:false};
}
export async function recruitAnnounce(env,storage,actor,member){
 await authorize(env,actor);
 if(!ID.test(member||'')||member===actor)throw Error('Invalid member');
 return locked(member,()=>announceLocked(env,storage,member));
}
export async function clearRecruitRetry(storage,member){
 // Invoked only after an authorized and verified RH reset in ManagementAPI.
 if(!ID.test(member||''))throw Error('Invalid member');
 return locked(member,async()=>{await storage.delete(key(member));return {ok:true};});
}
export async function retryRecruitment(env,storage,actor,member,confirmRh=false){
 await authorize(env,actor);
 if(!ID.test(member||'')||member===actor)throw Error('Invalid candidate');
 return locked(member,async()=>{
  const m=await request(env,path(member));assertCandidate(m,member);
  let record=await storage.get(key(member)),details=integrated(m);
  if(!details){
   // Do not accidentally re-accept a member reset to Recrue by RH.
   if(!record||record.status!=='pending'||record.joinedAt!==(m.joined_at??null))throw Error('Aucune acceptation Discord en attente. Relancer la candidature depuis RH.');
   await acceptLocked(env,storage,actor,{member,nick:record.nick,unit:record.unit});
   record=await storage.get(key(member));
  }else if(!record||record.nick!==details.nick||record.unit!==details.unit||record.joinedAt!==(m.joined_at??null)){
   record=freshRecord(m,details.nick,details.unit,true);record.status='applied';await storage.put(key(member),record);
  }
  if(confirmRh||record.announcementRequested){
   const result=await announceLocked(env,storage,member);
   return {ok:true,announcement:result.alreadyAnnounced?'existing':'sent'};
  }
  return {ok:true,announcement:'not_requested'};
 });
}
export async function registerRecruitmentRetry(env,storage){
 if(await storage.get('recruit:retry-command:v2'))return;
 const app=await request(env,'/oauth2/applications/@me');
 await request(env,`/applications/${app.id}/guilds/${G}/commands`,'POST',{type:1,name:'recruit-retry',description:'Reprendre les actions Discord d’une candidature',options:[
  {type:6,name:'candidat',description:'Membre dont l’acceptation est à relancer',required:true},
  {type:5,name:'annonce',description:'Oui uniquement si la fiche RH a déjà été validée',required:false}
 ]});
 await storage.put('recruit:retry-command:v2',true);
}
export async function recruitmentInteraction(env,storage,d){
 if(d.type!==2||d.data?.name!=='recruit-retry')return false;
 const callback=`/interactions/${d.id}/${d.token}/callback`;
 if(d.guild_id!==G||d.channel_id!==ADMIN_CHANNEL){await request(env,callback,'POST',{type:4,data:{flags:64,content:'Commande réservée au salon de traitement des candidatures.'}});return true;}
 await request(env,callback,'POST',{type:5,data:{flags:64}});
 const actor=d.member?.user?.id,member=d.data.options?.find(x=>x.name==='candidat')?.value,confirmRh=d.data.options?.find(x=>x.name==='annonce')?.value===true;
 let content;
 try{
  const result=await retryRecruitment(env,storage,actor,member,confirmRh);
  content='✅ Intégration Discord vérifiée. '+(result.announcement==='sent'?'Annonce envoyée.':result.announcement==='existing'?'Annonce déjà présente (pas de doublon).':'Aucune annonce envoyée : relancer depuis RH ou confirmer la fiche RH avec annonce:Oui.')+'\nCette commande ne crée ni ne modifie la fiche RH.';
 }catch(e){content='⚠️ Relance non terminée : '+String(e.message).slice(0,250);}
 await request(env,`/webhooks/${d.application_id}/${d.token}/messages/@original`,'PATCH',{content,allowed_mentions:{parse:[]}});
 return true;
}

// The legacy RH reset shares the candidate lock with acceptance and announcements.
export async function resetRecruitment(env,storage,actor,member,inv){
 if(!SPECIAL.includes(actor))throw Error('RH access denied');
 await authorize(env,actor);
 return locked(member,async()=>{
    if(!/^\d{17,20}$/.test(member)||member===actor||member===inv.ownerId)throw Error('Membre protégé');
    const headers={Authorization:'Bot '+env.DISCORD_TOKEN,'Content-Type':'application/json'};
    const url='https://discord.com/api/v10'+'/guilds/'+G+'/members/'+member;
    const r=await fetch(url,{headers});if(!r.ok)throw Error('Discord '+r.status);const m=await r.json();
    const recruit='1338530901566427217';
    const remove=['1545044324998185030','1338480305916350464','1549402263934476318','1338770019798089749','1397543024627683328'];
    if(m.user.bot||(!m.roles.includes(remove[0])&&!m.roles.includes(recruit)))throw Error('Réinitialisation réservée aux U0 et recrues');
    const protectedRoles=inv.roles.filter(x=>m.roles.includes(x.id)&&!x.managed&&!remove.includes(x.id)&&x.id!==recruit&&(!x.assignable||(BigInt(x.permissions||'0')&8n)!==0n));
    if(protectedRoles.length||m.roles.some(x=>['1392437558067073075','1374287046054772827','1338461395443908711','1357259886110572564','1357259820423450694'].includes(x)))throw Error('Membre protégé');
    const roles=[...new Set([...m.roles.filter(x=>!remove.includes(x)),recruit])];
    if([...remove.filter(x=>m.roles.includes(x)),...(!m.roles.includes(recruit)?[recruit]:[])].some(id=>!inv.roles.some(x=>x.id===id&&x.assignable)))throw Error('Hiérarchie Discord incompatible');
    // Find only acceptance announcements authored by this bot for this member.
    const channel='https://discord.com/api/v10'+'/channels/1338479509145391105/messages';
    const selfResponse=await fetch('https://discord.com/api/v10'+'/users/@me',{headers});
    if(!selfResponse.ok)throw Error('Identification bot Discord '+selfResponse.status);
    const self=await selfResponse.json();
    const expected='✅ <@'+member+'>, candidature acceptée ! Bienvenue parmi nous au sein de l’International Nations Task Force. Tu intègres officiellement l’Unité Zéro. 🫡';
    const matches=[];let before='';let complete=false;
    for(let page=0;page<20;page++){
      const history=await fetch(channel+'?limit=100'+(before?'&before='+before:''),{headers});
      if(!history.ok)throw Error('Lecture annonces Discord '+history.status);
      const messages=await history.json();
      for(const msg of messages)if(msg.author?.id===self.id&&msg.content===expected)matches.push(msg.id);
      if(messages.length<100){complete=true;break;}
      before=messages[messages.length-1].id;
    }
    if(!complete)throw Error('Historique des annonces trop long : suppression manuelle nécessaire avant réinitialisation');
    const q=await fetch(url,{method:'PATCH',headers,body:JSON.stringify({roles,nick:null})});if(!q.ok)throw Error('Discord '+q.status+' '+(await q.text()).slice(0,200));const updated=await q.json();if(!updated.roles.includes(recruit)||remove.some(x=>updated.roles.includes(x))||updated.nick!==null)throw Error('Réinitialisation Discord non confirmée');
    await storage.delete(key(member));
    for(const id of matches){const deleted=await fetch(channel+'/'+id,{method:'DELETE',headers});if(!deleted.ok&&deleted.status!==404)throw Error('Suppression annonce Discord '+deleted.status+' : relancer la réinitialisation');}
    return {ok:true,deletedAnnouncements:matches.length};
 });
}

// Read only the live recruitment state. Never expose the full Discord role list.
export async function recruitInspect(env,storage,actor,member){
 await authorize(env,actor);
 if(!ID.test(member||'')||member===actor)throw Error('Invalid candidate');
 return locked(member,async()=>{
  const m=await request(env,path(member));assertCandidate(m,member);
  const d=integrated(m);
  if(d){const match=d.nick.match(/^U0 \| (.+) ((?:[1-9]|[12][0-9]|30)U0)$/);return {ok:true,state:'integrated',details:{rp:match[1],call:match[2],unit:d.unit}};}
  if(m.roles.includes(RECRUIT)&&!m.roles.includes(U0))return {ok:true,state:'recruit'};
  return {ok:true,state:'incomplete'};
 });
}
// Only RH owners may correct an already integrated U0. Match the old or the
// requested identity, so a lost response is safe to retry and transfers are protected.
export async function recruitCorrect(env,storage,actor,input){
 if(!SPECIAL.includes(actor))throw Error('RH access denied');
 await authorize(env,actor);
 const {member,nick,unit,previousNick,previousUnit}=input||{};
 validate(member,actor,nick,unit);validate(member,actor,previousNick,previousUnit);
 return locked(member,async()=>{
  const m=await request(env,path(member));assertCandidate(m,member);
  if(m.roles.some(x=>['1338482672951103498','1338481471165562883','1338481431285989397','1338481376231559208','1338481323618074634','1338481281947930634','1338481254428967012','1338481180802285608'].includes(x)))throw Error('Membre protégé');
  const previous=exact(m,previousNick,previousUnit),desired=exact(m,nick,unit);
  if(!previous&&!desired)throw Error('Discord ne correspond ni à l’ancienne intégration ni à la correction demandée.');
  let record=await storage.get(key(member));
  if(!record||record.joinedAt!==(m.joined_at??null))record=freshRecord(m,previousNick,previousUnit,true);
  // Preserve the acceptance announcement checkpoint: a correction is not a new acceptance.
  if(!desired){
   const roles=[...new Set([...m.roles.filter(x=>!Object.values(ORIENTATION).includes(x)),ORIENTATION[unit]])];
   const changed=await request(env,path(member),'PATCH',{roles,nick});assertCandidate(changed,member);
   if(!exact(changed,nick,unit))throw Error('Correction Discord non confirmée');
  }
  record.nick=nick;record.unit=unit;record.status='applied';record.appliedAt??=Date.now();delete record.error;
  await storage.put(key(member),record);
  return {ok:true,alreadyApplied:desired};
 });
}
export async function recruitResetPending(env,storage,actor,member){
 await authorize(env,actor);
 if(!ID.test(member||'')||member===actor)throw Error('Invalid candidate');
 return locked(member,async()=>{
  const m=await request(env,path(member));assertCandidate(m,member);
  if(!m.roles.includes(RECRUIT)||m.roles.includes(U0))throw Error('Le membre n’est plus Recrue : relancer l’acceptation.');
  await storage.delete(key(member));return {ok:true};
 });
}
