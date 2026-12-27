import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULTS,effectiveConfig,mergeConfig,detect,nextInfraction,messageRow} from '../src/security-logic.js';
import {securityEvent} from '../src/security.js';
const G='1338461153847672856',member='123456789012345678',channel='223456789012345678';
class Storage extends Map{
 async put(k,v){this.set(k,structuredClone(v));}
 async transaction(fn){return fn(this);}
}
const rows=(n,step=500,extra={})=>Array.from({length:n},(_,i)=>({id:String(i),ch:'a',at:100000+i*step,hash:String(i),mentions:0,link:false,...extra}));
test('stored old thresholds are normalized and new defaults are enforced',()=>{
 assert.deepEqual(effectiveConfig(),DEFAULTS);
 assert.deepEqual(effectiveConfig({flood:1,repeat:1,multisalon:1,mentions:1,raid:1}),DEFAULTS);
 assert.equal(effectiveConfig({flood:10}).flood,10);
 assert.throws(()=>mergeConfig({}, {flood:1}));
 assert.equal(mergeConfig({flood:10},{links:5}).flood,10);
});
test('one message never triggers regardless of mentions, links or repeated roles',()=>{
 const r=rows(1,1000,{mentions:50,link:true});
 assert.equal(detect(r,DEFAULTS),null);
 assert.equal(messageRow({content:'hey @everyone',mention_everyone:true},100).mentions,1);
});
test('rapid flood and sustained flood respect exact boundaries',()=>{
 assert.equal(detect(rows(6),DEFAULTS),null);
 assert.equal(detect(rows(7),DEFAULTS).reason,'Spam rapide');
 assert.equal(detect(rows(11,1200),DEFAULTS),null);
 assert.equal(detect(rows(12,1200),DEFAULTS).reason,'Flood');
});
test('repeat and multisalon require at least four matching messages within 30 seconds',()=>{
 assert.equal(detect(rows(3,5000,{hash:'same'}),DEFAULTS),null);
 assert.equal(detect(rows(4,5000,{hash:'same'}),DEFAULTS).reason,'Messages répétitifs');
 assert.equal(detect(rows(4,5000,{hash:'same'}).map((r,i)=>({...r,ch:String(i%3)})),DEFAULTS).reason,'Spam multisalon');
 assert.equal(detect(rows(4,11000,{hash:'same'}),DEFAULTS),null);
});
test('mentions and hyperlinks require multiple messages',()=>{
 assert.equal(detect(rows(2,5000,{mentions:3}),DEFAULTS).reason,'Mentions abusives');
 assert.equal(detect(rows(3,4000,{link:true}),DEFAULTS),null);
 assert.equal(detect(rows(4,4000,{link:true}),DEFAULTS).reason,'Spam de liens');
});
test('progressive penalties reset when prior infractions are older than 24h',()=>{
 let h=[],minutes=[];
 for(let i=0;i<5;i++){const p=nextInfraction(h,100000+i*60000);h=p.history;minutes.push(p.minutes);}
 assert.deepEqual(minutes,[0,5,30,120,120]);
 assert.equal(nextInfraction(h,100000+4*60000+86400000).level,1);
});
test('integration: duplicate Gateway deliveries, isolated messages, cooldown and progressive warning',async()=>{
 const store=new Storage(),messages=[],mock={DISCORD_TOKEN:'test'};
 const original=globalThis.fetch;
 globalThis.fetch=async(url,o)=>{
  messages.push([url,o.method,o.body?JSON.parse(o.body):null]);
  if(o.method==='DELETE')return new Response(null,{status:204});
  if(o.method==='GET')return Response.json({user:{id:member},roles:[]});
  return Response.json({id:'msg'});
 };
 const evt=(i,at,extra={})=>securityEvent(mock,store,'MESSAGE_CREATE',{guild_id:G,id:String(i),author:{id:member},channel_id:channel,member:{roles:[]},content:'msg '+i,...extra},at);
 try{
  store.set('security:config',{flood:1,repeat:1,mentions:1,multisalon:1});
  await evt(0,100000,{content:'discord.gg/test',mention_everyone:true});await evt(0,100001);
  assert.equal(messages.length,0);
  for(let i=1;i<=5;i++)await evt(i,100000+i*500);
  assert.equal(messages.length,0);
  await evt(6,103000);
  assert.equal(messages.filter(x=>x[1]==='DELETE'||x[1]==='PATCH').length,0);
  assert.equal(messages.filter(x=>x[1]==='POST').length,2);
  await evt(6,103001);await evt(7,103002);
  assert.equal(messages.length,2);
  for(let i=10;i<17;i++)await evt(i,170000+(i-10)*400);
  assert.equal(messages.filter(x=>x[1]==='DELETE').length,7);
  assert.equal(messages.filter(x=>x[1]==='PATCH').length,1);
  assert.equal(store.get('security:infractions:v2:'+member).length,2);
 }finally{globalThis.fetch=original;}
});
