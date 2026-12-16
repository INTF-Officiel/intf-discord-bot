// INTF media notifications — independent state in existing Durable Object.
const ROLE='1338770019798089749';
const LIVE='1338547563032350843', MEDIA='1338547634217947187';
const STREAMERS=['sonny_quinn_fr','twdrago18','m_nivek4340','redsky_8313'];
const ARTIST='7kqTlMxbcH4ZICtEkCj97R';
const KEY='media:v1:';
async function json(url, options={}) {
  const r=await fetch(url,options);
  if(!r.ok) throw Error('HTTP '+r.status+' '+new URL(url).hostname);
  console.log('[MEDIA] '+new URL(url).hostname+' HTTP '+r.status); return r.json();
}
async function token(url, params, headers={}) {
  return json(url,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',...headers},body:new URLSearchParams(params)});
}
async function announce(env, channel, platform, id, embed, label) {
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(platform+':'+id));
  const nonce=Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,25);
  await json('https://discord.com/api/v10/channels/'+channel+'/messages',{
    method:'POST',headers:{Authorization:'Bot '+env.DISCORD_TOKEN,'Content-Type':'application/json'},
    body:JSON.stringify({content:'<@&'+ROLE+'>',allowed_mentions:{parse:[],roles:[ROLE]},embeds:[{...embed,footer:{text:'INTF — Communication officielle'}}],components:[{type:1,components:[{type:2,style:5,label,url:embed.url}]}],nonce,enforce_nonce:true})
  });
}
async function twitch(env, storage) {
  if(!env.TWITCH_CLIENT_ID||!env.TWITCH_CLIENT_SECRET){console.log('[TWITCH] Identifiants manquants');return;}
  const t=await token('https://id.twitch.tv/oauth2/token',{client_id:env.TWITCH_CLIENT_ID,client_secret:env.TWITCH_CLIENT_SECRET,grant_type:'client_credentials'});
  const q=new URLSearchParams();for(const name of STREAMERS)q.append('user_login',name);
  const result=await json('https://api.twitch.tv/helix/streams?'+q,{headers:{'Client-Id':env.TWITCH_CLIENT_ID,Authorization:'Bearer '+t.access_token}});
  if(!Array.isArray(result.data))throw Error('Twitch response invalid'); console.log('[TWITCH] '+result.data.length+' live(s) sur '+STREAMERS.length+' comptes');
  for(const name of STREAMERS){
    const stream=result.data.find(s=>s.user_login.toLowerCase()===name);
    if(!stream)continue;
    const key=KEY+'twitch:'+name;
    if(await storage.get(key)===stream.id)continue;
    const url='https://www.twitch.tv/'+name;
    const embed={title:'🔴 '+stream.user_name+' est en direct !',url,color:0x9146FF,description:(stream.title||'Live Twitch').slice(0,1000),fields:[{name:'Jeu',value:stream.game_name||'Non renseigné',inline:true}]};
    if(stream.thumbnail_url)embed.image={url:stream.thumbnail_url.replace('{width}','1280').replace('{height}','720')+'?t='+Date.now()};
    await announce(env,LIVE,'twitch',stream.id,embed,'Regarder le live');
    await storage.put(key,stream.id);
  }
}
async function publishNew(env,storage,key,items,send){
  const prior=await storage.get(key);
  const ids=new Set(prior||[]);
  if(!prior){await storage.put(key,items.map(x=>x.id));console.log('[MEDIA] Initialisation '+key+' : '+items.length+' éléments sans annonce');return;} console.log('[MEDIA] '+key+' : '+items.filter(x=>!ids.has(x.id)).length+' nouveautés');
  for(const item of [...items].reverse()){
    if(ids.has(item.id))continue;
    await send(item);ids.add(item.id);await storage.put(key,[...ids]);
  }
}
async function tiktok(env,storage,account,secret){
  const access=await tiktokAccess(env,storage,account); if(!access){console.log('[TIKTOK] @'+account+' non connecté');return;}
  const result=await json('https://open.tiktokapis.com/v2/video/list/?fields=id,title,video_description,share_url,cover_image_url,create_time',{method:'POST',headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify({max_count:20})});
  if(result.error?.code!=='ok'||!Array.isArray(result.data?.videos))throw Error('TikTok API '+(result.error?.code||'invalid response'));
  console.log('[TIKTOK] @'+account+' : '+result.data.videos.length+' vidéos récupérées'); await publishNew(env,storage,KEY+'tiktok:'+account,result.data.videos,async v=>{
    const url=typeof v.share_url==='string'&&/^https:\/\/www\.tiktok\.com\//.test(v.share_url)?v.share_url:'https://www.tiktok.com/@'+account+'/video/'+v.id;
    const embed={title:'🎬 Nouvelle vidéo TikTok — @'+account,url,color:0x00D9D5,description:(v.title||v.video_description||'Une nouvelle vidéo est disponible.').slice(0,1000)};
    if(v.cover_image_url)embed.image={url:v.cover_image_url};
    await announce(env,MEDIA,'tiktok',v.id,embed,'Voir la vidéo');
  });
}
async function spotify(env,storage){
  if(!env.SPOTIFY_CLIENT_ID||!env.SPOTIFY_CLIENT_SECRET){console.log('[SPOTIFY] Identifiants manquants');return;}
  const t=await token('https://accounts.spotify.com/api/token',{grant_type:'client_credentials'},{Authorization:'Basic '+btoa(env.SPOTIFY_CLIENT_ID+':'+env.SPOTIFY_CLIENT_SECRET)});
  const result=await json('https://api.spotify.com/v1/artists/'+ARTIST+'/albums?include_groups=album,single&market=FR&limit=10',{headers:{Authorization:'Bearer '+t.access_token}});
  if(!Array.isArray(result.items))throw Error('Spotify response invalid'); console.log('[SPOTIFY] '+result.items.length+' sorties récupérées');
  await publishNew(env,storage,KEY+'spotify:'+ARTIST,result.items,async a=>{
    const embed={title:'🎧 Nouvelle sortie Spotify',url:'https://open.spotify.com/album/'+a.id,color:0x1DB954,description:'**'+a.name+'**\n'+(a.artists||[]).map(x=>x.name).join(', ')};
    if(a.images?.[0]?.url)embed.image={url:a.images[0].url};
    await announce(env,MEDIA,'spotify',a.id,embed,'Écouter sur Spotify');
  });
}
export async function mediaTick(env,storage){
  const now=Date.now();const last=await storage.get(KEY+'last')||0;
  if(now-last<115000)return;
  await storage.put(KEY+'last',now);
  for(const [name,fn] of [['Twitch',()=>twitch(env,storage)],['TikTok INTF',()=>tiktok(env,storage,'intf_rp','TIKTOK_INTF_ACCESS_TOKEN')],['TikTok Sonny',()=>tiktok(env,storage,'sonny_quinn_fr','TIKTOK_SONNY_ACCESS_TOKEN')],['Spotify',()=>spotify(env,storage)]]){
    try{await fn();}catch(e){console.error('INTF MEDIA '+name,e.message);}
  }
}

const CALLBACK='https://www.intf-rp-officiel.com/auth/tiktok/callback';
const ACCOUNTS=['intf_rp','sonny_quinn_fr'];
const tokenKey=a=>KEY+'oauth:'+a;
async function exchange(env,params){
  const t=await token('https://open.tiktokapis.com/v2/oauth/token/',{client_key:env.TIKTOK_CLIENT_KEY,client_secret:env.TIKTOK_CLIENT_SECRET,...params});
  if(!t.access_token||!t.refresh_token||!t.open_id||!Number(t.expires_in))throw Error('TikTok token response invalid');
  if(!String(t.scope||'').split(',').includes('video.list'))throw Error('TikTok video.list not granted');
  return {...t,expires_at:Date.now()+Number(t.expires_in)*1000};
}
async function tiktokAccess(env,storage,account){
  const t=await storage.get(tokenKey(account));
  if(!t)return null;
  if(t.expires_at>Date.now()+300000)return t.access_token;
  const fresh=await exchange(env,{grant_type:'refresh_token',refresh_token:t.refresh_token});
  if(fresh.open_id!==t.open_id)throw Error('TikTok identity mismatch');
  const saved=await storage.transaction(async tx=>{const current=await tx.get(tokenKey(account));if(!current||current.refresh_token!==t.refresh_token)return false;await tx.put(tokenKey(account),fresh);return true;});if(!saved)return null;
  console.log('[TIKTOK] Token renouvelé @'+account);
  return fresh.access_token;
}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const managerLink='<p><a href="/auth/tiktok/connect?v=114">Retour au gestionnaire</a></p>';
async function profile(access){const r=await json('https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name',{headers:{Authorization:'Bearer '+access}});if(r.error?.code!=='ok'||!r.data?.user?.open_id)throw Error('TikTok user.info indisponible');return r.data.user;}
const page=(body,status=200)=>new Response(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>INTF — TikTok</title><style>body{background:#101612;color:#eee;font:18px system-ui;max-width:620px;margin:60px auto;padding:24px}input,select,button{padding:12px;margin:8px 0;max-width:100%}button{background:#c6a04b;border:0;cursor:pointer}a{color:#e1bd68}section{border:1px solid #536054;padding:16px;margin:16px 0}</style><h1>INTF — TikTok Manager V1.1.4</h1>${body}</html>`,{status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'same-origin','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://www.tiktok.com; frame-ancestors 'none'; base-uri 'none'"}});
export async function tiktokAuth(request,env,storage){
  const u=new URL(request.url);
  if(u.hostname!=='www.intf-rp-officiel.com')return page('Hôte non autorisé.',403);
  const required = ['TIKTOK_CLIENT_KEY','TIKTOK_CLIENT_SECRET','TIKTOK_SETUP_KEY'];
  const missing = required.filter(name => typeof env[name] !== 'string' || !env[name].trim());
  for (const name of required) console.log('[TIKTOK] '+name+' : '+(missing.includes(name)?'MANQUANT':'OK'));
  if(missing.length)return page('Configuration indisponible.',503);
  if(u.pathname==='/auth/tiktok/connect'){
    if(request.method==='GET')return page('<form method="post" action="/auth/tiktok/connect?action=status"><label>Clé administrateur <input type="password" name="key" required></label><button>Afficher les associations</button></form><hr><form method="post" action="/auth/tiktok/connect?account=intf_rp"><p><strong>@intf_rp</strong></p><label>Clé administrateur <input type="password" name="key" required></label><button>Connecter INTF</button></form><hr><form method="post" action="/auth/tiktok/connect?account=sonny_quinn_fr"><p><strong>@sonny_quinn_fr</strong></p><label>Clé administrateur <input type="password" name="key" required></label><button>Connecter Sonny</button></form><p>Connectez-vous au compte TikTok correspondant au choix.</p>');
    if(request.method!=='POST')return page('Méthode refusée.',405);
    if(request.headers.get('Origin')!=='https://www.intf-rp-officiel.com'){console.warn('[TIKTOK] Formulaire refusé : origine absente ou non autorisée');return page('Requête refusée : origine non autorisée. Rechargez la page de connexion.',403);}
    const f=await request.formData(), account=u.searchParams.get('account');
    if(f.get('key')!==env.TIKTOK_SETUP_KEY)return page('Accès refusé.',403);
    const action=u.searchParams.get('action');
    if(action==='status'){
      let html='';
      for(const a of ACCOUNTS){
        const t=await storage.get(tokenKey(a));let details='Non connecté';
        if(t){details='Identifiant enregistré : …'+esc(t.open_id.slice(-8));
          try{const access=await tiktokAccess(env,storage,a);const user=await profile(access);details+='<br>Nom affiché TikTok : '+esc(user.display_name)+'<br>Identité : '+(user.open_id===t.open_id?'cohérente':'incohérente');
          const r=await json('https://open.tiktokapis.com/v2/video/list/?fields=id,share_url',{method:'POST',headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify({max_count:20})});
          if(r.error?.code!=='ok'||!Array.isArray(r.data?.videos))throw Error('Liste vidéos indisponible');details+='<br>Vidéos récupérées : '+r.data.videos.length;
          if(r.data.videos[0]?.share_url)details+='<br>Dernière vidéo : '+esc(r.data.videos[0].share_url);
          }catch(e){details+='<br>Diagnostic : '+esc(e.message);}}
        html+='<section><strong>@'+a+'</strong><p>'+details+'</p>'+(t?'<form method="post" action="/auth/tiktok/connect?action=reset&account='+a+'"><label>Clé administrateur <input type="password" name="key" required></label><label><input type="checkbox" name="confirm" value="yes" required> Confirmer la suppression locale de cette association</label><button>Déconnecter @'+a+'</button></form>':'')+'</section>';
      }return page(html+managerLink);
    }
    if(!ACCOUNTS.includes(account))return page('Profil invalide.',400);
    if(action==='reset'){
      if(f.get('confirm')!=='yes')return page('Confirmation requise.',400);
      await storage.transaction(async tx=>{await tx.delete(tokenKey(account));await tx.delete(KEY+'tiktok:'+account);});
      console.log('[TIKTOK] Association locale supprimée @'+account);
      return page('Association locale supprimée pour @'+account+'. Les vidéos seront initialisées sans annonce lors de la prochaine connexion.'+managerLink);
    }
    if(action)return page('Action inconnue.',400);
    console.log('[TIKTOK] Connexion demandée @'+account);
    const state=crypto.randomUUID()+crypto.randomUUID();
    await storage.put(KEY+'state:'+state,{account,expires:Date.now()+600000});
    const q=new URLSearchParams({client_key:env.TIKTOK_CLIENT_KEY,scope:'user.info.basic,video.list',response_type:'code',redirect_uri:CALLBACK,state,disable_auto_auth:'1'});
    return Response.redirect('https://www.tiktok.com/v2/auth/authorize/?'+q,303);
  }
  if(request.method!=='GET')return page('Méthode refusée.',405);
  const state=u.searchParams.get('state')||'';
  if(!/^[a-f0-9-]{72}$/.test(state))return page('Session invalide.',400);
  const pending=await storage.transaction(async tx=>{const p=await tx.get(KEY+'state:'+state);await tx.delete(KEY+'state:'+state);return p;});
  if(!pending||pending.expires<Date.now()||!u.searchParams.get('code'))return page('Autorisation annulée ou expirée.',400);
  console.log('[TIKTOK] Retour OAuth @'+pending.account);
  try{
    const t=await exchange(env,{grant_type:'authorization_code',code:u.searchParams.get('code'),redirect_uri:CALLBACK});
    let identity='Nom TikTok indisponible';try{const user=await profile(t.access_token);identity=user.display_name||identity;}catch(e){console.warn('[TIKTOK] Profil indisponible',e.message);}
    const conflict=await storage.transaction(async tx=>{
      for(const a of ACCOUNTS){const old=await tx.get(tokenKey(a));if(a!==pending.account&&old?.open_id===t.open_id)return a;}
      const old=await tx.get(tokenKey(pending.account));
      if(old&&old.open_id!==t.open_id)return pending.account;
      await tx.put(tokenKey(pending.account),t);return null;
    });
    if(conflict){console.warn('[TIKTOK] Association refusée @'+pending.account+' : conflit avec @'+conflict);return page('Association refusée : identité déjà liée à @'+conflict+'. Nom affiché par TikTok : '+esc(identity)+'.'+managerLink,409);}
    console.log('[TIKTOK] Autorisation enregistrée @'+pending.account);
    return page('Autorisation enregistrée pour @'+pending.account+'. Nom affiché par TikTok : '+esc(identity)+'.'+managerLink);
  }catch(e){console.error('[TIKTOK] OAuth',e.message);return page('Échec de la connexion. Consultez les logs Cloudflare.',502);}
}
