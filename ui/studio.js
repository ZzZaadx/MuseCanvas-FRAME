import {installLanguage,searchTerms} from './locale.js';
import {openFrame} from './frame/panel.js';
import {skillCatalog} from './frame/public/skill-catalog.js';
import {aliases,composeRequest,installMentions} from './references.js';
import {minVideo,maxVideo,videoSeconds,retimeDraft} from './duration.js';
import {place,snap,gap} from './placement.js';
import {installDrawer,dragType,asMedia,projectUses} from './history.js';
import {resizeFrame,defaultSize,handles,updateFrame} from './resize.js';
import icons from './icons.js';
import {canvasNeighbors} from './graph.js';
import {call,desktop,layout,asset,importFile} from './host.js';
import {installPanels} from './panels.js';
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const icon=n=>icons[n]||'', uid=()=>crypto.randomUUID();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const autoSubmit=$('#autoSubmit');
autoSubmit.checked=localStorage.getItem('muse.submit')!=='manual';
const submitLabel=()=>autoSubmit.checked?'提交':'填入 Muse';
const submitTitle=()=>autoSubmit.checked?'上传附件并发送一次，可能消耗 Muse 额度':'只填入草稿，在网页确认发送';
autoSubmit.onchange=()=>{localStorage.setItem('muse.submit',autoSubmit.checked?'auto':'manual');draw()};
const btn=(action,img,label='',title=label,cls='')=>`<button class="${cls}" data-action="${action}" title="${esc(title)}">${icon(img)}${esc(label)}</button>`;
icons.Audio='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4"/></svg>';
const stage=$('#stage'),world=$('#world'),dialog=$('dialog'),content=$('#content'),side=$('aside');
all('[data-icon]').forEach(e=>{e.innerHTML=icon(e.dataset.icon);if(e.title)e.setAttribute('aria-label',e.title)});
let toastTimer,saveTimer,revision=0,loaded=false;
function notice(msg,ms=4000){
  if(dialog.open){let out=$('#content .error');if(!out){out=document.createElement('div');out.className='error';content.append(out)}out.textContent=msg;return}
  const el=$('#message');el.hidden=false;el.textContent=msg;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,ms);
}
function modal(title,html,wide=false){
  $('dialog h2').textContent=title;content.innerHTML=html;dialog.classList.toggle('wide',wide);
  if(!dialog.open)dialog.showModal();dialog.scrollTop=0;layout();
}
const close=()=>dialog.close();
$('#dismiss').onclick=close;dialog.onclose=layout;
dialog.onclick=e=>{if(e.target===dialog){let r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}};
window.addEventListener('unhandledrejection',e=>notice(e.reason?.message||'操作失败'));
const blank=(name='未命名画布')=>({id:uid(),name,nodes:[],connections:[],view:{x:0,y:0,k:1}});
const node=(type,x,y,extra={})=>({id:uid(),name:type==='prompt'?'镜头提示词':type==='video'?'视频':'参考图',type,x,y,width:type==='prompt'?416:390,height:type==='prompt'?256:219,text:'',...extra});
const edge=(from,to)=>({fromNodeId:from.id,toNodeId:to.id});
function sample(){
  const p=blank('雾岸 · 镜头练习');
  const ref=node('image',0,40,{file:'sample',name:'海岸 · 参考图',width:425,height:239});
  const text=node('prompt',542,0,{text:'沿用参考图的构图。红衣女孩站在海崖边，风从右侧吹起衣角。镜头从她身后缓慢推进，浪花撞上礁石。第 5 秒，远处的灯塔在雾中亮起。保留青灰色调、胶片颗粒和海浪原声。'});
  p.nodes=[ref,text];p.connections=[edge(ref,text)];return p;
}
let db,p,selected,tool='select',drag=null,space=false,history=[],future=[],editorStart=null,opened=false;
const find=id=>p.nodes.find(n=>n.id===id);
const refs=n=>aliases(n,canvasNeighbors(p,n.id,'upstream','connection').filter(x=>x.file&&['image','video','audio'].includes(x.type)));
function save(immediate=false){
  if(!loaded)return;
  archive();const version=++revision;clearTimeout(saveTimer);$('#save').textContent='保存中…';
  const write=async()=>{try{await call('save',{value:JSON.stringify(db)});if(version===revision)$('#save').innerHTML=icon('CheckCheck')+'已保存'}
    catch(e){$('#save').textContent='保存失败';notice(e.message);return false}
    return true};
  if(immediate)return write();saveTimer=setTimeout(write,100);
}
function snapshot(){return JSON.stringify(p)}
function remember(value=snapshot()){
  if(history.at(-1)!==value)history.push(value);if(history.length>60)history.shift();future=[];historyButtons();
}
function historyButtons(){$('#undo').disabled=!history.length;$('#redo').disabled=!future.length}
function step(from,to){if(!from.length)return;to.push(snapshot());Object.assign(p,JSON.parse(from.pop()));selected=null;draw();save()}
function switchProject(next){
  p=next;db.current=p.id;history=[];future=[];selected=p.nodes.find(n=>n.type==='prompt')?.id;
  draw();if(p.nodes.length&&!p.initialized){fit();p.initialized=true}save();
}
// Save pan relative to the full canvas, independent of the transient drawer.
const inset=()=>($('#assetDock').offsetWidth+$('#frameDock').offsetWidth)/2;
function transform(){
  const {y,k}=p.view,x=p.view.x-inset();world.style.transform=`translate(${x}px,${y}px) scale(${k})`;
  world.style.setProperty('--handle-scale',Math.max(.7,Math.min(3,1/k)));
  const grid=24*k*(k<.5?2:1);stage.style.backgroundSize=`${grid}px ${grid}px`;stage.style.backgroundPosition=`${x}px ${y}px`;
  $('#percent').textContent=Math.round(k*100)+'%';
}
function fit(){
  if(!p.nodes.length){p.view={x:0,y:0,k:1};transform();return}
  const a=Math.min(...p.nodes.map(n=>n.x)),b=Math.min(...p.nodes.map(n=>n.y-44)),r=Math.max(...p.nodes.map(n=>n.x+n.width)),d=Math.max(...p.nodes.map(n=>n.y+n.height));
  const w=stage.clientWidth,h=stage.clientHeight;
  const k=Math.max(.08,Math.min(1.13,(w-155)/(r-a),(h-155)/(d-b)));
  p.view={k,x:inset()+(w-(r+a)*k)/2+24,y:(h-(d+b)*k)/2-12};transform();save();
}
function zoom(k,x=stage.clientWidth/2,y=stage.clientHeight/2){
  x+=inset();const v=p.view;k=Math.max(.08,Math.min(3,k));v.x=x-(x-v.x)*k/v.k;v.y=y-(y-v.y)*k/v.k;v.k=k;transform();save();
}
function point(x=stage.clientWidth/2,y=stage.clientHeight/2){return {x:(x+inset()-p.view.x)/p.view.k,y:(y-p.view.y)/p.view.k}}
function cursor(e){const r=stage.getBoundingClientRect();return point(e.clientX-r.left,e.clientY-r.top)}
function choose(id){
  const target=find(id);
  $('#fdTarget').textContent=target?.type==='prompt'?'写入选中节点 · '+target.name:'采用后新建提示词节点';
  for(const b of all('#fdList button'))b.setAttribute('aria-pressed',String(b.dataset.skill===target?.frame?.options.category));
  selected=id;all('.node').forEach(el=>{el.classList.toggle('selected',el.id===id);el.style.zIndex=el.id===id?2:1});lines();
}
function curve(x,y,u,v){
  const s=Math.max(50,Math.abs(x-u)*.47);
  return `M${x},${y} C${x+s},${y} ${u-s},${v} ${u},${v}`;
}
function lines(){
  $('#lines').innerHTML=(drag?.guides||[]).map(([x,y,u,v])=>`<line x1="${x}" y1="${y}" x2="${u}" y2="${v}"/>`).join('')+p.connections.map((c,i)=>{
    const a=find(c.fromNodeId),b=find(c.toNodeId);if(!a||!b)return '';
    const d=curve(a.x+a.width,a.y+a.height/2,b.x,b.y+b.height/2);
    return `<path class="${[a.id,b.id].includes(selected)?'hot':''}" d="${d}"/><path data-edge="${i}" class="hit" d="${d}"><title>双击断开连线</title></path>`;
  }).join('')+(drag?.wire?`<path class="hot" stroke-dasharray="6 5" d="${drag.wire}"/>`:'');
}
const labels={image:'图片',video:'视频',audio:'音频'};
const emptyBox=n=>!!(n&&labels[n.type]&&!n.file);
function instruction(n){
  return '请生成'+labels[n.type]+'文件。'+(n.type!=='image'?'时长 '+n.seconds+' 秒。':'')+(n.type!=='audio'?'画面比例 '+n.ratio+'。':'')+(n.type==='video'?'目标 720p。':'');
}
function linkedMedia(n){
  const direct=canvasNeighbors(p,n.id,'upstream','connection');
  const parents=direct.filter(x=>x.type==='prompt');
  const inherited=parents.flatMap(refs);
  return aliases(n,[...inherited,...direct.filter(x=>x.file)]);
}
function sourceText(n){
  return inheritedText(n);
}
function inheritedText(n,source){
  const parent=source||canvasNeighbors(p,n.id,'upstream','connection').find(x=>x.type==='prompt'&&x.text);
  if(!parent)return '';
  const list=linkedMedia(n),names=new Map(refs(parent).map(x=>[x.alias,list.find(r=>r.file===x.file)?.alias]));
  return parent.text.replace(/[@＠]((?:图片|视频|音频)\d+)/g,(_,name)=>'@'+(names.get(name)||name+'（引用已断开）'));
}
const mentionButton='<button data-mention type="button" title="引用接线素材" aria-label="引用接线素材">@</button>';
const hideMentions=installMentions({stage,resolve:id=>find(id).type==='prompt'?refs(find(id)):linkedMedia(find(id)),asset,esc,notice});
function boxHTML(n){
  const type=labels[n.type],video=n.type==='video',audio=n.type==='audio',list=linkedMedia(n);
  const select=(key,title,list)=>'<select aria-label="'+title+'" data-spec="'+key+'">'+list.map(v=>'<option value="'+v+'" '+(String(n[key])===String(v)?'selected':'')+'>'+v+(key==='seconds'?' 秒':'')+'</option>').join('')+'</select>';
  if(n.ticket)return '<div class="blankbox"><div class="expect">等待 Muse 返回'+type+'<small>结果会在此框显示</small></div><div class="boxactions">'+btn('release','X','停止等待')+btn('capture','Download','收取'+type)+'</div></div>';
  const thumbs=list.map((r,i)=>`<button class="refmini" data-action="unref" data-ref="${r.id}" title="${esc(r.name)} · 点击移除参考">${r.type==='image'?`<img src="${asset(r.file)}">`:r.type==='video'?`<video src="${asset(r.file)}" muted preload="metadata"></video>`:icon('Audio')}<span>@${r.alias}</span></button>`).join('');
  const settings=(video?`<label class="duration" title="自定义时长 4–30 秒"><input data-spec="seconds" type="number" min="${minVideo}" max="${maxVideo}" step="any" aria-label="视频时长 4–30 秒" value="${videoSeconds(n.seconds)}">秒</label>`:audio?select('seconds','目标时长',[3,5,10,15,30,60]):'')+
    (!audio?select('ratio','目标比例',[...new Set(['16:9','9:16','1:1','4:3','3:4','21:9',n.ratio])]):'')+
    (video?'<span title="目标规格，以返回文件为准">720p</span>':'');
  return `<div class="blankbox maker"><div class="makertop"><strong>${list.length?'参考生成':'文字生成'}</strong><div class="grow"></div>${btn('upload','Plus','上传'+type,'将本框用作本地素材')}</div>
    <div class="refrow">${mentionButton}${thumbs}${btn('addref','Plus','','添加参考素材','refplus')}${!list.length?'<small>接线后输入 @ 引用</small>':''}</div>
    <textarea aria-label="${type}提示词" placeholder="描述想生成的${type}…" maxlength="30000" spellcheck="false">${esc(n.text||(!n.edited?sourceText(n):''))}</textarea>
    <div class="specs">${settings}<div class="grow"></div>${btn('writer','Sparkles','','润色提示词')}${btn('copy','Copy','','复制提示词')}${btn('capture','Download','','收取'+type)}${btn('output','ArrowUpRight',submitLabel(),submitTitle(),'primary')}</div></div>`;
}
function archive(){
  db.assets??=[];
  const seen=new Set(db.assets.map(x=>x.file));
  let changed=false;
  for(const project of db.projects)for(const n of project.nodes){
    if(!n.file||n.file==='sample'||seen.has(n.file)||!labels[n.type])continue;
    const source=n.digest?'Muse 生成':n.file.includes('/')?'画布提取':'本地上传';
    db.assets.push({file:n.file,name:n.name,type:n.type,source,project:project.name,at:n.added||Date.now()});
    seen.add(n.file);changed=true;
  }
  if(changed)drawer.update(db.assets);
}
function addReferences(n,items){
  if(!items.length||find(n.id)!==n)return;
  const room=8-linkedMedia(n).length;
  if(room<items.length)return notice('单框最多 8 份参考素材，请减少选择数量');
  remember();
  for(const item of items){
    const q=node(item.type,n.x-390-gap,n.y,item);
    if(item.type==='audio')q.height=156;
    freePlace(q);p.nodes=[...p.nodes,q];p.connections=[...p.connections,edge(q,n)];
  }
  selected=n.id;draw();save();fit();
}


stage.addEventListener('change',e=>{
  const b=e.target;if(!b.dataset.spec)return;
  const n=find(b.closest('article').id);remember();
  if(n.type==='video'&&b.dataset.spec==='seconds'){
    const value=b.value===''?videoSeconds(n.seconds):videoSeconds(b.value);
    if(!b.value||value!==Number(b.value))notice('视频时长可设为 4–30 秒，已调整为 '+value+' 秒');
    n.seconds=value;b.value=value;
  }else n[b.dataset.spec]=b.dataset.spec==='seconds'?Number(b.value):b.value;
  if(n.type==='video'&&n.rebuild&&n.text){
    n.text=retimeDraft(n.text,n.seconds,n.ratio);
    b.closest('article').querySelector('textarea').value=n.text;
  }
  save();
});
stage.addEventListener('keydown',e=>{
  if(e.target.matches('.duration input')&&e.key==='Enter'){e.preventDefault();e.target.blur()}
});
stage.addEventListener('focusin',e=>{if(e.target.matches('.duration input'))e.target.select()});
function put(n,items){
  if(!items.length||find(n.id)!==n||!emptyBox(n))return;
  if(n.ticket)return notice('请先停止等待，再放入本地素材');
  const i=items.findIndex(a=>a.type===n.type);
  if(i<0){notice('该框仅接收'+labels[n.type]+'，已为素材新建对应框');return importItems(items,null,{x:n.x+n.width+gap+195,y:n.y+110})}
  remember();Object.assign(n,items.splice(i,1)[0],{height:n.resized?n.height:n.type==='audio'?156:Math.round(n.width*9/16),text:''});selected=n.id;draw();save();
  if(items.length)importItems(items,null,{x:n.x+195,y:n.y+n.height+gap+110});
  notice('已添加'+labels[n.type]);return n;
}
function measureCards(){
  for(const el of all('.node .actual')){
    const m=el.parentElement.querySelector('video,audio,img');
    const sync=()=>{
      const w=m.videoWidth||m.naturalWidth,h=m.videoHeight||m.naturalHeight;
      const gcd=(a,b)=>b?gcd(b,a%b):a,d=gcd(w,h);
      el.textContent=[Number.isFinite(m.duration)?Number(m.duration.toFixed(2))+' 秒':'',w?w+' × '+h+(w/d<100&&h/d<100?'  ·  '+w/d+':'+h/d:''):'',Math.min(w,h)===720?'720p':''].filter(Boolean).join('  ·  ');
    };
    m.addEventListener(m.tagName==='IMG'?'load':'loadedmetadata',sync);sync();
  }
}

function card(n){
  const pending=n.type==='pending',prompt=n.type==='prompt',audio=n.type==='audio',video=n.type==='video',list=prompt?refs(n):[];
  const label=`<div class="caption">${icon(prompt?'TextCursorInput':audio?'Audio':pending?'Film':video?'Film':'Image')}<span title="双击重命名">${esc(n.name)}</span><div class="grow"></div>${prompt||pending||!n.file?'':`<small>${n.file==='sample'?'示例素材':esc(n.ext||n.file.split('.').at(-1).toUpperCase())}</small>`}${btn('options','Ellipsis','','节点操作')}</div>`;
  const body=emptyBox(n)?boxHTML(n):pending?`<div class="media wait-result"><div><b>等待 Muse 成片</b><p>生成后自动回填到这里</p><button data-action="capture">收取成片</button></div></div>`:prompt?`<div class="chip">${mentionButton}${list.map(r=>`<button class="thumb" data-action="disconnect" data-ref="${r.id}" title="移除 @${r.alias}">${r.type==='video'?'<video muted src="'+asset(r.file)+'"></video>':r.type==='audio'?icon('Audio'):'<img src="'+asset(r.file)+'">'}<small>@${r.alias}</small></button>`).join('')}${list.length<8?btn('reference','Plus','','添加参考素材'):''}${list.length<6?`<span>${list.length?list.length+' 份参考':'添加参考素材'}</span>`:''}</div>
    <textarea maxlength="30000" aria-label="镜头提示词" placeholder="写下主体、动作和镜头变化…" spellcheck="false">${esc(n.text)}</textarea>
    <div class="nodefoot">${btn('frame','Sparkles','FRAME','FRAME 灵感助手','frameLaunch')}${btn('writer','Pencil','','润色提示词')}${btn('copy','Copy','','复制提示词')}<div class="grow"></div>${btn('fill','ArrowUpRight',submitLabel(),submitTitle(),'primary')}</div>`:
    `<div class="media">${audio?`<div class="sound">${icon("Audio")}<audio controls preload="metadata" src="${asset(n.file)}"></audio></div>`:video?`<video controls preload="metadata" src="${asset(n.file)}"></video>`:`<img draggable="false" alt="${esc(n.name)}" src="${asset(n.file)}">`}<div class="actual"></div><div class="over">${n.digest?btn('retry','Pencil','再创作'):''}${audio?"":video?btn('reverse','Clapperboard',n.report?'查看复刻':'视频复刻'):btn('derive','Plus','接提示词')}${btn('preview','Maximize2','','预览')}${btn('export','Download','','另存为')}</div></div>`;
  const port=(side,linked)=>`<button class="port ${side} ${linked?'linked':''}" title="拖动连接节点" data-port="${side}"></button>`;
  return `<article class="node ${n.type}" id="${n.id}" style="left:${n.x}px;top:${n.y}px;width:${n.width}px;height:${n.height}px">${label}${body}${port('left',p.connections.some(c=>c.toNodeId===n.id))}${port('right',p.connections.some(c=>c.fromNodeId===n.id))}${handles}</article>`;
}
function draw(){
  hideMentions();
  $('#name').textContent=p.name;$('#nodes').innerHTML=p.nodes.map(card).join('');
  $('#empty').hidden=!!p.nodes.length;$('#hint').innerHTML=p.nodes.length?'<kbd>空格</kbd> 拖动画布 <kbd>F</kbd> 全部适应':'';
  choose(selected);historyButtons();transform();measureCards();
}
function insert(n,from,focus=true){
  p.nodes=[...p.nodes,n];if(from)p.connections=[...p.connections,edge(from,n)];selected=n.id;
  draw();if(focus){fit();if(p.view.k<.62)focusNode(n)}save();return n;
}
function addPrompt(from,at){
  remember();const c=at||point();
  const n=node('prompt',from?from.x+from.width+105:c.x-208,from?from.y:c.y-128);
  freePlace(n);insert(n,from);document.getElementById(n.id).querySelector('textarea').focus();return n;
}
function freePlace(n){
  place(n,p.nodes);
}
function attach(a,b){
  if(!a||!b||a===b)return;
  if(a.type==='prompt'&&b.file)[a,b]=[b,a];
  if(!a.file||b.type!=='prompt')return notice('请连接已上传的参考素材');
  if(p.connections.some(c=>c.fromNodeId===a.id&&c.toNodeId===b.id))return;
  if(refs(b).length>=8)return notice('最多连接 8 份参考');
  remember();p.connections=[...p.connections,edge(a,b)];selected=b.id;draw();save();
}
function remove(n){if(!n)return;remember();p.nodes=p.nodes.filter(b=>b!==n);p.connections=p.connections.filter(c=>![c.fromNodeId,c.toNodeId].includes(n.id));selected=null;draw();save()}
function importItems(items,to,at,link){
  if(!items.length)return;
  remember();let last;const c=at||point();
  for(const a of items){
    const n=node(a.type,to?to.x-390-gap:c.x-195,to?to.y:c.y-110,a);
    if(a.type==='audio')n.height=156;
    if(link)alignNew(n,link);
    else if(at&&!to)snap(n,p.nodes,p.view.k);
    freePlace(n);p.nodes=[...p.nodes,n];last=n;
    if(link){
      const [src,dst]=link.left?[n,link.n]:[link.n,n];
      if(src.file&&dst.type==='prompt'&&refs(dst).length>=8)notice('已添加到画布，已满 8 份参考');
      else p.connections=[...p.connections,edge(src,dst)];
    }else if(to&&a.file&&refs(to).length<8)p.connections=[...p.connections,edge(n,to)];
  }
  selected=to?.id||last.id;draw();fit();save();return last;
}
async function pick(kind='',to){const items=await call('pick',{kind});return importItems(items,to)}
function setTool(t){tool=t;stage.style.cursor=t==='pan'?'grab':'default';all('#tools button').forEach(b=>b.classList.toggle('active',b.dataset.action===tool))}
function alignNew(n,link){
  const a=link.n;
  n.x=link.left?Math.min(n.x+n.width/2-n.width,a.x-gap-n.width):Math.max(n.x+n.width/2,a.x+a.width+gap);
  if(Math.abs(n.x-(link.left?a.x-gap-n.width:a.x+a.width+gap))<70)n.x=link.left?a.x-gap-n.width:a.x+a.width+gap;
  if(Math.abs(n.y+n.height/2-a.y-a.height/2)<100)n.y=a.y;
  snap(n,p.nodes,p.view.k);
}
const menu=document.createElement('div');
menu.className='create-menu';menu.hidden=true;document.body.append(menu);
function hideAdd(){menu.hidden=true;menu.onclick=null}
function showAdd(e,link){
  hideAdd();
  const at=cursor(e),project=p,r=stage.getBoundingClientRect();
  menu.innerHTML='<small>'+(link?'连接新节点':'添加节点')+'</small>'+[['image','Image','图片'],['video','Film','视频'],['audio','Audio','音频'],['prompt','TextCursorInput','提示词']].map(([type,img,label])=>'<button data-kind="'+type+'">'+icon(img)+label+'</button>').join('');
  menu.hidden=false;
  menu.style.left=Math.max(r.left+6,Math.min(e.clientX,r.right-menu.offsetWidth-8))+'px';
  menu.style.top=Math.max(r.top+6,Math.min(e.clientY,r.bottom-menu.offsetHeight-8))+'px';
  menu.onclick=async ev=>{
    const kind=ev.target.closest('button')?.dataset.kind;if(!kind)return;
    hideAdd();
    if(kind==='prompt'){
      const n=node(kind,at.x-208,at.y-128);
      if(link)alignNew(n,link);else snap(n,p.nodes,p.view.k);
      remember();freePlace(n);
      if(link?.left)p.connections=[...p.connections,edge(n,link.n)];
      insert(n,link&&!link.left?link.n:null);
      document.getElementById(n.id).querySelector('textarea').focus();return;
    }
    if(project!==p||link&&find(link.n.id)!==link.n)return;
    const n=node(kind,at.x-245,at.y-152,{name:labels[kind],width:490,height:304,seconds:10,ratio:'16:9'});
    if(link?.n.file)link={...link,left:false};
    if(link)alignNew(n,link);else snap(n,p.nodes,p.view.k);
    remember();freePlace(n);
    if(link?.left)p.connections=[...p.connections,edge(n,link.n)];
    insert(n,link&&!link.left?link.n:null);
    document.getElementById(n.id).querySelector('textarea')?.focus();
  };
}
stage.oncontextmenu=e=>{
  if(e.target.closest('textarea,input,audio,video,.float'))return;
  e.preventDefault();if(!drag)showAdd(e,null);
};
document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))hideAdd()},true);
window.addEventListener('blur',hideAdd);
window.addEventListener('resize',hideAdd);
stage.onwheel=e=>{
  hideAdd();
  if(e.target.closest('.duration')){e.preventDefault();return}
  if(e.target.closest('textarea')&&e.target.scrollHeight>e.target.clientHeight&&!e.ctrlKey)return;
  e.preventDefault();if(drag)return;
  const rect=stage.getBoundingClientRect();
  zoom(p.view.k*Math.exp(-e.deltaY*.0014),e.clientX-rect.left,e.clientY-rect.top);
};
stage.addEventListener('focusin',e=>{if(e.target.matches('textarea'))editorStart=snapshot()});
stage.addEventListener('focusout',e=>{if(e.target.matches('textarea')&&editorStart){if(editorStart!==snapshot())remember(editorStart);editorStart=null}});
stage.oninput=e=>{
  if(!e.target.matches('textarea'))return;
  const n=find(e.target.closest('article').id);n.text=e.target.value;n.edited=true;
  if(n.type==='prompt')for(const box of canvasNeighbors(p,n.id,'downstream','connection')){
    if(!emptyBox(box)||box.edited||box.text)continue;
    const field=document.getElementById(box.id)?.querySelector('textarea');
    if(field)field.value=sourceText(box);
  }
  save();
};
stage.onpointerdown=e=>{
  if(drag||e.button===2||e.target.closest('.float,#empty'))return;
  const el=e.target.closest('article'),n=el&&find(el.id),port=e.target.closest('[data-port]');
  if(n)choose(n.id);
  if(n&&e.target.dataset.size&&e.button===0&&!space){
    e.preventDefault();document.activeElement?.blur();
    const {x,y,width,height,type,file,resized}=n;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,n,el,handle:e.target,size:e.target.dataset.size,
      start:{x,y,width,height,type,file,resized},before:snapshot()};
    e.target.setPointerCapture(e.pointerId);return;
  }
  if(!port&&e.target.closest('button,textarea,video,audio,select,input'))return;
  if(!n)choose(null);
  const pan=space||tool==='pan'||e.button===1||!n;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,n,port:port?.dataset.port,pan,ox:pan?p.view.x:n.x,oy:pan?p.view.y:n.y,before:snapshot()};
  e.target.setPointerCapture(e.pointerId);
};
stage.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const d=drag,dx=e.clientX-d.x,dy=e.clientY-d.y,n=d.n;
  if(d.size){
    if(!d.moved&&Math.hypot(dx,dy)<2)return;
    d.moved=true;
    Object.assign(n,resizeFrame(d.start,d.size,dx,dy,p.view.k,e.shiftKey),{resized:true});
    d.el.classList.add('resizing');updateFrame(d.el,n);lines();return;
  }
  if(d.port){let a=cursor(e);d.wire=d.port==='right'?curve(n.x+n.width,n.y+n.height/2,a.x,a.y):curve(a.x,a.y,n.x,n.y+n.height/2);lines();return}
  if(d.pan){p.view.x=d.ox+dx;p.view.y=d.oy+dy;transform();return}
  if(!d.moved&&Math.hypot(dx,dy)<3)return;
  d.moved=true;
  n.x=d.ox+dx/p.view.k;n.y=d.oy+dy/p.view.k;
  d.guides=e.altKey?[]:snap(n,p.nodes,p.view.k);
  const el=document.getElementById(n.id);el.style.left=n.x+'px';el.style.top=n.y+'px';lines();
};
stage.onpointerup=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const d=drag;drag=null;
  if(d.size)d.el.classList.remove('resizing');
  if(d.port){
    const end=document.elementFromPoint(e.clientX,e.clientY)?.closest('article');
    if(end){
      const other=find(end.id);
      if(other!==d.n){
        const [a,b]=d.port==='left'?[other,d.n]:[d.n,other];
        if(emptyBox(a)&&b.file){if(!p.connections.some(c=>c.fromNodeId===b.id&&c.toNodeId===a.id)){remember();p.connections=[...p.connections,edge(b,a)];draw();save()}}
        else if(a.file&&b.type==='prompt'||b.file&&a.type==='prompt')attach(a,b);
        else if(!p.connections.some(c=>c.fromNodeId===a.id&&c.toNodeId===b.id)){remember();p.connections=[...p.connections,edge(a,b)];draw();save()}
      }
    }else if(d.wire&&stage.contains(document.elementFromPoint(e.clientX,e.clientY)))showAdd(e,{n:d.n,left:d.port==='left'});
    lines();return;
  }
  lines();if(!d.pan&&d.before!==snapshot())remember(d.before);save();
};
function cancelDrag(){
  const d=drag;drag=null;
  if(d?.size){
    const {x,y,width,height,resized}=d.start;
    Object.assign(d.n,{x,y,width,height,resized});
    d.el.classList.remove('resizing');updateFrame(d.el,d.n);
    if(d.handle.hasPointerCapture(d.id))d.handle.releasePointerCapture(d.id);
    save();
  }
  lines();
}
stage.onpointercancel=cancelDrag;
stage.onlostpointercapture=e=>{if(drag?.size&&e.pointerId===drag.id)cancelDrag()};
stage.ondblclick=e=>{
  if(e.target.dataset.size){
    const el=e.target.closest('article'),n=find(el.id);
    remember();[n.width,n.height]=defaultSize(n);delete n.resized;
    updateFrame(el,n);lines();save();return;
  }
  if(e.target.closest('button,textarea,video,audio,select,input,.float,#empty'))return;
  if(e.target.dataset.edge!=null){remember();p.connections=p.connections.filter((c,i)=>i!==+e.target.dataset.edge);draw();save();return}
  const el=e.target.closest('article');
  if(!el)addPrompt(null,cursor(e));else if(e.target.closest('.caption'))panels.options(find(el.id));else if(find(el.id).file)panels.preview(find(el.id));
};
function clearHover(){all('.blankbox.hover').forEach(b=>b.classList.remove('hover'))}
window.addEventListener('dragover',e=>{e.preventDefault();clearHover();e.target.closest('.blankbox')?.classList.add('hover')});
window.addEventListener('dragleave',clearHover);
window.addEventListener('drop',clearHover,true);
window.addEventListener('drop',async e=>{
  e.preventDefault();if(dialog.open||!stage.contains(e.target))return;
  const key=e.dataTransfer.getData(dragType),entry=key&&db.assets.find(x=>!x.deletedAt&&x.file===key);
  if(!entry&&!e.dataTransfer.files.length)return;
  const at=cursor(e),project=p,target=find(e.target.closest('article')?.id);notice('正在导入素材…');const items=[];
  if(entry)items.push(asMedia(entry));
  else for(const file of e.dataTransfer.files)items.push(await importFile(file));
  if(project!==p)return notice('画布已切换，请重新拖入');
  if(emptyBox(target))return e.target.closest('.refrow')||!items.some(a=>a.type===target.type)?addReferences(target,items):put(target,items);
  const ref=target?.type==='prompt';
  const available=ref?8-refs(target).length:0;
  importItems(items,ref?target:null,at);
  notice(ref?'已连接 '+Math.min(items.length,available)+' 份参考'+(items.length>available?'，超出上限的素材已放入画布':''):'已导入 '+items.length+' 个素材');
});
window.addEventListener('paste',async e=>{if(dialog.open||!e.clipboardData.files.length)return;e.preventDefault();importItems([await importFile(e.clipboardData.files[0])])});
function focusNode(n){
  if(!n)return fit();
  const w=stage.clientWidth,h=stage.clientHeight,k=Math.min(1.1,(w-116)/n.width,(h-125)/n.height);
  p.view={k,x:inset()+w/2+28-(n.x+n.width/2)*k,y:h/2-(n.y+n.height/2)*k};transform();save();
}
function profile(){return db.profiles.find(a=>a.id===db.profile)}
async function browser(show=true){
  if(show&&!desktop)throw Error('请从 MuseCanvas.exe 打开 WebView2 网页');
  if(show&&innerWidth<=710)drawer.close();
  side.hidden=!show;drawer.reflow();$('#muse').classList.toggle('active',show);layout();if(show&&stage.clientWidth<850)focusNode(find(selected)||p.nodes.at(-1));else fit();
  $('#account').textContent=profile().name;
  if(show){try{await call('open',{profile:db.profile});opened=true;layout()}catch(err){opened=false;$('#net-title').textContent='网页启动失败';$('#net-line').textContent=err.message;$('#retry').hidden=false;throw err}}
}
$('#muse').onclick=()=>browser(side.hidden);
new ResizeObserver(layout).observe($('#view'));
$('#divider').onpointerdown=e=>{
  const bar=e.currentTarget;bar.setPointerCapture(e.pointerId);
  bar.onpointermove=ev=>{document.documentElement.style.setProperty('--web',Math.max(350,innerWidth-ev.clientX)+'px');layout()};
  bar.onpointerup=()=>{bar.onpointermove=null;stage.clientWidth<850?focusNode(find(selected)):fit()};
};
function target(n,box){
  const ticket=uid();
  db.targets[ticket]={project:p.id,node:n?.id,profile:db.profile,box:box?.id,kind:box?.type};
  for(const k of Object.keys(db.targets).slice(0,-100))if(!db.targets[k].slot)delete db.targets[k];
  save(true);return ticket;
}
function resultSlot(project,from,ticket,dest){
  const box=project.nodes.find(x=>x.id===dest.box);
  if(emptyBox(box)&&(!box.ticket||box.ticket===ticket)){
    box.ticket=ticket;dest.slot=box.id;return box;
  }
  const existing=project.nodes.find(x=>x.id===dest.slot&&x.type==='pending');
  if(existing)return existing;
  const slot=node('pending',from?from.x+from.width+98:0,from?.y||0,{name:'Muse · 等待成片',ticket});
  place(slot,project.nodes);
  dest.slot=slot.id;
  project.nodes=[...project.nodes,slot];
  if(from)project.connections=[...project.connections,edge(from,slot)];
  return slot;
}
async function capture(n){
  if(emptyBox(n)){
    const from=canvasNeighbors(p,n.id,'upstream','connection').find(x=>x.type==='prompt');
    if(n.ticket&&db.targets[n.ticket]?.profile!==db.profile)return notice('请切回生成此素材的账号');
    return call('capture',{ticket:n.ticket||target(from,n),kind:n.type});
  }
  const pending=p.nodes.filter(x=>(x.type==='pending'||emptyBox(x)&&x.ticket)&&db.targets[x.ticket]?.profile===db.profile);
  let slot=n?.type==='pending'?n:null;
  if(slot&&db.targets[slot.ticket]?.profile!==db.profile)return notice('请切回生成该片的 Muse 账号');
  const choices=n?.type==='prompt'?pending.filter(x=>db.targets[x.ticket]?.node===n.id):pending;
  if(!slot&&choices.length>1)return notice('请在要回填的结果框内点击「收取成片」');
  if(!slot)slot=choices[0];
  let from=n?.type==='prompt'?n:null;
  if(n?.file)from=canvasNeighbors(p,n.id,'upstream','connection').find(x=>x.type==='prompt');
  const prompts=p.nodes.filter(x=>x.type==='prompt');
  if(!from&&prompts.length===1)from=prompts[0];
  if(!slot&&!from&&prompts.length>1)return notice('先选中对应的提示词或等待框，再收取成片');
  await call('capture',{ticket:slot?.ticket||target(from),kind:slot&&emptyBox(slot)?slot.type:''});
}
function resultEvent(v){
  const dest=db.targets[v.ticket],project=db.projects.find(q=>q.id===dest?.project);
  if(!project)return notice('目标画布已移除');
  const from=project.nodes.find(q=>q.id===dest.node);
  if(dest.node&&!from)return notice('原提示词已移除，未将成片放入其他节点');
  if(dest.done||dest.profile!==db.profile)return;
  if(dest.box){
    const box=project.nodes.find(x=>x.id===dest.box);
    if(!emptyBox(box)||box.ticket&&box.ticket!==v.ticket)return notice('原素材框已移除或已使用，请从网页重新收取');
    if(v.evt==='result'&&box.type!==v.type)return notice('附件类型不匹配，已保留空框');
  }
  if(v.evt==='receiving'){
    const slot=project.nodes.find(q=>q.id===dest.slot&&q.ticket===v.ticket);
    if(slot&&project===p){
      const status=document.getElementById(slot.id)?.querySelector('.expect,.wait-result b');
      if(status)status.textContent='正在收取 Muse 生成结果…';
    }
    notice('正在收取 Muse 生成附件…',8000);return
  }
  if(v.evt==='waiting'){
    if(dest.slot)return;
    if(project===p)remember();
    const slot=resultSlot(project,from,v.ticket,dest);
    if(project===p){draw();choose(slot.id);if(p.nodes.length<=4)fit();else focusNode(slot)}
    save(true);return;
  }
  if(v.evt!=='result')return;
  const old=project.nodes.find(n=>n.digest&&n.digest===v.digest&&(!from||project.connections.some(e=>e.fromNodeId===from.id&&e.toNodeId===n.id)));
  if(old&&!dest.box){
    if(dest.slot&&dest.slot!==old.id){
      project.nodes=project.nodes.filter(n=>n.id!==dest.slot||n.type!=='pending');
      project.connections=project.connections.filter(c=>c.toNodeId!==dest.slot&&c.fromNodeId!==dest.slot);
    }
    dest.done=true;dest.slot=old.id;
    if(project===p){draw();choose(old.id);focusNode(old)}
    save(true);notice('这条成片已在画布中，已定位到原结果框');return;
  }
  if(project===p)remember();
  const item=resultSlot(project,from,v.ticket,dest);if(!item.text&&from)item.text=from.text;
  Object.assign(item,{file:v.file,digest:v.digest,type:v.type,name:'Muse · '+labels[v.type]});
  delete item.ticket;dest.done=true;
  if(project===p){selected=item.id;draw();if(stage.clientWidth<900||p.nodes.length>4)focusNode(item);else fit()}
  save(true);notice('已收取到「'+project.name+'」');
}

window.addEventListener('studio-event',({detail:v})=>{
  if(v.evt==='status'){$('#status').textContent=v.label;$('#status').title=v.label}
  if(v.evt==='network'){
    $('#net-title').textContent=v.failed?'Muse 连接失败':'正在打开 Muse 网页';
    $('#net-line').textContent=v.label;$('#net-route').textContent=v.route;
    $('#net-help').textContent=v.failed?'请检查代理是否运行，确认当前线路可访问 Muse 和 Meta 登录服务。':'首次连接需要经过多个登录页面，请稍候。';
    $('#retry').hidden=!v.failed;
  }
  if(v.evt==='notice')notice(v.label,7000);
  if(['waiting','receiving','result'].includes(v.evt))resultEvent(v);
});
let submitting=false;
async function fill(n,box){
  if(submitting)return notice('上一条正在提交，请稍候');
  if(!box){
    const boxes=canvasNeighbors(p,n.id,'downstream','connection').filter(x=>emptyBox(x)&&!x.ticket);
    if(boxes.length>1)return notice('请在目标框内操作，选择本次输出');
    box=boxes[0];if(box?.text)return fill(box,box);
  }
  const content=n.text||(!n.edited&&emptyBox(n)?sourceText(n):'');
  if(!content.trim())return notice('先写下镜头内容');
  if(box&&box.ticket)return notice('此框正在等待，请先停止等待');
  if(box?.type==='video')box.seconds=videoSeconds(box.seconds);
  const draft=n.rebuild&&box?.type==='video'?retimeDraft(content,box.seconds,box.ratio):content;
  const media=box?linkedMedia(box):refs(n),files=media.map(x=>x.file);
  const text=composeRequest(box&&n!==box?inheritedText(box,n):draft,media,box?.type||'video',box?instruction(box):'',n.rebuild,n.actorFile,n.openingFile);
  if(text.includes('（引用已断开）'))return notice('上游提示词引用已断开，请检查连线');
  if(text.length>30000)return notice('含附件说明的提示词超过 30000 字，请精简正文');
  const submit=autoSubmit.checked,project=p,profileId=db.profile;
  submitting=true;
  try{
  if(side.hidden||!opened)await browser();
  if(project!==p||db.profile!==profileId||box&&(find(box.id)!==box||box.ticket))return;
  if(!find(n.id))return;
  if(stage.clientWidth<850)focusNode(n);
  const result=await call('fill',{ticket:target(n,box),files,text,submit,kind:box?.type||'video'});
  if(submit)notice('正在检查网页和附件，请勿重复提交…',5500);
  else notice(`已填入提示词${result.count?'，请核对 '+result.count+' 份附件':''}。请在网页确认发送。`,6500);
  }finally{submitting=false}
}
const panels=installPanels({$,all,btn,esc,icon,modal,close,notice,get db(){return db},get:()=>p,find,profile,browser,save,draw,fit,remember,remove,blank,switchProject,addPrompt,attach,pick,put,importItems,choose,node,edge,uid,freePlace});
async function manageAsset(x,op){
  if(!db.assets.includes(x)||!!x.deletedAt!==(op!=='trash'))return;
  const purge=op==='purge',name=esc(x.name);
  const usedBy=()=>db.projects.filter(project=>projectUses(project,x.file));
  const affected=s=>projectUses(JSON.parse(s),x.file);
  const apply=async()=>{
    if(!db.assets.includes(x))return;
    if(purge){
      if(usedBy().length)return notice('当前仍有画布或复刻记录使用此素材，不能彻底删除');
      if(!await save(true))return;
      await call('purgeAsset',{file:x.file});
      db.assets=db.assets.filter(a=>a!==x);
      history=history.filter(s=>!affected(s));future=future.filter(s=>!affected(s));historyButtons();
    }else{
      const prev=x.deletedAt;
      if(op==='trash')x.deletedAt=Date.now();else delete x.deletedAt;
      if(!await save(true)){
        if(prev)x.deletedAt=prev;else delete x.deletedAt;
        drawer.update(db.assets);return;
      }
    }
    drawer.update(db.assets);
    if($('#confirmAsset'))close();
    notice(purge?'已彻底删除本机素材副本':op==='trash'?'已移入最近删除，可从资产库右上角恢复':'已恢复至历史资产');
  };
  if(op==='restore')return apply();
  const users=usedBy();
  if(purge&&users.length){
    modal('素材仍在使用','<p>「'+name+'」仍被以下画布或复刻记录引用。请先移除相关节点，或恢复这份素材。</p><p class="assetWarning">'+users.map(p=>esc(p.name)).join('、')+'</p><button id="keepAsset">知道了</button>');
    $('#keepAsset').onclick=close;return;
  }
  const message=purge?'将永久删除资产库里的本机副本，无法恢复。不会删除外部原文件或 Muse 网页中的内容。':
    '素材将移入「最近删除」，可以随时恢复。已放入画布的素材、连线和本机文件都会保留。';
  const warn=purge&&[...history,...future].some(affected)?'<p class="assetWarning">同时移除会还原此素材的撤销和重做记录。</p>':'';
  modal(purge?'彻底删除素材？':'从历史资产中删除？','<p class="assetFilename">「'+name+'」</p><p>'+message+'</p>'+warn+
    '<div class="row"><button id="cancelAsset">取消</button><button id="confirmAsset" class="danger">'+(purge?'彻底删除':'移入最近删除')+'</button></div>');
  $('#cancelAsset').onclick=close;$('#cancelAsset').focus();
  $('#confirmAsset').onclick=async e=>{
    const b=e.currentTarget;b.disabled=true;
    try{await apply()}catch(err){notice(err.message)}finally{b.disabled=false}
  };
}
const drawer=installDrawer({all,esc,icon,preview:panels.preview,notice,insert:importItems,side,manage:manageAsset,
  shift:()=>{if(loaded)transform()}
});
const dock=$('#frameDock'), query=$('#fdQuery');
function expandFrame(show){
  if(show)drawer.close();
  dock.classList.toggle('folded',!show);
  $('#fdToggle').setAttribute('aria-expanded',String(show));
  if(loaded)transform();
}
$('#fdToggle').onclick=()=>expandFrame(false);
$('#fdOpen').onclick=()=>expandFrame(true);
new ResizeObserver(()=>{if(loaded)transform()}).observe(dock);
function listSkills(){
  const term=query.value.trim().toLowerCase();
  const matches=skillCatalog.filter(s=>searchTerms(s).includes(term));
  $('#fdCount').textContent=matches.length+' / '+skillCatalog.length;
  $('#fdList').innerHTML=[...new Set(matches.map(s=>s.group))].map(group=>
    '<h3>'+esc(group)+'</h3>'+matches.filter(s=>s.group===group).map(s=>
      '<button data-skill="'+esc(s.id)+'" title="'+esc(s.focus)+'"><span>'+esc(s.name)+'</span>'+icon('ChevronRight')+'</button>').join('')
  ).join('')||'<p>没有匹配项，请换个关键词</p>';
  $('#fdList').scrollTop=0;
  if(loaded)choose(selected);
}
query.oninput=listSkills;
listSkills();
$('#fdList').onclick=e=>{
  const b=e.target.closest('button[data-skill]');
  if(!loaded||!b)return;
  const current=find(selected);
  actions.frame(current?.type==='prompt'?current:null,b);
};
const actions={
  frame:(n,button)=>{
    const category=button?.dataset.skill;
    if(!category){
      choose(n.id);expandFrame(true);query.value='';listSkills();query.focus();return;
    }
    const fresh=!n;
    if(fresh){const c=point();n=node('prompt',c.x-208,c.y-128)}
    const project=p, original=n.text, linked=fresh?[]:refs(n);
    const stamp=JSON.stringify(linked.map(r=>[r.file,r.alias]));
    return openFrame({n,category,linked,modal,close,esc,settings:panels.settings,apply:(text,state)=>{
      if(project!==p||(!fresh&&(find(n.id)!==n||n.text!==original||stamp!==JSON.stringify(refs(n).map(r=>[r.file,r.alias])))))
        throw Error('画布、节点或参考已改变，请复制结果后重新打开。');
      remember();
      Object.assign(n,{text,edited:true,frame:state});
      close();
      if(fresh){freePlace(n);insert(n)}else{draw();save()}
      notice('已写入提示词，可撤销');
    }});
  },
  prompt:()=>addPrompt(),derive:n=>addPrompt(n),select:()=>setTool('select'),pan:()=>setTool('pan'),
  import:()=>pick(),fit,in:()=>zoom(p.view.k*1.15),out:()=>zoom(p.view.k/1.15),reset:()=>zoom(1),
  copy:async (n,b,inherited)=>{await navigator.clipboard.writeText(inherited??n.text);notice('已复制提示词')},
  export:n=>call('export',{file:n.file}),fill:n=>fill(n),close:()=>browser(false),
  reload:()=>call('reload'),home:()=>call('home'),back:()=>call('back'),
  upload:async n=>{const items=await call('pick',{kind:n.type});if(items.length)put(n,items)},
  addref:async n=>addReferences(n,await call('pick',{kind:''})),
  unref:(n,b)=>{
    const r=find(b.dataset.ref);if(!r)return;
    if(!p.connections.some(e=>e.toNodeId===n.id&&e.fromNodeId===r.id))return notice('该参考来自旧提示词节点，请在原节点移除');
    remember();p.connections=p.connections.filter(e=>e.toNodeId!==n.id||e.fromNodeId!==r.id);draw();save();
  },
  history:()=>drawer.toggle(db.assets),
  workbench:()=>panels.reverse(null),
  output:n=>fill(n,n),
  retry:n=>{
    const q=node(n.type,n.x+n.width+gap,n.y,{width:490,height:304,text:n.text||sourceText(n),actorFile:n.actorFile,openingFile:n.openingFile,referenceNames:{...n.referenceNames},name:labels[n.type],seconds:n.type==='video'?videoSeconds(n.seconds):n.seconds||10,ratio:n.ratio||'16:9',rebuild:n.rebuild});
    remember();freePlace(q);
    p.connections=[...p.connections,...linkedMedia(n).map(x=>edge(x,q))];insert(q);
  },
  release:n=>{remember();if(db.targets[n.ticket])db.targets[n.ticket].done=true;delete n.ticket;draw();save()},
  capture,
  disconnect:(n,b)=>{remember();p.connections=p.connections.filter(c=>c.toNodeId!==n.id||c.fromNodeId!==b.dataset.ref);draw();save()},
  ...panels
};
document.addEventListener('click',async e=>{
  const b=e.target.closest('button[data-action]');if(!b||b.disabled)return;
  const a=actions[b.dataset.action];if(!a)return;
  b.disabled=true;
  const current=find(b.closest('article')?.id||selected);
  const inherited=emptyBox(current)&&!current.edited&&!current.text&&['writer','copy'].includes(b.dataset.action);
  try{await a(current,b,inherited?sourceText(current):undefined)}catch(err){notice(err.message,6500)}finally{b.disabled=false}
});
$('#undo').onclick=()=>step(history,future);$('#redo').onclick=()=>step(future,history);
$('#settings').onclick=panels.settings;$('#help').onclick=panels.help;$('#projects').onclick=panels.projects;
window.onkeydown=e=>{
  if(!menu.hidden){if(e.key==='Escape')hideAdd();return}
  if(dialog.open||!loaded)return;
  if(drag?.size){if(e.key==='Escape')cancelDrag();return}
  if(e.key==='Escape'&&drawer.open&&!e.target.closest('.node textarea,.node input')){drawer.close();return}
  if(e.target.closest('textarea,input,select,audio,video,#assetDock'))return;
  const key=e.key.toLowerCase();
  if(e.ctrlKey||e.metaKey){
    if(key==='z'||key==='y'){e.preventDefault();key==='y'||e.shiftKey?step(future,history):step(history,future)}
    if(key==='s'){e.preventDefault();save(true)}return;
  }
  if(key===' '){space=true;e.preventDefault()}
  if(key==='delete'||key==='backspace')remove(find(selected));
  if(key==='escape')choose(null);
  const action=({f:'fit',h:'pan',v:'select',t:'prompt',i:'import',r:'workbench'})[key];if(action&&!e.repeat)actions[action](find(selected));
};
window.addEventListener('resize',()=>{if(loaded){drawer.reflow();layout();if(side.hidden)fit();else focusNode(find(selected))}});
window.onkeyup=e=>{if(e.key===' ')space=false};window.onblur=()=>{space=false;if(loaded)save(true)};
window.addEventListener('pagehide',()=>save(true));
async function start(){
  const raw=await call('load');
  if(raw){db=JSON.parse(raw)}else{
    const first=sample();db={projects:[first],current:first.id,profiles:[{id:'default',name:'主账号'}],profile:'default',targets:{}};
  }
  db.assets??=[];
  for(const project of db.projects){
    for(const n of project.nodes)if(n.type==='video'&&emptyBox(n))n.seconds=videoSeconds(n.seconds);
    const fixed=project.nodes.filter(n=>n.resized||!emptyBox(n)||n.width>=490&&n.height>=304);
    const migrating=project.nodes.filter(n=>emptyBox(n)&&!fixed.includes(n)).sort((x,y)=>x.y-y.y);
    for(const n of migrating){
      n.width=Math.max(n.width,490);n.height=Math.max(n.height,304);n.seconds??=10;n.ratio??='16:9';
      place(n,fixed);fixed.push(n);project.initialized=false;
    }
  }
  const missing=db.projects.flatMap(project=>project.nodes).filter(n=>n.file&&n.file!=='sample'&&!db.assets.some(a=>a.file===n.file));
  if(missing.length&&desktop){
    const dates=await call('dates',{files:missing.map(n=>n.file)});
    for(const n of missing)n.added=dates[n.file]||Date.now();
  }
  if(!db.projects?.length)throw Error('项目文件不完整，请检查本地备份。');
  loaded=true;switchProject(db.projects.find(a=>a.id===db.current)||db.projects[0]);
  window.flushProject=()=>save(true);window.studioReady=true;
}
installLanguage();
$('#github').onclick=()=>desktop?call('github'):window.open('https://github.com/ZzZaadx/MuseCanvas-FRAME','_blank','noopener,noreferrer');
start().catch(e=>{window.startError=e.message;notice(e.message,60000)});


