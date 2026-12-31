import {canDecide,withdrawalKey} from './withdrawal.js';
export const ROLES=['1355075584274858015','1355075706144559277','1355075778240446565'];
const G='1338461153847672856', LOG='1588143176928071772', ADMIN='1366693255080706050', P='discipline:v1:';
const mode=e=>['active','test'].includes(e.DISCIPLINE_MODE)?e.DISCIPLINE_MODE:'disabled';
export function outcome(row,report,t){
 if(!row||row.withdrawalAuthorized||['accepted','pending'].includes(t?.status))return null;
 if(row.attendance==='observed'&&row.start!=='unmapped'&&row.end!=='unmapped')return 'present';
 if(row.vote==='Disponible'&&report.complete&&!report.partial&&row.start==='not_observed'&&row.end==='not_observed'&&row.attendance==='not_observed')return 'absent';
 return null;
}
export function transition(state,event){
 let {level,progress}=state;
 if(level>=3)return {level,progress};
 if(event==='absent'){level++;progress=0;}
 if(event==='present'&&level>0&&++progress>=3){level--;progress=0;}
 return {level,progress};
}
async function api(env,path,method='GET',body){const r=await fetch('https://discord.com/api/v10'+path,{method,headers:{Authorization:'Bot '+env.DISCORD_TOKEN,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok)throw Error('Discord '+method+' '+r.status);return r.status===204?null:r.json();}
const memberPath=id=>`/guilds/${G}/members/${id}`;
async function post(env,channel,body,nonce){return api(env,`/channels/${channel}/messages`,'POST',{...body,allowed_mentions:{parse:[]},nonce,enforce_nonce:true});}
async function nonce(key){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key)))).slice(0,12).map(x=>x.toString(16).padStart(2,'0')).join('');}
async function privateAdmin(env){const c=await api(env,`/channels/${ADMIN}`);return c.guild_id===G&&c.type===0&&(c.permission_overwrites||[]).some(x=>x.id===G&&x.type===0&&(BigInt(x.deny||0)&1024n)!==0n);}
export async function disciplineTick(env,storage,report,op){
 const m=mode(env);if(m==='disabled'||op?.status!=='confirmed'||!report||!env.DISCORD_TOKEN)return;
 for(const row of report.rows){
  if(!/^\d{17,20}$/.test(row.id))continue;
  const id=row.id,key=P+m+':event:'+report.day+':'+id,sk=P+m+':member:'+id;
  try{
   let event=await storage.get(key);
   if(!event){
    const t=await storage.get(withdrawalKey(report.day,id)),kind=outcome(row,report,t);if(!kind)continue;
    const member=await api(env,memberPath(id));if(member.user?.bot)continue;
    const actual=Math.max(0,...ROLES.map((r,i)=>member.roles.includes(r)?i+1:0));
    await storage.transaction(async tx=>{
     if(await tx.get(key))return;
     const previous=await tx.get(sk)||{level:actual,progress:0};
     const before=m==='active'&&previous.level!==actual?{level:actual,progress:0}:previous;
     const after=transition(before,kind);
     event={id,day:report.day,kind,before,after,done:false,mode:m};
     await tx.put(key,event);await tx.put(sk,after);
    });
    event=await storage.get(key);
   }
   if(event.done)continue;
   const {before,after}=event;
   if(before.level!==after.level){
    if(m==='active'){
     const current=await api(env,memberPath(id));
     if(after.level&&!current.roles.includes(ROLES[after.level-1]))await api(env,memberPath(id)+'/roles/'+ROLES[after.level-1],'PUT');
     for(const r of ROLES)if(r!==ROLES[after.level-1]&&current.roles.includes(r))await api(env,memberPath(id)+'/roles/'+r,'DELETE');
    }
    const text=`${m==='test'?'[SIMULATION] ':''}INTF — Avertissement ${after.level>before.level?after.level+' attribué':before.level+' retiré'}\nMembre : <@${id}>\nMotif : ${event.kind==='absent'?'Absence non justifiée aux deux contrôles':'3 opérations validées'}\nNiveau : ${before.level} → ${after.level} · ${report.day}`;
    if(!event.log){event.log=(await post(env,LOG,{content:text},await nonce(key+'log'))).id;await storage.put(key,event);}
    if(m==='active'&&!event.dmAttempted){event.dmAttempted=true;await storage.put(key,event);try{const dm=await api(env,'/users/@me/channels','POST',{recipient_id:id});await post(env,dm.id,{content:text},await nonce(key+'dm'));}catch(e){console.warn('INTF discipline DM',e.message);}}
    if(after.level===3&&!event.admin){
     if(!await privateAdmin(env))throw Error('Salon Admin non privé');
     const components=m==='active'?[{type:1,components:[{type:2,style:4,label:'Bannir',custom_id:`intf-disc:${report.day}:${id}:ban`},{type:2,style:2,label:'Refuser',custom_id:`intf-disc:${report.day}:${id}:refuse`}]}]:[];
     event.admin=(await post(env,ADMIN,{content:text+'\n'+(m==='test'?'Simulation : aucun bannissement possible.':'Décision administrative requise.'),components},await nonce(key+'admin'))).id;await storage.put(key,event);
    }
   }
   event.done=true;await storage.put(key,event);
  }catch(e){console.error('INTF discipline',e.message);}
 }
}
export async function disciplineInteraction(env,storage,i){
 const match=/^intf-disc:(\d{4}-\d{2}-\d{2}):(\d{17,20}):(ban|refuse|ban-submit|refuse-submit)$/.exec(i.data?.custom_id||'');
 const cb=async data=>{const r=await fetch(`https://discord.com/api/v10/interactions/${i.id}/${i.token}/callback`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});if(!r.ok)throw Error('Interaction '+r.status);};
 const tell=content=>cb({type:4,data:{content,flags:64}});
 if(!match||mode(env)!=='active'||i.guild_id!==G||i.channel_id!==ADMIN||!canDecide(i.member))return tell('Accès refusé.');
 const [,day,id,action]=match,key=P+'active:event:'+day+':'+id;
 const event=await storage.get(key);
 if(!event?.admin||(i.type===3&&event.admin!==i.message?.id)||event.after.level!==3||event.decision)return tell('Dossier invalide ou déjà traité.');
 if(i.type===3)return cb({type:9,data:{custom_id:`intf-disc:${day}:${id}:${action}-submit`,title:"Décision disciplinaire",components:[{type:1,components:[{type:4,custom_id:"reason",label:"Motif de la décision",style:2,required:true,min_length:3,max_length:500}]}]}});
 const reason=String(i.data.components?.flatMap(x=>x.components||[]).find(x=>x.custom_id==="reason")?.value||"").trim();
 if(i.type!==5||!action.endsWith("-submit")||reason.length<3||reason.length>500)return tell("Motif obligatoire.");
 const decision=action.replace("-submit","");
 await cb({type:5,data:{flags:64}});
 let result='Décision déjà traitée.';
 try{
  const claimed=await storage.transaction(async tx=>{const e=await tx.get(key);if(e.decision)return false;await tx.put(key,{...e,decision:{action:decision,reason,actor:i.member.user.id,at:Date.now(),status:'processing'}});return true;});
  if(claimed){
   if(decision==='ban'){
    const member=await api(env,memberPath(id));if(!member.roles.includes(ROLES[2])||canDecide(member))throw Error('Niveau 3 absent ou membre protégé');
    await api(env,`/guilds/${G}/bans/${id}`,'PUT',{delete_message_seconds:0});
   }
   const e=await storage.get(key);e.decision.status='done';await storage.put(key,e);
   await api(env,`/channels/${ADMIN}/messages/${event.admin}`,'PATCH',{components:[],content:`INTF — <@${id}> : ${decision==='ban'?'bannissement confirmé':'bannissement refusé'} par <@${i.member.user.id}>.`,allowed_mentions:{parse:[]}});
   result='Décision enregistrée.';
  }
 }catch(e){result='Erreur : vérifier manuellement le dossier et le statut Discord. Aucun nouvel essai automatique.';console.error('INTF discipline décision',e.message);}
 await fetch(`https://discord.com/api/v10/webhooks/${i.application_id}/${i.token}/messages/@original`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({content:result})});
}
export async function disciplineHistory(storage,id){if(!/^\d{17,20}$/.test(id))throw Error('ID invalide');const events=await storage.list({prefix:P+'active:event:'});return {state:await storage.get(P+'active:member:'+id)||null,events:[...events.values()].filter(e=>e.id===id)};}
