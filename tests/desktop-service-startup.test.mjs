import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import startup from '../desktop/service-startup.cjs';

function fixture(options={}){
 const s={time:0,readyAt:Infinity,children:[],lock:null};
 s.connect=startup.createServiceWaiter({
   probe:async()=>s.time>=s.readyAt,now:()=>s.time,owner:()=>s.lock,
   logFile:'service.log',launch:()=>{const child=new EventEmitter();s.children.push(child);return child;},
   wait:async ms=>{s.time+=ms;s.tick?.();},...options
 });
 return s;
}
test('a slow cold start succeeds in the same attempt and a warm connection launches nothing',async()=>{
 const s=fixture();s.readyAt=26000;
 await s.connect(12345);assert.equal(s.time,26000);await s.connect(12345);assert.equal(s.children.length,1);
});
test('a timeout and retry reuse the still-running child',async()=>{
 const s=fixture({timeout:1000});s.readyAt=1500;
 await assert.rejects(s.connect(12345),/等待.*超时/);
 await assert.rejects(s.connect(23456),/12345/);
 await s.connect(12345);assert.equal(s.children.length,1);
});
test('a verified existing lock waits without starting another service',async()=>{
 const s=fixture();s.lock={port:12345};s.readyAt=25000;
 await assert.rejects(s.connect(23456),/12345/);
 await s.connect(12345);assert.equal(s.children.length,0);
});
test('a child which loses the startup race does not hide the winning service',async()=>{
 const s=fixture();s.readyAt=4000;s.tick=()=>{if(s.time===500){s.lock={port:12345};s.children[0].emit('exit',1);}};
 await s.connect(12345);assert.equal(s.children.length,1);
});
test('real startup failures surface promptly and a later attempt can relaunch',async()=>{
 for(const [event,arg,expected] of [['exit',1,/退出码 1/],['error',Error('ENOENT'),/ENOENT/]]){
   const s=fixture();s.tick=()=>s.children[0].emit(event,arg);
   await assert.rejects(s.connect(12345),expected);assert.equal(s.time,500);
   s.tick=null;s.readyAt=1000;await s.connect(12345);assert.equal(s.children.length,2);
 }
});
test('only a matching successful state response is ready',async()=>{
 const probe=reply=>startup.readState(12345,async(_url,options)=>{assert.equal(options.redirect,'manual');return reply;});
 assert.equal((await probe(Response.json({app:'TogetherPlayMC'}))).app,'TogetherPlayMC');
 assert.equal(await probe(new Response(null,{status:503})),null);
 assert.equal(await startup.readState(12345,async()=>{throw Error('ECONNREFUSED');}),null);
 for(const r of [Response.json({app:'other'}),new Response('<html>other</html>'),new Response(null,{status:404}),Response.redirect('https://example.invalid')])
   await assert.rejects(probe(r),/12345.*占用/);
});
