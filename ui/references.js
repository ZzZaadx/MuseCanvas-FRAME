const types={image:'图片',video:'视频',audio:'音频'};
// Retain aliases after unlinking so an old mention never silently targets another file.
export function aliases(node,media){
  const map=node.referenceNames??={};
  const used=new Set(Object.values(map));
  return [...new Map(media.map(m=>[m.file,m])).values()].map(m=>{
    if(!Object.hasOwn(map,m.file)){
      let i=1;
      while(used.has(types[m.type]+i))i++;
      map[m.file]=types[m.type]+i;used.add(map[m.file]);
    }
    return {...m,alias:map[m.file]};
  });
}
export function secondsOnly(text){
  return text.replace(/第\s*0\s*帧/g,'开场画面')
    .replace(/第\s*\d+\s*帧/g,'对应画面')
    .replace(/(?:[、,，/]\s*)?(?:目标帧率|帧率|帧数|总帧数)?\s*[:：]?\s*(?:每秒\s*)?\d+(?:\.\d+)?\s*(?:fps\b|帧(?:\s*[/／]\s*秒)?)/gi,'')
    .replace(/([，、])。/g,'。').trim();
}
export function composeRequest(draft,refs,kind,spec,firstFrame=false,actorFile='',openingFile=''){
  if(refs.length>8)throw Error('最多上传 8 份参考，请先断开多余连线');
  const missing=(draft.match(/[@＠](?:图片|视频|音频)\d+/g)||[]).filter(tag=>!refs.some(r=>r.alias===tag.slice(1)));
  if(missing.length)throw Error('引用已断开，请删除或重新选择 '+[...new Set(missing)].join('、'));
  if(openingFile&&!refs.some(r=>r.file===openingFile))throw Error('新开场图已断开，请重新连接');
  if(actorFile&&!refs.some(r=>r.file===actorFile&&r.type==='image'))throw Error('人物参考图已断开，请重新连接或返回复刻面板重新选图');
  const video=kind==='video';
  const intro=video?'请直接生成并返回一段可播放的视频文件。不要只回复文字、分镜脚本或静态图片。':'';
  const lines=refs.map((r,i)=>{
    const ext=r.file==='sample'?'png':r.file.split('.').pop();
    const role=r.file===openingFile?'指定的新开场画面，严格保持人物、构图与第一镜衔接':r.file===actorFile?'唯一人物身份参考，按此图锁定面部、发型与外观':r.type==='video'?'动作、节奏与运镜参考':r.type==='audio'?'声音与节拍参考':actorFile?'仅参考原场景、姿态和构图，忽略原人物身份':firstFrame&&i===0?'锁定为开场画面':'主体外观、构图与风格参考';
    return '@'+r.alias+' = 附件 '+(i+1)+'（ref_'+(i+1)+'.'+ext+'） · '+role;
  });
  return [intro,spec,actorFile?'【替换人物】人物身份只取自指定人物图。忽略原片及文稿中冲突的面部描述，保持人物跨镜头一致。':'',lines.length?'【附件对应关系】按上传顺序识别。正文指定的参考用途优先，未指定时按以下用途处理。\n'+lines.join('\n'):'',
    video&&lines.length?'附件仅供参考，请生成新视频，不要直接拼接或原样返回附件。':'','【创作要求】\n'+(video||actorFile?secondsOnly(draft):draft.trim())].filter(Boolean).join('\n');
}
export function installMentions({stage,resolve,asset,esc,notice}){
  const menu=document.createElement('div');
  menu.className='mentionMenu';menu.hidden=true;document.body.append(menu);
  let input,rows,index,start,end;
  const hide=()=>{menu.hidden=true;menu.replaceChildren();input=null};
  function choose(i){
    if(!input?.isConnected||!rows[i])return hide();
    const el=input;
    el.setRangeText('@'+rows[i].alias+' ',start,end,'end');hide();el.focus();
    el.dispatchEvent(new Event('input',{bubbles:true}));
  }
  function highlight(){
    [...menu.children].forEach((el,i)=>el.classList.toggle('on',i===index));
    menu.children[index]?.scrollIntoView({block:'nearest'});
  }
  function open(el,explicit=false){
    hide();if(!el)return;
    const before=el.value.slice(0,el.selectionStart),match=before.match(/[@＠]([^\s@＠]{0,25})$/);
    if(!match&&!explicit)return;
    const list=resolve(el.closest('article').id);
    if(!list.length){if(explicit||match?.[1]==='')notice('请先连入图片或视频素材');return}
    rows=list.filter(r=>(r.alias+' '+r.name).toLowerCase().includes((match?.[1]||'').toLowerCase()));
    if(!rows.length)return;
    input=el;start=match?match.index:el.selectionStart;end=el.selectionEnd;index=0;
    menu.innerHTML=rows.map((r,i)=>'<button data-i="'+i+'">'+(r.type==='audio'?'♫':'<'+(r.type==='video'?'video muted preload="metadata"':'img')+' src="'+esc(asset(r.file))+'">'+(r.type==='video'?'</video>':''))+'<b>@'+r.alias+'</b><span>'+esc(r.name)+'</span></button>').join('');
    menu.hidden=false;const rect=el.getBoundingClientRect();
    menu.style.left=Math.max(6,Math.min(innerWidth-menu.offsetWidth-8,rect.left))+'px';
    menu.style.top=Math.max(6,rect.bottom+menu.offsetHeight+6<innerHeight?rect.bottom+4:rect.top-menu.offsetHeight-4)+'px';
    highlight();
  }
  menu.onpointerdown=e=>{e.preventDefault();const b=e.target.closest('button');if(b)choose(+b.dataset.i)};
  stage.addEventListener('click',e=>{
    const b=e.target.closest('[data-mention]');if(!b)return;
    const el=b.closest('article').querySelector('textarea');el.focus();open(el,true);
  });
  stage.addEventListener('input',e=>{if(e.target.matches('textarea')&&!e.isComposing)open(e.target)});
  stage.addEventListener('keydown',e=>{
    if(menu.hidden||e.target!==input||e.isComposing)return;
    if(['ArrowUp','ArrowDown','Enter','Tab','Escape'].includes(e.key)){
      e.preventDefault();e.stopPropagation();
      if(e.key==='Escape')return hide();
      if(e.key==='Enter'||e.key==='Tab')return choose(index);
      index=(index+(e.key==='ArrowUp'?-1:1)+rows.length)%rows.length;highlight();
    }else if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key))hide();
  });
  document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))hide()},true);
  stage.addEventListener('wheel',hide);window.addEventListener('resize',hide);window.addEventListener('blur',hide);
  return hide;
}
