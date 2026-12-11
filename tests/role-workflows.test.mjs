import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {createApp} from '../src/server.mjs';
import {createSnapshot,snapshotRoot} from '../src/data-snapshots.mjs';
import {nextStep} from '../web/workflows.js';
import startup from '../desktop/service-startup.cjs';

async function fixture(t){
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'role-flow-')),directory=path.join(temp,'data');
 let app;const open=async()=>app=await createApp({directory,port:0,companionProfiles:[]});await open();
 t.after(async()=>{await app.close();await fs.rm(temp,{recursive:true,force:true,maxRetries:8});});
 const state=()=>fetch(app.url+'/api/state').then(r=>r.json());
 const post=async(route,b)=>{const r=await fetch(app.url+'/api/'+route,{method:'POST',headers:{'x-together-token':(await state()).csrf},body:JSON.stringify(b)}),v=await r.json();if(!r.ok)throw Error(v.error);return v;};
 return {app,state,post,directory,restart:async()=>{await app.close();return open();}};
}
test('archive, purge, restart, and recover a single same-named companion with full chat history',async t=>{
 const {app,state,post,directory,restart}=await fixture(t),s=app.store;
 const a=s.roles()[0],b=s.saveRole({name:a.name});const other=s.memory(b.id,'B','fact','not mine');
 const m=s.memory(a.id,'A','fact','first'),n=s.memory(a.id,'B','fact','second');s.set('memoryMeta:'+n,{replaces:m});s.set('pinnedMemories:'+a.id,[m]);
 for(let i=0;i<53;i++)s.event('reply',{text:String(i)},a.id,i%2?'A':'B');
 s.event('owner_chat',{text:'the other one'},b.id,'B');
 const snap=await createSnapshot(directory),file=path.join(snapshotRoot(directory),snap.id,'together.sqlite');
 const hash=async()=>createHash('sha256').update(await fs.readFile(file)).digest('hex');const before=await hash();
 const hits=await post('storage/role-search',{query:a.name});assert.equal(hits.roles.length,2);
 const ref={id:a.id,snapshot:snap.id},preview=await post('storage/role-preview',ref);
 assert.equal(preview.worlds.reduce((n,w)=>n+w.chats,0),53);
 await post('roles/archive',{id:a.id});assert.equal((await state()).selectedRole,b.id);
 await post('roles/unarchive',{id:a.id});assert.equal(s.memories(a.id).length,2);
 await post('roles/archive',{id:a.id});await assert.rejects(post('roles/purge',{id:a.id,name:'wrong'}));
 await post('roles/purge',{id:a.id,name:a.name});assert.equal(s.role(a.id),undefined);assert.equal(s.memories(b.id)[0].id,other);
 await assert.rejects(post('storage/role-restore',{...ref,token:'stale'}));
 const copy=await post('storage/role-restore',{...ref,token:preview.token});assert.notEqual(copy.id,a.id);assert.equal((await state()).selectedRole,b.id);
 assert.equal(s.db.prepare("SELECT count(*) n FROM events WHERE role=?").get(copy.id).n,53);
 const copies=s.memories(copy.id),first=copies.find(x=>x.world==='A'),second=copies.find(x=>x.world==='B');
 assert.notEqual(first.id,m);assert.equal(s.get('memoryMeta:'+second.id).replaces,first.id);assert.deepEqual(s.get('pinnedMemories:'+copy.id),[first.id]);assert.equal(await hash(),before);
 await post('roles/archive',{id:b.id});await post('roles/archive',{id:copy.id});
 await restart();assert.deepEqual((await state()).roles,[]);assert.equal((await state()).selectedRole,null);
});
test('copy failure rolls back and does not change the selected role or backup',async t=>{
 const {app,directory,post}=await fixture(t),a=app.store.roles()[0];
 await fs.mkdir(path.join(directory,'skins'));await fs.writeFile(path.join(directory,'skins',a.id+'.png'),'fixture skin');
 const snap=await createSnapshot(directory),ref={id:a.id,snapshot:snap.id},p=await post('storage/role-preview',ref);
 app.store.db.exec("CREATE TRIGGER fail_copy BEFORE INSERT ON roles BEGIN SELECT RAISE(ABORT,'injected'); END");
 await assert.rejects(post('storage/role-restore',{...ref,token:p.token}),/injected/);
 assert.equal(app.store.roles().length,1);assert.deepEqual(await fs.readdir(path.join(directory,'skins')),[a.id+'.png']);
});
test('readiness excludes personal data; legacy state only probed for missing health endpoint',async t=>{
 const {app}=await fixture(t),v=await fetch(app.url+'/api/health').then(r=>r.json());
 assert.deepEqual(Object.keys(v).sort(),['app','ready','version']);const paths=[];
 const state=await startup.readState(12345,async url=>{paths.push(new URL(url).pathname);return paths.length===1?new Response(null,{status:404}):Response.json({app:'TogetherPlayMC'});},true);
 assert.ok(state);assert.deepEqual(paths,['/api/health','/api/state']);
});
test('homepage distinguishes matching, installed, wrong world, and live role',()=>{
 const setup={pack:{id:'p',name:'ABC'}},s={companion:{setup,profiles:[{id:'a',name:'ABC'},{id:'b',name:'Other'}]},selectedRole:'r',roles:[{id:'r',name:'Test'}]};
 const step=()=>nextStep(s)[0];assert.equal(step(),'match');Object.assign(setup,{profileId:'a',name:'ABC',canInstall:false});assert.equal(step(),'library');
 setup.canInstall=true;assert.equal(step(),'install');setup.installed=true;assert.equal(step(),'enter');
 setup.live={profileId:'b',roleId:'r'};assert.equal(step(),'wrong');setup.live.profileId='a';assert.equal(step(),'online');setup.live=null;assert.equal(step(),'enter');
});
