// INTF V1.12.4 - Correctif import historique
import { Resvg } from "@resvg/resvg-wasm";
import { ensureWasm } from "./render-init.js";
import reportFont from "../BarlowCondensed-Bold.ttf";
import trainingImage from "../training.png";
import officialLogo from "../intf-logo.png";
// INTF U0 — module indépendant. Aucun changement de rôle automatique.
const G='1338461153847672856', F='1549443961871933522', B='1579883916200779878', V='1545047185840668742', S='1545047048720490547', U='1545044324998185030';
const leaders=['1338481149017587732','1549403483344732340'], staff=[...leaders,'1392437558067073075','1374287046054772827'];
const API='https://discord.com/api/v10';
const modules=[['Socle opérationnel','Déplacements / formations','Cohésion d’équipe','Communication radio','Navigation','Médical'],['CQB','Gestion des angles','Entrée / placement','Identification des menaces','Couverture des secteurs','Couloirs / escaliers','Progression en équipe','Civils / blessés','Plusieurs pièces / étages','HVT / renseignement','Réorganisation'],['Compétences','Radio','Médical','Breaching','Anti-char','Reconnaissance','Véhicules','Aérien','Parachutisme'],['Opération zéro','Répartition des rôles','Équipement','Itinéraire / insertion','Plan / solution alternative','Gestion des secteurs','Réaction au contact','Communication au combat','Cohésion / déplacements','Repli / rupture de contact','Reconnaissance / infiltration','Progression','Gestion HVT','Renseignement','Extraction','Blessé','Perte radio','Information erronée','Extraction compromise'],['SERE zéro','Survie','Navigation','Évasion','Observation','Résistance RP','Maîtrise sous pression','Initiative d’évasion','Qualité RP / OOC'],['Test d’autonomie','Chef neutralisé','Communications perdues','Blessé grave','Plan devenu impossible','Extraction compromise','Phase sans assistance','Prise d’initiative','Prise de décision','Communication','Cohésion','Adaptation','Leadership'],['Synthèse finale','Combat','Communication','Travail en équipe','Initiative','Adaptation','Leadership','Mental / SERE']];
const clean=x=>String(x??'').replace(/[@`*_~<>]/g,'').slice(0,100);const key=id=>'u16:'+id;
const row=(...components)=>({type:1,components});const btn=(id,label,style=2)=>({type:2,custom_id:'u16:'+id,label,style});const select=(id,options)=>row({type:3,custom_id:'u16:'+id,options});
async function api(env,path,method='GET',body){for(let n=0;n<4;n++){const r=await fetch(API+path,{method,headers:{Authorization:`Bot ${env.DISCORD_TOKEN}`,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});if(r.status===429){const j=await r.json();await new Promise(ok=>setTimeout(ok,Math.min(10000,(j.retry_after||1)*1000+100)));continue;}if(!r.ok)throw Error(`U0 Discord ${r.status}: ${(await r.text()).slice(0,250)}`);return r.status===204?null:r.json();}throw Error('U0 rate limit');}
async function branded(e,path,method,body){
 for(let n=0;n<4;n++){const form=new FormData();form.append('payload_json',JSON.stringify({...body,attachments:[{id:0,filename:'intf-logo.png'}]}));form.append('files[0]',new Blob([officialLogo],{type:'image/png'}),'intf-logo.png');const r=await fetch(API+path,{method,headers:{Authorization:`Bot ${e.DISCORD_TOKEN}`},body:form});if(r.status===429){const j=await r.json();await new Promise(ok=>setTimeout(ok,Math.min(10000,(j.retry_after||1)*1000+100)));continue;}if(!r.ok)throw Error(`U0 Discord ${r.status}: ${(await r.text()).slice(0,250)}`);return r.status===204?null:r.json();}throw Error('U0 rate limit');
}
async function reply(i,type,data){const r=await fetch(`${API}/interactions/${i.id}/${i.token}/callback`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type,data})});if(!r.ok)throw Error('U0 interaction '+r.status);}
const ephemeral=(i,content,components=[])=>reply(i,4,{content,components,flags:64,allowed_mentions:{parse:[]}});
const editReply=(e,i,content)=>api(e,`/webhooks/${i.application_id}/${i.token}/messages/@original`,'PATCH',{content,components:[],allowed_mentions:{parse:[]}});
const send=(e,c,content)=>api(e,`/channels/${c}/messages`,'POST',{content,allowed_mentions:{parse:[]}});
const gradeIcon={A:'🟢',O:'🔵',E:'🟠',NE:'⚪'};
const rating=(d,n,j)=>d.ratings?.[`${n}.${j}`]||'NE';
function counts(d,indices=modules.map((_,i)=>i)){const c={A:0,O:0,E:0,NE:0};for(const n of indices)for(let j=0;j<modules[n].length-1;j++)c[rating(d,n,j)]++;return c;}
function progress(c){const total=Object.values(c).reduce((a,b)=>a+b,0);return Math.round(100*(total-c.NE)/total);}
const bar=p=>'▰'.repeat(Math.round(p/10))+'▱'.repeat(10-Math.round(p/10));
function panel(d){const c=counts(d),p=progress(c);return {content:null,embeds:[{author:{name:'INTF • CENTRE D’INSTRUCTION / U0'},title:'🛡️ DOSSIER INDIVIDUEL — '+clean(d.name),description:`**Personnel :** <@${d.id}>\n**Entrée :** ${d.date}\n**Statut :** ${d.status||'Formation à poursuivre'}\n\n**Progression des évaluations : ${p}%**\n${bar(p)}\n🟢 A **${c.A}**  •  🔵 O **${c.O}**  •  🟠 E **${c.E}**  •  ⚪ NE **${c.NE}**`,color:0x82985a,...(d.avatar?{thumbnail:{url:d.avatar}}:{}),fields:modules.map((m,n)=>{const x=counts(d,[n]),q=progress(x);return {name:`${String(n+1).padStart(2,'0')} • ${m[0]}`,value:`${bar(q)} ${q}%\nA ${x.A} | O ${x.O} | E ${x.E} | NE ${x.NE}`,inline:false};}),footer:{text:'INTF • Évaluation des compétences, non taux de réussite'}}],components:[],allowed_mentions:{parse:[]}};}
function moduleView(d,n){const m=modules[n];return {content:`**${clean(d.name)} — ${m[0]}**\n${m.slice(1).map((x,j)=>`${gradeIcon[rating(d,n,j)]} ${x} — **${rating(d,n,j)}**`).join('\n')}\n\nSélectionnez une compétence à évaluer.`,components:[select(`skill:${d.id}:${n}`,m.slice(1).map((label,x)=>({label,value:String(x),description:'Note actuelle : '+rating(d,n,x)}))),row(btn('obs:'+d.id,'Ajouter une observation'))],allowed_mentions:{parse:[]}};}
function bureau(ds){return {content:null,embeds:[{author:{name:'INTERNATIONAL NATIONS TASK FORCE'},title:'INTF MANAGEMENT — PORTAIL OFFICIEL',description:'**CENTRE D’INSTRUCTION • UNITÉ ZÉRO**\n\nAccédez à votre espace de gestion militaire.\n\n🔒 Accès réservé au personnel autorisé. Connexion centralisée via INTF COMMAND.',color:0xc6a04b,footer:{text:'INTF • Commandement du centre d’instruction'}}],components:[row({type:2,style:5,label:'Accéder à INTF Management',url:'https://management.intf-rp-officiel.com/'},{type:2,style:5,label:'INTF COMMAND',url:'https://command.intf-rp-officiel.com/'})],allowed_mentions:{parse:[]}};}

let tail=Promise.resolve();function lock(fn){const p=tail.catch(()=>{}).then(fn);tail=p.catch(()=>{});return p;}
// V1.12.1 — progression exclusivement sur le site.
async function refresh(e,d){}
async function cleanupProgress(e,st,id){
 const d=await st.get(key(id));if(!d||!d.message)return;
 const ch=await api(e,`/channels/${d.thread}`);
 if(ch.parent_id!==F||ch.thread_metadata?.archived||ch.thread_metadata?.locked)return;
 const path=`/channels/${d.thread}/messages/${d.message}`;
 let msg;try{msg=await api(e,path);}catch(err){if(!err.message.includes('10008'))throw err;}
 if(msg){
  const self=await api(e,'/users/@me');
  const verified=msg.author?.id===self.id&&(msg.embeds||[]).length===1&&msg.embeds[0].title?.startsWith('🛡️ DOSSIER INDIVIDUEL — ')&&msg.embeds[0].footer?.text==='INTF • Évaluation des compétences, non taux de réussite';
  if(!verified)return;
  if(msg.id===d.thread){
   await api(e,path,'PATCH',{content:'Dossier U0 — suivi disponible sur INTF Management : https://management.intf-rp-officiel.com/',embeds:[],components:[],allowed_mentions:{parse:[]}});
  }else await api(e,path,'DELETE');
 }
 delete d.message;await st.put(key(id),d);
}
async function attach(e,st,id,thread,name){if(await st.get(key(id)))throw Error('Dossier déjà lié');const m=await api(e,`/guilds/${G}/members/${id}`);if(!m.roles.includes(U))throw Error('Membre sans rôle U0');const d={id,name:clean(name||m.nick||m.user.username),date:new Date().toISOString().slice(0,10),ratings:{},avatar:m.avatar?`https://cdn.discordapp.com/guilds/${G}/users/${id}/avatars/${m.avatar}.png?size=128`:m.user.avatar?`https://cdn.discordapp.com/avatars/${id}/${m.user.avatar}.png?size=128`:null,status:'Formation à poursuivre'};if(thread){const ch=await api(e,`/channels/${thread}`);if(ch.parent_id!==F)throw Error('Ce fil ne dépend pas du forum U0');for(const x of (await st.list({prefix:'u16:'})).values())if(x.thread===thread)throw Error('Fil déjà lié');d.thread=thread;}else{const ch=await api(e,`/channels/${F}/threads`,'POST',{name:d.name||id,message:{content:'Dossier U0 — suivi disponible sur INTF Management : https://management.intf-rp-officiel.com/',allowed_mentions:{parse:[]}}});d.thread=ch.id;}await st.put(key(id),d);return d;}
function modal(i,id,title,fields){return reply(i,9,{custom_id:'u16:'+id,title,components:fields.map(([k,label,required=true])=>row({type:4,custom_id:k,label,style:k==='text'?2:1,required,max_length:k==='text'?1000:100}))});}
const vals=i=>Object.fromEntries((i.data.components||[]).flatMap(r=>r.components||[]).map(c=>[c.custom_id,c.value]));
export async function trainingTick(e,st){await lock(()=>trainingReminders(e,st));const ds=[...(await st.list({prefix:'u16:'})).values()];const body=bureau(ds);const sig=JSON.stringify(body);let mid=await st.get('u16-panel');if(!mid||await st.get('u161-bureau')!==sig){if(mid){try{await api(e,`/channels/${B}/messages/${mid}`,'PATCH',{...body,attachments:[]});}catch(err){if(!err.message.includes('Discord 404'))throw err;mid=null;}}if(!mid){const m=await api(e,`/channels/${B}/messages`,'POST',body);await st.put('u16-panel',m.id);}await st.put('u161-bureau',sig);}if(mid===null||!mid)mid=await st.get('u16-panel');if(mid&&await st.get('u191-pinned')!==mid){try{await api(e,`/channels/${B}/pins/${mid}`,'PUT');await st.put('u191-pinned',mid);}catch(err){console.error('INTF bureau pin',err.message);}}for(const d of ds){if(!d.message||await st.get('u121-clean:'+d.id))continue;try{await lock(()=>cleanupProgress(e,st,d.id));await st.put('u121-clean:'+d.id,true);}catch(err){console.error('U0 nettoyage progression',d.id,err.message);}break;}const sessions=await st.list({prefix:'u16session:'});for(const [k,s] of sessions){if(!s.reminded&&Date.now()>=s.at-1800000&&Date.now()<s.at){await notify(e,`Rappel formation U0 : ${s.name} — <t:${Math.floor(s.at/1000)}:t>`,[s.id]);s.reminded=true;await st.put(k,s);}}}
export async function handleTraining(e,st,i){const raw=i.data?.custom_id||'';if(!raw.startsWith('u16:'))return false;if(raw.startsWith('u16:tvote:'))return handleSession(e,st,i);await ephemeral(i,'Gestion transférée vers INTF Management : https://management.intf-rp-officiel.com/');return true;if(i.guild_id!==G||!staff.some(r=>i.member?.roles?.includes(r))){await ephemeral(i,'Accès réservé aux instructeurs ALPHA / BRAVO.');return true;}const [,action,id,n,j]=raw.split(':');const lead=leaders.some(r=>i.member.roles.includes(r));const actor=i.member.user.id;try{
if(action==='directory'){if(i.channel_id!==B){await ephemeral(i,'Utilisez le bureau des instructeurs.');return true;}const ds=[...(await st.list({prefix:'u16:'})).values()];const page=Math.max(0,Number(id)||0),items=ds.slice(page*15,page*15+15);await ephemeral(i,items.length?`**Dossiers U0 — page ${page+1}**\n`+items.map(d=>`• <#${d.thread}> — ${clean(d.name)} • ${progress(counts(d))}%`).join('\n'):'Aucun dossier lié.',[row(...[...(page>0?[btn('directory:'+(page-1),'Précédent')]:[]),...(ds.length>(page+1)*15?[btn('directory:'+(page+1),'Suivant')]:[]),btn('directory:'+page,'Actualiser')])]);return true;}
if(['create','link'].includes(action)){if(i.channel_id!==B){await ephemeral(i,'Utilisez le bureau des instructeurs.');return true;}await modal(i,action==='create'?'new':'bind','Dossier U0',[['id','Identifiant Discord du candidat'],...(action==='link'?[['thread','Identifiant du post existant']]:[]),['name','Nom RP et indicatif',false]]);return true;}
if(['new','bind'].includes(action)){if(i.channel_id!==B){await ephemeral(i,'Utilisez le bureau des instructeurs.');return true;}const v=vals(i);await reply(i,5,{flags:64});try{const d=await lock(()=>attach(e,st,v.id.trim(),action==='bind'?v.thread.trim():null,v.name));await editReply(e,i,`Dossier disponible : <#${d.thread}>`);}catch(err){await editReply(e,i,err.message);}return true;}
const d=await st.get(key(id));if(!d||i.channel_id!==d.thread){await ephemeral(i,'Dossier introuvable ou mauvais salon.');return true;}
if(action==='module'){const m=Number(i.data.values[0]);if(!modules[m]){await ephemeral(i,'Module invalide.');return true;}await reply(i,4,{...moduleView(d,m),flags:64});}
else if(action==='skill'){const x=Number(i.data.values[0]);if(!modules[+n]?.[x+1]){await ephemeral(i,'Compétence invalide.');return true;}await reply(i,7,{content:`**${modules[+n][0]} — ${modules[+n][x+1]}**\nNote actuelle : ${gradeIcon[rating(d,+n,x)]} ${rating(d,+n,x)}`,components:[row(...['A','O','E','NE'].map((r,z)=>btn(`rate:${id}:${n}:${x}:${r}`,r,[3,1,2,2][z]))),row(btn(`back:${id}:${n}`,'Retour au module'))]});}
else if(action==='back'){await reply(i,7,moduleView(d,+n));}
else if(action==='history'){const h=(d.history||[]).slice(-8).reverse();await ephemeral(i,'**Historique récent**\n'+(h.map(x=>`<t:${Math.floor(x.at/1000)}:f> • <@${x.actor}>\n${x.log.slice(0,150)}`).join('\n')||'Les anciennes observations restent dans le fil du dossier.'));}
else if(action==='obs')await modal(i,`note:${id}`,'Observation',[['text','Observation / profil / axes de progrès']]);
else if(action==='plan')await sessionModal(i,'tcreate:'+id);
else if(action==='status'){if(!lead){await ephemeral(i,'Réservé au Commandant ou Master Chief.');return true;}await ephemeral(i,'Décision du responsable :',[select(`decision:${id}`,['Autorisé aux épreuves','Formation à poursuivre','Opérateur Unité Zéro','Maintien en formation','Retour sur modules'].map(x=>({label:x,value:x})))]);}
else if(['rate','note','decision','schedule'].includes(action)){if(action==='decision'&&!lead){await ephemeral(i,'Accès refusé.');return true;}await reply(i,5,{flags:64});try{await lock(async()=>{const fresh=await st.get(key(id));let log;if(action==='rate'){const r=raw.split(':')[5];if(!['A','O','E','NE'].includes(r)||!modules[+n]?.[+j+1])throw Error('Évaluation invalide');const k=`${n}.${j}`;log=`${modules[+n][+j+1]} : ${fresh.ratings[k]||'NE'} → ${r}`;fresh.ratings[k]=r;}else if(action==='note'){log='Observation : '+vals(i).text;}else if(action==='decision'){fresh.status=i.data.values[0];log='Décision : '+fresh.status;}else{const v=vals(i),at=Date.parse(v.date);if(!Number.isFinite(at)||at<=Date.now()||!/(Z|[+-]\d\d:\d\d)$/.test(v.date))throw Error('Date future ISO avec fuseau requise');const s={id,name:clean(v.name),at};await st.put('u16session:'+i.id,s);log=`Formation ${s.name} — <t:${Math.floor(at/1000)}:F>`;await send(e,S,`${log} • <@${id}>`);}fresh.history=[...(fresh.history||[]),{at:Date.now(),actor,log}].slice(-100);await st.put(key(id),fresh);await send(e,fresh.thread,`**Historique U0** • <@${actor}>\n${log}`);await refresh(e,fresh);if(action==='decision')await send(e,V,`<@${id}> — ${log} • Responsable <@${actor}>`);});if(action==='rate'){const fresh=await st.get(key(id));await api(e,`/webhooks/${i.application_id}/${i.token}/messages/@original`,'PATCH',moduleView(fresh,+n));}else await editReply(e,i,'Enregistré.');}catch(err){await editReply(e,i,'Erreur : '+err.message);}}
else await ephemeral(i,'Action inconnue.');}catch(err){console.error('INTF U0',err.message);throw err;}return true;}

// V1.6.2 — sessions, sans événements Discord.
const sessionKey=id=>'u162session:'+id;
const mention=(ids)=>ids.map(id=>`<@${id}>`).join(' ');
async function notify(e,text,ids=null){return api(e,`/channels/${S}/messages`,'POST',{content:(ids===null?`<@&${U}>`:mention(ids))+' '+text,allowed_mentions:{parse:[],roles:ids===null?[U]:[],users:ids||[]}});}
function sessionModal(i,id,s={}){return reply(i,9,{custom_id:'u16:'+id,title:'Programme d’entraînement U0',components:[['name','Module / intitulé',s.name||'',100,1],['date','Date et heure (ISO avec +01:00)',s.at?new Date(s.at).toISOString():'',40,1],['duration','Durée en minutes',String(s.duration||90),4,1],['target','Tous ou IDs Discord séparés par espaces',s.targets?.join(' ')||'Tous',600,1],['text','Programme et objectifs',s.text||'',1000,2]].map(([custom_id,label,value,max_length,style])=>row({type:4,custom_id,label,value,style,max_length,required:true}))});}
function sessionBody(s){const end=s.at+s.duration*60000;const fields=['yes','no','maybe'].map((v,n)=>{const ids=Object.keys(s.votes||{}).filter(k=>s.votes[k]===v);return {name:['🟢 Disponibles','🔴 Absents','⚪ Incertains'][n]+' — '+ids.length,value:mention(ids).slice(0,1000)||'—',inline:true};});if(s.present)fields.push({name:'Présences validées',value:mention(s.present).slice(0,1000)||'Aucune'});return {embeds:[{title:'🎓 '+s.name,color:0x82985a,description:`**${s.cancelled?'ANNULÉE':s.present?'TERMINÉE':'ENTRAÎNEMENT U0'}**\n<t:${Math.floor(s.at/1000)}:F> — <t:${Math.floor(end/1000)}:t>\nInstructeur : <@${s.actor}>\nPersonnel : ${s.targets?mention(s.targets):`<@&${U}>`}\n\n**Programme**\n${s.text}`,image:{url:'attachment://training.png'},fields}],components:s.cancelled||s.present?[]:[row(btn('tvote:'+s.id+':yes','Disponible',3),btn('tvote:'+s.id+':no','Absent',4),btn('tvote:'+s.id+':maybe','Incertain'))],allowed_mentions:{parse:[]}};}
async function publishSession(e,s){const body=sessionBody(s);body.content=s.targets?mention(s.targets):`<@&${U}>`;body.allowed_mentions={parse:[],roles:s.targets?[]:[U],users:s.targets||[]};body.attachments=[{id:0,filename:'training.png'}];const form=new FormData();form.append('payload_json',JSON.stringify(body));form.append('files[0]',new Blob([trainingImage],{type:'image/png'}),'training.png');const r=await fetch(API+`/channels/${S}/messages`,{method:'POST',headers:{Authorization:`Bot ${e.DISCORD_TOKEN}`},body:form});if(!r.ok)throw Error('Publication Discord '+r.status+' '+(await r.text()).slice(0,200));return r.json();}
async function updateSession(e,s){await api(e,`/channels/${S}/messages/${s.message}`,'PATCH',sessionBody(s));}
async function trainingReminders(e,st){for(const [k,s] of await st.list({prefix:'u162session:'})){if(s.cancelled||s.present||Date.now()>=s.at)continue;for(const [flag,ms] of [['h24',86400000],['h30',1800000]]){if(s[flag]||Date.now()<s.at-ms)continue;try{const ids=flag==='h30'?[...new Set([s.actor,...Object.keys(s.votes||{}).filter(id=>s.votes[id]==='yes')])]:s.targets;await notify(e,`Rappel ${s.name} — <t:${Math.floor(s.at/1000)}:R>`,ids);s[flag]=true;await st.put(k,s);}catch(err){console.error('U0 rappel',err.message);}}}}
async function handleSession(e,st,i){const [,a,id,v]=i.data.custom_id.split(':');const roles=i.member?.roles||[],actor=i.member?.user?.id,isStaff=staff.some(r=>roles.includes(r));if(i.guild_id!==G||!actor||(!isStaff&&a!=='tvote')){await ephemeral(i,'Accès refusé.');return true;}try{
if(a==='tnew'){if(i.channel_id!==B)throw Error('Utilisez le bureau.');await sessionModal(i,'tcreate:all');return true;}
if(a==='tlist'){const ss=[...(await st.list({prefix:'u162session:'})).values()].sort((a,b)=>a.at-b.at).filter(s=>!s.cancelled&&!s.present);await ephemeral(i,ss.slice(0,15).map(s=>`• ${s.name} — <t:${Math.floor(s.at/1000)}:f> — https://discord.com/channels/${G}/${S}/${s.message}`).join('\n')||'Aucune formation prévue.');return true;}
if(a==='tcreate'||a==='tsave'){const f=vals(i);const at=Date.parse(f.date),duration=Number(f.duration);if(!Number.isFinite(at)||at<=Date.now()||!/(Z|[+-]\d\d:\d\d)$/.test(f.date)||!Number.isInteger(duration)||duration<15||duration>480)throw Error('Date future ISO avec fuseau et durée de 15 à 480 minutes requises.');let targets=f.target.trim().toLowerCase()==='tous'?null:[...new Set(f.target.trim().split(/[ ,]+/))];if(a==='tcreate'&&id!=='all'){const d=await st.get(key(id));if(!d||d.thread!==i.channel_id)throw Error('Dossier invalide.');targets=[id];}if(targets&&(!targets.length||targets.length>25||targets.some(x=>!/^\d{17,20}$/.test(x))))throw Error('IDs Discord invalides (25 maximum).');await reply(i,5,{flags:64});try{await lock(async()=>{if(targets)for(const t of targets){const m=await api(e,`/guilds/${G}/members/${t}`);if(!m.roles.includes(U))throw Error('Un candidat ne possède pas le rôle U0.');}let s=a==='tsave'?await st.get(sessionKey(id)):null;if(a==='tsave'&&(!s||s.cancelled||s.present))throw Error('Formation indisponible.');const oldTargets=s?.targets;s={...s,id:s?.id||i.id,actor:s?.actor||actor,name:clean(f.name),text:f.text.replace(/@/g,'＠'),at,duration,targets,votes:s?.votes||{},h24:at-Date.now()<86400000,h30:false};if(targets)s.votes=Object.fromEntries(Object.entries(s.votes).filter(([k])=>targets.includes(k)));if(a==='tsave'){await updateSession(e,s);await st.put(sessionKey(s.id),s);await notify(e,'Programme modifié : '+s.name,oldTargets===null||targets===null?null:[...new Set([...(oldTargets||[]),...targets])]);}else{const m=await publishSession(e,s);s.message=m.id;await st.put(sessionKey(s.id),s);}});await editReply(e,i,'Programme enregistré.');}catch(err){await editReply(e,i,err.message);}return true;}
const s=await st.get(sessionKey(id));if(!s||i.channel_id!==S||s.cancelled||s.present)throw Error('Formation indisponible.');if(a==='tedit'){await sessionModal(i,'tsave:'+id,s);return true;}if(a==='tcancel'){await ephemeral(i,'Confirmer l’annulation ?',[row(btn('tcancelok:'+id,'Confirmer',4))]);return true;}if(a==='tattendance'){if(Date.now()<s.at+s.duration*60000)throw Error('La formation n’est pas terminée.');await modal(i,'tpresent:'+id,'Présences réelles',[['text','IDs présents séparés par espaces',false]]);return true;}
if(a==='tvote'){if(!roles.includes(U)||s.targets&&!s.targets.includes(actor)||Date.now()>=s.at||!['yes','no','maybe'].includes(v))throw Error('Vote non autorisé ou clos.');}
await reply(i,5,{flags:64});try{let result='Enregistré.';await lock(async()=>{const f=await st.get(sessionKey(id));if(!f||f.cancelled||f.present)throw Error('Formation clôturée.');if(a==='tvote'){if(Date.now()>=f.at||f.targets&&!f.targets.includes(actor))throw Error('Vote clos.');f.votes[actor]=v;}else if(a==='tcancelok'){f.cancelled=true;}else if(a==='tpresent'){if(Date.now()<f.at+f.duration*60000)throw Error('Formation en cours.');const ids=[...new Set((vals(i).text||'').trim().split(/[ ,]+/).filter(Boolean))];if(ids.length>25||ids.some(x=>!/^\d{17,20}$/.test(x)||f.targets&&!f.targets.includes(x)))throw Error('IDs invalides.');for(const t of ids){const m=await api(e,`/guilds/${G}/members/${t}`);if(!m.roles.includes(U))throw Error('Membre sans rôle U0.');}f.present=ids;const links=[];for(const t of ids){const d=await st.get(key(t));if(!d)continue;const log='Présence validée : '+f.name;d.history=[...(d.history||[]),{at:Date.now(),actor,log}].slice(-100);await st.put(key(t),d);links.push(`<#${d.thread}>`);}result='Présences validées. Dossiers à évaluer : '+(links.join(' ')||'aucun dossier lié');}else throw Error('Action inconnue.');await st.put(sessionKey(id),f);await updateSession(e,f);if(a==='tcancelok')await notify(e,'Formation annulée : '+f.name,f.targets);});await editReply(e,i,result);}catch(err){await editReply(e,i,err.message);}return true;
}catch(err){await ephemeral(i,err.message);return true;}}

// V1.8 — read-only management API, independent role verification.
const historyNames=new Map();
async function resolveHistoryNames(e,people,member){
 const ids=[...new Set(people.flatMap(d=>d.history.map(h=>h.actor)).filter(id=>typeof id==='string'&&/^\d{17,20}$/.test(id)))];
 const now=Date.now();for(const [id,v] of historyNames)if(v.until<=now)historyNames.delete(id);
 if(member.user?.id)historyNames.set(member.user.id,{name:member.nick||member.user.global_name||member.user.username,until:now+300000});
 let budget=15;
 for(const id of ids){if(historyNames.has(id))continue;if(budget--<=0)break;
  try{const r=await fetch(API+`/guilds/${G}/members/${id}`,{headers:{Authorization:`Bot ${e.DISCORD_TOKEN}`},signal:AbortSignal.timeout(2000)});
   if(r.status===429)break;
   if(r.status===404){historyNames.set(id,{name:null,until:now+60000});continue;}
   if(!r.ok)continue;const m=await r.json();historyNames.set(id,{name:m.nick||m.user?.global_name||m.user?.username||null,until:now+300000});
  }catch{break;}
 }
 for(const d of people)d.history=d.history.map(h=>({...h,actorName:historyNames.get(h.actor)?.name||null}));
}
export async function managementSnapshot(e,st,userId){
 const m=await api(e,`/guilds/${G}/members/${userId}`);
 const roles=m.roles||[], level=leaders.some(r=>roles.includes(r))?'leader':staff.some(r=>roles.includes(r))?'staff':roles.includes(U)?'u0':null;
 if(!level)return {denied:true};
 const ds=level==='u0'?[await st.get(key(userId))].filter(Boolean):[...(await st.list({prefix:'u16:'})).values()];
 const people=ds.map(d=>({id:d.id,name:d.name,date:d.date,status:d.status,thread:d.thread,ratings:d.ratings||{},history:d.history||[],webBlocks:d.webBlocks||{},archived:!!d.archived,legacy:d.legacy||null,progress:progress(counts(d))}));
 await resolveHistoryNames(e,people,m);
 const sessions=level==='u0'?[]:[...(await st.list({prefix:'u162session:'})).values()].map(s=>({id:s.id,name:s.name,at:s.at,duration:s.duration,text:s.text,cancelled:!!s.cancelled,present:s.present||null,votes:s.votes||{},targets:s.targets||null,actor:s.actor}));
 return {level,modules,people,sessions};
}


const reportValue={A:100,O:75,E:50};
const reportColor={A:'#80D69B',O:'#78B9F0',E:'#E9AA65'};
const reportXml=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function report64(bytes){let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s);}
async function reportImage(d,n,grades,score){
 await ensureWasm();const W=1200,H=390+grades.length*65;const gold='#D6B66C';
 const t=(x,y,v,size=30,c='#F0F0F0')=>`<text x="${x}" y="${y}" font-family="Barlow Condensed" font-weight="700" font-size="${size}" fill="${c}">${reportXml(v)}</text>`;
 let svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}"><rect width="1200" height="${H}" fill="#101012"/><rect x="12" y="12" width="1176" height="${H-24}" rx="12" fill="none" stroke="${gold}" stroke-width="3"/><image x="36" y="30" width="120" height="120" xlink:href="data:image/png;base64,${report64(new Uint8Array(officialLogo))}"/>`;
 svg+=t(180,65,'INTERNATIONAL NATIONS TASK FORCE',38,gold)+t(180,105,'CENTRE D’INSTRUCTION • UNITÉ ZÉRO',30)+t(180,140,'RAPPORT D’ÉVALUATION MILITAIRE',28,gold)+t(40,195,`BLOC ${String(n+1).padStart(2,'0')} — ${modules[n][0].toUpperCase()}`,36)+t(40,235,Array.from(d.name).slice(0,55).join(''),32)+t(40,294,`${score} / 100`,56,gold)+t(380,290,score>=75?'BLOC ACQUIS':'À PERFECTIONNER',36,score>=75?reportColor.A:reportColor.E);
 svg+=`<rect x="40" y="310" width="1120" height="14" rx="7" fill="#363639"/><rect x="40" y="310" width="${1120*score/100}" height="14" rx="7" fill="${gold}"/>`+t(40,365,['A','O','E'].map(g=>`${g} : ${grades.filter(x=>x===g).length}`).join('     |     '),32,gold);
 grades.forEach((g,j)=>{const y=380+j*65;svg+=`<rect x="40" y="${y}" width="1120" height="55" rx="5" fill="#202024"/>`+t(56,y+35,`${String(j+1).padStart(2,'0')}  ${modules[n][j+1]}`,29)+t(850,y+35,`${g}  •  ${reportValue[g]}%`,30,reportColor[g])+`<rect x="1010" y="${y+19}" width="130" height="10" rx="5" fill="#414145"/><rect x="1010" y="${y+19}" width="${130*reportValue[g]/100}" height="10" rx="5" fill="${reportColor[g]}"/>`;});
 const r=new Resvg(svg+'</svg>',{font:{fontBuffers:[new Uint8Array(reportFont)],loadSystemFonts:false,defaultFontFamily:'Barlow Condensed'}});let img;try{img=r.render();return new Uint8Array(img.asPng());}finally{img?.free();r.free();}
}
function reportParts(d,n,grades,notes,observation,score,actor,at){const text=content=>({type:10,content}),sep=()=>({type:14,divider:true,spacing:1}),safe=x=>String(x||'').replace(/@/g,'＠');const status=score>=75?'BLOC ACQUIS':'À PERFECTIONNER';const parts=[text(`## RAPPORT D’ÉVALUATION MILITAIRE\n**Personnel :** <@${d.id}>\n**Bloc :** ${modules[n][0]}\n**Date :** <t:${Math.floor(at/1000)}:D>\n**Résultat : ${score}% — ${status}**`),sep(),text('### 01 — ÉVALUATION DES COMPÉTENCES')];grades.forEach((g,j)=>{parts.push(text(`**${String(j+1).padStart(2,'0')} — ${modules[n][j+1]}**\n${gradeIcon[g]} **${g} • ${reportValue[g]}%**\n${safe(notes[j])||'Aucune observation.'}`));});parts.push(sep(),text('### 02 — APPRÉCIATION DE L’INSTRUCTEUR\n'+(safe(observation)||'Aucune observation.')),sep(),text(`### 03 — RÉSULTAT\n**${status}**\n**Instructeur :** <@${actor}>\n-# INTF • Classification RP : RESTREINT`));return parts;}
async function sendReport(e,path,method,parts,png,id){const components=[...parts];if(png)components.splice(1,0,{type:12,items:[{media:{url:'attachment://evaluation.png'}}]});const body={flags:32768,components:[{type:17,accent_color:0xc6a04b,components}],allowed_mentions:{parse:[],users:method==='POST'&&id?[id]:[]},attachments:png?[{id:0,filename:'evaluation.png'}]:[]};if(method==='PATCH'){body.content=null;body.embeds=[];}if(!png)return api(e,path,method,body);for(let i=0;i<4;i++){const f=new FormData();f.append('payload_json',JSON.stringify(body));f.append('files[0]',new Blob([png],{type:'image/png'}),'evaluation.png');const r=await fetch(API+path,{method,headers:{Authorization:`Bot ${e.DISCORD_TOKEN}`},body:f});if(r.status===429){const j=await r.json();await new Promise(ok=>setTimeout(ok,Math.min(10000,(j.retry_after||1)*1000+100)));continue;}if(!r.ok)throw Error('Rapport Discord '+r.status+' '+(await r.text()).slice(0,250));return r.json();}throw Error('Rapport rate limit');}
function splitReport(parts){const groups=[];let group=[];for(const p of parts){if(group.length&&(group.reduce((a,x)=>a+(x.content||'').length,0)+(p.content||'').length>3400||group.length>=30)){groups.push(group);group=[];}group.push(p);}if(group.length)groups.push(group);return groups;}

// V1.9 — writes share the same lock and records as Discord.
export async function managementEvaluate(e,st,actor,input){
 const member=await api(e,`/guilds/${G}/members/${actor}`);
 if(!staff.some(r=>(member.roles||[]).includes(r)))return {error:'Accès refusé',status:403};
 return lock(async()=>{
 const {id,n,grades,notes,observation,close,base}=input||{};
 if(typeof id!=='string'||!/^\d{17,20}$/.test(id)||!Number.isInteger(n)||n<0||n>5)return {error:'Bloc invalide',status:400};
 const d=await st.get(key(id));if(!d||d.archived||d.status==='Opérateur Unité Zéro')return {error:'Dossier indisponible',status:409};
 const m=modules[n],len=m.length-1;
 if(!Array.isArray(grades)||grades.length!==len||grades.some(g=>!['A','O','E','NE'].includes(g))||!Array.isArray(notes)||notes.length!==len||notes.some(x=>typeof x!=='string'||x.length>300)||typeof observation!=='string'||observation.length>1000)return {error:'Évaluation invalide',status:400};
 const current=m.slice(1).map((_,j)=>rating(d,n,j));
 const previous=d.webBlocks?.[n]||{};
 if(JSON.stringify(base)!==JSON.stringify([current,previous.notes||Array(len).fill(''),previous.observation||'',previous.report||null]))return {error:'Dossier modifié ailleurs. Actualisez.',status:409};
 if(close&&grades.includes('NE'))return {error:'Toutes les compétences doivent être évaluées.',status:400};
 const score=Math.round(grades.filter(g=>g!=='NE').reduce((s,g)=>s+({A:100,O:75,E:50}[g]),0)/Math.max(1,grades.filter(g=>g!=='NE').length));
 const changed=JSON.stringify([grades,notes,observation])!==JSON.stringify([current,previous.notes||Array(len).fill(''),previous.observation||'']);
 if(close&&!changed&&previous.report&&!previous.pending)return {error:'Ce résultat a déjà été publié.',status:409};
 const channel=await api(e,`/channels/${d.thread}`);if(channel.parent_id!==F)return {error:'Post U0 invalide',status:409};
 d.ratings||={};grades.forEach((g,j)=>d.ratings[n+'.'+j]=g);d.webBlocks||={};
 const b={...previous,notes,observation,report:previous.report||null,pending:!!close,score};d.webBlocks[n]=b;
 const at=Date.now();d.history=[...(d.history||[]),{at,actor,log:`${m[0]} — ${close?'clôture demandée':'évaluation enregistrée'} : ${score}%`,grades,notes,observation}].slice(-100);
 await st.put(key(id),d);
 let warning='';
 if(close){try{
 const parts=reportParts(d,n,grades,notes,observation,score,actor,at);const groups=splitReport(parts);let png;try{png=await reportImage(d,n,grades,score);}catch(err){console.error('INTF rapport image',err.message);}
 b.reportIds=[];for(let j=0;j<groups.length;j++){const msg=await sendReport(e,`/channels/${d.thread}/messages`,'POST',groups[j],j===0?png:null,j===0?id:null);b.reportIds.push(msg.id);if(j===0)b.report=msg.id;await st.put(key(id),d);}b.published={grades,notes,observation,score,actor,at};
 b.pending=false;await st.put(key(id),d);
 }catch{warning+=' Publication incomplète : vérifiez Discord avant de réessayer.';}}
 return {ok:true,score,warning};
 });
}

// V1.10 — dossier creation and management via authenticated RPC.
export async function managementDossier(e,st,actor,input){
 const m=await api(e,`/guilds/${G}/members/${actor}`),roles=m.roles||[];
 if(!staff.some(r=>roles.includes(r)))return {error:'Accès refusé',status:403};
 const {action,id,name,thread,date,observation}=input||{};
 if(typeof id!=='string'||!/^\d{17,20}$/.test(id))return {error:'Identifiant Discord invalide',status:400};
 if(!['create','link','edit'].includes(action))return {error:'Action invalide',status:400};
 if(typeof name!=='string'||!clean(name).trim()||name.length>100||typeof observation!=='string'||observation.length>1000||!/^\d{4}-\d{2}-\d{2}$/.test(date||'')||!Number.isFinite(Date.parse(date)))return {error:'Informations invalides',status:400};
 if(action==='link'&&(typeof thread!=='string'||!/^\d{17,20}$/.test(thread)))return {error:'Identifiant du post invalide',status:400};
 return lock(async()=>{
 let d=await st.get(key(id));
 if(action==='edit'){if(!d||d.archived||d.status==='Opérateur Unité Zéro')return {error:'Dossier indisponible',status:409};}
 else {if(d)return {error:'Dossier déjà existant',status:409};d=await attach(e,st,id,action==='link'?thread:null,name);}
 d.name=clean(name);d.date=date;d.history=[...(d.history||[]),{at:Date.now(),actor,log:(action==='edit'?'Informations modifiées':'Dossier enregistré')+(observation?' — '+observation:'')}].slice(-100);
 await st.put(key(id),d);
 let warning='';try{if(action==='edit')await api(e,`/channels/${d.thread}`,'PATCH',{name:d.name});if(action==='create')await api(e,`/channels/${d.thread}/messages`,'POST',{content:`<@${id}> — Votre dossier de formation U0 est ouvert.`,allowed_mentions:{parse:[],users:[id]}});}catch(err){console.error('INTF dossier sync',err.message);warning='Dossier enregistré, actualisation Discord à vérifier.';}
 return {ok:true,id,thread:d.thread,warning};
 });
}


const normOld=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
async function scanOld(e,st,id,thread){
 if(!/^\d{17,20}$/.test(id||'')||!/^\d{17,20}$/.test(thread||''))throw Error('Identifiants invalides');
 if(await st.get(key(id)))throw Error('Dossier déjà existant');
 const ch=await api(e,`/channels/${thread}`);if(ch.parent_id!==F)throw Error('Post hors forum U0');
 for(const d of (await st.list({prefix:'u16:'})).values())if(d.thread===thread)throw Error('Post déjà lié');
 let messages=[],before='';for(let page=0;page<20;page++){const a=await api(e,`/channels/${thread}/messages?limit=100${before?'&before='+before:''}`);messages.push(...a);if(a.length<100)break;if(page===19)throw Error('Dossier trop volumineux : import interrompu');before=a.at(-1).id;}
 messages.reverse();const texts=messages.map(m=>[m.content,...(m.embeds||[]).flatMap(b=>[b.title,b.description,...(b.fields||[]).map(f=>f.name+'\n'+f.value)])].filter(Boolean).join('\n'));
 const all=texts.join('\n');if(!new RegExp('<@!?'+id+'>').test(all))throw Error('Identité du candidat non retrouvée');
 const ratings={},webBlocks={},warnings=[];let n=-1,obs=false,pending=-1;const sections={};
 const save=(j,g)=>{const k=n+'.'+j;if(ratings[k]&&ratings[k]!==g)warnings.push('Notes contradictoires : '+modules[n][j+1]);ratings[k]=g;obs=false;pending=-1;};
 for(const raw of all.split('\n')){const line=raw.replace(/^\s*>\s?/,'').trim(),plain=normOld(line);const heading=modules.findIndex(m=>plain===normOld(m[0])||plain===normOld(m[0]+' '+m[0]));
 if(heading>=0){n=heading;obs=false;pending=-1;continue;}if(n<0)continue;
 const grade=line.match(/`\s*(NE|A|O|E)\s*`\s*$/i);if(grade){const label=normOld(line.slice(0,grade.index));const j=modules[n].slice(1).findIndex(s=>normOld(s)===label);if(j>=0){save(j,grade[1].toUpperCase());continue;}if(!label&&pending>=0){save(pending,grade[1].toUpperCase());continue;}}
 if(n===6&&/^#{1,6}\s/.test(line)){pending=modules[n].slice(1).findIndex(s=>normOld(s)===plain);if(pending>=0){obs=false;continue;}}
 if(/^(?:observation|compterendu|avisinstructeur)/.test(plain)){obs=true;continue;}if(obs&&line&&!/^━+$/.test(line)){(sections[n]||=[]).push(line);}
 }
 for(const [k,v] of Object.entries(sections))webBlocks[k]={observation:v.join('\n').slice(0,12000),notes:[]};
 const dateMatch=all.match(/Entrée en formation[^\d]*(\d{2})\s*\/\s*(\d{2})\s*\/\s*(\d{4})/i);const date=dateMatch?`${dateMatch[3]}-${dateMatch[2]}-${dateMatch[1]}`:'';
 const indicatif=all.match(/Indicatif[^\w]*(\d+U0)/i)?.[1]?.toUpperCase()||'';
 const decisionLines=all.split('\n').map(l=>l.normalize('NFD').replace(/\p{M}/gu,'').replace(/[*_`>#]/g,'').trim().toUpperCase());
 const positive=decisionLines.some(l=>/^(?:DECISION\s*:\s*)?(?:PROGRAMME (?:U0|ZERO|UNITE ZERO) VALIDE(?: AVEC SUCCES)?|OPERATEUR UNITE ZERO\s*[—–-]\s*VALIDE)[.!\s]*$/.test(l));
 const negative=decisionLines.some(l=>/^(?:DECISION\s*:\s*)?PROGRAMME (?:U0|ZERO|UNITE ZERO) (?:NON VALIDE|REFUSE|INVALIDE)/.test(l));const validated=positive&&!negative;
 const attachments=messages.flatMap(m=>(m.attachments||[]).map(a=>({name:a.filename,message:m.id,url:`https://discord.com/channels/${G}/${thread}/${m.id}`})));
 if(!validated)warnings.push('Validation finale non reconnue');if(!date)warnings.push('Date non reconnue');if(Object.keys(ratings).length<68)warnings.push('Certaines notes sont absentes ou non reconnues');
 return {id,thread,name:clean(ch.name),indicatif,date,ratings,webBlocks,validated,warnings,attachments,source:all.slice(0,100000),messageCount:messages.length};
}

export async function managementAdmin(e,st,actor,input){
 const member=await api(e,`/guilds/${G}/members/${actor}`),roles=member.roles||[];if(!staff.some(r=>roles.includes(r)))return {error:'Accès refusé',status:403};
 return lock(async()=>{
  try{
    const {action,id}=input||{};

    console.log("INTF V1.12 DEBUG", {
      action: action,
      type: typeof action,
      importDetected: ["importScan", "importCommit"].includes(action)
    });

    const lead=leaders.some(r=>roles.includes(r));
 if(['importScan','importCommit'].includes(action)){if(!lead)return {error:'Réservé au commandement',status:403};const preview=await scanOld(e,st,id,input.thread);if(action==='importScan')return {ok:true,preview};const decision=input.decision|| (preview.validated?'Opérateur Unité Zéro':'');if(!['Opérateur Unité Zéro','Formation à poursuivre','Maintien en formation','Retour sur modules','Autorisé aux épreuves'].includes(decision))throw Error('Sélectionnez le statut historique');if(decision==='Opérateur Unité Zéro'&&!preview.validated&&input.manualValidation!==true)throw Error('Confirmation manuelle requise');const historicalScore=input.historicalScore==null||input.historicalScore===''?null:Number(input.historicalScore);if(historicalScore!==null&&(!Number.isFinite(historicalScore)||historicalScore<0||historicalScore>100))throw Error('Score historique invalide');preview.historicalScore=historicalScore;preview.manualValidation=decision==='Opérateur Unité Zéro'&&!preview.validated;preview.importDecision=decision;if(!/^\d{4}-\d{2}-\d{2}$/.test(input.date||preview.date)||!clean(input.name||preview.name))throw Error('Nom ou date invalide');const d={id,thread:preview.thread,name:clean(input.name||preview.name),date:input.date||preview.date,ratings:preview.ratings,webBlocks:preview.webBlocks,archived:true,status:decision,legacy:preview,history:[{at:Date.now(),actor,log:'Import historique Discord'}]};await st.put(key(id),d);await st.put('u111-layout:'+id,true);return {ok:true};}
 if(action==='import')throw Error('Utilisez le nouvel import avec aperçu');
 if(action==='refreshReport'){
 const n=input.n;if(!/^\d{17,20}$/.test(id||'')||!Number.isInteger(n)||n<0||n>5)throw Error('Bloc invalide');
 const d=await st.get(key(id)),b=d?.webBlocks?.[n];if(!b?.report||b.pending)throw Error('Rapport publié introuvable ou incomplet');
 const ch=await api(e,`/channels/${d.thread}`);if(ch.parent_id!==F||ch.thread_metadata?.archived||ch.archived)throw Error('Post invalide ou archivé');
 const path=`/channels/${d.thread}/messages/${b.report}`,msg=await api(e,path);
 const self=await api(e,'/users/@me');if(msg.author?.id!==self.id)throw Error('Rapport non publié par le bot');
 const published=b.published;const history=(d.history||[]).filter(h=>h.log?.startsWith(modules[n][0]+' — clôture demandée')&&h.at<=Date.parse(msg.timestamp)+5000).at(-1);
 const source=published||history;if(!source||!Array.isArray(source.grades)||source.grades.length!==modules[n].length-1||source.grades.some(g=>!reportValue[g])||!Array.isArray(source.notes)||source.notes.length!==source.grades.length||!/^\d{17,20}$/.test(source.actor||''))throw Error('Historique de publication incomplet : aucune modification');
 const score=Math.round(source.grades.reduce((a,g)=>a+reportValue[g],0)/source.grades.length);const parts=reportParts(d,n,source.grades,source.notes,source.observation,score,source.actor,Date.parse(msg.timestamp));const groups=splitReport(parts);
 if(groups.length>1)throw Error('Rapport long : actualisation automatique non disponible sans modifier les messages de suite.');
 let png;try{png=await reportImage(d,n,source.grades,score);}catch(err){console.error('INTF rapport image',err.message);}
 await sendReport(e,path,'PATCH',groups[0],png,id);return {ok:true,warning:'Rapport actualisé sans notification. Les anciens messages complémentaires sont conservés.'};
 }
 if(['archive','restore','decision','import'].includes(action)){
 if(!lead)throw Error('Réservé au commandement');if(!/^\d{17,20}$/.test(id||''))throw Error('Identifiant invalide');let d=await st.get(key(id));
 if(action==='import'){if(d)throw Error('Dossier déjà existant');const ch=await api(e,`/channels/${input.thread}`);if(ch.parent_id!==F)throw Error('Post invalide');for(const x of (await st.list({prefix:'u16:'})).values())if(x.thread===ch.id)throw Error('Post déjà lié');const name=clean(input.name);if(!name)throw Error('Nom requis');d={id,name,thread:ch.id,date:input.date||new Date().toISOString().slice(0,10),ratings:{},status:'Opérateur Unité Zéro',archived:true};await api(e,`/channels/${ch.id}`,'PATCH',{archived:false,locked:false});}
 if(!d)throw Error('Dossier introuvable');if(action==='decision'){if(d.archived||!['Autorisé aux épreuves','Formation à poursuivre','Opérateur Unité Zéro','Maintien en formation','Retour sur modules'].includes(input.decision))throw Error('Décision invalide');d.status=input.decision;}else d.archived=action!=='restore';
 d.history=[...(d.history||[]),{at:Date.now(),actor,log:action==='decision'?'Décision : '+d.status:action}].slice(-100);await st.put(key(id),d);let warning='';try{await api(e,`/channels/${d.thread}`,'PATCH',{archived:false,locked:false});if(d.archived)await api(e,`/channels/${d.thread}`,'PATCH',{archived:true,locked:true});if(action==='decision')await send(e,V,`<@${id}> — ${d.status} • Responsable <@${actor}>`);}catch(err){warning='Enregistré ; synchronisation Discord à vérifier.';}return {ok:true,warning};}
 if(!['sessionCreate','sessionEdit','sessionCancel','sessionAttendance'].includes(action))return {error:'Action administrative inconnue (V1.11.2)',status:400};
 let s=action==='sessionCreate'?null:await st.get(sessionKey(id));if(action!=='sessionCreate'&&(!s||s.cancelled||s.present))throw Error('Formation indisponible');
 if(['sessionCreate','sessionEdit'].includes(action)){const at=Date.parse(input.date),duration=Number(input.duration),name=clean(input.name),text=String(input.text||'').replace(/@/g,'＠');if(!name||!text||text.length>1000||!Number.isFinite(at)||at<=Date.now()||!Number.isInteger(duration)||duration<15||duration>480)throw Error('Programme invalide');const targets=input.targets===null?null:input.targets;if(targets!==null&&(!Array.isArray(targets)||!targets.length||targets.length>25||targets.some(x=>!/^\d{17,20}$/.test(x))))throw Error('Participants invalides');for(const x of targets||[]){const m=await api(e,`/guilds/${G}/members/${x}`);if(!m.roles.includes(U))throw Error('Participant sans rôle U0');}const old=s?.targets;s={...s,id:s?.id||crypto.randomUUID(),actor:s?.actor||actor,name,text,at,duration,targets,votes:s?.votes||{},h24:at-Date.now()<86400000,h30:false};if(targets)s.votes=Object.fromEntries(Object.entries(s.votes).filter(([x])=>targets.includes(x)));if(action==='sessionCreate'){const msg=await publishSession(e,s);s.message=msg.id;}else await updateSession(e,s);await st.put(sessionKey(s.id),s);if(action==='sessionEdit')await notify(e,'Programme modifié : '+name,old===null||targets===null?null:[...new Set([...(old||[]),...targets])]);}
 else if(action==='sessionCancel'){s.cancelled=true;await st.put(sessionKey(id),s);await updateSession(e,s);await notify(e,'Formation annulée : '+s.name,s.targets);}
 else if(action==='sessionAttendance'){if(Date.now()<s.at+s.duration*60000)throw Error('Formation non terminée');const ids=input.present;if(!Array.isArray(ids)||ids.length>25||ids.some(x=>!/^\d{17,20}$/.test(x)||s.targets&&!s.targets.includes(x)))throw Error('Présences invalides');for(const x of ids){const m=await api(e,`/guilds/${G}/members/${x}`);if(!m.roles.includes(U))throw Error('Participant sans rôle U0');}s.present=[...new Set(ids)];await st.put(sessionKey(id),s);for(const x of s.present){const d=await st.get(key(x));if(d){d.history=[...(d.history||[]),{at:Date.now(),actor,log:'Présence validée : '+s.name}].slice(-100);await st.put(key(x),d);}}await updateSession(e,s);}else throw Error('Action inconnue');return {ok:true};
 }catch(err){return {error:err.message,status:400};}});
}
