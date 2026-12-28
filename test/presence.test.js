import {test} from 'node:test';
import assert from 'node:assert/strict';
import {configuration,presenceTick,renderReport} from '../src/presence.js';
import {localHour} from '../src/presence-logic.js';
const day='2026-12-21',at=localHour(day,21),a='123456789012345678',b='223456789012345678',x='12345678-0000-0000-0000-123456789abc',y='12345678-0000-0000-0000-123456789abd';
class Storage extends Map{async put(k,v){this.set(k,structuredClone(v));}async list({prefix}){return new Map([...this].filter(([k])=>k.startsWith(prefix)));}async delete(k){if(Array.isArray(k))k.forEach(x=>super.delete(x));else super.delete(k);}}
function fixture(){
 const storage=new Storage();
 storage.set('op14:'+day,{status:'confirmed',final:[{id:a,vote:'Disponible'},{id:b,vote:'Absent'}]});
 let now=at,ids=[x],calls=0;
 const env={PRESENCE_MODE:'active',INTF_PRESENCE:{async snapshot(){calls++;return {ok:true,updated:new Date(now).toISOString(),players:ids.length,gameIds:ids};}},PRESENCE_ID_MAP:JSON.stringify({[a]:x,[b]:y})};
 const notices=[];
 const tick=async(t,gameIds)=>{now=t;ids=gameIds;return presenceTick(env,storage,t,{clock:()=>t,publish:async(_e,_s,_c,r,p)=>notices.push({r,p})});};
 return {storage,env,tick,notices,calls:()=>calls};
}
test('disabled by default, invalid and duplicate mapping rejected',async()=>{
 const f=fixture();f.env.PRESENCE_MODE='disabled';
 assert.equal((await f.tick(at,[x])).status,'disabled');assert.equal(f.calls(),0);
 f.env.PRESENCE_MODE='active';f.env.PRESENCE_ID_MAP=JSON.stringify({[a]:x,[b]:x});
 assert.equal(configuration(f.env),null);assert.equal((await f.tick(at,[x])).status,'disabled');
});
test('all-day poll and no re-poll in same minute, no change to voting data',async()=>{
 const f=fixture(),votes=structuredClone(f.storage.get('op14:'+day));
 await f.tick(at-36000000,[x]);await f.tick(at-36000000+1000,[x]);
 assert.equal(f.calls(),1);
 for(let i=0;i<63;i++)await f.tick(at+i*60000,i<20?[x]:[y]);
 const s=f.storage.get('presence:v1:report:'+day+':start');
 const e=f.storage.get('presence:v1:report:'+day+':end');
 assert.equal(s.rows[0].start,'online');assert.equal(s.rows[0].end,'unknown');
 assert.equal(e.rows[0].attendance,'observed');assert.equal(e.rows[0].end,'not_observed');
 assert.equal(e.rows[1].vote,'Absent');assert.equal(e.rows[1].end,'online');
 assert.equal(e.rows[0].dayFirst,at-36000000);assert.equal(f.notices.length,0);
 assert.deepEqual(f.storage.get('op14:'+day),votes);
 assert.ok(JSON.stringify(renderReport(e,'end')).includes('🔴 Absent'));
});
test('cancelled or not finalized never produces report; empty/missing service never implies nonattendance',async()=>{
 const f=fixture();f.storage.set('op14:'+day,{status:'cancelled',final:[]});
 await f.tick(at+120000,[]);assert.equal(f.storage.has('presence:v1:report:'+day+':start'),false);
 f.storage.set('op14:'+day,{status:'confirmed',final:[{id:a,vote:'Disponible'}]});
 f.env.INTF_PRESENCE.snapshot=async()=>({ok:false,stage:'roster_mapping_unconfirmed'});
 await f.tick(at+3720000,[]);
 const e=f.storage.get('presence:v1:report:'+day+':end');
 assert.equal(e.rows[0].attendance,'unknown');
});
test('old state and report retention',async()=>{
 const f=fixture();f.storage.set('presence:v1:day:2026-12-01',{});f.storage.set('presence:v1:report:2026-10-01:end',{});
 await f.tick(at-6000000,[x]);assert.equal(f.storage.has('presence:v1:day:2026-12-01'),false);assert.equal(f.storage.has('presence:v1:report:2026-10-01:end'),false);
});
test('publishing fails closed for public channel and deduplicates private report',async()=>{
 const f=fixture(),channel='323456789012345678';
 f.env.PRESENCE_REPORT_CHANNEL=channel;f.env.DISCORD_TOKEN='mock';
 let current=at,posts=0,hidden=false;
 f.env.INTF_PRESENCE.snapshot=async()=>({ok:true,updated:new Date(current).toISOString(),players:1,gameIds:[x]});
 const original=globalThis.fetch;
 globalThis.fetch=async(url,options)=>{
  if(options.method==='POST'){posts++;const body=JSON.parse(options.body);assert.deepEqual(body.allowed_mentions,{parse:[]});assert.equal(body.enforce_nonce,true);assert.equal(body.embeds.length,1);assert.ok(body.embeds[0].title.includes("POINTAGE"));return Response.json({id:'m'+posts});}
  return Response.json({guild_id:'1338461153847672856',type:0,permission_overwrites:hidden?[{type:0,id:'1338461153847672856',deny:'1024'}]:[]});
 };
 try{
  for(const i of [0,1,2,3,4]){current=at+i*60000; if(i>=3)hidden=true;await presenceTick(f.env,f.storage,current,{clock:()=>current});}
  assert.equal(posts,1);
  assert.equal(f.storage.get('presence:v1:posted:'+day+':start').done,true);
 }finally{globalThis.fetch=original;}
});

test('RH mapping and accepted snapshot emit aggregate diagnostics without identifiers',async()=>{
 const f=fixture();f.env.INTF_RH_DISTINCTIONS={async presenceMapping(){return {[a]:x,[b]:y};}};
 const logs=[],original=console.info;console.info=(...args)=>logs.push(args);
 try{await f.tick(at,[x,'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa']);}
 finally{console.info=original;}
 assert.deepEqual(JSON.parse(logs[0][1]),{source:'RH',linkedMembers:2});
 assert.deepEqual(JSON.parse(logs[1][1]),{players:2,matched:1,unmatched:1});
 assert.ok(!JSON.stringify(logs).includes(x));
});
test('compact report groups frozen units, no nonvoter entries or pings, preserves uncertainty',()=>{
 const rows=[
  {id:a,name:'Cowboy',unit:'BRAVO',vote:'Disponible',start:'online',end:'not_observed',attendance:'observed',observedMinutes:12},
  {id:b,name:'Étoile',units:['GM','ALPHA'],vote:'Absent',start:'unknown',end:'unknown',attendance:'unknown'},
  {id:'323456789012345678',name:'Invisible',unit:'U0',vote:'Sans réponse',start:'online',attendance:'observed'},
  {id:'423456789012345678',name:'Recrue',unit:'U0',vote:'Incertain',start:'unmapped',end:'unmapped',attendance:'unmapped'}
 ];
 const out=renderReport({day,rows,complete:false},'end'),json=JSON.stringify(out);
 assert.equal(out.length,1);assert.ok(json.includes('ALPHA'));assert.ok(json.includes('BRAVO'));assert.ok(json.includes('U0'));
 assert.ok(json.includes('Cowboy'));assert.ok(json.includes('12 min'));assert.ok(json.includes('Non déterminé'));assert.ok(json.includes('Non lié'));
 assert.ok(!json.includes('Invisible'));assert.ok(json.includes('1 sans vote'));assert.ok(!json.includes('<@'));
});
test('large roster stays within Discord embed limits and every voter appears exactly once',()=>{
 const rows=Array.from({length:500},(_,i)=>({id:String(100000000000000000n+BigInt(i)),name:'Opérateur '+i+' '+ 'A'.repeat(60),unit:'BRAVO',vote:'Disponible',start:'online',end:'online',attendance:'observed',observedMinutes:50}));
 const out=renderReport({day,rows,complete:true},'end');
 assert.ok(out.length>1);
 for(const e of out){assert.ok(e.fields.length<=25);assert.ok(e.fields.every(f=>f.value.length<=1024&&f.name.length<=256));assert.ok(e.title.length+e.description.length+e.footer.text.length+e.fields.reduce((n,f)=>n+f.name.length+f.value.length,0)<=6000);}
 assert.equal(out.flatMap(e=>e.fields).flatMap(f=>f.value.match(/\*\*Opérateur /g)||[]).length,500);
});

test('Kova RPC opt-in, RH UUID matching, partial report, aggregate diagnostics only',async()=>{
 const f=fixture();
 f.env.INTF_RH_DISTINCTIONS={async presenceMapping(){return {[a]:x,[b]:y};}};
 let t=at, visible=[x];
 f.env.INTF_PRESENCE.snapshot=async(options)=>{
  assert.deepEqual(options,{acceptPartial:true});
  return {ok:true,source:'kova_staff',coverage:'partial',updated:new Date(t).toISOString(),players:visible.length,gameIds:visible};
 };
 const logs=[],original=console.info;console.info=(...args)=>logs.push(args);
 try{
  for(let i=0;i<=62;i++){t=at+i*60000;visible=i<20?[x]:[];await presenceTick(f.env,f.storage,t,{clock:()=>t});}
 }finally{console.info=original;}
 const start=f.storage.get('presence:v1:report:'+day+':start');
 const end=f.storage.get('presence:v1:report:'+day+':end');
 assert.equal(start.rows[0].start,'online');assert.equal(start.rows[1].start,'unknown');
 assert.equal(end.rows[0].attendance,'observed');assert.equal(end.rows[0].end,'unknown');
 assert.equal(end.rows[1].attendance,'unknown');assert.equal(end.complete,false);assert.equal(end.partial,true);
 assert.ok(JSON.stringify(renderReport(end,'end')).includes('Source Kova partielle'));
 assert.deepEqual(JSON.parse(logs[1][1]),{source:'kova_staff',coverage:'partial',observedPlayers:1,matched:1,unmatched:0});
 assert.ok(!JSON.stringify(logs).includes(x));assert.ok(!JSON.stringify(logs).includes(y));
});
