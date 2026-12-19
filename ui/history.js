import {asset,call} from './host.js';
export const dragType='application/x-muse-asset';
export const asMedia=({file,name,type})=>({file,name,type});

export function projectUses(project,file){
  return project.nodes.some(n=>n.file===file||(n.report?.dir&&file.startsWith(n.report.dir+'/')));
}
export function shelfItems(entries,trash){
  const date=trash?'deletedAt':'at';
  return entries.filter(x=>!!x.deletedAt===trash).sort((a,b)=>b[date]-a[date]);
}
export function installDrawer({all,esc,icon,preview,notice,insert,side,shift,manage}){
  const dock=document.querySelector('#assetDock'),get=s=>dock.querySelector(s);
  const triggers=all('[data-action="history"]');
  const initial=384,key='muse.assetWidth';
  let trash=false,library=[];
  const menu=document.createElement('div');
  menu.id='assetMenu';menu.hidden=true;menu.setAttribute('role','menu');
  const actions=()=>trash?[['restore','RotateCcw','恢复'],['purge','Trash2','彻底删除']]:
    [['insert','Plus','加入画布'],['copy','Copy','复制文件'],['export','Download','另存为'],['trash','Trash2','删除']];
  let contextTile;
  function dismissMenu(restoreFocus=false){
    if(menu.hidden)return;
    menu.hidden=true;menu.replaceChildren();
    contextTile?.classList.remove('contextActive');
    if(restoreFocus)contextTile?.querySelector('.assetThumb')?.focus({preventScroll:true});
    contextTile=null;
  }
  function showMenu(e){
    const tile=e.target.closest('.assetTile');
    if(!tile)return;
    e.preventDefault();dismissMenu();
    const thumb=tile.querySelector('.assetThumb'),i=thumb.dataset.index;
    contextTile=tile;tile.classList.add('contextActive');
    menu.setAttribute('aria-label',items[i].name+' 的操作');
    menu.innerHTML=[['preview','Maximize2','预览'],...actions()].map(([op,img,label])=>
      '<button role="menuitem" data-index="'+i+'" data-op="'+op+'">'+icon(img)+label+'</button>').join('');
    menu.hidden=false;
    const bounds=dock.getBoundingClientRect(),r=thumb.getBoundingClientRect();
    const x=e.clientX||r.left+12,y=e.clientY||r.bottom;
    menu.style.left=Math.max(6,Math.min(x-bounds.left,bounds.width-menu.offsetWidth-8))+'px';
    menu.style.top=Math.max(6,Math.min(y-bounds.top,bounds.height-menu.offsetHeight-8))+'px';
    menu.firstElementChild.focus({preventScroll:true});
  }
  let desired=Number(localStorage.getItem(key))||initial,open=false,type='',items=[],bar,active;
  const bounds=()=>Math.max(244,innerWidth-side.offsetWidth-206);
  function size(width,commit=false){
    const w=Math.max(244,Math.min(bounds(),Math.round(width)));
    dock.style.setProperty('--shelf-width',w+'px');
    bar.setAttribute('aria-valuemin',244);bar.setAttribute('aria-valuemax',bounds());bar.setAttribute('aria-valuenow',w);
    if(commit){desired=w;localStorage.setItem(key,String(w))}
  }
  new ResizeObserver(reflow).observe(side);
  function reflow(){
    if(!open||active)return;
    dock.classList.add('sizing');size(desired);void dock.offsetWidth;
    if(!active)dock.classList.remove('sizing');
  }
  new ResizeObserver(shift).observe(dock);
  function mount(){
    dock.append(menu);
    get('#shelf').oncontextmenu=showMenu;
    get('#shelf').onscroll=()=>dismissMenu();
    document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))dismissMenu()},true);
    window.addEventListener('resize',()=>dismissMenu());
    window.addEventListener('blur',()=>dismissMenu());
    menu.onkeydown=e=>{
      if(e.key==='Escape'||e.key==='Tab'){
        e.stopPropagation();e.preventDefault();dismissMenu(true);return;
      }
      if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
      e.preventDefault();
      const choices=[...menu.children],i=choices.indexOf(document.activeElement);
      const j=e.key==='Home'?0:e.key==='End'?choices.length-1:i+(e.key==='ArrowUp'?-1:1);
      choices[(j+choices.length)%choices.length].focus({preventScroll:true});
    };
    bar=get('#assetDivider');
    get('#hideShelf').innerHTML=icon('ChevronLeft');
    get('#showTrash').innerHTML=icon('Trash2')+'最近删除';
    get('#showTrash').onclick=()=>{
      trash=!trash;
      const toggle=get('#showTrash');
      toggle.setAttribute('aria-pressed',String(trash));
      toggle.title=trash?'返回历史资产':'最近删除';
      toggle.setAttribute('aria-label',toggle.title);
      toggle.innerHTML=trash?icon('ChevronLeft')+'返回':icon('Trash2')+'最近删除';
      get('.dockTitle h2').textContent=trash?'最近删除':'历史 · 资产';
      get('.dockFoot').textContent=trash?'按删除日期排序 · 不会自动清空':'拖到画布使用 · 点击缩略图预览';
      type='';get('#assetQuery').value=get('#assetSource').value='';
      update(library);get('#shelf').scrollTop=0;
    };
    get('#hideShelf').onclick=close;
    get('#assetQuery').oninput=get('#assetSource').onchange=()=>paint(true);
    bar.onpointerdown=e=>{
      if(e.button!==0||active)return;
      e.preventDefault();active={x:e.clientX,w:dock.offsetWidth,id:e.pointerId};
      bar.setPointerCapture(e.pointerId);dock.classList.add('sizing');
    };
    bar.onpointermove=e=>{if(active?.id===e.pointerId)size(active.w+e.clientX-active.x)};
    const finish=(e,cancel=false)=>{
      if(active?.id!==e.pointerId)return;
      if(cancel)size(desired);else size(dock.offsetWidth,true);
      active=null;dock.classList.remove('sizing');
    };
    bar.onpointerup=e=>finish(e);bar.onlostpointercapture=bar.onpointercancel=e=>finish(e,true);
    bar.ondblclick=()=>size(initial,true);
    bar.onkeydown=e=>{
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault();size(dock.offsetWidth+(e.key==='ArrowRight'?20:-20),true);
      }else if(e.key==='Home')size(244,true);
      else if(e.key==='End')size(bounds(),true);
    };
    dock.addEventListener('dragstart',e=>{
      const b=e.target.closest('[data-op="preview"]'),x=b&&items[b.dataset.index];
      if(!x||trash)return e.preventDefault();
      e.dataTransfer.effectAllowed='copy';e.dataTransfer.setData(dragType,x.file);
    });
    dock.onclick=async e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.hasAttribute('data-type')){type=b.dataset.type;paint(true);return}
      const {op,index}=b.dataset,x=items[index];if(!x)return;
      dismissMenu(true);
      if(['trash','restore','purge'].includes(op))return manage(x,op);
      if(op==='preview')return preview(x);
      if(op==='insert')return insert([asMedia(x)]);
      if(op==='copy'){await call('copyAsset',{file:x.file});notice('文件已复制，可粘贴到文件夹或画布')}
      if(op==='export')await call('export',{file:x.file});
    };
  }
  const icons={image:'Image',video:'Film',audio:'Audio'};
  function paint(reset=false){
    dismissMenu();
    const shelf=get('#shelf'),query=get('#assetQuery').value.trim().toLowerCase(),source=get('#assetSource').value;
    for(const b of dock.querySelectorAll('[data-type]'))b.setAttribute('aria-pressed',String(type===b.dataset.type));
    let day='',out='',count=0;
    items.forEach((x,i)=>{
      if(type&&x.type!==type||source&&x.source!==source||!(x.name+' '+x.project).toLowerCase().includes(query))return;
      const date=new Date(trash?x.deletedAt:x.at).toLocaleDateString('zh-CN',{year:'numeric',month:'long',day:'numeric'});
      if(date!==day){out+=(day?'</div>':'')+'<h3>'+date+'</h3><div class="assetGrid">';day=date}
      count++;
      const src=esc(asset(x.file)),name=esc(x.name);
      const media=x.type==='image'?'<img draggable="false" alt="" loading="lazy" src="'+src+'">':
        x.type==='video'?'<video muted preload="metadata" src="'+src+'"></video>':icon('Audio');
      const buttons=actions().map(([op,img,label])=>
        '<button data-index="'+i+'" data-op="'+op+'" aria-label="'+label+'" title="'+label+'">'+icon(img)+(trash||op==='trash'?label:'')+'</button>').join('');
      out+='<div class="assetTile"><button class="assetThumb" draggable="'+!trash+'" data-index="'+i+'" data-op="preview" title="预览 · '+name+'">'+media+
        '<span>'+icon(icons[x.type])+'</span></button><div class="assetName" title="'+name+'">'+name+'</div><small>'+esc(x.source)+' · '+esc(x.project)+'</small><div class="assetOps">'+buttons+'</div></div>';
    });
    get('#assetCount').textContent=count+' 件';
    shelf.innerHTML=out?out+'</div>':'<div class="shelfEmpty">'+icon(trash?'Trash2':'Images')+'<p>'+(items.length?'没有符合条件的素材':trash?'最近删除为空':'上传或生成的素材会显示在这里')+'</p></div>';
    if(reset)shelf.scrollTop=0;
  }
  function update(entries){
    if(!open)return;
    library=entries;items=shelfItems(entries,trash);paint();
  }
  function show(value){
    open=value;dock.inert=!open;dock.classList.toggle('shown',open);
    for(const b of triggers){b.setAttribute('aria-controls',dock.id);b.setAttribute('aria-expanded',String(open))}
  }
  function close(){
    dismissMenu();
    if(active){active=null;dock.classList.remove('sizing');size(desired)}
    if(dock.contains(document.activeElement))triggers[0].focus();
    show(false);
  }
  show(false);
  return {get open(){return open},close,update,reflow,async toggle(entries){
    if(open)return close();
    if(!bar){
      const response=await fetch('history.html');
      if(!response.ok)throw Error('无法打开历史 · 资产');
      if(bar)return;
      dock.innerHTML=await response.text();mount();
    }
    show(true);size(desired);update(entries);
  }};
}
