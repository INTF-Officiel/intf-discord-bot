import {BOUNDS,effectiveConfig,mergeConfig,messageRow,detect,nextInfraction} from './security-logic.js';
const G='1338461153847672856', C='1338802709213478963', R=['1338461395443908711','1357259886110572564'];
const api=async(env,path,method='GET',body)=>{const r=await fetch('https://discord.com/api/v10'+path,{method,headers:{Authorization:'Bot '+env.DISCORD_TOKEN,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok)throw Error('Security Discord HTTP '+r.status);return r.status===204?null:r.json();};
const age=id=>Date.now()-Number((BigInt(id)>>22n)+1420070400000n);
const trusted=m=>m?.roles?.some(r=>R.includes(r));
const memberPath=id=>`/guilds/${G}/members/${id}`;
const timeout=(env,id,min)=>api(env,memberPath(id),'PATCH',{communication_disabled_until:min?new Date(Date.now()+min*60000).toISOString():null});
const buttons=id=>[{type:1,components:[['claim','Prendre en charge',2],['ban','Bannir',4],['kick','Expulser',2],['extend','Prolonger',1],['lift','Lever la sanction',3]].map(([a,label,style])=>({type:2,style,label,custom_id:`sec:${a}:${id}`}))}];
const displayName=m=>m?.nick||m?.user?.global_name||m?.user?.username||null;
async function claimIncident(storage,key,actor,name){return storage.transaction(async tx=>{const k='security:incident:'+key;const item=await tx.get(k);if(!item)throw Error('Incident introuvable');if(item.claimedBy)return {ok:item.claimedBy===actor,already:true};await tx.put(k,{...item,claimedBy:actor,claimedName:name,claimedAt:Date.now()});return {ok:true};});}
async function alert(env,storage,id,reason,activity,action,controls=true,options={}){
 const key=crypto.randomUUID(),incident={id,reason,activity,action,at:new Date().toISOString(),level:options.level??null};
 await storage.put('security:incident:'+key,incident);
 const ping=options.ping!==false,info=options.info===true;
 await api(env,`/channels/${C}/messages`,'POST',{
  content:ping?R.map(r=>`<@&${r}>`).join(' '):'',
  allowed_mentions:{parse:[],roles:ping?R:[]},
  embeds:[{title:info?'ℹ️ SURVEILLANCE — INTF SECURITY':options.level===1?'⚠️ AVERTISSEMENT — INTF SECURITY':'🚨 INCIDENT — INTF SECURITY',
   color:info?0x7289da:options.level===1?0xd5b36c:0xed4245,
   fields:[{name:'Utilisateur',value:`<@${id}>`},{name:'Détection',value:reason},{name:'Compte Discord',value:`Créé il y a ${Math.floor(age(id)/86400000)} jour(s)`},{name:'Activité',value:activity},{name:'Action automatique',value:action}],
   footer:{text:'INTF SECURITY — Surveillance active'},timestamp:incident.at}],components:controls?buttons(key):[]});
}
export async function securityEvent(env,storage,t,d,now=Date.now()){
 if(d.guild_id!==G)return;
 const cfg=effectiveConfig(await storage.get('security:config'));
 if(t==='GUILD_MEMBER_ADD'&&d.user&&!d.user.bot){
  const joins=(await storage.get('security:joins:v2')||[]).filter(x=>now-x.at<30000);
  if(joins.some(x=>x.id===d.user.id))return;
  joins.push({at:now,id:d.user.id});await storage.put('security:joins:v2',joins);
  if(joins.length===cfg.raid)await alert(env,storage,d.user.id,'Arrivées massives',`${cfg.raid} arrivées en 30 secondes`,'Alerte uniquement',false);
  else if(age(d.user.id)<7*86400000)await alert(env,storage,d.user.id,'Compte récent','Compte de moins de 7 jours','Information uniquement, aucune sanction',false,{ping:false,info:true});
  return;
 }
 if(t!=='MESSAGE_CREATE'||!d.author||d.author.bot||d.webhook_id||trusted(d.member)||d.channel_id===C||!d.id)return;
 const id=d.author.id,key='security:window:v2:'+id,infractionKey='security:infractions:v2:'+id;
 const row=messageRow(d,now);
 // Store a digest, not raw user text.
 const hash=row.norm?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(row.norm))),x=>x.toString(16).padStart(2,'0')).join(''):'';
 delete row.norm;row.hash=hash;
 // Atomic detection, deduplication and reservation before external Discord calls.
 const verdict=await storage.transaction(async tx=>{
  const state=await tx.get(key)||{rows:[],seen:[],last:0};
  const seen=state.seen.filter(x=>now-x.at<120000);
  if(seen.some(x=>x.id===row.id))return null;
  seen.push({id:row.id,at:now});state.seen=seen.slice(-300);
  const rows=state.rows.filter(x=>now-x.at<=30000);rows.push(row);
  // Gateway handlers may complete hashing out of order. Always keep chronological order.
  rows.sort((a,b)=>a.at-b.at);state.rows=rows.slice(-100);
  if(state.last&&now-state.last<60000){state.rows=[];await tx.put(key,state);return null;}
  const match=detect(state.rows,cfg);
  if(!match){await tx.put(key,state);return null;}
  const penalty=nextInfraction(await tx.get(infractionKey),now);
  state.last=now;state.rows=[];
  await tx.put(key,state);await tx.put(infractionKey,penalty.history);
  return {...match,...penalty};
 });
 if(!verdict)return;
 let action;
 if(verdict.level===1){
  action='1re infraction sur 24 h : avertissement, aucun timeout ni suppression.';
  try{await api(env,`/channels/${d.channel_id}/messages`,'POST',{content:`<@${id}> — Merci de ralentir ou d’éviter les messages répétitifs. Motif : ${verdict.reason}.`,allowed_mentions:{parse:[],users:[id]}});}
  catch(e){action+=' Notification du membre impossible.';}
 }else{
  let removed=0;
  action=`Infraction n°${verdict.level} sur 24 h.`;
  try{
   const member=await api(env,memberPath(id));
   if(trusted(member)||member.user?.bot)throw Error('Membre protégé');
   for(const x of verdict.targets){try{await api(env,`/channels/${x.ch}/messages/${x.id}`,'DELETE');removed++;}catch(e){console.warn(e.message);}}
   action+=` ${removed}/${verdict.targets.length} messages supprimés.`;
   const until=Date.parse(member.communication_disabled_until||'');
   if(Number.isFinite(until)&&until>=Date.now()+verdict.minutes*60000)action+=' Timeout existant conservé.';
   else{await timeout(env,id,verdict.minutes);action+=` Timeout ${verdict.minutes} min.`;}
  }catch(e){action+=' Sanction non confirmée (membre protégé, permissions ou API).';}
 }
 if(verdict.level>=5)action+=' Intervention de l’encadrement recommandée.';
 await alert(env,storage,id,verdict.reason,verdict.detail,action,true,{level:verdict.level,ping:verdict.level>=2});
}
const scenarios={multisalon:['Spam multisalon','4 messages identiques dans 3 salons en 30 secondes','Avertissement ou sanction progressive'],flood:['Spam rapide','7 messages en 5 secondes','Avertissement ou sanction progressive'],compte:['Compte récent','Compte fictif créé il y a 2 jours','Surveillance uniquement'],phishing:['Lien cadeau à vérifier','Lien fictif — aucun lien réel','Alerte uniquement'],raid:['Arrivées massives','5 arrivées en 30 secondes','Alerte uniquement']};
export async function registerSecurityTest(env,storage){
 if(await storage.get('security:commands:v2'))return;
 const app=await api(env,'/oauth2/applications/@me');
 const path=`/applications/${app.id}/guilds/${G}/commands`;
 await api(env,path,'POST',{type:1,name:'security-test',description:'Simuler une alerte INTF SECURITY sans sanction',options:[{type:3,name:'scenario',description:'Type de menace fictive',required:true,choices:Object.keys(scenarios).map(value=>({name:scenarios[value][0],value}))}]});
 const labels={flood:'Messages en 5 secondes',flood15:'Messages en 15 secondes',repeat:'Messages identiques en 30 secondes',multisalon:'Salons différents (messages identiques)',mentions:'Mentions en 10 secondes',links:'Messages avec liens en 15 secondes',raid:'Arrivées en 30 secondes'};
 await api(env,path,'POST',{type:1,name:'security-config',description:'Consulter ou modifier les seuils de modération',options:Object.entries(BOUNDS).map(([name,[min_value,max_value]])=>({type:4,name,description:labels[name],min_value,max_value,required:false}))});
 await storage.put('security:commands:v2',true);
}
async function configCommand(env,storage,d){
 const reply=(type,data)=>api(env,`/interactions/${d.id}/${d.token}/callback`,'POST',{type,data});
 if(d.guild_id!==G||d.channel_id!==C||!trusted(d.member)){await reply(4,{flags:64,content:'Commande réservée aux Fondateurs et Admins dans le salon de modération.'});return true;}
 const input=Object.fromEntries((d.data.options||[]).map(x=>[x.name,x.value]));
 let content;
 try{
  const current=await storage.get('security:config');
  const config=mergeConfig(current,input);
  if(Object.keys(input).length){await storage.put('security:config',config);await storage.put('security:action:'+crypto.randomUUID(),{act:'configuration',actor:d.member.user.id,actorName:displayName(d.member),at:Date.now(),config});}
  content='**INTF SECURITY — Seuils '+(Object.keys(input).length?'actualisés':'actifs')+'**\n'+Object.entries(config).map(([k,n])=>`• ${k} : ${n}`).join('\n')+'\nUn seul message ne déclenche pas d’infraction anti-spam.';
 }catch(e){content=e.message;}
 await reply(4,{flags:64,content,allowed_mentions:{parse:[]}});return true;
}
async function testCommand(env,storage,d){const reply=(type,data)=>api(env,`/interactions/${d.id}/${d.token}/callback`,'POST',{type,data});const scenario=scenarios[d.data.options?.find(x=>x.name==='scenario')?.value];if(d.guild_id!==G||d.channel_id!==C||!trusted(d.member)||!scenario){await reply(4,{flags:64,content:'Commande réservée aux Fondateurs et Admins dans le salon de modération.'});return true;}await reply(5,{flags:64});let result;try{const key=crypto.randomUUID();await storage.put('security:incident:'+key,{test:true,reason:scenario[0],at:new Date().toISOString()});await api(env,`/channels/${C}/messages`,'POST',{content:R.map(r=>`<@&${r}>`).join(' '),allowed_mentions:{parse:[],roles:R},embeds:[{title:'🧪 MODE TEST — MENACE SIMULÉE',color:0xed4245,fields:[{name:'Utilisateur',value:'Opérateur fictif (aucun compte réel)'},{name:'Menace',value:scenario[0]},{name:'Activité',value:scenario[1]},{name:'Action simulée',value:scenario[2]}],footer:{text:'INTF SECURITY — Simulation sans sanction'}}],components:buttons(key)});result='Alerte de test publiée. Aucune sanction réelle.';}catch(e){result='Échec du test : '+e.message;}await api(env,`/webhooks/${d.application_id}/${d.token}/messages/@original`,'PATCH',{content:result});return true;}
export async function securityInteraction(env,storage,d){if(d.type===2&&d.data?.name==='security-test')return testCommand(env,storage,d);if(d.type===2&&d.data?.name==='security-config')return configCommand(env,storage,d);const custom=d.data?.custom_id||'';if(!custom.startsWith('sec:'))return false;const reply=(type,data)=>api(env,`/interactions/${d.id}/${d.token}/callback`,'POST',{type,data});const priv=content=>reply(4,{content,flags:64,allowed_mentions:{parse:[]}});if(d.guild_id!==G||d.channel_id!==C||!trusted(d.member)){await priv('Accès refusé.');return true;}const [,act,key,arg]=custom.split(':');const incident=await storage.get('security:incident:'+key);if(!incident){await priv('Incident introuvable.');return true;}if(act==='claim'){const result=await claimIncident(storage,key,d.member.user.id,displayName(d.member));await priv(result.ok?'Incident pris en charge.':'Incident déjà attribué à un autre responsable.');return true;}if(['ban','kick','extend','lift'].includes(act)){const options=act==='extend'?[10,30,60,1440]:[0];await reply(4,{flags:64,content:incident.test?`MODE TEST — Confirmer la simulation ${act} ?`:`Confirmer ${act} pour <@${incident.id}> ?`,allowed_mentions:{parse:[]},components:[{type:1,components:options.map(n=>({type:2,style:act==='ban'?4:1,label:n?`${n} min`:'Confirmer',custom_id:`sec:confirm-${act}:${key}:${n}`}))}]});return true;}if(!['confirm-ban','confirm-kick','confirm-extend','confirm-lift'].includes(act)){await priv('Action inconnue.');return true;}if(incident.test){if(act==='confirm-extend'&&![10,30,60,1440].includes(+arg)){await priv('Durée invalide.');return true;}await reply(5,{flags:64});let result='MODE TEST — Action simulée : '+act.slice(8)+'. Aucune sanction réelle.';try{await storage.put('security:test-action:'+crypto.randomUUID(),{key,act,actor:d.member.user.id,actorName:displayName(d.member),at:Date.now()});await api(env,`/channels/${C}/messages`,'POST',{content:`🧪 ${result} Responsable : <@${d.member.user.id}>`,allowed_mentions:{parse:[]}});}catch(e){result='Échec du suivi de simulation : '+e.message;}await api(env,`/webhooks/${d.application_id}/${d.token}/messages/@original`,'PATCH',{content:result,components:[]});return true;}await reply(5,{flags:64});let result;try{const target=await api(env,memberPath(incident.id));if(trusted(target))throw Error('Membre protégé');if(act==='confirm-ban')await api(env,`/guilds/${G}/bans/${incident.id}`,'PUT',{delete_message_seconds:0});if(act==='confirm-kick')await api(env,memberPath(incident.id),'DELETE');if(act==='confirm-extend'){if(![10,30,60,1440].includes(+arg))throw Error('Durée invalide');await timeout(env,incident.id,+arg);}if(act==='confirm-lift')await timeout(env,incident.id,0);result=`Action ${act.slice(8)} effectuée par <@${d.member.user.id}>.`;await storage.put('security:action:'+crypto.randomUUID(),{key,act,actor:d.member.user.id,actorName:displayName(d.member),at:Date.now()});await api(env,`/channels/${C}/messages`,'POST',{content:`INTF SECURITY — <@${incident.id}> : ${result}`,allowed_mentions:{parse:[]}});}catch(e){result='Action non confirmée : '+e.message;}await api(env,`/webhooks/${d.application_id}/${d.token}/messages/@original`,'PATCH',{content:result,components:[],allowed_mentions:{parse:[]}});return true;}

// Private service-binding interface. Recheck live Discord membership for every request.
export async function securityCenter(env,storage,actor,input){
 if(typeof actor!=='string'||!/^\d{17,20}$/.test(actor))throw Error('Invalid actor');
 const member=await api(env,memberPath(actor));if(!trusted(member))throw Error('Access denied');
 const read=async prefix=>Array.from(await storage.list({prefix,limit:1000}),([key,v])=>({key:key.slice(prefix.length),...v})).sort((a,b)=>new Date(b.at)-new Date(a.at));
 if(input.op==='read'){
 const incidents=await read('security:incident:');const actions=await read('security:action:');const tests=await read('security:test-action:');
 const names={};const ids=[...new Set([...actions,...tests].filter(x=>!x.actorName).map(x=>x.actor).filter(x=>typeof x==='string'&&/^\d{17,20}$/.test(x)))].slice(0,20);for(let i=0;i<ids.length;i+=4){await Promise.all(ids.slice(i,i+4).map(async id=>{try{names[id]=displayName(await api(env,memberPath(id)));}catch{}}));}for(const x of [...actions,...tests])x.actorName=x.actorName||names[x.actor]||null;
 return {incidents,actions,tests,config:effectiveConfig(await storage.get('security:config'))};
 }
 if(input.op==='claim'){if(!/^[a-f0-9-]{36}$/.test(input.key))throw Error('Invalid incident');const result=await claimIncident(storage,input.key,actor,displayName(member));if(!result.ok)throw Error('Incident déjà attribué');return result;}
 if(input.op==='config'){
 const config=mergeConfig(await storage.get('security:config'),input.config);await storage.put('security:config',config);await storage.put('security:action:'+crypto.randomUUID(),{act:'configuration',actor,actorName:displayName(member),at:Date.now(),config});return {ok:true};
 }
 if(input.op==='simulate'){
 const scenario=scenarios[input.scenario];if(!scenario)throw Error('Invalid scenario');const key=crypto.randomUUID();await storage.put('security:incident:'+key,{test:true,reason:scenario[0],activity:scenario[1],action:scenario[2],at:new Date().toISOString()});await api(env,`/channels/${C}/messages`,'POST',{content:R.map(r=>`<@&${r}>`).join(' '),allowed_mentions:{parse:[],roles:R},embeds:[{title:'🧪 MODE TEST — MENACE SIMULÉE',color:0xed4245,description:scenario.join(' — '),footer:{text:'INTF SECURITY — Simulation sans sanction'}}],components:buttons(key)});return {ok:true};
 }
 if(input.op==='action'){
 const {key,act}=input;if(!/^[a-f0-9-]{36}$/.test(key)||!['ban','kick','extend','lift'].includes(act)||input.confirm!==true)throw Error('Invalid action');const incident=await storage.get('security:incident:'+key);if(!incident)throw Error('Unknown incident');const min=Number(input.minutes);if(act==='extend'&&![10,30,60,1440].includes(min))throw Error('Invalid duration');
 if(!incident.test){if(!/^\d{17,20}$/.test(incident.id)||incident.id===actor)throw Error('Invalid target');const target=await api(env,memberPath(incident.id));if(trusted(target)||target.user?.bot)throw Error('Protected target');if(act==='ban')await api(env,`/guilds/${G}/bans/${incident.id}`,'PUT',{delete_message_seconds:0});if(act==='kick')await api(env,memberPath(incident.id),'DELETE');if(act==='extend'||act==='lift')await timeout(env,incident.id,act==='lift'?0:min);}
 await storage.put((incident.test?'security:test-action:':'security:action:')+crypto.randomUUID(),{key,act,actor,actorName:displayName(member),at:Date.now(),minutes:act==='extend'?min:null});return {ok:true};
 }throw Error('Unknown operation');
}
