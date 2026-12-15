import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {Store} from '../src/store.mjs';
import {createApp} from '../src/server.mjs';

test('old profiles open in companion mode without starting a bot or rewriting rollback data',async t=>{
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'companion-retirement-'));
 const db=new Store(directory);
 db.set('playMode','legacy');
 const role=db.roles()[0];db.close();
 const app=await createApp({directory,port:0,companionProfiles:[]});
 t.after(async()=>{await app.close();await fs.rm(directory,{recursive:true,force:true});});
 const state=await fetch(app.url+'/api/state').then(r=>r.json());
 assert.equal(state.mode,'companion');
 assert.equal(state.managedAvailable,false);
 assert.equal(app.session,undefined);
 for(const route of ['/bridge','/api/companion/mode','/api/launch','/api/prepare','/api/practice/retry','/api/household','/api/skin','/api/start','/api/protect','/api/action','/api/permissions','/api/plans/resume']){
  const r=await fetch(app.url+route,{method:'POST',headers:{'x-together-token':state.csrf},body:'{"mode":"legacy"}'});
  assert.equal(r.status,410,route);assert.match((await r.json()).error,/退役/);
 }
 assert.equal((await fetch(app.url+'/api/stop',{method:'POST',headers:{'x-together-token':state.csrf}})).status,200);
 assert.equal(app.store.get('playMode'),'legacy');
 assert.deepEqual(app.store.role(role.id).appearance,role.appearance);
});
