import { presenceTick } from "./presence.js";
import { mediaFilterEvent, mediaFilterCleanup } from "./media-filter.js";
import { distinctionsTick } from "./distinctions.js";
import { securityCenter, securityEvent, securityInteraction, registerSecurityTest } from "./security.js";
import { registerBirthdays, handleBirthday, birthdayTick, birthdayPortal } from "./birthday.js";
import { mediaTick, tiktokAuth } from "./media.js";
import { ticketsTick, handleTickets } from "./tickets.js";
import { trainingTick, handleTraining, managementSnapshot, managementEvaluate, managementDossier, managementAdmin } from "./training.js";
import { operationsTick, statisticsTick, handleVote, invalidateRoster, operationsRead } from "./operations.js";
import { DurableObject, WorkerEntrypoint } from "cloudflare:workers";
import { Resvg } from "@resvg/resvg-wasm";
import { ensureWasm } from "./render-init.js";


import welcomeBackground from "../welcome.png";
import leaveBackground from "../leave.png";
import welcomeFont from "../BarlowCondensed-Bold.ttf";

const GUILD_ID = "1338461153847672856";
const WELCOME_CHANNEL = "1545353296355659807";
const LEAVE_CHANNEL = "1545353206501212291";
const AUTO_ROLE = "1338530901566427217";
const API = "https://discord.com/api/v10";



function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";

  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(
      ...bytes.subarray(i, i + 8192)
    );
  }

  return btoa(binary);
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function getAvatarUrl(member) {
  const user = member.user;

  if (member.avatar) {
    return (
      `https://cdn.discordapp.com/guilds/${GUILD_ID}` +
      `/users/${user.id}/avatars/${member.avatar}.png?size=256`
    );
  }

  if (user.avatar) {
    return (
      `https://cdn.discordapp.com/avatars/` +
      `${user.id}/${user.avatar}.png?size=256`
    );
  }

  const index =
    user.discriminator && user.discriminator !== "0"
      ? Number(user.discriminator) % 5
      : Number((BigInt(user.id) >> 22n) % 6n);

  return `https://cdn.discordapp.com/embed/avatars/${index}.png`;
}

// GENERATION DES IMAGES

async function generateMemberImage(member, type = "welcome") {
  await ensureWasm();

  const user = member.user;

  const username = Array.from(
    member.nick ||
    user.global_name ||
    user.username
  ).slice(0, 32).join("");

  const isLeave = type === "leave";

  const avatarResponse = await fetch(
    getAvatarUrl(member)
  );

  if (!avatarResponse.ok) {
    throw new Error("Avatar Discord indisponible");
  }

  const avatarBuffer =
    await avatarResponse.arrayBuffer();

  const background = toBase64(
    isLeave ? leaveBackground : welcomeBackground
  );

  const avatar = toBase64(avatarBuffer);

  // Coordonnees propres a chaque banniere

  const layout = isLeave
    ? {
        width: 2016,
        height: 766,
        cx: 620,
        cy: 487,
        radius: 92,
        textX: 1110,
        textY: 462,
        maxFont: 58,
        textWidth: 580
      }
    : {
        width: 2080,
        height: 734,
        cx: 706,
        cy: 503,
        radius: 73,
        textX: 1160,
        textY: 493,
        maxFont: 64,
        textWidth: 610
      };

  const fontSize = Math.min(
    layout.maxFont,
    (layout.textWidth * 1.65) /
      Math.max(Array.from(username).length, 1)
  );

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg"
         xmlns:xlink="http://www.w3.org/1999/xlink"
         width="${layout.width}"
         height="${layout.height}"
         viewBox="0 0 ${layout.width} ${layout.height}">

      <defs>
        <clipPath id="avatarClip">
          <circle
            cx="${layout.cx}"
            cy="${layout.cy}"
            r="${layout.radius}"
          />
        </clipPath>

        <linearGradient id="gold"
                        x1="0" y1="0"
                        x2="0" y2="1">
          <stop offset="0%" stop-color="#FFF1C2"/>
          <stop offset="50%" stop-color="#E9C36B"/>
          <stop offset="100%" stop-color="#B88632"/>
        </linearGradient>
      </defs>

      <image
        x="0" y="0"
        width="${layout.width}"
        height="${layout.height}"
        preserveAspectRatio="none"
        xlink:href="data:image/png;base64,${background}"
      />

      ${isLeave ? "" : `
        <rect
          x="855"
          y="443"
          width="610"
          height="69"
          rx="5"
          fill="#090909"
        />
      `}

      <image
        x="${layout.cx - layout.radius}"
        y="${layout.cy - layout.radius}"
        width="${layout.radius * 2}"
        height="${layout.radius * 2}"
        preserveAspectRatio="xMidYMid slice"
        clip-path="url(#avatarClip)"
        xlink:href="data:image/png;base64,${avatar}"
      />

      <circle
        cx="${layout.cx}"
        cy="${layout.cy}"
        r="${layout.radius + 3}"
        fill="none"
        stroke="#E8B94F"
        stroke-width="5"
      />

      <text
        x="${layout.textX}"
        y="${layout.textY}"
        text-anchor="middle"
        font-family="Barlow Condensed"
        font-weight="700"
        font-size="${fontSize}"
        fill="url(#gold)"
      >${escapeXml(username)}</text>

    </svg>
  `;

  const renderer = new Resvg(svg, {
    font: {
      fontBuffers: [
        new Uint8Array(welcomeFont)
      ],
      loadSystemFonts: false,
      defaultFontFamily: "Barlow Condensed"
    },
    fitTo: {
      mode: "width",
      value: 1040
    }
  });

  let rendered;

  try {
    rendered = renderer.render();
    return new Uint8Array(rendered.asPng());
  } finally {
    rendered?.free();
    renderer.free();
  }
}

// BOT DISCORD

export class DiscordBot extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);

    this.ctx = ctx;
    this.env = env;
    this.ws = null;
    this.connecting = false;
    this.heartbeat = null;
    this.sequence = null;
    this.sessionId = null;
    this.resumeUrl = null;
    this.ack = true;
    this.ready = false;
    this.retryAt = 0;
  }

  async tiktokAuth(request){return tiktokAuth(request,this.env,this.ctx.storage);}
  async securityCenter(actor,input){return securityCenter(this.env,this.ctx.storage,actor,input);}
  async operationsRead(day){return operationsRead(this.env,this.ctx.storage,day);}
  async statisticsTick(){
    if(this.statisticsRunning)return;
    this.statisticsRunning=true;
    try{await statisticsTick(this.env,this.ctx.storage);}catch(e){console.error("INTF statistiques votes",e.message);}
    finally{this.statisticsRunning=false;}
  }
  async presenceTick(){
    if(this.presenceRunning)return;
    this.presenceRunning=true;
    try{const result=await presenceTick(this.env,this.ctx.storage);return result;}
    catch(e){console.error("INTF présence : échec du pointage",e.message);}
    finally{this.presenceRunning=false;}
  }
  async refreshReport(userId,input) { console.log("INTF V1.11.2 refreshReport DO"); return managementAdmin(this.env,this.ctx.storage,userId,{action:"refreshReport",id:input.id,n:input.n}); }
  async managementAdmin(userId,input) { return managementAdmin(this.env,this.ctx.storage,userId,input); }
  async managementDossier(userId,input) { return managementDossier(this.env,this.ctx.storage,userId,input); }
  async managementEvaluate(userId,input) { return managementEvaluate(this.env,this.ctx.storage,userId,input); }
  async managementSnapshot(userId) {
    return managementSnapshot(this.env, this.ctx.storage, userId);
  }

  async academyOfficeTick() {
    if (this.academyOfficeRunning) return;
    this.academyOfficeRunning = true;
    try {
      const key = "academy:office:v233";
      const saved = await this.ctx.storage.get(key);
      if (saved?.linksVersion === 2 && Date.now() - saved.checked < 3600000) return;
      const path = "/channels/1342433102475300887/messages";
      const call = async (path, method = "GET", body) => {
        const r = await fetch(API + path, {method, headers:{Authorization:`Bot ${this.env.DISCORD_TOKEN}`,"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});
        if (r.status === 404 && method === "GET") return null;
        if (!r.ok) throw Error(`Academy Discord HTTP ${r.status}`);
        return r.status === 204 ? true : r.json();
      };
      const marker = "INTF ACADEMY • Direction de la formation";
      const payload = {allowed_mentions:{parse:[]},embeds:[{title:"🎖️ INTF ACADEMY — BUREAU DES INSTRUCTEURS",color:0xC6A04B,description:"Bienvenue sur le portail officiel de formation de l’INTF.\n\nInstructeurs titulaires, suppléants et commandement : connectez-vous via INTF COMMAND avec votre compte Discord pour consulter vos écoles et programmes. Vos accès dépendent de vos rôles.\n\nLes sessions, évaluations et rapports seront disponibles progressivement.",footer:{text:marker}}],components:[{type:1,components:[{type:2,style:5,label:"🎓 Accéder à INTF Academy",url:"https://academy.intf-rp-officiel.com/"},{type:2,style:5,label:"INTF COMMAND",url:"https://command.intf-rp-officiel.com/"}]}]};
      const self = await call("/users/@me");
      if (!self?.id) throw Error("Academy bot identity unavailable");
      const own = m => m?.author?.id === self.id && m.embeds?.some(e=>e.footer?.text===marker);
      let message = saved?.id ? await call(path+"/"+saved.id) : null;
      if (!own(message)) {
        const rows = await call(path+"?limit=100");
        if (!Array.isArray(rows)) throw Error("Academy channel unavailable");
        message = rows.find(own);
      }
      if (!message) message = await call(path,"POST",{...payload,nonce:"academy-office-v233",enforce_nonce:true});
      else if (!saved || saved.id !== message.id || saved.linksVersion !== 2) message = await call(path+"/"+message.id,"PATCH",payload);
      await this.ctx.storage.put(key,{id:message.id,checked:0,linksVersion:2});
      if (!message.pinned) await call("/channels/1342433102475300887/pins/"+message.id,"PUT");
      await this.ctx.storage.put(key,{id:message.id,checked:Date.now(),linksVersion:2});
    } catch (e) { console.error("INTF Academy office",e.message); }
    finally { this.academyOfficeRunning = false; }
  }

  async academyRequestsTick() {
    if (this.academyRequestsRunning) return;
    this.academyRequestsRunning = true;
    try {
      const key = "academy:requests:v1";
      const saved = await this.ctx.storage.get(key);
      if (saved?.linksVersion === 2 && Date.now() - saved.checked < 3600000) return;
      const path = "/channels/1580614880652689459/messages";
      const call = async (path, method = "GET", body) => {
        const r = await fetch(API + path, {method, headers:{Authorization:`Bot ${this.env.DISCORD_TOKEN}`,"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});
        if (r.status === 404 && method === "GET") return null;
        if (!r.ok) throw Error(`Academy Discord HTTP ${r.status}`);
        return r.status === 204 ? true : r.json();
      };
      const marker = "INTF ACADEMY • Demandes de formation";
      const payload = {allowed_mentions:{parse:[]},embeds:[{title:"🎓 INTF ACADEMY — DEMANDES DE FORMATION",color:0xC6A04B,description:"Demandez une formation non encore validée. Connectez-vous via INTF COMMAND, puis ouvrez Academy, rubrique Demandes de formation. Les instructeurs seront avertis dans le salon de leur école.",footer:{text:marker}}],components:[{type:1,components:[{type:2,style:5,label:"Demander une formation",url:"https://academy.intf-rp-officiel.com/?page=requests"},{type:2,style:5,label:"INTF COMMAND",url:"https://command.intf-rp-officiel.com/"}]}]};
      const self = await call("/users/@me");
      if (!self?.id) throw Error("Academy bot identity unavailable");
      const own = m => m?.author?.id === self.id && m.embeds?.some(e=>e.footer?.text===marker);
      let message = saved?.id ? await call(path+"/"+saved.id) : null;
      if (!own(message)) {
        const rows = await call(path+"?limit=100");
        if (!Array.isArray(rows)) throw Error("Academy channel unavailable");
        message = rows.find(own);
      }
      if (!message) message = await call(path,"POST",{...payload,nonce:"academy-requests-v1",enforce_nonce:true});
      else if (!saved || saved.id !== message.id || saved.linksVersion !== 2) message = await call(path+"/"+message.id,"PATCH",payload);
      await this.ctx.storage.put(key,{id:message.id,checked:0,linksVersion:2});
      if (!message.pinned) await call("/channels/1580614880652689459/pins/"+message.id,"PUT");
      await this.ctx.storage.put(key,{id:message.id,checked:Date.now(),linksVersion:2});
    } catch (e) { console.error("INTF Academy office",e.message); }
    finally { this.academyRequestsRunning = false; }
  }

  async reportsPortalTick() {
    if (this.reportsPortalRunning) return;
    this.reportsPortalRunning = true;
    try {
      const channel = "1580957220512993422";
      const key = "reports:portal:v1";
      const marker = "INTF — Direction des opérations";
      const path = `/channels/${channel}/messages`;
      const call = async (route, method = "GET", body) => {
        const r = await fetch(API + route, {method, headers:{Authorization:`Bot ${this.env.DISCORD_TOKEN}`,"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});
        if (r.status === 404 && method === "GET") return null;
        if (!r.ok) throw Error(`Rapports Discord HTTP ${r.status} (${method})`);
        return r.status === 204 ? true : r.json();
      };
      const self = await call("/users/@me");
      if (self?.id !== "1579779010953486339") throw Error("Identité du bot inattendue");
      const info = await call(`/channels/${channel}`);
      if (info?.guild_id !== GUILD_ID || ![0,5].includes(info.type)) throw Error("Salon rapports invalide");
      const payload = {allowed_mentions:{parse:[]},embeds:[{title:"📋 PORTAIL DES RAPPORTS DE MISSION",color:0xD5B36C,description:"**INTERNATIONAL NATIONS TASK FORCE**\n\n**Rapport obligatoire après chaque opération.**\n\nIl appartient au plus haut gradé présent de rédiger le rapport de mission.\n\nMerci de renseigner sérieusement et intégralement les six questions du formulaire afin d’assurer le suivi des opérations.\n\n**🌐 Publication automatique**\nChaque rapport sera publié sur le site officiel INTF ainsi que dans le salon Discord dédié aux rapports de mission.",footer:{text:marker}}],components:[{type:1,components:[{type:2,style:5,label:"📝 Rédiger un rapport de mission",url:"https://command.intf-rp-officiel.com/module/rapports"},{type:2,style:5,label:"INTF COMMAND",url:"https://command.intf-rp-officiel.com/"}]}]};
      const own = m => m?.author?.id === self.id && m.embeds?.some(e=>e.footer?.text===marker && e.title===payload.embeds[0].title);
      const saved = await this.ctx.storage.get(key);
      let message = saved?.id ? await call(path+"/"+saved.id) : null;
      if (!own(message)) {
        message = null;
        let before = "";
        while (true) {
          const rows = await call(path+"?limit=100"+(before?"&before="+before:""));
          if (!Array.isArray(rows)) throw Error("Historique du salon indisponible");
          message = rows.find(own);
          if (message || rows.length < 100) break;
          before = rows[rows.length-1].id;
        }
      }
      if (!message) message = await call(path,"POST",{...payload,nonce:"intf-reports-portal-v1",enforce_nonce:true});
      else if (!saved || saved.id !== message.id || saved.linksVersion !== 2) message = await call(path+"/"+message.id,"PATCH",payload);
      if (!message?.id) throw Error("Message portail absent");
      await this.ctx.storage.put(key,{id:message.id,linksVersion:2});
      if (!message.pinned) await call(`/channels/${channel}/pins/${message.id}`,"PUT");
    } catch (e) { console.error("INTF Rapports portail",e.message); }
    finally { this.reportsPortalRunning = false; }
  }

  async academyCqbSync(data) {
    const previous=await this.ctx.storage.get('cqb:data:v1');
    let record=await this.ctx.storage.get('cqb:record:v2');
    if(previous&&data.action==='time'){
      const best=(rows,course,mode)=>rows.filter(t=>t.course===course&&t.mode===mode).sort((a,b)=>a.ms-b.ms)[0];
      for(const c of data.courses)for(const mode of ['solo','team']){
        const old=best(previous.times,c.id,mode),next=best(data.times,c.id,mode);
        if(old&&next&&next.ms<old.ms)record={id:crypto.randomUUID(),course:c.id,name:c.name,mode,holder:next.name,ms:next.ms};
      }
    }
    await this.ctx.storage.put({'cqb:data:v1':data,'cqb:record:v2':record||null});
    await this.cqbTick(true);
    return {ok:true};
  }
  async cqbCall(path,method='GET',body,png){
    const headers={Authorization:'Bot '+this.env.DISCORD_TOKEN};
    let requestBody=body===undefined?undefined:JSON.stringify(body);
    if(png){const form=new FormData();form.append('payload_json',JSON.stringify({...body,attachments:[{id:0,filename:'podium.png'}]}));form.append('files[0]',new Blob([png],{type:'image/png'}),'podium.png');requestBody=form;}else headers['Content-Type']='application/json';
    const r=await fetch(API+path,{method,headers,body:requestBody});
    if(r.status===404&&['GET','DELETE'].includes(method))return null;
    if(!r.ok)throw Error('CQB Discord HTTP '+r.status+' '+method);
    return r.status===204?true:r.json();
  }
  async cqbImage(data,view){
    await ensureWasm();
    const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
    const chrono=ms=>String(Math.floor(ms/60000)).padStart(2,'0')+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0');
    const gm=data.courses.filter(c=>c.id!=='K02-1'),course=gm.find(c=>c.id===view.course)||gm[0];
    const text=(x,y,v,size=26,color='#F0F1F2',anchor='middle')=>`<text x="${x}" y="${y}" font-family="Barlow Condensed" font-size="${size}" fill="${color}" text-anchor="${anchor}">${esc(v)}</text>`;
    const section=(y,title,id,mode)=>{const seen=new Set();const rows=data.times.filter(t=>t.course===id&&t.mode===mode).sort((a,b)=>a.ms-b.ms).filter(t=>{const k=t.people.slice().sort().join(',');if(seen.has(k))return false;seen.add(k);return true;});return text(40,y,title,32,'#D5B36C','start')+text(1160,y,mode==='team'?'ÉQUIPE':'SOLO',26,'#BFC5CE','end')+[2,1,3].map((n,i)=>{const x=40+i*380,w=360,top=y+(n===1?25:48),h=n===1?190:167,c=['#D5B36C','#BFC5CE','#B98760'][n-1],r=rows[n-1],name=r?String(r.name).slice(0,65):'À pourvoir';return `<rect x="${x}" y="${top}" width="${w}" height="${h}" rx="14" fill="#22262A" stroke="${c}" stroke-width="2"/>`+text(x+w/2,top+54,'#'+n,48,c)+text(x+w/2,top+100,name,Math.min(27,620/Math.max(1,name.length)))+text(x+w/2,top+140,r?chrono(r.ms):'—',30,'#D5B36C');}).join('');};
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="640" viewBox="0 0 1200 640"><rect width="1200" height="640" rx="18" fill="#141719"/>${text(600,48,'INTF ACADEMY  |  CQB LEADERBOARD',36,'#D5B36C')}${section(104,'01  /  CQB OFFICIEL — K02-1','K02-1',view.official)}<path d="M40 340 H1160" stroke="#42464B"/>${section(385,'02  /  '+(course?String(course.name).slice(0,55):'PARCOURS GM'),course?.id,view.gm)}${text(600,625,'INTERNATIONAL NATIONS TASK FORCE',20,'#A9ADB3')}</svg>`;
    const renderer=new Resvg(svg,{font:{fontBuffers:[new Uint8Array(welcomeFont)],loadSystemFonts:false,defaultFontFamily:'Barlow Condensed'}});let rendered;try{rendered=renderer.render();return new Uint8Array(rendered.asPng());}finally{rendered?.free();renderer.free();}
  }
  cqbPayload(data,view,record){
    const gm=data.courses.filter(c=>c.id!=='K02-1');
    const course=gm.find(c=>c.id===view.course)||gm[0];
    const clean=s=>String(s||'').replace(/[\r\n]/g,' ').replace(/([\\`*_~|<>])/g,'\\$1').slice(0,55);
    const chrono=ms=>String(Math.floor(ms/60000)).padStart(2,'0')+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0');
    const rank=(id,mode)=>{const seen=new Set();const rows=data.times.filter(t=>t.course===id&&t.mode===mode).sort((a,b)=>a.ms-b.ms).filter(t=>{const key=t.people.slice().sort().join(',');if(seen.has(key))return false;seen.add(key);return true;}).slice(0,10);return rows.length?rows.map((t,i)=>(['🥇','🥈','🥉'][i]||'`'+String(i+1).padStart(2,'0')+'`')+' **'+clean(t.name)+'**  ·  `'+chrono(t.ms)+'`').join('\n'):'*Aucun chrono enregistré.*\n🥇 — À pourvoir\n🥈 — À pourvoir\n🥉 — À pourvoir';};
    const mode=m=>m==='team'?'ÉQUIPE':'SOLO';
    const button=(id,label,active)=>({type:2,style:active?1:2,custom_id:'cqb:'+id,label});
    const fields=[{name:'━━━━━━━━━━━━━━━━━━━━',value:'🎖️ **01 | CQB OFFICIEL — K02-1**\n`MODE '+mode(view.official)+'`\n\n'+rank('K02-1',view.official).slice(0,850)},{name:'━━━━━━━━━━━━━━━━━━━━',value:'🎯 **02 | CQB — PARCOURS GM**\n`MODE '+mode(view.gm)+'`\n'+(course?'**'+clean(course.name)+'**\n\n'+rank(course.id,view.gm).slice(0,780):'\n*Aucun parcours GM créé.*')}];
    const components=[{type:1,components:[button('official:solo','Officiel • Solo',view.official==='solo'),button('official:team','Officiel • Équipe',view.official==='team')]},{type:1,components:[button('gm:solo','GM • Solo',view.gm==='solo'),button('gm:team','GM • Équipe',view.gm==='team')]}];
    if(gm.length){const page=Math.max(0,Math.min(view.page||0,Math.ceil(gm.length/25)-1));components.push({type:1,components:[{type:3,custom_id:'cqb:course',placeholder:'Choisir un parcours GM',options:gm.slice(page*25,page*25+25).map(c=>({label:c.name.slice(0,100),value:c.id,default:c.id===course?.id}))}]});if(gm.length>25)components.push({type:1,components:[{...button('prev','◀ Parcours',false),disabled:page===0},{...button('next','Parcours ▶',false),disabled:(page+1)*25>=gm.length}]});}
    components.push({type:1,components:[{type:2,style:5,label:'Accéder à INTF Academy',url:'https://academy.intf-rp-officiel.com/?page=cqb'},{type:2,style:5,label:"INTF COMMAND",url:"https://command.intf-rp-officiel.com/"}]});
    return {allowed_mentions:{parse:[]},embeds:[{author:{name:'INTF ACADEMY  •  PERFORMANCE CENTER'},title:'🏆  CQB | TABLEAU DES RECORDS',color:0xC6A04B,thumbnail:{url:'https://www.intf-rp-officiel.com/assets/logo-intf.png'},description:'**INTERNATIONAL NATIONS TASK FORCE**\n`CLASSEMENT OFFICIEL • TOP 10`'+(record?'\n\n🔥 **RECORD BATTU — '+clean(record.name)+' / '+mode(record.mode)+'**\n🥇 '+clean(record.holder)+'  ·  `'+chrono(record.ms)+'`':''),fields,footer:{text:'INTF Academy • Classements CQB'}}],components};
  }
  async cqbTick(force=false){
    if(this.cqbRunning){this.cqbPending=true;return;}
    this.cqbRunning=true;
    try{do{this.cqbPending=false;
      const data=await this.ctx.storage.get('cqb:data:v1');if(!data)return;
      const view=await this.ctx.storage.get('cqb:view:v1')||{official:'solo',gm:'solo',page:0};
      const path='/channels/1580963685814239405/messages';
      const saved=await this.ctx.storage.get('cqb:message:v1');
      const record=await this.ctx.storage.get('cqb:record:v2');
      const announced=await this.ctx.storage.get('cqb:announced:v2');
      const fresh=record&&record.id!==announced;
      if(fresh){if(record.course==='K02-1')view.official=record.mode;else{view.gm=record.mode;view.course=record.course;view.page=Math.floor(data.courses.filter(c=>c.id!=='K02-1').findIndex(c=>c.id===record.course)/25);}await this.ctx.storage.put('cqb:view:v1',view);}
      const payload=this.cqbPayload(data,view,record);
      payload.embeds[0].image={url:'attachment://podium.png'};
      const png=await this.cqbImage(data,view);
      if(record)payload.content='<@&1338770019798089749>';else payload.content='';
      let msg=saved?await this.cqbCall(path+'/'+saved.id):null;
      if(!msg){const self=await this.cqbCall('/users/@me');const rows=await this.cqbCall(path+'?limit=100');if(!Array.isArray(rows))throw Error('Salon CQB indisponible');msg=rows.find(m=>m.author?.id===self.id&&m.embeds?.some(e=>e.footer?.text==='INTF Academy • Classements CQB'));}
      if(fresh){
        const nonce=record.id.replace(/-/g,'').slice(0,25);
        const old=msg;
        msg=await this.cqbCall(path,'POST',{...payload,allowed_mentions:{parse:[],roles:['1338770019798089749']},nonce,enforce_nonce:true},png);
        await this.ctx.storage.put({'cqb:announced:v2':record.id,'cqb:message:v1':{id:msg.id,payload:JSON.stringify(payload)},'cqb:cleanup:v2':old&&old.id!==msg.id?old.id:null});
      }else if(!msg)msg=await this.cqbCall(path,'POST',{...payload,nonce:'intf-cqb-board-v1',enforce_nonce:true},png);
      else if(force||saved?.payload!==JSON.stringify(payload))msg=await this.cqbCall(path+'/'+msg.id,'PATCH',payload,png);
      await this.ctx.storage.put('cqb:message:v1',{id:msg.id,payload:JSON.stringify(payload)});
      const cleanup=await this.ctx.storage.get('cqb:cleanup:v2');if(cleanup&&cleanup!==msg.id){await this.cqbCall(path+'/'+cleanup,'DELETE');await this.ctx.storage.delete('cqb:cleanup:v2');}
    }while(this.cqbPending);}finally{this.cqbRunning=false;}
  }
  async cqbInteraction(d){
    const id=d.data?.custom_id;if(!id?.startsWith('cqb:'))return false;
    if(d.guild_id!==GUILD_ID||d.channel_id!=='1580963685814239405')return false;
    await this.cqbCall('/interactions/'+d.id+'/'+d.token+'/callback','POST',{type:6});
    const view=await this.ctx.storage.get('cqb:view:v1')||{official:'solo',gm:'solo',page:0};
    const data=await this.ctx.storage.get('cqb:data:v1');if(!data)return true;
    const [,kind,value]=id.split(':');
    if(['official','gm'].includes(kind)&&['solo','team'].includes(value))view[kind]=value;
    if(kind==='course'&&data.courses.some(c=>c.id===d.data.values?.[0]&&c.id!=='K02-1'))view.course=d.data.values[0];
    if(kind==='prev'||kind==='next')view.page=Math.max(0,Math.min(Math.ceil(data.courses.filter(c=>c.id!=='K02-1').length/25)-1,(view.page||0)+(kind==='next'?1:-1)));
    await this.ctx.storage.put('cqb:view:v1',view);await this.cqbTick(true);return true;
  }

  async start() {
    await this.statisticsTick();
    await this.ctx.storage.setAlarm(Date.now() + 30000);
    await this.connect();
    if (!this.birthdayRunning) { this.birthdayRunning=true; try { await registerBirthdays(this.env,this.ctx.storage); await birthdayTick(this.env,this.ctx.storage); if(Date.now()>=(this.birthdayPortalNext||0)){this.birthdayPortalNext=Date.now()+300000;try{await birthdayPortal(this.env,this.ctx.storage);}catch(e){console.error("INTF portail anniversaire",e.message);}} } catch(e) { console.error("INTF anniversaires",e.message); } finally { this.birthdayRunning=false; } }
    try { await registerSecurityTest(this.env,this.ctx.storage); } catch(e) { console.error("INTF SECURITY TEST",e.message); }
    await this.recruitPortal();
    if (!this.operationsRunning) {
      this.operationsRunning = true;
      try { await operationsTick(this.env, this.ctx.storage); }
      catch (error) { console.error("INTF opérations", error.message); }
      finally { this.operationsRunning = false; }
    }
    if (!this.trainingRunning) {
      this.trainingRunning = true;
      try { await trainingTick(this.env, this.ctx.storage); } catch (error) { console.error("INTF U0", error.message); } finally { this.trainingRunning = false; }
    }
    await this.academyOfficeTick();
    await this.academyRequestsTick();
    await this.reportsPortalTick();
    try { await this.cqbTick(); } catch(e) { console.error("INTF CQB",e.message); }
    if (!this.ticketsRunning) { this.ticketsRunning=true; try { await ticketsTick(this.env,this.ctx.storage); } catch(e) { console.error("INTF SUPPORT",e.message); } finally { this.ticketsRunning=false; } }
    if (!this.mediaRunning) { this.mediaRunning=true; try { await mediaTick(this.env,this.ctx.storage); } catch(e) { console.error("INTF MEDIA",e.message); } finally { this.mediaRunning=false; } }
    if (!this.distinctionsRunning) { this.distinctionsRunning=true; try { await distinctionsTick(this.env,this.ctx.storage); } catch(e) { console.error("INTF DISTINCTIONS",e.message); } finally { this.distinctionsRunning=false; } }
    return { ready: this.ready };
  }

  async alarm() {
    try { await mediaFilterCleanup(this.env,this.ctx.storage); } catch(e) { console.error("INTF MEDIA FILTER",e.message); }
    await this.ctx.storage.setAlarm(Date.now() + 30000);
    await this.connect();
    if (!this.birthdayRunning) { this.birthdayRunning=true; try { await registerBirthdays(this.env,this.ctx.storage); await birthdayTick(this.env,this.ctx.storage); if(Date.now()>=(this.birthdayPortalNext||0)){this.birthdayPortalNext=Date.now()+300000;try{await birthdayPortal(this.env,this.ctx.storage);}catch(e){console.error("INTF portail anniversaire",e.message);}} } catch(e) { console.error("INTF anniversaires",e.message); } finally { this.birthdayRunning=false; } }
    try { await registerSecurityTest(this.env,this.ctx.storage); } catch(e) { console.error("INTF SECURITY TEST",e.message); }
    await this.recruitPortal();
  }

  async connect() {
    if (
      this.connecting ||
      Date.now() < this.retryAt ||
      this.ws?.readyState === 1
    ) return;

    this.connecting = true;

    try {
      const session = await this.ctx.storage.get("session");

      if (session?.securityVersion === 1) {
        this.sessionId = session.id;
        this.resumeUrl = session.url;
        this.sequence = session.seq;
      }

      const gateway = new URL(
        this.resumeUrl || "https://gateway.discord.gg"
      );

      gateway.protocol = "https:";
      gateway.searchParams.set("v", "10");
      gateway.searchParams.set("encoding", "json");

      const response = await fetch(
        gateway.toString(),
        {
          headers: { Upgrade: "websocket" }
        }
      );

      const ws = response.webSocket;

      if (!ws) {
        throw new Error("Connexion Discord impossible");
      }

      this.ws = ws;
      ws.accept();

      ws.addEventListener("message", async (event) => {
        if (this.ws !== ws) return;

        try {
          await this.handleMessage(JSON.parse(event.data));
        } catch (error) {
          console.error("Erreur Gateway", error.message);
        }
      });

      ws.addEventListener("close", async (event) => {
        if (this.ws !== ws) return;

        this.cleanup();

        if ([4007, 4009].includes(event.code)) {
          await this.resetSession();
        }

        if ([4004, 4010, 4011, 4012, 4013, 4014]
          .includes(event.code)) {
          this.retryAt = Date.now() + 600000;

          console.error(
            "Configuration Discord a verifier",
            event.code
          );
        } else {
          this.retryAt = Date.now() + 5000;
        }
      });

      ws.addEventListener("error", () => {
        if (this.ws === ws) this.disconnect();
      });

    } catch (error) {
      this.cleanup();
      this.retryAt = Date.now() + 30000;
      console.error("Connexion", error.message);
    } finally {
      this.connecting = false;
    }
  }

  send(payload) {
    if (this.ws?.readyState === 1) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  cleanup() {
    clearInterval(this.heartbeat);
    this.heartbeat = null;
    this.ws = null;
    this.ready = false;
  }

  disconnect() {
    const ws = this.ws;

    this.cleanup();
    this.retryAt = Date.now() + 5000;

    try {
      ws?.close(4000, "Reconnect");
    } catch {}
  }

  async resetSession() {
    this.sessionId = null;
    this.resumeUrl = null;
    this.sequence = null;

    await this.ctx.storage.delete("session");
  }

  async saveSession() {
    if (!this.sessionId) return;

    await this.ctx.storage.put("session", {
      securityVersion: 1,
      id: this.sessionId,
      url: this.resumeUrl,
      seq: this.sequence
    });
  }

  async handleMessage(payload) {
    const { op, t, s, d } = payload;
if (t === "GUILD_MEMBER_REMOVE") {
  console.log("DEPART DETECTE", {
    guild: d.guild_id,
    user: d.user?.id,
    bot: d.user?.bot
  });
}
    if (s !== null && s !== undefined) {
      this.sequence = s;
    }

    // HELLO

    if (op === 10) {
      clearInterval(this.heartbeat);
      this.ack = true;

      this.heartbeat = setInterval(() => {
        if (!this.ack) {
          this.disconnect();
          return;
        }

        this.ack = false;

        this.send({
          op: 1,
          d: this.sequence
        });
      }, d.heartbeat_interval);

      if (this.sessionId && this.sequence !== null) {
        this.send({
          op: 6,
          d: {
            token: this.env.DISCORD_TOKEN,
            session_id: this.sessionId,
            seq: this.sequence
          }
        });
      } else {
        this.send({
          op: 2,
          d: {
            token: this.env.DISCORD_TOKEN,
            intents: 33283,
            properties: {
              os: "linux",
              browser: "INTF",
              device: "INTF"
            },
            presence: {
              activities: [{
                name: "Les opérations de l'INTF",
                type: 3
              }],
              status: "online",
              afk: false
            }
          }
        });
      }

      return;
    }

    // HEARTBEAT ACK

    if (op === 11) {
      this.ack = true;
      return;
    }

    if (op === 1) {
      this.send({
        op: 1,
        d: this.sequence
      });

      return;
    }

    // RECONNEXION

    if (op === 7) {
      this.disconnect();
      return;
    }

    // SESSION INVALIDE

    if (op === 9) {
      if (!d) await this.resetSession();

      this.disconnect();
      return;
    }

    if (t === "READY") {
      this.sessionId = d.session_id;
      this.resumeUrl = d.resume_gateway_url;
      this.ready = true;

      console.log("INTF connecté à Discord");
      try { await this.recruitPortal(); } catch(e) { console.error("Recruit portal",e.message); }
    }

    if (t === "RESUMED") {
      this.ready = true;

      console.log("Session Discord reprise");
      await this.recruitPortal();
    }

    if (["GUILD_MEMBER_ADD", "GUILD_MEMBER_REMOVE", "GUILD_MEMBER_UPDATE"].includes(t) && d.guild_id === GUILD_ID) invalidateRoster();

    if (["MESSAGE_CREATE","MESSAGE_UPDATE"].includes(t)) {
      this.ctx.waitUntil(mediaFilterEvent(this.env,this.ctx.storage,t,d).catch(e=>console.error("INTF MEDIA FILTER",e.message)));
    }
    if (["MESSAGE_CREATE","GUILD_MEMBER_ADD"].includes(t)) { try { await securityEvent(this.env,this.ctx.storage,t,d); } catch(e) { console.error("INTF SECURITY",e.message); } }

    // ARRIVEE D'UN MEMBRE

    if (
      t === "GUILD_MEMBER_ADD" &&
      d.guild_id === GUILD_ID &&
      !d.user.bot
    ) {
      await this.welcomeMember(d);
    }

    // DEPART D'UN MEMBRE

    if (
      t === "GUILD_MEMBER_REMOVE" &&
      d.guild_id === GUILD_ID &&
      !d.user.bot
    ) {
      await this.ctx.storage.delete("birthday:member:"+d.user.id);
      await this.leaveMember(d);
    }

    if (t === "INTERACTION_CREATE") {
      if (d.type === 3 && /^intf14:/.test(d.data?.custom_id || "")) {
        await handleVote(this.env, this.ctx.storage, d);
      } else if (!await securityInteraction(this.env,this.ctx.storage,d) && !await handleBirthday(this.env,this.ctx.storage,d) && !await this.cqbInteraction(d) && !await handleTickets(this.env, this.ctx.storage, d) && !await handleTraining(this.env, this.ctx.storage, d)) await handleVote(this.env, this.ctx.storage, d);
    }

    if (op === 0) {
      await this.saveSession();
    }
  }

  async recruitPortal(){
    if(this.recruitPortalRunning || Date.now() < (this.recruitPortalNext || 0)) return;
    this.recruitPortalRunning=true;
    this.recruitPortalNext=Date.now()+60000;
    console.log("Recrutement : vérification du portail");
    try {
      const call=async(path,method='GET',body)=>{const res=await fetch(API+path,{method,headers:{Authorization:'Bot '+this.env.DISCORD_TOKEN,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});if(res.status===404&&method==='GET')return null;if(!res.ok){const err=await res.json().catch(()=>({}));throw Error('Discord '+res.status+' '+method+' code '+(err.code||'')+' '+(err.message||''));}return res.status===204?null:res.json();};
      const channel='1338477984369348628', path='/channels/'+channel+'/messages', key='recruit:portal:v1';
      const info=await call('/channels/'+channel);
      if(info?.guild_id!==GUILD_ID || ![0,5].includes(info.type)) throw Error('Salon recrutement introuvable ou invalide');
      const self=await call('/users/@me');
      const own=m=>m?.author?.id===self.id && m.embeds?.some(e=>e.footer?.text==='INTF Recruitment v1');
      const saved=await this.ctx.storage.get(key);
      let old=saved?.id?await call(path+'/'+saved.id):null;
      if(!own(old)){
        const rows=await call(path+'?limit=100');
        if(!Array.isArray(rows)) throw Error('Historique recrutement inaccessible');
        old=rows.find(own);
      }
      if(!old || saved?.linksVersion!==2 || saved?.id!==old.id){
        const payload={embeds:[{title:'INTF — Bureau de recrutement',description:'Bienvenue ! Dépose ta candidature obligatoire via le bouton ci-dessous.',color:0xD5B36C,footer:{text:'INTF Recruitment v1'}}],components:[{type:1,components:[{type:2,style:5,label:'Déposer ma candidature',url:'https://rh.intf-rp-officiel.com/recruit'},{type:2,style:5,label:"INTF COMMAND",url:"https://command.intf-rp-officiel.com/"}]}],allowed_mentions:{parse:[]},nonce:'intf-recruit-portal-v1',enforce_nonce:true};
        if(old){const {nonce,enforce_nonce,...edit}=payload;old=await call(path+'/'+old.id,'PATCH',edit);}else old=await call(path,'POST',payload);
        console.log('Recrutement : portail publié',old.id);
      }
      if(!old?.id) throw Error('Identifiant du portail absent');
      if(saved?.id!==old.id || saved?.linksVersion!==2) await this.ctx.storage.put(key,{id:old.id,linksVersion:2});
      await this.ctx.storage.put('recruit:diagnostic',{ok:true,at:new Date().toISOString(),message:old.id});
    } catch(e){console.error('Recrutement : publication impossible',e.message);await this.ctx.storage.put('recruit:diagnostic',{ok:false,at:new Date().toISOString(),error:String(e.message)});}
    finally{this.recruitPortalRunning=false;}
  }
  async recruitStatus(){return await this.ctx.storage.get('recruit:diagnostic')||{ok:false,error:'Aucune exécution enregistrée'};}
  async discordRequest(path, method, body) {
    const response = await fetch(API + path, {
      method,
      headers: {
        Authorization: `Bot ${this.env.DISCORD_TOKEN}`,
        "Content-Type": "application/json"
      },
      body: body ? JSON.stringify(body) : undefined
    });

    if (!response.ok) {
      throw new Error(
        `Discord API : ${response.status} ${path}`
      );
    }
  }

  // ENVOI D'UN MESSAGE AVEC IMAGE

  async sendMemberMessage(
    channelId,
    member,
    message,
    type
  ) {
    const filename =
      type === "leave" ? "leave.png" : "welcome.png";

    let imageSent = false;

    try {
      const png = await generateMemberImage(member, type);

      message.embeds[0].image = {
        url: `attachment://${filename}`
      };

      message.attachments = [{
        id: 0,
        filename
      }];

      const form = new FormData();

      form.append(
        "payload_json",
        JSON.stringify(message)
      );

      form.append(
        "files[0]",
        new Blob([png], {
          type: "image/png"
        }),
        filename
      );

      const response = await fetch(
        `${API}/channels/${channelId}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bot ${this.env.DISCORD_TOKEN}`
          },
          body: form
        }
      );

      if (!response.ok) {
        throw new Error(
          `Envoi image Discord : ${response.status}`
        );
      }

      imageSent = true;

      console.log(
        `Image ${type} envoyée :`,
        member.user.id
      );

    } catch (error) {
      console.error(
        `Erreur image ${type} :`,
        error.message
      );
    }

    // MESSAGE DE SECOURS

    if (!imageSent) {
      delete message.embeds[0].image;
      delete message.attachments;

      await this.discordRequest(
        `/channels/${channelId}/messages`,
        "POST",
        message
      );
    }
  }

  // SYSTEME DE BIENVENUE

  async welcomeMember(member) {
    const userId = member.user.id;

    // Attribution automatique du role

    try {
      await this.discordRequest(
        `/guilds/${GUILD_ID}/members/${userId}/roles/${AUTO_ROLE}`,
        "PUT"
      );
    } catch (error) {
      console.error(
        "Attribution du rôle",
        error.message
      );
    }

    const message = {
      content: `Bienvenue <@${userId}> !`,

      allowed_mentions: {
        parse: [],
        users: [userId]
      },

      embeds: [{
        title: "🎖️ BIENVENUE AU SEIN DE L'INTF",

        description:
          "L'International Nations Task Force (INTF) est heureuse de " +
          "t'accueillir au sein de sa communauté " +
          "Arma Reforger.\n\n" +

          "🛡️ **ALPHA — Les Gardiens**\n" +
          "🐺 **BRAVO — Les Loups**\n" +
          "🎓 **U0 — Centre de formation**\n\n" +

          "Prends connaissance du règlement et " +
          "rapproche-toi du service de recrutement " +
          "pour commencer ton aventure.\n\n" +

          "🌐 **[Site officiel de l'INTF]" +
          "(https://www.intf-rp-officiel.com/)**",

        color: 0xC6A04B,

        footer: {
          text: "INTF — Service des ressources humaines"
        },

        timestamp: new Date().toISOString()
      }]
    };

    await this.sendMemberMessage(
      WELCOME_CHANNEL,
      member,
      message,
      "welcome"
    );

    console.log(
      "Nouveau membre accueilli :",
      userId
    );
  }

  // SYSTEME DE DEPART

  async leaveMember(member) {
    const user = member.user;

    const username =
      user.global_name ||
      user.username;

    const message = {
      allowed_mentions: {
        parse: []
      },

      embeds: [{
        title: "🚪 DÉPART DE L'INTF",

        description:
         "Un membre a quitté les rangs de " +
"l'International Nations Task Force (INTF).\n\n" +

          "👤 **Membre :** " + username + "\n" +
          "🆔 **Identifiant Discord :** " + user.id + "\n" +
          "🔴 **Statut :** A quitté le serveur\n\n" +

          "L'INTF te souhaite une bonne continuation " +
          "dans tes prochaines aventures.\n\n" +

          "**Bonne continuation, opérateur.**",

        color: 0xB71C1C,

        footer: {
          text: "INTF — Service des ressources humaines"
        },

        timestamp: new Date().toISOString()
      }]
    };

    await this.sendMemberMessage(
      LEAVE_CHANNEL,
      member,
      message,
      "leave"
    );

    console.log(
      "Départ d'un membre enregistré :",
      user.id
    );
  }
}

export default {
  async fetch(request,env) {
    if(["/auth/tiktok/connect","/auth/tiktok/callback"].includes(new URL(request.url).pathname)) return env.DISCORD_BOT.get(env.DISCORD_BOT.idFromName("INTF")).tiktokAuth(request);
    if(new URL(request.url).pathname==='/recruit-status'){
      const bot=env.DISCORD_BOT.get(env.DISCORD_BOT.idFromName('INTF'));
      return Response.json(await bot.recruitStatus(),{headers:{'Cache-Control':'no-store'}});
    }
    return new Response(
      "INTF — Bot Discord V1.11.2 actif. " +
      "Systèmes d'arrivée et de départ opérationnels.",
      {
        headers: {
          "Content-Type": "text/plain; charset=utf-8"
        }
      }
    );
  },

  async scheduled(event, env, ctx) {
    const id = env.DISCORD_BOT.idFromName("INTF");
    const bot = env.DISCORD_BOT.get(id);

    ctx.waitUntil((async()=>{await bot.recruitPortal();await bot.start();})());
    ctx.waitUntil(bot.presenceTick());
  }
};
export class ManagementAPI extends WorkerEntrypoint {
  // RH V0.4.2 — private, read-only role inventory; no Discord mutations.
  async rhResetRecruit(actor,member){
    const inv=await this.rhRoleInventory(actor);
    if(!/^\d{17,20}$/.test(member)||member===actor||member===inv.ownerId)throw Error('Membre protégé');
    const headers={Authorization:'Bot '+this.env.DISCORD_TOKEN,'Content-Type':'application/json'};
    const url=API+'/guilds/'+GUILD_ID+'/members/'+member;
    const r=await fetch(url,{headers});if(!r.ok)throw Error('Discord '+r.status);const m=await r.json();
    const recruit='1338530901566427217';
    const remove=['1545044324998185030','1338480305916350464','1549402263934476318','1338770019798089749','1397543024627683328'];
    if(m.user.bot||(!m.roles.includes(remove[0])&&!m.roles.includes(recruit)))throw Error('Réinitialisation réservée aux U0 et recrues');
    const protectedRoles=inv.roles.filter(x=>m.roles.includes(x.id)&&!x.managed&&!remove.includes(x.id)&&x.id!==recruit&&(!x.assignable||(BigInt(x.permissions||'0')&8n)!==0n));
    if(protectedRoles.length||m.roles.some(x=>['1392437558067073075','1374287046054772827','1338461395443908711','1357259886110572564','1357259820423450694'].includes(x)))throw Error('Membre protégé');
    const roles=[...new Set([...m.roles.filter(x=>!remove.includes(x)),recruit])];
    if([...remove.filter(x=>m.roles.includes(x)),...(!m.roles.includes(recruit)?[recruit]:[])].some(id=>!inv.roles.some(x=>x.id===id&&x.assignable)))throw Error('Hiérarchie Discord incompatible');
    // Find only acceptance announcements authored by this bot for this member.
    const channel=API+'/channels/1338479509145391105/messages';
    const selfResponse=await fetch(API+'/users/@me',{headers});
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
    for(const id of matches){const deleted=await fetch(channel+'/'+id,{method:'DELETE',headers});if(!deleted.ok&&deleted.status!==404)throw Error('Suppression annonce Discord '+deleted.status+' : relancer la réinitialisation');}
    return {ok:true,deletedAnnouncements:matches.length};
  }
  async recruitNotify(member,id){
    if(!/^\d{17,20}$/.test(member)||!/^[-a-f0-9]{36}$/.test(id))throw Error('Invalid application');
    const headers={Authorization:'Bot '+this.env.DISCORD_TOKEN,'Content-Type':'application/json'};
    const m=await fetch(API+'/guilds/'+GUILD_ID+'/members/'+member,{headers});if(!m.ok||!(await m.json()).roles.includes('1338530901566427217'))throw Error('Recruit required');
    const res=await fetch(API+'/channels/1366693255080706050/messages',{method:'POST',headers,body:JSON.stringify({content:'@here',embeds:[{title:'📋 NOUVELLE CANDIDATURE',description:'Une nouvelle candidature vient d’être déposée.\n\n**Candidat :** <@'+member+'>\n**Statut :** 🟠 En attente de traitement',color:0xe5a000}],components:[{type:1,components:[{type:2,style:5,label:'Traiter la candidature',url:'https://rh.intf-rp-officiel.com/recruit-admin'},{type:2,style:5,label:"INTF COMMAND",url:"https://command.intf-rp-officiel.com/"}]}],allowed_mentions:{parse:['everyone']},nonce:id.replace(/-/g,'').slice(0,25),enforce_nonce:true})});if(!res.ok)throw Error('Notification Discord '+res.status);return {ok:true};
  }
  async recruitDecision(actor,input){
    const req=async(path,method='GET',body)=>{const r=await fetch(API+path,{method,headers:{Authorization:'Bot '+this.env.DISCORD_TOKEN,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok)throw Error('Discord '+r.status);return r.status===204?null:r.json();};
    const root='/guilds/'+GUILD_ID+'/members/';const a=await req(root+actor);
    if(!['692422381385416775','340891176578187265'].includes(actor)&&!a.roles.some(x=>['1357259820423450694','1357259886110572564','1338461395443908711'].includes(x)))throw Error('Recruitment denied');
    const {member,action,nick,unit,reason}=input;if(!/^\d{17,20}$/.test(member)||member===actor)throw Error('Invalid candidate');const m=await req(root+member);
    if(m.user.bot||!m.roles.includes('1338530901566427217')||m.roles.some(x=>['1545044324998185030','1392437558067073075','1374287046054772827','1338461395443908711','1357259820423450694','1357259886110572564'].includes(x)))throw Error('Not an eligible recruit');
    if(action==='reject'){if(!reason||reason.length>1000)throw Error('Reason required');try{const dm=await req('/users/@me/channels','POST',{recipient_id:member});await req('/channels/'+dm.id+'/messages','POST',{content:'Candidature INTF refusée : '+reason,allowed_mentions:{parse:[]}});}catch(e){console.warn('Recruit DM unavailable');}await req(root+member,'DELETE');return {ok:true};}
    if(action!=='accept'||!['ALPHA','BRAVO'].includes(unit)||typeof nick!=='string'||nick.length>32||!/^U0 \| .+ (?:[1-9]|[12][0-9]|30)U0$/.test(nick))throw Error('Invalid integration');
    const roles=[...new Set([...m.roles.filter(x=>!['1338530901566427217','1338480305916350464','1549402263934476318'].includes(x)),'1545044324998185030','1338770019798089749',unit==='ALPHA'?'1338480305916350464':'1549402263934476318'])];
    await req(root+member,'PATCH',{roles,nick});return {ok:true};
  }
  async recruitAnnounce(actor,member){
    const h={Authorization:'Bot '+this.env.DISCORD_TOKEN,'Content-Type':'application/json'};const a=await fetch(API+'/guilds/'+GUILD_ID+'/members/'+actor,{headers:h});if(!a.ok)throw Error('Access denied');const x=await a.json();if(!['692422381385416775','340891176578187265'].includes(actor)&&!x.roles.some(r=>['1357259820423450694','1357259886110572564','1338461395443908711'].includes(r)))throw Error('Access denied');if(!/^\d{17,20}$/.test(member))throw Error('Invalid member');const r=await fetch(API+'/channels/1338479509145391105/messages',{method:'POST',headers:h,body:JSON.stringify({content:'✅ <@'+member+'>, candidature acceptée ! Bienvenue parmi nous au sein de l’International Nations Task Force. Tu intègres officiellement l’Unité Zéro. 🫡',allowed_mentions:{parse:[],users:[member]},nonce:'rec'+member,enforce_nonce:true})});if(!r.ok)throw Error('Announcement '+r.status);return {ok:true};
  }
  async rhRoleInventory(actor) {
    if (!['692422381385416775','340891176578187265'].includes(actor)) throw Error('RH access denied');
    const headers={Authorization:'Bot '+this.env.DISCORD_TOKEN};
    const get=async path=>{const r=await fetch(API+path,{headers});if(!r.ok)throw Error('Discord HTTP '+r.status);return r.json();};
    const [roles,bot,guild,member]=await Promise.all([
      get('/guilds/'+GUILD_ID+'/roles'),get('/users/@me'),get('/guilds/'+GUILD_ID),get('/guilds/'+GUILD_ID+'/members/'+actor)
    ]);
    if(member.user?.id!==actor)throw Error('RH membership denied');
    const self=await get('/guilds/'+GUILD_ID+'/members/'+bot.id);
    const highest=roles.filter(r=>self.roles.includes(r.id)).sort((a,b)=>b.position-a.position || (BigInt(a.id)<BigInt(b.id)?-1:1))[0];
    return {guildId:GUILD_ID,ownerId:guild.owner_id,roles:roles.map(r=>({id:r.id,name:r.name,color:r.color,position:r.position,managed:r.managed,permissions:r.permissions,assignable:!!highest&&!r.managed&&r.id!==GUILD_ID&&r.position<highest.position}))};
  }

  // RH 3B.1: grade and nickname only, same unit. Private service binding.
  async rhSetU0Nick(actor,input){
    const inventory=await this.rhRoleInventory(actor);const {member,nick}=input||{};
    if(!/^\d{17,20}$/.test(member)||typeof nick!=='string'||nick.length>32||/[\r\n]/.test(nick)||!/^U0 \| .+ (?:[1-9]|[12][0-9]|30)U0$/.test(nick))throw Error('Invalid U0 nickname');
    const headers={Authorization:'Bot '+this.env.DISCORD_TOKEN,'Content-Type':'application/json'};const url=API+'/guilds/'+GUILD_ID+'/members/'+member;
    const res=await fetch(url,{headers});if(!res.ok)throw Error('Discord HTTP '+res.status);const current=await res.json();
    if(current.user?.bot||member===inventory.ownerId||current.roles.some(x=>["1338461395443908711","1338481471165562883","1338481431285989397","1338481376231559208","1338481323618074634","1338481281947930634","1338481254428967012","1338481180802285608","1392437558067073075","1374287046054772827"].includes(x))||!current.roles.includes('1545044324998185030'))throw Error('Protected member or unit mismatch');
    const result=await fetch(url,{method:'PATCH',headers,body:JSON.stringify({nick})});if(!result.ok)throw Error('Discord HTTP '+result.status);if((await result.json()).nick!==nick)throw Error('Discord verification failed');return {ok:true};
  }
  async rhTransfer(actor,input){
    if(!['692422381385416775','340891176578187265'].includes(actor))throw Error('Accès refusé');
    const inv=await this.rhRoleInventory(actor), {member,from,to,grade,nick}=input||{};
    const units={ALPHA:'1392437558067073075',BRAVO:'1374287046054772827',U0:'1545044324998185030'};
    const allowed={ALPHA:['1338480355987951636'],BRAVO:['1549402376182697994'],U0:['1338480305916350464','1549402263934476318']};
    const groups={"1338461395443908711": "Protégé", "1338802417482989634": "Protégé", "1338522008950145125": "Protégé", "1357259886110572564": "Administration / GM", "1357259820423450694": "Administration / GM", "1546922359032778862": "À confirmer", "1338481471165562883": "Protégé", "1338481431285989397": "Protégé", "1338481376231559208": "Protégé", "1338481323618074634": "Protégé", "1338481281947930634": "Protégé", "1338481254428967012": "Protégé", "1338481180802285608": "Protégé", "1549403483344732340": "Grade BRAVO", "1338481149017587732": "Grade ALPHA", "1549403243141136465": "Grade BRAVO", "1338481106906910771": "Grade ALPHA", "1549403211335602216": "Grade BRAVO", "1338610967902158908": "Grade ALPHA", "1338481018986037289": "Ancien grade ALPHA — verrouillé", "1549402958477787288": "Grade BRAVO", "1435521705308065894": "Grade ALPHA", "1384522760385986580": "À confirmer", "1549402847752360057": "Grade BRAVO", "1338480944293609472": "Grade ALPHA", "1549402801854226453": "Grade BRAVO", "1338480840329527379": "Grade ALPHA", "1549402732962652170": "Grade BRAVO", "1338480794611486780": "Grade ALPHA", "1397543308615618610": "Ancien grade ALPHA — verrouillé", "1549402671885066250": "Grade BRAVO", "1338480736340279386": "Grade ALPHA", "1549402623021416638": "Grade BRAVO", "1338480573496430674": "Grade ALPHA", "1549402565408456734": "Grade BRAVO", "1397543092235669524": "Grade ALPHA", "1549402499323269171": "Grade BRAVO", "1338480498091098183": "Grade ALPHA", "1549402455232610435": "Grade BRAVO", "1338480438355689562": "Grade ALPHA", "1549402376182697994": "Grade BRAVO", "1338480355987951636": "Grade ALPHA", "1338482672951103498": "Administration / GM", "1392437558067073075": "Affectation", "1374287046054772827": "Affectation", "1397543024627683328": "Affectation", "1545044324998185030": "Affectation", "1549402263934476318": "Grade BRAVO", "1338480305916350464": "Grade ALPHA", "1338770019798089749": "Protégé", "1565646093079810048": "À confirmer", "1580523251375804427": "Commun", "1338501960248197120": "Commun", "1355115823928447016": "BRAVO", "1338760208478109716": "À confirmer", "1338501841956114453": "Commun", "1338501909362769950": "ALPHA", "1339552944516759563": "Commun", "1355125463739269283": "Commun", "1364901969751441438": "Commun", "1580614105616883723": "ALPHA", "1376810077503225956": "Commun", "1529758905649856533": "Commun", "1544262223944351766": "Commun", "1580861898197303386": "ALPHA", "1341702353971318864": "Commun", "1341703352274255943": "Commun", "1341702484204458024": "À confirmer", "1341702763804885055": "ALPHA", "1341703502006714438": "Commun", "1356926104367271966": "Commun", "1529759032531746877": "Commun", "1580861997069766789": "ALPHA", "1338488434309730316": "Protégé", "1338488542216847412": "Commun", "1355117199018299532": "BRAVO", "1513872314423447553": "BRAVO", "1338759948867342347": "BRAVO", "1565354891038167091": "ALPHA", "1521777429058818079": "À confirmer", "1521894521669943397": "À confirmer", "1338488832525471836": "Commun", "1338488802779594792": "ALPHA", "1375361193602191402": "ALPHA", "1357325960931704992": "Commun", "1530924356664950966": "Commun", "1531020632240689254": "À confirmer", "1357326070755496018": "Commun", "1357326183317897489": "Commun", "1357247983762018346": "Commun", "1376809783364943942": "Commun", "1529758790348701769": "Commun", "1549256642917437481": "ALPHA", "1406903472250683412": "À confirmer", "1338530901566427217": "Affectation", "1338485882734248087": "À confirmer", "1338485859426504776": "À confirmer", "1338485723904606239": "À confirmer", "1338505591655501866": "Protégé", "1355075778240446565": "À confirmer", "1355075706144559277": "À confirmer", "1355075584274858015": "À confirmer", "1341714561065025567": "À confirmer", "1376847100041494601": "À confirmer", "1399377353234321453": "Protégé", "1428305469692444724": "Protégé", "1439900370926178390": "Protégé", "1451545168141488131": "Protégé", "1501876388423274557": "Protégé", "1545350809406021654": "Protégé", "1579782361644802199": "Protégé", "1580861989327077416": "À confirmer", "1338461153847672856": "Protégé"};
    if(!/^\d{17,20}$/.test(member)||member===actor||member===inv.ownerId||!units[from]||!units[to]||from===to||!allowed[to].includes(grade)||typeof nick!=='string'||nick.length>32||/[\r\n]/.test(nick))throw Error('Affectation invalide');
    const headers={Authorization:'Bot '+this.env.DISCORD_TOKEN,'Content-Type':'application/json'},url=API+'/guilds/'+GUILD_ID+'/members/'+member;
    const r=await fetch(url,{headers});if(!r.ok)throw Error('Discord '+r.status);const m=await r.json();
    if(m.user.bot||m.roles.some(x=>['1338461395443908711','1338481471165562883','1338481431285989397','1338481376231559208','1338481323618074634','1338481281947930634','1338481254428967012','1338481180802285608'].includes(x)))throw Error('Membre protégé');
    const active=Object.keys(units).filter(k=>m.roles.includes(units[k]));if(active.length!==1||![from,to].includes(active[0]))throw Error('Affectation Discord incompatible');
    const remove=m.roles.filter(x=>{const g=groups[x]||'';return (g==='Affectation'&&x!==units[to])||(g.includes('grade')||g.startsWith('Grade'))&&x!==grade||(['ALPHA','BRAVO','Commun'].includes(g)&&(to==='U0'||g!=='Commun'&&g!==to));});
    const add=[units[to],grade,'1338770019798089749'].filter(x=>!m.roles.includes(x));if([...remove,...add].some(x=>!inv.roles.some(y=>y.id===x&&y.assignable)))throw Error('Hiérarchie Discord incompatible');
    const roles=[...m.roles.filter(x=>!remove.includes(x)),...add];
    const q=await fetch(url,{method:'PATCH',headers,body:JSON.stringify({roles,nick})});if(!q.ok)throw Error('Discord '+q.status+' '+(await q.text()).slice(0,200));const updated=await q.json();if(updated.nick!==nick||!updated.roles.includes(grade)||!updated.roles.includes(units[to])||remove.some(x=>updated.roles.includes(x)))throw Error('Discord non confirmé');return {ok:true};
  }
  async rhLeave(actor,input){
    if(!['692422381385416775','340891176578187265'].includes(actor))throw Error('Accès refusé');
    const inv=await this.rhRoleInventory(actor),{member,kick,reason}=input||{};
    if(typeof member!=='string'||!/^[0-9]{17,20}$/.test(member)||member===actor||member===inv.ownerId||typeof kick!=='boolean'||typeof reason!=='string'||!reason.trim()||reason.length>500)throw Error('Demande de départ invalide');
    const headers={Authorization:'Bot '+this.env.DISCORD_TOKEN,'Content-Type':'application/json'},url=API+'/guilds/'+GUILD_ID+'/members/'+member;
    const r=await fetch(url,{headers});if(!r.ok)throw Error('Membre Discord introuvable ('+r.status+')');const current=await r.json();
    const protectedRoles=['1338461395443908711','1338481471165562883','1338481431285989397','1338481376231559208','1338481323618074634','1338481281947930634','1338481254428967012','1338481180802285608','1357259886110572564','1357259820423450694','1338482672951103498'];
    if(current.user?.bot||current.roles.some(x=>protectedRoles.includes(x)))throw Error('Membre protégé : départ manuel requis');
    const groups={"1338461395443908711": "Protégé", "1338802417482989634": "Protégé", "1338522008950145125": "Protégé", "1357259886110572564": "Administration / GM", "1357259820423450694": "Administration / GM", "1546922359032778862": "À confirmer", "1338481471165562883": "Protégé", "1338481431285989397": "Protégé", "1338481376231559208": "Protégé", "1338481323618074634": "Protégé", "1338481281947930634": "Protégé", "1338481254428967012": "Protégé", "1338481180802285608": "Protégé", "1549403483344732340": "Grade BRAVO", "1338481149017587732": "Grade ALPHA", "1549403243141136465": "Grade BRAVO", "1338481106906910771": "Grade ALPHA", "1549403211335602216": "Grade BRAVO", "1338610967902158908": "Grade ALPHA", "1338481018986037289": "Ancien grade ALPHA — verrouillé", "1549402958477787288": "Grade BRAVO", "1435521705308065894": "Grade ALPHA", "1384522760385986580": "À confirmer", "1549402847752360057": "Grade BRAVO", "1338480944293609472": "Grade ALPHA", "1549402801854226453": "Grade BRAVO", "1338480840329527379": "Grade ALPHA", "1549402732962652170": "Grade BRAVO", "1338480794611486780": "Grade ALPHA", "1397543308615618610": "Ancien grade ALPHA — verrouillé", "1549402671885066250": "Grade BRAVO", "1338480736340279386": "Grade ALPHA", "1549402623021416638": "Grade BRAVO", "1338480573496430674": "Grade ALPHA", "1549402565408456734": "Grade BRAVO", "1397543092235669524": "Grade ALPHA", "1549402499323269171": "Grade BRAVO", "1338480498091098183": "Grade ALPHA", "1549402455232610435": "Grade BRAVO", "1338480438355689562": "Grade ALPHA", "1549402376182697994": "Grade BRAVO", "1338480355987951636": "Grade ALPHA", "1338482672951103498": "Administration / GM", "1392437558067073075": "Affectation", "1374287046054772827": "Affectation", "1397543024627683328": "Affectation", "1545044324998185030": "Affectation", "1549402263934476318": "Grade BRAVO", "1338480305916350464": "Grade ALPHA", "1338770019798089749": "Protégé", "1565646093079810048": "À confirmer", "1580523251375804427": "Commun", "1338501960248197120": "Commun", "1355115823928447016": "BRAVO", "1338760208478109716": "À confirmer", "1338501841956114453": "Commun", "1338501909362769950": "ALPHA", "1339552944516759563": "Commun", "1355125463739269283": "Commun", "1364901969751441438": "Commun", "1580614105616883723": "ALPHA", "1376810077503225956": "Commun", "1529758905649856533": "Commun", "1544262223944351766": "Commun", "1580861898197303386": "ALPHA", "1341702353971318864": "Commun", "1341703352274255943": "Commun", "1341702484204458024": "À confirmer", "1341702763804885055": "ALPHA", "1341703502006714438": "Commun", "1356926104367271966": "Commun", "1529759032531746877": "Commun", "1580861997069766789": "ALPHA", "1338488434309730316": "Protégé", "1338488542216847412": "Commun", "1355117199018299532": "BRAVO", "1513872314423447553": "BRAVO", "1338759948867342347": "BRAVO", "1565354891038167091": "ALPHA", "1521777429058818079": "À confirmer", "1521894521669943397": "À confirmer", "1338488832525471836": "Commun", "1338488802779594792": "ALPHA", "1375361193602191402": "ALPHA", "1357325960931704992": "Commun", "1530924356664950966": "Commun", "1531020632240689254": "À confirmer", "1357326070755496018": "Commun", "1357326183317897489": "Commun", "1357247983762018346": "Commun", "1376809783364943942": "Commun", "1529758790348701769": "Commun", "1549256642917437481": "ALPHA", "1406903472250683412": "À confirmer", "1338530901566427217": "Affectation", "1338485882734248087": "À confirmer", "1338485859426504776": "À confirmer", "1338485723904606239": "À confirmer", "1338505591655501866": "Protégé", "1355075778240446565": "À confirmer", "1355075706144559277": "À confirmer", "1355075584274858015": "À confirmer", "1341714561065025567": "À confirmer", "1376847100041494601": "À confirmer", "1399377353234321453": "Protégé", "1428305469692444724": "Protégé", "1439900370926178390": "Protégé", "1451545168141488131": "Protégé", "1501876388423274557": "Protégé", "1545350809406021654": "Protégé", "1579782361644802199": "Protégé", "1580861989327077416": "À confirmer", "1338461153847672856": "Protégé"};
    const military=new Set(Object.entries(groups).filter(([id,label])=>['Affectation','Grade ALPHA','Grade BRAVO','ALPHA','BRAVO','Commun'].includes(label)).map(([id])=>id));
    const remove=current.roles.filter(x=>military.has(x));
    if(remove.some(id=>!inv.roles.some(r=>r.id===id&&r.assignable)))throw Error('Hiérarchie Discord incompatible : rôle militaire non retirable');
    const roles=current.roles.filter(x=>!remove.includes(x));
    const patch=await fetch(url,{method:'PATCH',headers,body:JSON.stringify({roles})});if(!patch.ok)throw Error('Retrait des rôles refusé ('+patch.status+')');
    const updated=await patch.json();if(remove.some(x=>updated.roles.includes(x)))throw Error('Discord n’a pas confirmé le retrait de tous les rôles militaires');
    if(kick){const del=await fetch(url,{method:'DELETE',headers:{Authorization:'Bot '+this.env.DISCORD_TOKEN,'X-Audit-Log-Reason':'INTF RH départ — '+reason.slice(0,400)}});if(!del.ok)throw Error('Rôles retirés, mais expulsion Discord refusée ('+del.status+')');}
    return {ok:true,kicked:kick,removed:remove.length};
  }
  async rhBan(actor,input){
    if(!['692422381385416775','340891176578187265'].includes(actor))throw Error('Accès refusé');
    const inv=await this.rhRoleInventory(actor),{member,reason,confirmed}=input||{};
    if(typeof member!=='string'||!/^[0-9]{17,20}$/.test(member)||member===actor||member===inv.ownerId||confirmed!==true||typeof reason!=='string'||!reason.trim()||reason.length>500)throw Error('Bannissement invalide ou non confirmé');
    const url=API+'/guilds/'+GUILD_ID+'/members/'+member,headers={Authorization:'Bot '+this.env.DISCORD_TOKEN};
    const r=await fetch(url,{headers});if(!r.ok)throw Error('Membre Discord introuvable ('+r.status+')');const current=await r.json();
    const protectedRoles=['1338461395443908711','1338481471165562883','1338481431285989397','1338481376231559208','1338481323618074634','1338481281947930634','1338481254428967012','1338481180802285608','1357259886110572564','1357259820423450694','1338482672951103498'];
    if(current.user?.bot||current.roles.some(x=>protectedRoles.includes(x)))throw Error('Membre protégé : bannissement manuel requis');
    const ban=await fetch(API+'/guilds/'+GUILD_ID+'/bans/'+member,{method:'PUT',headers:{...headers,'Content-Type':'application/json','X-Audit-Log-Reason':'INTF RH bannissement validé — '+reason.slice(0,400)},body:JSON.stringify({delete_message_seconds:0})});
    if(!ban.ok)throw Error('Bannissement Discord refusé ('+ban.status+')');return {ok:true};
  }
  async rhSetGrade(actor, input) {
    const inventory=await this.rhRoleInventory(actor);
    const {member,unit,grade,nick}=input||{};
    const grades={"ALPHA": ["1338481149017587732", "1338481106906910771", "1338610967902158908", "1435521705308065894", "1338480944293609472", "1338480840329527379", "1338480794611486780", "1338480736340279386", "1338480573496430674", "1397543092235669524", "1338480498091098183", "1338480438355689562", "1338480355987951636"], "BRAVO": ["1549403483344732340", "1549403243141136465", "1549403211335602216", "1549402958477787288", "1549402847752360057", "1549402801854226453", "1549402732962652170", "1549402671885066250", "1549402623021416638", "1549402565408456734", "1549402499323269171", "1549402455232610435", "1549402376182697994"]};
    const units={ALPHA:'1392437558067073075',BRAVO:'1374287046054772827',U0:'1545044324998185030'};
    if(typeof member!=='string'||!/^\d{17,20}$/.test(member)||!Object.hasOwn(grades,unit)||!grades[unit].includes(grade)||typeof nick!=='string'||!nick.trim()||nick.length>32||/[\r\n]/.test(nick))throw Error('Invalid RH grade request');
    const headers={Authorization:'Bot '+this.env.DISCORD_TOKEN,'Content-Type':'application/json'};
    const url=API+'/guilds/'+GUILD_ID+'/members/'+member;
    const response=await fetch(url,{headers});if(!response.ok)throw Error('Discord HTTP '+response.status);
    const current=await response.json();
    if(current.user?.bot||member===inventory.ownerId||current.roles.some(x=>["1338461395443908711", "1338481471165562883", "1338481431285989397", "1338481376231559208", "1338481323618074634", "1338481281947930634", "1338481254428967012", "1338481180802285608"].includes(x)))throw Error('Protected member');
    if(!current.roles.includes(units[unit])||Object.entries(units).some(([u,id])=>u!==unit&&current.roles.includes(id)))throw Error('Unit mismatch');
    const all=[...Object.values(grades).flat(),"1338480305916350464","1549402263934476318","1397543308615618610","1338481018986037289"];
    const remove=current.roles.filter(x=>all.includes(x)&&x!==grade);
    const change=[...remove,...(!current.roles.includes(grade)?[grade]:[])];
    if(change.some(id=>!inventory.roles.some(r=>r.id===id&&r.assignable)))throw Error('Role hierarchy denied');
    const roles=[...current.roles.filter(x=>!remove.includes(x)),...(!current.roles.includes(grade)?[grade]:[])];
    const result=await fetch(url,{method:'PATCH',headers:{...headers,'X-Audit-Log-Reason':'INTF RH grade update '+actor},body:JSON.stringify({roles,nick})});
    if(!result.ok)throw Error('Discord HTTP '+result.status);
    const updated=await result.json();
    if(updated.nick!==nick||!updated.roles.includes(grade)||remove.some(x=>updated.roles.includes(x)))throw Error('Discord verification failed');
    return {ok:true,previous:{nick:current.nick,grades:current.roles.filter(x=>all.includes(x))},current:{nick:updated.nick,grade}};
  }
  async academyCqbSync(data){return this.env.DISCORD_BOT.get(this.env.DISCORD_BOT.idFromName("INTF")).academyCqbSync(data);}
  async academyFormationRole(member, active) {
    if(!/^\d{17,20}$/.test(member)||typeof active!=='boolean')throw Error('Invalid role request');
    const r=await fetch(API+'/guilds/'+GUILD_ID+'/members/'+member+'/roles/1338488434309730316',{method:active?'PUT':'DELETE',headers:{Authorization:'Bot '+this.env.DISCORD_TOKEN}});
    if(!r.ok)throw Error('Formation role HTTP '+r.status);return {ok:true};
  }
  async academySessionMessage(x) {
    if(!/^\d{17,20}$/.test(x.channel)||!/^\d{17,20}$/.test(x.owner)||!/^[-a-f0-9]{36}$/.test(x.id))throw Error('Invalid session');
    const headers={Authorization:'Bot '+this.env.DISCORD_TOKEN,'Content-Type':'application/json'};
    const c=await fetch(API+'/channels/'+x.channel,{headers});if(!c.ok)throw Error('Channel unavailable');const info=await c.json();if(info.guild_id!==GUILD_ID||![0,5].includes(info.type))throw Error('Invalid channel');
    const open=x.status==='open'&&x.starts>Date.now()&&x.count<x.capacity;
    const state=x.status==='cancelled'?'ANNULÉE':x.status==='completed'?'TERMINÉE':x.starts<=Date.now()?'EN COURS':x.count>=x.capacity?'COMPLÈTE':'INSCRIPTIONS OUVERTES';
    const participants=Array.isArray(x.participants)?x.participants.filter(p=>/^\d{17,20}$/.test(p.member)).slice(0,100):[];
    const requested=participants.filter(p=>p.requested===1||p.requested===true), spontaneous=participants.filter(p=>!requested.includes(p));
    const rosterFields=[];
    for(const [label,people] of [['🟢 Avec demande de formation',requested],['🔵 Sans demande de formation',spontaneous]]){
      const lines=people.map(p=>'• <@'+p.member+'>');
      const chunks=[];for(let i=0;i<lines.length;i+=30)chunks.push(lines.slice(i,i+30).join('\n'));
      if(!chunks.length)chunks.push('Aucun inscrit');
      chunks.forEach((value,i)=>rosterFields.push({name:label+' ('+people.length+')'+(i?' — suite':''),value,inline:false}));
    }
    const filled=Math.min(10,Math.floor(10*x.count/x.capacity));
    const green=x.count?Math.round(filled*requested.length/x.count):0;
    const bar='🟩'.repeat(green)+'🟦'.repeat(filled-green)+'⬛'.repeat(10-filled);
    const payload={allowed_mentions:{parse:[]},embeds:[{title:'🎓 INTF ACADEMY — '+state,color:x.status==='cancelled'?0xB71C1C:0xC6A04B,description:'**'+x.school+'**',fields:[{name:'Date et heure',value:'<t:'+Math.floor(x.starts/1000)+':F>',inline:true},{name:'Instructeur',value:'<@'+x.owner+'>',inline:true},{name:'Unité',value:x.unit,inline:true},{name:'Inscriptions',value:'**'+x.count+'/'+x.capacity+'** places occupées\n'+bar,inline:false},...rosterFields,...(x.note?[{name:'Informations',value:x.note.slice(0,1000)}]:[])],footer:{text:'INTF Academy • Direction de la formation'}}],components:[{type:1,components:[{type:2,style:5,label:open?'Consulter et s’inscrire':'Consulter Academy',url:'https://academy.intf-rp-officiel.com/'},{type:2,style:5,label:"INTF COMMAND",url:"https://command.intf-rp-officiel.com/"}]}]};
    const path=API+'/channels/'+x.channel+'/messages';
    let r;if(x.message){if(!/^\d{17,20}$/.test(x.message))throw Error('Invalid message');r=await fetch(path+'/'+x.message,{method:'PATCH',headers,body:JSON.stringify(payload)});if(r.status!==404){if(!r.ok)throw Error('Discord HTTP '+r.status);return {id:(await r.json()).id};}}
    r=await fetch(path,{method:'POST',headers,body:JSON.stringify({...payload,...(!x.message&&open?{content:'<@&1338488434309730316>',allowed_mentions:{parse:[],roles:['1338488434309730316']}}:{}),nonce:x.id.replace(/-/g,'').slice(0,25),enforce_nonce:true})});if(!r.ok)throw Error('Discord HTTP '+r.status);return {id:(await r.json()).id};
  }

  async academyNotify(input) {
    const {channel,member,school,unit,roles,nonce}=input;
    if(!/^\d{17,20}$/.test(channel)||!/^\d{17,20}$/.test(member)||!['ALPHA','BRAVO'].includes(unit)||typeof school!=='string'||school.length>120)throw Error('Invalid notification');
    const headers={Authorization:'Bot '+this.env.DISCORD_TOKEN,'Content-Type':'application/json'};
    const c=await fetch(API+'/channels/'+channel,{headers});if(!c.ok)throw Error('Channel unavailable');const info=await c.json();if(info.guild_id!==GUILD_ID||![0,5].includes(info.type))throw Error('Invalid channel');
    const ids=Array.isArray(roles)?roles.filter(r=>/^\d{17,20}$/.test(r)&&r!==GUILD_ID).slice(0,20):[];
    const r=await fetch(API+'/channels/'+channel+'/messages',{method:'POST',headers,body:JSON.stringify({content:ids.map(r=>'<@&'+r+'>').join(' '),allowed_mentions:{parse:[],roles:ids},embeds:[{title:'INTF ACADEMY — Nouvelle demande',description:'Opérateur : <@'+member+'>\nUnité : '+unit+'\nFormation : '+school,color:0xC6A04B}],components:[{type:1,components:[{type:2,style:5,label:'Consulter Academy',url:'https://academy.intf-rp-officiel.com/?page=requests'},{type:2,style:5,label:"INTF COMMAND",url:"https://command.intf-rp-officiel.com/"}]}],nonce,enforce_nonce:true})});if(!r.ok)throw Error('Discord HTTP '+r.status);return {ok:true};
  }
  async academyDirectory(userId) {
    if (typeof userId !== "string" || !/^\d{17,20}$/.test(userId)) throw Error("Invalid user");
    const guild="1338461153847672856";
    const get=async path=>{for(let i=0;i<3;i++){const r=await fetch("https://discord.com/api/v10/guilds/"+guild+path,{headers:{Authorization:"Bot "+this.env.DISCORD_TOKEN}});if(r.ok)return r.json();if(r.status!==429)throw Error("Discord HTTP "+r.status);const j=await r.json();if(Number(j.retry_after)>2)throw Error("Discord rate limit");await new Promise(resolve=>setTimeout(resolve,1000*Number(j.retry_after||1)+200));}throw Error("Discord rate limit");};
    const caller=await get("/members/"+userId);const leads=["1338481149017587732","1549403483344732340"];if(userId!=="340891176578187265"&&(caller.roles.filter(r=>leads.includes(r)).length!==1||caller.roles.includes("1545044324998185030")))throw Error("Forbidden");
    const roles=(await get("/roles")).map(r=>({id:r.id,name:r.name,position:r.position}));
    const channels=(await get("/channels")).map(c=>({id:c.id,name:c.name,type:c.type,parent_id:c.parent_id}));
    const members=[];let after="0";for(let page=0;page<20;page++){const rows=await get("/members?limit=1000&after="+after);for(const m of rows){if(m.user.bot)continue;const units=["ALPHA","BRAVO"].filter((u,i)=>m.roles.includes(["1392437558067073075","1374287046054772827"][i])||m.roles.includes(leads[i]));members.push({id:m.user.id,name:m.nick||m.user.global_name||m.user.username,avatar:m.user.avatar,roles:m.roles,unit:m.roles.includes("1545044324998185030")?"U0":units.length===1?units[0]:"AUTRES"});}if(rows.length<1000)return {roles,channels,members};after=rows[rows.length-1].user.id;}throw Error("Directory too large");
  }


  async refreshReport(userId,input) { if(typeof userId!=="string"||!/^\d{17,20}$/.test(userId)) throw Error("Invalid user"); return this.env.DISCORD_BOT.get(this.env.DISCORD_BOT.idFromName("INTF")).refreshReport(userId,input); }
  async admin(userId,input) { if(typeof userId!=="string"||!/^\d{17,20}$/.test(userId)) throw Error("Invalid user"); return this.env.DISCORD_BOT.get(this.env.DISCORD_BOT.idFromName("INTF")).managementAdmin(userId,input); }
  async dossier(userId,input) {
    if(typeof userId!=="string"||!/^\d{17,20}$/.test(userId)) throw Error("Invalid user");
    return this.env.DISCORD_BOT.get(this.env.DISCORD_BOT.idFromName("INTF")).managementDossier(userId,input);
  }
  async evaluate(userId,input) {
    if(typeof userId!=="string"||!/^\d{17,20}$/.test(userId)) throw Error("Invalid user");
    return this.env.DISCORD_BOT.get(this.env.DISCORD_BOT.idFromName("INTF")).managementEvaluate(userId,input);
  }
  async snapshot(userId) {
    if (typeof userId !== "string" || !/^\d{17,20}$/.test(userId)) throw Error("Invalid user");
    return this.env.DISCORD_BOT.get(this.env.DISCORD_BOT.idFromName("INTF")).managementSnapshot(userId);
  }
}

// Private RPC entrypoint; not exposed through public fetch.
export class OperationsAPI extends WorkerEntrypoint {
  async publish(o){
    if(!o||!/^[-a-f0-9]{36}$/.test(o.id)||!['published','closed','cancelled'].includes(o.status)|| (o.discord_id&&!/^\d{17,20}$/.test(o.discord_id)))throw Error('Invalid operation');
    const clip=(v,n)=>String(v??'').trim().slice(0,n)||'Non renseigné';
    const status={published:'Opération',closed:'Opération terminée',cancelled:'Opération annulée'}[o.status];
    const briefUrl='https://operations.intf-rp-officiel.com/brief?id='+encodeURIComponent(o.id);
    const date=String(o.day||'').replace(/^(\d{4})-(\d{2})-(\d{2})$/,'$3/$2/$1');
    const embed={color:o.status==='cancelled'?0xA63232:o.status==='closed'?0x425940:0xC5AB70,
      author:{name:'INTF // DOSSIER OPÉRATIONNEL'},title:status+' — '+clip(o.title,120),
      description:'**'+clip(date,32)+' • '+clip(o.hour,16)+' (Paris)**\n📍 **Théâtre :** '+clip(o.theater,100)+'\n👥 **Unités :** '+clip(o.units,100)+'\n🛡️ **GM :** '+clip(o.author,100),
      fields:[],footer:{text:'INTF COMMAND • Joint Operations Center'}};
    if(o.status==='published')embed.fields.push({name:'Contexte',value:clip(o.context,1024)},{name:'Objectifs',value:clip(o.objectives,1024)});
    if(o.image)embed.fields.push({name:'Plan / visuel',value:'Disponible en pleine résolution via le bouton ci-dessous.'});
    const buttons=[{type:2,style:5,label:'Consulter le brief',url:o.status==='published'?briefUrl:'https://www.intf-rp-officiel.com/operation-en-cours'}];
    if(o.image)buttons.push({type:2,style:5,label:'Ouvrir la carte / le visuel',url:'https://operations.intf-rp-officiel.com/image?id='+encodeURIComponent(o.id)});
    const payload={content:'',embeds:[embed],components:[{type:1,components:buttons}],allowed_mentions:{parse:[]},attachments:[],...(!o.discord_id?{nonce:o.id.replace(/-/g,'').slice(0,25),enforce_nonce:true}:{})};
    let body,headers={Authorization:'Bot '+this.env.DISCORD_TOKEN};
    if(o.image){const types={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};const ext=types[o.image.type];if(!ext||!(o.image.bytes instanceof ArrayBuffer)||o.image.bytes.byteLength>10485760)throw Error('Invalid image');const filename='briefing.'+ext;payload.attachments=[{id:0,filename}];embed.thumbnail={url:'attachment://'+filename};body=new FormData();body.append('payload_json',JSON.stringify(payload));body.append('files[0]',new Blob([o.image.bytes],{type:o.image.type}),filename);}else{headers['Content-Type']='application/json';body=JSON.stringify(payload);}
    const r=await fetch('https://discord.com/api/v10/channels/1453070269106094191/messages'+(o.discord_id?'/'+o.discord_id:''),{method:o.discord_id?'PATCH':'POST',headers,body});
    if(!r.ok){
      const error=await r.json().catch(()=>null);
      if(o.discord_id && r.status===404 && error?.code===10008){
        return this.publish({...o,discord_id:null});
      }
      throw Error('Discord HTTP '+r.status+' code '+(error?.code??'unknown'));
    }return (await r.json()).id;
  }
  async votes(day){if(!/^\d{4}-\d{2}-\d{2}$/.test(day))throw Error('Invalid day');return this.env.DISCORD_BOT.get(this.env.DISCORD_BOT.idFromName('INTF')).operationsRead(day);}
}

export class SecurityAPI extends WorkerEntrypoint { async onlineCount(){try{if(!this.env.DISCORD_TOKEN)return null;const r=await fetch(API+"/guilds/"+GUILD_ID+"?with_counts=true",{headers:{Authorization:"Bot "+this.env.DISCORD_TOKEN},signal:AbortSignal.timeout(5000)});if(!r.ok)return null;const x=await r.json();return Number.isInteger(x.approximate_presence_count)&&x.approximate_presence_count>=0?x.approximate_presence_count:null;}catch{return null;}}  async execute(actor,input){return this.env.DISCORD_BOT.get(this.env.DISCORD_BOT.idFromName("INTF")).securityCenter(actor,input);} }
