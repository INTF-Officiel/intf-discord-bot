import {test} from 'node:test';
import assert from 'node:assert/strict';
import {voteClosed,withdrawalKey,withdrawalRoles,decideWithdrawal} from '../src/withdrawal.js';
import {confirmationResult} from '../src/gm-confirmation.js';
const day='2026-12-31',id='123456789012345678',now={day,minute:1100};
class Storage extends Map {async put(k,v){this.set(k,structuredClone(v));} async transaction(fn){return fn(this);} async list({prefix}){return new Map([...this].filter(([k])=>k.startsWith(prefix)));}}
function fixture(){const s=new Storage();s.set(withdrawalKey(day,id),{status:'pending'});s.set('op14:'+day,{final:[{id,vote:'Disponible'}]});s.set(`vote14:${day}:${id}`,'Disponible');s.set(`gm-confirm:v1:${day}:${id}`,{decision:'yes'});return s;}
const actor={user:{id:'admin'},roles:[withdrawalRoles[0]]};
test('16h inclusive, future days open',()=>{assert.equal(voteClosed(day,{day,minute:959}),false);assert.equal(voteClosed(day,{day,minute:960}),true);assert.equal(voteClosed('2027-01-01',now),false);assert.equal(voteClosed('2026-12-30',now),true);});
test('only designated roles, no administrator permission bypass',async()=>{const s=fixture();assert.equal(await decideWithdrawal(s,day,id,{user:{id:'x'},roles:[],permissions:'8'},true,now),'unauthorized');assert.equal(s.get(`vote14:${day}:${id}`),'Disponible');});
test('acceptance persists, updates frozen roster and invalidates GM, duplicate rejected',async()=>{const s=fixture();assert.equal(await decideWithdrawal(s,day,id,actor,true,now),'accepted');assert.equal(s.get(`vote14:${day}:${id}`),'Absent');assert.equal(s.get('op14:'+day).final[0].withdrawalAuthorized,true);assert.equal(await confirmationResult(s,day),'cancelled');assert.equal(await decideWithdrawal(s,day,id,actor,false,now),'closed');});
test('refusal preserves vote and GM confirmation',async()=>{const s=fixture();assert.equal(await decideWithdrawal(s,day,id,actor,false,now),'refused');assert.equal(s.get(`vote14:${day}:${id}`),'Disponible');assert.equal(await confirmationResult(s,day),'confirmed');});
