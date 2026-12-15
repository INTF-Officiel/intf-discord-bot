// INTF media notifications — independent state in existing Durable Object.
const ROLE='1338770019798089749';
const LIVE='1338547563032350843', MEDIA='1338547634217947187';
const STREAMERS=['sonny_quinn_fr','twdrago18','m_nivek4340','redsky_8313'];
const ARTIST='7kqTlMxbcH4ZICtEkCj97R';
const KEY='media:v1:';
async function json(url, options={}) {
  const r=await fetch(url,options);
  if(!r.ok) throw Error('HTTP '+r.status+' '+new URL(url).hostname);
  return r.json();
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
  if(!env.TWITCH_CLIENT_ID||!env.TWITCH_CLIENT_SECRET)return;
  const t=await token('https://id.twitch.tv/oauth2/token',{client_id:env.TWITCH_CLIENT_ID,client_secret:env.TWITCH_CLIENT_SECRET,grant_type:'client_credentials'});
  const q=new URLSearchParams();for(const name of STREAMERS)q.append('user_login',name);
  const result=await json('https://api.twitch.tv/helix/streams?'+q,{headers:{'Client-Id':env.TWITCH_CLIENT_ID,Authorization:'Bearer '+t.access_token}});
  if(!Array.isArray(result.data))throw Error('Twitch response invalid');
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
  if(!prior){await storage.put(key,items.map(x=>x.id));return;}
  for(const item of [...items].reverse()){
    if(ids.has(item.id))continue;
    await send(item);ids.add(item.id);await storage.put(key,[...ids]);
  }
}
async function tiktok(env,storage,account,secret){
  if(!env[secret])return;
  const result=await json('https://open.tiktokapis.com/v2/video/list/?fields=id,title,video_description,share_url,cover_image_url,create_time',{method:'POST',headers:{Authorization:'Bearer '+env[secret],'Content-Type':'application/json'},body:JSON.stringify({max_count:20})});
  if(result.error?.code!=='ok'||!Array.isArray(result.data?.videos))throw Error('TikTok API '+(result.error?.code||'invalid response'));
  await publishNew(env,storage,KEY+'tiktok:'+account,result.data.videos,async v=>{
    const url='https://www.tiktok.com/@'+account+'/video/'+v.id;
    const embed={title:'🎬 Nouvelle vidéo TikTok — @'+account,url,color:0x00D9D5,description:(v.title||v.video_description||'Une nouvelle vidéo est disponible.').slice(0,1000)};
    if(v.cover_image_url)embed.image={url:v.cover_image_url};
    await announce(env,MEDIA,'tiktok',v.id,embed,'Voir la vidéo');
  });
}
async function spotify(env,storage){
  if(!env.SPOTIFY_CLIENT_ID||!env.SPOTIFY_CLIENT_SECRET)return;
  const t=await token('https://accounts.spotify.com/api/token',{grant_type:'client_credentials'},{Authorization:'Basic '+btoa(env.SPOTIFY_CLIENT_ID+':'+env.SPOTIFY_CLIENT_SECRET)});
  const result=await json('https://api.spotify.com/v1/artists/'+ARTIST+'/albums?include_groups=album,single&market=FR&limit=10',{headers:{Authorization:'Bearer '+t.access_token}});
  if(!Array.isArray(result.items))throw Error('Spotify response invalid');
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
