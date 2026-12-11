const {setTimeout:sleep}=require('node:timers/promises');

async function readState(port,request=fetch,healthOnly=false){
 const conflict=()=>Error('端口 '+port+' 已被其他程序占用。请关闭占用程序，或在启动设置中更换端口。');
 let r;
 try{r=await request('http://127.0.0.1:'+port+(healthOnly?'/api/health':'/api/state'),{redirect:'manual',signal:AbortSignal.timeout(5000)});}catch{return null;}
 if(!r.ok){
   await r.body?.cancel();
   if(healthOnly&&r.status===404)return readState(port,request);
   if(r.status>=500)return null;
   throw conflict();
 }
 let state;
 try{state=await r.json();}catch(e){if(e instanceof SyntaxError)throw conflict();return null;}
 if(state?.app!=='TogetherPlayMC')throw conflict();
 return !healthOnly||state.ready===true?state:null;
}

function createServiceWaiter({probe=port=>readState(port,fetch,true),launch,owner,logFile,now=()=>performance.now(),wait=sleep,timeout=120000}){
 // Retain a live launch across a UI timeout; a retry must not create another backend.
 let pending;
 return async function waitForService(port){
   const deadline=now()+timeout;
   let attempt;
   while(!(await probe(port))){
     const lock=owner();
     if(lock&&lock.port!==port)throw Error('本地服务正在使用端口 '+lock.port+'。请在启动设置中改为该端口后连接。');
     if(!attempt&&pending&&!pending.failure){
       if(pending.port!==port)throw Error('本地服务正在端口 '+pending.port+' 启动。请使用该端口连接。');
       attempt=pending;
     }
     if(!lock&&!attempt){
       const child=launch(port);
       attempt=pending={port,failure:null};
       const record=attempt;
       child.once('error',e=>{record.failure='无法启动本地服务：'+e.message;});
       child.once('exit',(code,signal)=>{record.failure='本地服务已退出（'+(signal||'退出码 '+code)+'）。';});
     }
     if(!lock&&attempt?.failure)throw Error(attempt.failure+' 日志：'+logFile);
     const remaining=deadline-now();
     if(remaining<=0)throw Error('等待本地服务响应超时，服务可能仍在准备。可以再次连接；日志：'+logFile);
     await wait(Math.min(500,remaining));
   }
 };
}
module.exports={readState,createServiceWaiter};
