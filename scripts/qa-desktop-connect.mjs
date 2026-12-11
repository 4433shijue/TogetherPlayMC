// Windows opt-in smoke test: set TOGETHER_PLAYWRIGHT to a local Playwright module.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {pathToFileURL,fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const {_electron}=await import(process.env.TOGETHER_PLAYWRIGHT?pathToFileURL(path.resolve(process.env.TOGETHER_PLAYWRIGHT)).href:'playwright');
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'together-desktop-connect-'));
const data=path.join(temp,'data'),pidFile=path.join(temp,'launches');
let app;
try{
 const socket=net.createServer();await new Promise((ok,fail)=>socket.once('error',fail).listen(0,'127.0.0.1',ok));
 const port=socket.address().port;await new Promise(ok=>socket.close(ok));
 await fs.mkdir(path.join(temp,'src'));await fs.mkdir(path.join(temp,'runtime/node'),{recursive:true});
 await fs.copyFile(path.join(root,'runtime/node/node.exe'),path.join(temp,'runtime/node/node.exe'));
 const server=path.join(root,'src/server.mjs');
 await fs.writeFile(path.join(temp,'src/server.mjs'),[
   "import fs from 'node:fs';",
   'fs.appendFileSync('+JSON.stringify(pidFile)+',process.pid+"\\n");',
   'await new Promise(r=>setTimeout(r,25000));',
   'process.argv[1]='+JSON.stringify(server)+';',
   'await import('+JSON.stringify(pathToFileURL(server).href)+');'
 ].join('\n'));
 const env={...process.env,TOGETHER_ROOT:temp,TOGETHER_PORT:String(port),TOGETHER_DATA:data};
 delete env.ELECTRON_RUN_AS_NODE;
 app=await _electron.launch({executablePath:path.join(root,'desktop/node_modules/electron/dist/electron.exe'),args:[path.join(root,'desktop')],env});
 const page=await app.firstWindow();await page.locator('#connect').click();const start=Date.now();
 await delay(21000);
 assert.equal(await page.locator('#connect').isDisabled(),true);
 assert.match(await page.locator('#status').innerText(),/连接后会自动进入控制台/);
 await page.waitForURL('http://127.0.0.1:'+port+'/',{timeout:90000,waitUntil:'domcontentloaded'});
 await page.locator('#page-title').waitFor({state:'visible'});
 const state=await (await fetch(page.url()+'api/state')).json();
 assert.equal(state.app,'TogetherPlayMC');assert.equal(path.resolve(state.storage.directory),data);
 assert.equal((await fs.readFile(pidFile,'utf8')).trim().split(/\s+/).length,1);
 console.log('One click reached the console after '+((Date.now()-start)/1000).toFixed(1)+'s, one isolated backend launch.');
 const timingFile=path.join(data,'logs','desktop-startup.log');
 const rows=async()=>JSON.parse('['+(await fs.readFile(timingFile,'utf8')).trim().split(/\r?\n/).join(',')+']');
 await page.waitForFunction(()=>document.querySelector('.workflow h2')?.textContent);
 await page.goBack();await page.locator('#connect').click();
 await page.waitForURL('http://127.0.0.1:'+port+'/',{timeout:15000});
 await page.waitForFunction(()=>document.querySelector('.workflow h2')?.textContent);
 let times=[];for(let i=0;i<30;i++){times=await rows();if(times.length>=4)break;await delay(100);}
 assert.deepEqual(times.map(r=>r.stage),['desktop-ready','home-interactive','desktop-ready','home-interactive']);
 assert.equal((await fs.readFile(pidFile,'utf8')).trim().split(/\s+/).length,1);
 console.log('Cold/warm desktop timings:',JSON.stringify(times.map(r=>[r.stage,r.ms])));
}finally{
 try{
   const pids=await fs.readFile(pidFile,'utf8').catch(()=> '');
   for(const pid of pids.trim().split(/\s+/).map(Number).filter(n=>n>0))try{process.kill(pid);}catch(e){if(e.code!=='ESRCH')throw e;}
 }finally{
   try{await app?.close();}finally{await fs.rm(temp,{recursive:true,force:true,maxRetries:12,retryDelay:250});}
 }
}
