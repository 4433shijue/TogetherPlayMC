const $=id=>document.getElementById(id);
const el=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};
const nav=page=>document.querySelector('[data-page="'+page+'"]').click();
export function nextStep(state){
 const s=state.companion.setup,r=state.roles.find(r=>r.id===state.selectedRole);
 if(!r)return ['roles','选择或创建伙伴','选择伙伴'];
 const profiles=state.companion.profiles,actual=s.live&&profiles.find(p=>p.id===s.live.profileId);
 if(actual&&(!s.pack&&!s.profileId||s.profileId===actual.id)&&s.live.roleId===r.id)return ['online',r.name+'已连接到「'+actual.name+'」',s.live.world];
 if(actual)return ['wrong','当前连到「'+actual.name+'」，不是待配置的实例','请先退出当前世界，再打开 '+(s.name||s.pack?.name||'目标实例')];
 if(!s.name)return s.pack?['match',s.pack.name+' · 等待匹配游戏实例','我装好了，重新匹配']:['connect','控制台已就绪，选择要玩的游戏','游戏管理'];
 if(!s.canInstall)return ['library',s.name+' · 当前版本仅可查资料','查看整合包资料'];
 if(!s.installed)return ['install','把'+r.name+'安装到「'+s.name+'」','核对并安装伙伴'];
 return ['enter','请用启动器打开「'+s.name+'」，进入单人世界','等待游戏连接'];
}
export function setupWorkflows({api,run,refresh,state,roleId,toast}){
 const btn=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=run(fn);return b;};
 const setup=el('div');setup.className='setup-note';$('page-play').prepend(setup);
 const box=el('section');box.className='workflow';box.setAttribute('aria-label','下一步');$('page-connect').prepend(box);
 const title=el('h2'),action=el('div'),detail=el('div'),diagnosis=el('details');diagnosis.append(el('summary','我没看到小球'));const hint=el('p');diagnosis.append(hint);box.append(title,action,detail,diagnosis);
 const archive=el('details'),rows=el('div');archive.append(el('summary','已归档伙伴'),rows);$('role-list').after(archive);
 const archiveButton=btn('归档这个伙伴',async()=>{const id=roleId();await api('/api/roles/archive',{id});await refresh();toast('已归档，可随时恢复。');});$('role-list').after(archiveButton);
 const dialog=el('dialog'),head=el('h3'),content=el('div'),close=btn('关闭',()=>dialog.close());dialog.append(head,content,close);document.body.append(dialog);
 const show=(label)=>{head.textContent=label;content.replaceChildren();if(!dialog.open)dialog.showModal();};
 const search=el('form'),query=el('input'),hits=el('div');query.placeholder='备份中的伙伴名字';query.setAttribute('aria-label','备份中的伙伴名字');search.append(query,el('button','查找伙伴'));$('page-storage').prepend(el('h3','从备份找回一个伙伴'),search,hits);
 search.onsubmit=run(async()=>{
   const result=await api('/api/storage/role-search',{query:query.value});hits.replaceChildren();
   if(!result.roles.length)hits.append(el('p','没有找到匹配的伙伴。'));
   if(result.unreadable.length)hits.append(el('p','有 '+result.unreadable.length+' 份备份无法读取。'));
   for(const row of result.roles)hits.append(btn(row.name+' · '+new Date(row.created).toLocaleString(),async()=>{
     const p=await api('/api/storage/role-preview',row);show('恢复前核对 · '+p.name);
     content.append(el('p',new Date(p.created).toLocaleString()+' · '+(p.appearance?['外观',p.appearance.mode,p.appearance.color].filter(Boolean).join(' '):'未记录外观')+' · '+(p.skin?'含皮肤':'无独立皮肤')));
     for(const w of p.worlds)content.append(el('p',(w.world||'全局')+'：'+w.memories+' 条记忆，'+w.chats+' 条聊天'));
     content.append(el('p','仅复制角色、外观、记忆和完整聊天；不替换现有角色，不恢复任务和日记。'),btn('恢复为副本',async()=>{const v=await api('/api/storage/role-restore',{...row,token:p.token});dialog.close();await refresh();toast('已找回 '+v.name+'，当前伙伴未更改。');}));
   }));
 });
 const pack=(act,data)=>api('/api/companion/pack-import',{action:act,...data});
 let viewKey,archiveKey,seq=0;
 diagnosis.ontoggle=run(async()=>{
   if(!diagnosis.open)return;const s=state().companion.setup;if(!s.profileId||s.live)return;
   const report=await api('/api/plus/diagnostics',{}),p=report.profiles.find(p=>p.id===s.profileId);
   if(diagnosis.open&&state().companion.setup.profileId===s.profileId&&p)hint.textContent=p.hint;
 });
 async function match(id,root){
   const stamp=++seq;detail.textContent='正在核对游戏目录…';const {candidates,recommended}=await pack('matches',{pack:id,root});if(stamp!==seq)return;
   detail.replaceChildren();const choices=candidates.filter(c=>c.level!=='incompatible');
   if(choices.length){const select=el('select');select.setAttribute('aria-label','待配置实例');select.append(new Option('选择游戏实例',''));
     for(const c of choices)select.append(new Option([c.name,c.version,c.loader,c.path].join(' · '),c.id));
     if(choices.length===1&&recommended===choices[0].id)select.value=recommended;
     const bind=btn('确认这个实例',async()=>{await pack('bind',{pack:id,profileId:select.value});await refresh();});bind.disabled=!select.value;select.onchange=()=>bind.disabled=!select.value;detail.append(select,bind);
   }else detail.append(el('p','没找到匹配的游戏实例；先在启动器安装，或选择它实际使用的目录。'));
   if(window.togetherDesktop)detail.append(btn('选择实例文件夹',async()=>{const root=await window.togetherDesktop.chooseFolder();if(root)await match(id,root);}));
   else{const form=el('form'),input=el('input');input.placeholder='实例文件夹完整路径';input.required=true;form.append(input,el('button','核对这个目录'));form.onsubmit=run(()=>match(id,input.value.trim()));detail.append(form);}
 }
 function render(){
   const st=state();const s=st.companion.setup;if(!s)return;
   const [step,label,command]=nextStep(st),key=JSON.stringify([s,step,label,command,st.provider.model]);if(key!==viewKey){
     box.hidden=['connect','online'].includes(step);
     setup.replaceChildren();
     const need=['enter','online'].includes(step)?(st.provider.model?null:'provider'):step==='roles'?'roles':'connect';
     setup.hidden=!need;
     if(need)setup.append(el('span',need==='provider'?'尚未配置聊天模型':label),btn(({provider:'连接模型',roles:'选择伙伴',connect:'游戏管理'})[need],()=>nav(need)));
     viewKey=key;++seq;title.textContent=label;detail.replaceChildren();action.replaceChildren();diagnosis.open=false;
     hint.textContent=({roles:'先选择一个当前陪玩伙伴。',match:'在启动器中打开 ABC 实际使用的游戏目录，再重新匹配。',connect:'先选择已安装的游戏实例。',install:'核对版本和路径，退出游戏后安装伙伴。',library:'这个实例的版本或加载器暂不支持游戏内伙伴。',enter:'确认启动器选中的是下面这个目录；安装后请重启游戏并进入单人世界。',online:'世界已连接。请在游戏内打开伙伴设置（F8），检查球体显示和跟随位置。',wrong:command})[step];
     if(s.path)action.append(el('p',[s.version,s.loader].filter(Boolean).join(' · ')));
     if(step==='match')action.append(btn(command,()=>match(s.pack.id)));
     else if(step==='install')action.append(btn(command,()=>{show('确认安装到这个实例');content.append(el('p',[s.name,s.version,s.loader,s.path].filter(Boolean).join(' · ')),btn('安装伙伴',async()=>{if(s.pack)await pack('install',{pack:s.pack.id,profileId:s.instance});else await api('/api/companion/install',{profileId:s.profileId});dialog.close();await refresh();}));}));
     else if(['library','roles'].includes(step))action.append(btn(command,()=>nav(step==='roles'?'roles':'connect')));
     else action.append(el('p',command));
   }
   archiveButton.hidden=!st.roles.length;const ak=JSON.stringify(st.archivedRoles);
   if(ak===archiveKey)return;archiveKey=ak;rows.replaceChildren();
   if(!st.archivedRoles?.length)rows.append(el('p','还没有归档伙伴。'));
   for(const r of st.archivedRoles??[]){const row=el('div');row.append(el('strong',r.name),btn('取消归档',async()=>{await api('/api/roles/unarchive',{id:r.id});await refresh();}),btn('永久删除',()=>{
     show('永久删除「'+r.name+'」');const input=el('input');input.placeholder='输入完整角色名';
     const del=btn('确认永久删除',async()=>{await api('/api/roles/purge',{id:r.id,name:input.value});dialog.close();await refresh();});
     del.disabled=true;input.oninput=()=>del.disabled=input.value!==r.name;
     content.append(el('p','将清除当前角色、记忆、聊天、日记、照片和专属记录。不创建新备份，不动其他角色或存档。以前的备份仍可能找回这个角色。'),input,del);
   }));rows.append(row);}
 }
 return {render};
}
