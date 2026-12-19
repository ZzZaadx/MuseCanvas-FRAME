import {setupReverse} from './reverse-ui.js';
import {asset,call} from './host.js';
export function installPanels(ctx){
  const {$,all,btn,esc,icon,modal,close,notice,get,find,profile,browser,save,draw,fit,remember,remove,blank,switchProject,addPrompt,attach,pick,importItems,choose,node,edge,uid,freePlace}=ctx;
  const row=html=>`<div class="row">${html}</div>`;
  const ok=(label,id='ok')=>`<button class="primary" id="${id}">${esc(label)}</button>`;
  const input=(id,label,value='',ph='',type='text')=>`<label>${label}<input id="${id}" type="${type}" autocomplete="off" value="${esc(value)}" placeholder="${esc(ph)}" maxlength="${id==='title'?80:1024}"></label>`;
  const bind=(s,fn)=>$(s).onclick=async e=>{
    const b=e.currentTarget;b.disabled=true;try{await fn(e)}catch(err){notice(err.message)}finally{b.disabled=false}
  };
  function nameBox(title,value,apply){
    modal(title,input('title','名称',value)+row(ok('确定')));$('#title').select();
    bind('#ok',()=>{const name=$('#title').value.trim();if(!name)return notice('请输入名称');close();apply(name)});
    $('#title').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('#ok').click()};
  }
  function projects(){
    const db=ctx.db;
    modal('我的画布',db.projects.map(q=>`<div class="between"><button data-project="${q.id}" class="item ${q===get()?'chosen':''}">${icon(q===get()?'Check':'FolderOpen')}${esc(q.name)}</button><button data-edit="${q.id}" title="重命名">${icon('Pencil')}</button>${db.projects.length>1?`<button data-delete="${q.id}" title="删除画布">${icon('Trash2')}</button>`:''}</div>`).join('')+row(ok('＋ 新建画布')));
    $('#ok').onclick=()=>nameBox('新建画布','未命名画布',name=>{const q=blank(name);db.projects.unshift(q);switchProject(q)});
    all('[data-project]').forEach(b=>b.onclick=()=>{close();switchProject(db.projects.find(q=>q.id===b.dataset.project))});
    all('[data-edit]').forEach(b=>b.onclick=()=>{const q=db.projects.find(x=>x.id===b.dataset.edit);nameBox('重命名画布',q.name,name=>{q.name=name;save(true);draw()})});
    all('[data-delete]').forEach(b=>b.onclick=()=>{
      const q=db.projects.find(x=>x.id===b.dataset.delete);modal('删除画布',`<p>删除「${esc(q.name)}」和其中的节点？本地素材文件会保留。此操作无法撤销。</p>`+ok('确认删除'));
      $('#ok').onclick=()=>{db.projects=db.projects.filter(x=>x!==q);close();if(q===get())switchProject(db.projects[0]);save(true)};
    });
  }
  async function settings(){
    const c=await call('settings');
    modal('提示词助手',`<p>润色只发送文字。视频复刻的视觉辅助需要另行确认，届时发送预览中的采样图、所选人物图和本段文字。</p>`+
      input('url','兼容 OpenAI 的接口地址',c.url,'https://example.com/v1')+
      input('model','模型名称',c.model,'填写服务商提供的模型 ID')+
      input('key','API Key', '',c.hasKey?'已加密保存，留空沿用':'本地免密模型可留空','password')+
      '<small>支持 Chat Completions。更换地址后需重新填写密钥。</small>'+
      row(ok('保存设置')+(c.model?'<button class="danger" id="clear">清除配置</button>':'')));
    bind('#ok',async()=>{await call('configure',{url:$('#url').value,model:$('#model').value,key:$('#key').value});close();notice('提示词助手配置已保存')});
    if(c.model)bind('#clear',async()=>{await call('configure',{clear:true});close();notice('配置已清除')});
  }
  async function writer(n,button,inherited){
    const draft=inherited??n.text;
    if(!draft.trim())return notice('先写一句创作意图');
    if(!(await call('settings')).model)return settings();
    modal('润色提示词','<p>正在整理这个镜头的文字…</p>');
    const el=$('#content p'),text=await call('write',{text:draft,language:document.documentElement.lang});
    if(!el.isConnected||!$('dialog').open)return;
    modal('润色预览','<p>确认后才会替换原文，替换后可撤销。</p><textarea id="revised"></textarea>'+row(ok('采用提示词')+'<button id="cancel">保留原文</button>'));
    $('#revised').value=text;$('#cancel').onclick=close;
    $('#ok').onclick=()=>{remember();n.text=$('#revised').value;n.edited=true;close();draw();save()};
  }
  function account(){
    const db=ctx.db;
    modal('Muse 账号',`<p>每个账号使用独立的网页登录空间。请在 Muse 网页完成登录。</p>`+db.profiles.map(a=>`<div class="between"><button class="item ${a===profile()?'chosen':''}" data-profile="${a.id}">${icon(a===profile()?'Check':'UserRound')}${esc(a.name)}</button><button data-rename="${a.id}" title="重命名">${icon('Pencil')}</button></div>`).join('')+row(ok('新增账号')+'<button class="danger" id="clear">清除当前登录态</button>'));
    async function change(a){db.profile=a.id;close();save(true);await browser()}
    all('[data-profile]').forEach(b=>b.onclick=()=>change(db.profiles.find(a=>a.id===b.dataset.profile)));
    all('[data-rename]').forEach(b=>b.onclick=()=>{const a=db.profiles.find(q=>q.id===b.dataset.rename);nameBox('账号备注',a.name,v=>{a.name=v;$('#account').textContent=profile().name;save()})});
    $('#ok').onclick=()=>nameBox('新增账号','账号 '+(db.profiles.length+1),name=>{const a={name,id:uid()};db.profiles.push(a);change(a)});
    $('#clear').onclick=()=>{modal('清除当前登录态',`<p>这会移除「${esc(profile().name)}」在网页中的浏览数据。再次使用时需要重新登录。画布内容会保留。</p>`+ok('确认清除'));bind('#ok',async()=>{await call('clear');close()})};
  }
  function options(n){
    modal('节点操作',input('title','节点名称',n.name)+row(ok('保存名称')+'<button id="duplicate">复制节点</button><button id="remove" class="danger">移除节点</button>'));
    $('#ok').onclick=()=>{remember();n.name=$('#title').value.trim()||n.name;close();draw();save()};
    $('#remove').onclick=()=>{close();remove(n)};
    $('#duplicate').hidden=n.type==='pending'||!!n.ticket;
    $('#duplicate').onclick=()=>{remember();const p=get(),a={...n,id:uid(),y:n.y+n.height+80};freePlace(a);p.nodes=[...p.nodes,a];p.connections=[...p.connections,...p.connections.filter(e=>e.toNodeId===n.id).map(e=>({...e,toNodeId:a.id}))];close();draw();choose(a.id);fit();save()};
  }
  function preview(n){
    modal(n.name,n.type==='audio'?`<audio style="width:100%" src="${asset(n.file)}" controls autoplay></audio>`:n.type==='video'?`<video class="preview" src="${asset(n.file)}" controls autoplay></video>`:`<img class="preview" src="${asset(n.file)}">`,true);
    $('dialog').addEventListener('close',()=>$('#content video,#content audio')?.pause(),{once:true});
  }
  function library(_,button,to){
    const list=get().nodes.filter(n=>n.file);
    modal(to?'选择参考素材':'画布素材',`<p>${to?'选择图片、视频或音频，或从电脑导入。':'点击素材定位到对应节点。'}</p><div class="gallery">${list.map(n=>`<button data-media="${n.id}">${n.type==='audio'?`<span class="audio-symbol">♫</span>`:n.type==='video'?`<video src="${asset(n.file)}" muted preload="metadata"></video>`:`<img src="${asset(n.file)}">`}<span>${esc(n.name)}</span></button>`).join('')}</div>`+row(ok('从电脑导入')),list.length>3);
    all('[data-media]').forEach(b=>b.onclick=()=>{
      close();const n=find(b.dataset.media);if(to)return attach(n,to);
      const view=get().view;view.k=Math.min(1,($('#stage').clientWidth-120)/n.width);
      view.x=$('#stage').clientWidth/2-(n.x+n.width/2)*view.k;view.y=$('#stage').clientHeight/2-(n.y+n.height/2)*view.k;draw();choose(n.id);save();
    });
    bind('#ok',async()=>{close();await pick('',to)});
  }
  const reverse=setupReverse(ctx);
  function help(){
    modal('画布操作',`<h3>从画布到 Muse</h3><p>右键创建生成框，直接在框内写提示词。拖入本地素材后，从圆点连接到生成框作为参考。输入 @ 选择接线素材。点「提交」会上传并尝试发送一次，可能消耗额度。取消勾选网页底部的「一键提交」即可改为手动确认。新结果会尝试回到原画布。若未出现，在对应结果框点「收取成片」。若网页限制读取，请打开成片预览，在右上角点「… → 保存」。</p>
    <h3>调整框的大小</h3><p>选中框后拖动边缘或四角，按住 Shift 拖角保持比例。双击手柄恢复默认，拖动时按 Esc 取消，Ctrl + Z 撤销。</p><h3>历史 · 资产</h3><p>点击顶部或左侧的「历史 · 资产」，拖动右边缘调整宽度，可直接将素材拖到画布。点击缩略图预览，右键卡片选择「删除」，也可以点击卡片下方的红色「删除」按钮。点右上角「最近删除」，可恢复或彻底删除。画布或复刻记录使用中的素材受保护。删除节点不清除历史记录。</p><h3>视频复刻</h3><p>点场记板，选择画布视频或拖入原片。在本机检测镜头与强拍，逐帧检查画面，调整提示词后送回画布。</p>
    <h3>快捷操作</h3><p>滚轮缩放，空格拖动平移，F 适应画布。双击空白新建提示词，双击连线断开。Delete 移除节点，Ctrl Z 撤销，Ctrl Y 重做。</p>
    <p>项目保存在本机。登录信息由 WebView2 分账号管理。</p>`);
  }
  return {projects,options,help,account,settings,preview,writer,library,reference:n=>library(null,null,n),reverse};
}
