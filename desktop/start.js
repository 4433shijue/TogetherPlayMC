const storage=document.getElementById('storage');
window.togetherDesktop.storageInfo().then(info=>{const migration=info.migration?.status==='completed'?' · 已完成旧数据迁移':info.migration?.status==='failed'?' · 迁移失败，请查看旧数据并重试':'';storage.textContent='数据保存位置：'+info.directory+migration;}).catch(()=>{storage.textContent='数据保存位置：启动后由本地服务检查';});
document.getElementById('connect').onclick=async()=>{
 const b=document.getElementById('connect'),s=document.getElementById('status'),save=document.getElementById('save-port');
 b.disabled=save.disabled=true;s.textContent='正在连接本地服务…';
 const waiting=setTimeout(()=>{s.textContent='还在等待本地服务，连接后会自动进入控制台。';},8000);
 try{await window.togetherDesktop.connect();}catch(e){s.textContent=e.message;}
 finally{clearTimeout(waiting);b.disabled=save.disabled=false;}
};
const advanced=document.createElement('details');advanced.innerHTML='<summary>端口被占用时</summary><p>可以更换本地端口。更换后，在控制台重新安装伙伴配置，让游戏连到新端口。</p><input id="port" type="number" min="1024" max="65535"><button id="save-port">保存端口</button>';
document.querySelector('main').append(advanced);window.togetherDesktop.port().then(p=>document.getElementById('port').value=p);document.getElementById('save-port').onclick=async()=>{try{await window.togetherDesktop.port(Number(document.getElementById('port').value));document.getElementById('status').textContent='端口已保存，请点击开始连接。';}catch(e){document.getElementById('status').textContent=e.message;}};
