import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GM_CONFIRM_CHANNEL, GM_CONFIRM_GUILD, GM_CONFIRM_ROLE, eligibleGMs, requestGMConfirmations, parseGMConfirmation, isAuthorizedGM, recordGMConfirmation, confirmationResult} from '../src/gm-confirmation.js';
const day='2026-12-30',a='123456789012345678',b='223456789012345678',c='323456789012345678',d='423456789012345678';
class Storage extends Map {
  async put(k,v){this.set(k,structuredClone(v));}
  async list({prefix}){return new Map([...this].filter(([k])=>k.startsWith(prefix)));}
}
const members=[
  {id:a,units:['GM','ALPHA'],vote:'Disponible'},
  {id:b,unit:'GM',vote:'Disponible'},
  {id:c,unit:'GM',vote:'Absent'},
  {id:d,unit:'ALPHA',vote:'Disponible'}
];
function fixture(){
  const storage=new Storage(), posts=[];
  storage.set('op14:'+day,{message:'poll'});
  for(const m of members)storage.set(`vote14:${day}:${m.id}`,m.vote);
  const send=async body=>{posts.push(body);return {id:String(posts.length)};};
  const invite=(rows=members,open=true)=>requestGMConfirmations(storage,day,rows,send,()=>open);
  const interaction=(id=a,value='yes',overrides={})=>({
    type:3,id:'100000000000000000',guild_id:GM_CONFIRM_GUILD,channel_id:GM_CONFIRM_CHANNEL,
    member:{user:{id},roles:[GM_CONFIRM_ROLE]},
    message:{id:id===a?'1':'2'},data:{custom_id:`intf-gm:${day}:${id}:${value}`},...overrides
  });
  const reply=(i,minute=1030,today=day)=>recordGMConfirmation(storage,i,parseGMConfirmation(i),{day:today,minute});
  return {storage,posts,invite,interaction,reply};
}
test('only positive GM voters are selected; personal pings and per-user buttons, no duplicate',async()=>{
  const f=fixture();assert.deepEqual(eligibleGMs([...members,members[0]]),[a,b]);
  await f.invite();await f.invite();assert.equal(f.posts.length,2);
  for(const [index,id] of [a,b].entries()){
    const p=f.posts[index];
    assert.deepEqual(p.allowed_mentions,{parse:[],users:[id],roles:[]});
    assert.ok(p.content.includes('<@'+id+'>'));
    assert.equal(p.content.includes('<@&'),false);
    assert.ok(p.components[0].components.every(c=>c.custom_id.includes(id)));
    assert.ok(p.enforce_nonce&&p.nonce.length<=25);
  }
  assert.notEqual(f.posts[0].nonce,f.posts[1].nonce);
});
test('no invitation without positive GM votes; no new requests after cutoff; late eligible voter invited once',async()=>{
  const f=fixture();await f.invite(members.slice(2));assert.equal(f.posts.length,0);
  await f.invite(members,false);assert.equal(f.posts.length,0);
  await f.invite([members[0]]);await f.invite(members);assert.equal(f.posts.length,2);
});
test('identity, role, guild, channel, message and vote must match; no admin bypass',async()=>{
  const f=fixture();await f.invite();
  const i=f.interaction();
  for(const bad of [
    {...i,member:{user:{id:b},roles:[GM_CONFIRM_ROLE]}},
    {...i,member:{user:{id:a},roles:[],permissions:'8'}},
    {...i,channel_id:'wrong'},
    {...i,guild_id:'wrong'},
    {...i,message:{id:'wrong'}}
  ])assert.equal(await f.reply(bad),'unauthorized');
  assert.equal(await f.reply(f.interaction(c)),'unauthorized');
  assert.equal(isAuthorizedGM(i,parseGMConfirmation(i)),true);
  f.storage.set(`vote14:${day}:${a}`,'Absent');
  assert.equal(await f.reply(i),'not-available');
  assert.equal(await confirmationResult(f.storage,day),'cancelled');
});
test('one positive confirmation is sufficient even with another GM refusing',async()=>{
  const f=fixture();await f.invite();
  assert.equal(await f.reply(f.interaction(a,'no')),'no');
  assert.equal(await f.reply(f.interaction(b,'yes')),'yes');
  assert.equal(await confirmationResult(f.storage,day),'confirmed');
});
test('no answer, all refusals or no GM yields cancellation',async()=>{
  const f=fixture();assert.equal(await confirmationResult(f.storage,day),'cancelled');
  await f.invite();assert.equal(await confirmationResult(f.storage,day),'cancelled');
  await f.reply(f.interaction(a,'no'));await f.reply(f.interaction(b,'no'));
  assert.equal(await confirmationResult(f.storage,day),'cancelled');
});
test('responses may be corrected before 18h, duplicates and out-of-order interactions ignored',async()=>{
  const f=fixture();await f.invite();const first=f.interaction(a,'yes');
  assert.equal(await f.reply(first),'yes');
  const second=f.interaction(a,'no',{id:'100000000000000001'});
  assert.equal(await f.reply(second),'no');
  assert.equal(await f.reply(first),'superseded');
  assert.equal(await f.reply(second),'superseded');
  assert.equal(await confirmationResult(f.storage,day),'cancelled');
});
test('only the current day from 17h inclusive to 18h exclusive; frozen or previously announced operation rejected',async()=>{
  const f=fixture();await f.invite();const i=f.interaction();
  for(const t of [1019,1080,1100])assert.equal(await f.reply(i,t),'closed');
  assert.equal(await f.reply(i,1020,'2026-12-31'),'closed');
  assert.equal(await f.reply(i,1079),'yes');
  f.storage.set('op14:'+day,{message:'poll',gmDecision:'confirmed'});
  assert.equal(await f.reply(f.interaction(a,'no',{id:'100000000000000001'})),'closed');
  f.storage.set('op14:'+day,{message:'poll',announced:true});
  assert.equal(await f.reply(i),'closed');
});
