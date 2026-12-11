import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {constants,copyFileSync,existsSync,mkdirSync,rmSync} from 'node:fs';
import {listSnapshots,previewSnapshot,snapshotRoot} from './data-snapshots.mjs';
import {validateRole} from './store.mjs';

const chatTypes="('owner_chat','reply')";
const memoryKeys=['memoryMeta:','memoryEvidence:','memoryRevisions:'];
const tables=['events','tasks','plans','memories','journey_entries','journey_sessions','journey_goals','journey_marks','journey_baselines','journey_media','memory_vectors','model_requests'];
const has=(db,t)=>db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(t);
function safeId(id){if(typeof id!=='string'||!/^[a-z0-9-]{1,128}$/i.test(id))throw Error('记录编号无效。');return id;}
function asset(dir,kind,id){return path.join(dir,kind,safeId(id)+(kind==='skins'?'.png':''));}
function transaction(db,fn){db.exec('BEGIN IMMEDIATE');try{const value=fn();db.exec('COMMIT');return value;}catch(e){db.exec('ROLLBACK');throw e;}}
export function recoverRoleFiles(store){
 const queue=store.get('roleFileCleanup',[]);
 for(const [kind,id] of queue){if(!['skins','journey-media'].includes(kind))throw Error('文件清理记录无效。');rmSync(asset(store.directory,kind,id),{force:true});}
 if(queue.length)store.set('roleFileCleanup',[]);
}
export function purgeRole(store,id,name){
 const r=store.role(id);if(!r?.archived||r.name!==name)throw Error('只能永久删除已归档且名称确认一致的伙伴。');
 const db=store.db;recoverRoleFiles(store);
 transaction(db,()=>{
   const media=has(db,'journey_media')?db.prepare('SELECT id FROM journey_media WHERE role=?').all(id):[];
   const files=[['skins',safeId(id)],...media.map(m=>['journey-media',safeId(m.id)])];store.set('roleFileCleanup',files);
   for(const m of store.memories(id))store.deleteMemory(m.id);
   for(const table of tables)if(has(db,table))db.prepare('DELETE FROM '+table+' WHERE role=?').run(id);
   for(const {key} of db.prepare('SELECT key FROM settings').all()){
     const i=key.indexOf(':'),prefix=key.slice(0,i),scope=key.slice(i+1);
     let owned=['places','placeSuggestions','keepsakes','pinnedMemories'].includes(prefix)&&scope===id||['proactiveTopics','practice'].includes(prefix)&&scope.startsWith(id+':');
     if(['gift-last','history-v2'].includes(prefix))try{const values=JSON.parse(scope);owned=values[prefix==='gift-last'?1:0]===id;}catch{}
     if(owned)db.prepare('DELETE FROM settings WHERE key=?').run(key);
   }
   for(const key of ['cacheTests']){const rows=store.get(key);if(Array.isArray(rows))store.set(key,rows.filter(x=>x.role!==id));}
   db.prepare('DELETE FROM roles WHERE id=?').run(id);
 });
 recoverRoleFiles(store);
}
function openSnapshot(dir,id){
 if(!/^snapshot-[a-zA-Z0-9-]+$/.test(id))throw Error('备份编号无效。');
 return new DatabaseSync(path.join(snapshotRoot(dir),id,'together.sqlite'),{readOnly:true});
}
export async function searchSnapshotRoles(directory,query){
 const out=[],unreadable=[];query=String(query??'').trim().toLowerCase();
 for(const s of await listSnapshots(directory)){
   let db;try{db=openSnapshot(directory,s.id);for(const row of db.prepare('SELECT id,json FROM roles').iterate()){
     const {name}=JSON.parse(row.json);if(name.toLowerCase().includes(query))out.push({snapshot:s.id,created:s.created,id:row.id,name});
   }}catch{unreadable.push(s.id);}finally{db?.close();}
 }
 return {roles:out,unreadable};
}
function byWorld(db,id){
 return db.prepare("SELECT world,sum(m) memories,sum(c) chats FROM (SELECT world,1 m,0 c FROM memories WHERE role=? UNION ALL SELECT world,0,1 FROM events WHERE role=? AND type IN "+chatTypes+") GROUP BY world ORDER BY world").all(id,id);
}
export async function snapshotRole(store,{snapshot,id,token},restore=false){
 safeId(id);const check=await previewSnapshot(store.directory,snapshot);
 if(restore&&token!==check.token)throw Error('备份已变化，请重新预览。');
 const db=openSnapshot(store.directory,snapshot);
 try{
   const row=db.prepare('SELECT json FROM roles WHERE id=?').get(id);if(!row)throw Error('备份中没有这个伙伴。');
   const original=JSON.parse(row.json),skin=asset(path.join(snapshotRoot(store.directory),snapshot),'skins',id);
   if(!restore)return {name:original.name,appearance:original.appearance??null,skin:existsSync(skin),worlds:byWorld(db,id),created:check.created,token:check.token};
   const r=validateRole({...original,name:original.name.slice(0,75)+'（副本）'}),out=store.db;
   const get=k=>{const v=db.prepare('SELECT value FROM settings WHERE key=?').get(k);return v?JSON.parse(v.value):undefined;};
   const mem=db.prepare('SELECT * FROM memories WHERE role=?').all(id),ids=new Map(mem.map(m=>[m.id,randomUUID()]));
   recoverRoleFiles(store);
   if(existsSync(skin))store.set('roleFileCleanup',[['skins',r.id]]);
   try{return transaction(out,()=>{
     out.prepare('INSERT INTO roles VALUES (?,?)').run(r.id,JSON.stringify(r));
     for(const m of mem){
       const key=ids.get(m.id);out.prepare('INSERT INTO memories(id,role,world,kind,text,source,created,dimension) VALUES(?,?,?,?,?,?,?,?)').run(key,r.id,m.world,m.kind,m.text,m.source,m.created,m.dimension??'');
       for(const prefix of memoryKeys){const v=get(prefix+m.id);if(v===undefined)continue;
         if(prefix==='memoryMeta:'){for(const field of ['replaces','supersededBy'])if(v[field]){if(ids.has(v[field]))v[field]=ids.get(v[field]);else delete v[field];}}
         store.set(prefix+key,v);
       }
     }
     store.set('pinnedMemories:'+r.id,(get('pinnedMemories:'+id)??[]).map(k=>ids.get(k)).filter(Boolean));
     const insert=out.prepare('INSERT INTO events(time,role,world,type,json) VALUES(?,?,?,?,?)');
     for(const e of db.prepare('SELECT * FROM events WHERE role=? AND type IN '+chatTypes+' ORDER BY id').iterate(id))insert.run(e.time,r.id,e.world,e.type,e.json);
     if(existsSync(skin)){mkdirSync(path.join(store.directory,'skins'),{recursive:true});copyFileSync(skin,asset(store.directory,'skins',r.id),constants.COPYFILE_EXCL);}
     store.set('roleFileCleanup',[]);return {id:r.id,name:r.name};
   });}catch(e){recoverRoleFiles(store);throw e;}
 }finally{db.close();}
}
