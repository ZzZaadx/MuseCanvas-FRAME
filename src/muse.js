(() => {
  'use strict';
  if (window.__mc || !['https://muse.ai','https://www.muse.ai'].includes(location.origin)) return;
  const post = msg => window.chrome.webview.postMessage(msg);
  const visible = e => {
    const r=e.getBoundingClientRect(), s=getComputedStyle(e);
    return r.width>90 && r.height>10 && r.bottom>0 && r.top<innerHeight && s.visibility!=='hidden' && s.display!=='none';
  };
  function editor() {
    return [...document.querySelectorAll('textarea:not([readonly]):not([disabled]),[contenteditable=true],[contenteditable=plaintext-only]')]
      .filter(e=>visible(e)&&!e.closest('[role=search]')&&!/描述你想要的更改|describe.*change|搜索|search|email|phone/i.test(e.getAttribute('placeholder')||e.getAttribute('aria-label')||''))
      .sort((a,b)=>b.getBoundingClientRect().bottom-a.getBoundingClientRect().bottom)[0];
  }
  let sending=null;
  function fill({ticket,text,refs,kind,submit=false}){
    if(sending)return {error:'上一条仍在核对，请勿重复提交'};
    if(submit&&[...tasks.values()].some(t=>clean(t.text)===clean(text)))return {error:'已有相同内容正在等待结果，请先核对原任务'};
    const el=editor();
    if(!el)return {error:'没有找到对话输入框，请先登录并打开 Muse 对话。'};
    const old=(el.value??el.innerText??'').trim();
    if(submit&&old)return {error:'网页已有草稿，请先处理或清空，未发送'};
    if(old && old!==text.trim())return {error:'Muse 中已有草稿，请先保存或清空，再填入。'};
    const input=[...document.querySelectorAll('input[type=file]:not([disabled])')].filter(x=>!x.accept||refs.every(r=>x.accept.toLowerCase().split(',').some(v=>{
        const t=v.trim();return t==='*/*'||t===r.mime||t===r.mime.split('/')[0]+'/*'||t==='.'+r.name.split('.').pop();
      })))
      .sort((a,b)=>Number(b.multiple)-Number(a.multiple))[0];
    if(refs.length&&(!input||(!input.multiple&&refs.length>1)))return {error:'网页未提供支持这些参考素材的上传入口，请展开附件菜单或调整类型。'};
    if((refs.length&&input.files.length)||(submit&&[...document.querySelectorAll('input[type=file]')].some(f=>f.files.length)))
      return {error:'网页已有附件，请先确认或移除附件。'};
    if(refs.length){
      const dt=new DataTransfer();
      for(const x of refs)dt.items.add(new File([Uint8Array.from(atob(x.bytes),v=>v.charCodeAt(0))],x.name,{type:x.mime}));
      input.files=dt.files;
      input.dispatchEvent(new Event('input',{bubbles:true}));
      input.dispatchEvent(new Event('change',{bubbles:true}));
    }
    const box=editor()||el;
    box.focus();
    if(box.tagName==='TEXTAREA'){
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(box,text);
      box.dispatchEvent(new Event('input',{bubbles:true}));
    }else{
      const r=document.createRange();r.selectNodeContents(box);
      const s=getSelection();s.removeAllRanges();s.addRange(r);
      if(!document.execCommand('insertText',false,text)){
        box.textContent=text;
        box.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:text}));
      }
    }
    if(!(box.value??box.innerText??'').trim())return {error:'网页未接受提示词，请复制后粘贴。'};
    draft=kind==='text'?null:{ticket,text,kind};
    if(kind==='text'){
      const tag=ticket.replaceAll('-','').slice(0,16);
      const start='MCBEGIN'+tag,end='MCEND'+tag,until=Date.now()+1800000;
      const timer=setInterval(()=>{
        if(Date.now()>until){clearInterval(timer);return}
        const body=document.body.innerText;
        const from=body.lastIndexOf(start);
        if(from<0)return;
        const to=body.indexOf(end,from+start.length);
        if(to<0)return;
        const answer=body.slice(from+start.length,to).trim();
        if(!answer.includes('【方案A】')||!answer.includes('【方案B】')||answer.length>30000)return;
        clearInterval(timer);post({op:'reverseReply',ticket,text:answer});
      },1800);
    }
    if(submit){
      sending={ticket,text,kind,refs:refs.map(r=>r.name),url:location.href};
      void submitOnce(sending).catch(()=>note(ticket,'网页状态已变化，请核对是否发送，不会自动重试')).finally(()=>{sending=null});
    }
    return {count:refs.length};
  }
  function sendControl(box){
    const form=box.closest('form');
    for(let root=form||box.parentElement,depth=0;root&&depth<6;root=root.parentElement,depth++){
      const buttons=[...root.querySelectorAll('button,[role="button"]')].filter(b=>{
        const r=b.getBoundingClientRect(),v=getComputedStyle(b);
        if(!r.width||!r.height||v.visibility==='hidden'||v.display==='none')return false;
        return [b.ariaLabel,b.title,b.innerText,b.dataset.testid].some(x=>/^(?:send(?: message| prompt)?|send-button|composer-submit-button|发送(?:消息|信息|提示词)?|提交)(?:\s*[(（].*?[)）])?$/i.test(x?.trim()));
      });
      if(buttons.length||form)return buttons.length===1?{button:buttons[0],root}:null;
    }
  }
  async function submitOnce(job){
    const stop=reason=>note(job.ticket,reason+'，请在网页核对，程序不会重试');
    let ready=0,last=null;
    for(let i=0;i<90;i++){
      await wait(250);
      if(job.cancelled||location.href!==job.url)return stop('对话或操作已变化');
      const box=editor();
      if(!box||clean(box.value??box.innerText)!==clean(job.text)||!document.hasFocus()&&document.hidden)return stop('草稿或网页可见状态已变化');
      if(document.querySelector('iframe[src*="captcha" i],input[autocomplete="one-time-code"],[role=dialog][aria-modal=true]'))return stop('页面需要确认或验证');
      const found=sendControl(box);
      if(!found){ready=0;continue}
      const {root,button}=found;
      if(/上传失败|上传出错|upload failed|too large|unsupported file|文件过大/i.test(root.innerText))return stop('附件上传失败');
      const busy=button.disabled||button.matches('[aria-disabled=true],[aria-busy=true]')||root.querySelector('[aria-busy=true],progress,[role=progressbar]')||/上传中|uploading/i.test(root.innerText);
      const attached=[...root.querySelectorAll('input[type=file]')].flatMap(f=>[...f.files].map(x=>x.name));
      const shown=[...root.querySelectorAll('[aria-label], [title], [alt]')].filter(e=>!box.contains(e)).map(field).join(' ');
      const complete=job.refs.length?job.refs.every((name,k)=>attached[k]===name||shown.includes(name)):!attached.length;
      if(busy||!complete||attached.length>job.refs.length||last!==button){last=button;ready=0;continue}
      if(++ready<(job.refs.length?6:2))continue;
      const baseline=new Set(cards().map(c=>c.name)),before=promptAnchor(job);
      button.click();
      for(let j=0;j<32;j++){
        await wait(250);
        if(tasks.has(job.ticket))return;
        const now=editor(),anchor=promptAnchor(job);
        if(now&&!clean(now.value??now.innerText)&&anchor&&anchor!==before){
          if(job.kind!=='text'&&draft?.ticket===job.ticket)arm(baseline,job.text);
          note(job.ticket,'已提交，正在等待 Muse 返回结果');return;
        }
      }
      if(draft?.ticket===job.ticket)draft=null;
      return stop('已尝试发送，未确认网页回执');
    }
    stop('未确认附件或发送按钮就绪');
  }
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const field=e=>[e.getAttribute('aria-label'),e.getAttribute('title'),e.getAttribute('alt'),e.getAttribute('download'),e.getAttribute('data-testid')].filter(Boolean).join(' ');
  const generated=/media-generation-[\w.-]+\.(mp4|webm|mov|mp3|wav|m4a|ogg|flac|png|webp|jpe?g)\b/i;
  const videoName=/\.(mp4|webm|mov)$/i;
  const audioName=/\.(mp3|wav|ogg|m4a|flac)$/i;
  const kindOf=name=>audioName.test(name)?'audio':videoName.test(name)?'video':'image';
  const excluded='header,nav,aside,form,[contenteditable=true],[data-role=user],[data-message-author-role=user],[data-testid*="avatar" i],[aria-label*="头像"],[aria-label*="avatar" i]';
  let draft=null,lastState='',busy=false,clicked=null;
  const tasks=new Map(), claimed=new Set();
  const isOpen=e=>{const r=e.getBoundingClientRect();return visible(e)&&r.left<innerWidth&&r.right>0&&getComputedStyle(e).opacity!=='0'};
  function cards(){
    const found=new Map();
    const selectors='[aria-label*="media-generation-" i],[alt*="media-generation-" i],[title*="media-generation-" i],[download*="media-generation-" i],button,[role=button]';
    for(const raw of document.querySelectorAll(selectors)){
      if(raw.closest(excluded))continue;
      const button=raw.closest('button,[role=button],a[download]')||raw;
      const labelled=(button.getAttribute('aria-labelledby')||'').split(/\s+/).map(x=>document.getElementById(x)?.textContent||'').join(' ');
      const label=field(raw)+' '+field(button)+' '+labelled+' '+(button.textContent||'').slice(0,380);
      const name=label.match(generated)?.[0];
      if(!name||/删除|重新生成|delete|regenerate/i.test(field(button)))continue;
      const rect=button.getBoundingClientRect();
      const score=(isOpen(button)?2:0)+(rect.width>=100&&rect.height>=60?1:0);
      if(!found.has(name)||found.get(name).score<score)found.set(name,{name,button,score});
    }
    return [...found.values()];
  }
  const source=e=>e.currentSrc||e.src||e.querySelector('source')?.src||'';
  function players(){
    return [...document.querySelectorAll('video')].filter(v=>{
      if(!isOpen(v)||v.closest(excluded)||!source(v)||v.getAttribute('aria-hidden')==='true'&&v.clientWidth<innerWidth*.5)return false;
      const r=v.getBoundingClientRect();
      if(r.width<120||r.height<80||/avatar|mascot|sticker|emoji|loading|idle[_-]|thinking|头像|小人|加载动画/i.test(field(v)+' '+source(v).split('?')[0]))return false;
      const cx=Math.max(0,Math.min(innerWidth-1,r.left+r.width/2)),cy=Math.max(0,Math.min(innerHeight-1,r.top+r.height/2));
      const top=document.elementFromPoint(cx,cy);
      if(top&&top!==v&&!v.contains(top)&&!top.parentElement?.contains(v)&&!v.closest('[role=dialog],dialog')&&r.width<innerWidth*.55)return false;
      return true;
    }).sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight);
  }
  function note(ticket,label){post({op:'note',ticket,label})}
  function arm(baseline,text){
    if(!draft)return;
    const data=draft;draft=null;
    data.baseline=baseline||new Set(cards().map(c=>c.name));
    data.until=Date.now()+30*60*1000;
    data.text=(text||editor()?.value||editor()?.innerText||data.text||'').trim();
    tasks.set(data.ticket,data);
    post({op:'armed',ticket:data.ticket,baseline:[...data.baseline].slice(-150)});
  }
  document.addEventListener('submit',e=>{if(e.isTrusted&&e.target.contains(editor())&&!sending)arm()},true);
  document.addEventListener('keydown',e=>{
    if(e.isTrusted&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&editor()?.contains(e.target)){
      if(sending)sending.cancelled=true;
      arm();
    }
  },true);
  document.addEventListener('click',e=>{
    const button=e.target.closest('button,[role=button]');
    if(!button||!e.isTrusted)return;
    if(sending)sending.cancelled=true;
    const matched=cards().find(c=>c.button===button||button.contains(c.button));
    if(matched){clicked=matched;return}
    if(!draft)return;
    if(/send message|^send$|submit|发送|提交|生成视频/i.test([button.ariaLabel,button.title,button.innerText,button.dataset.testid].filter(Boolean).join(' ').trim())||button.type==='submit')arm();
    else {
      const pending=draft,box=editor();
      if(!box||!clean(box.value||box.innerText))return;
      const bounds=box.getBoundingClientRect(),r=button.getBoundingClientRect();
      if(Math.abs(bounds.bottom-r.bottom)>110)return;
      setTimeout(()=>{const now=editor();if(draft===pending&&now&&!clean(now.value||now.innerText)&&promptAnchor(pending))arm()},450);
    }
  },true);
  function clean(s){return (s||'').replace(/\s+/g,'').toLowerCase()}
  function promptAnchor(task){
    const needle=clean(task.text);
    if(!needle)return null;
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    let t,anchor=null;
    while((t=walker.nextNode())){
      const p=t.parentElement;
      if(!p||p.closest('script,style,textarea,[contenteditable=true],form,nav,header,aside'))continue;
      if(clean(t.nodeValue).includes(needle)|| (needle.length>16 && clean(t.nodeValue).length>=10 && needle.includes(clean(t.nodeValue)) && clean(p.parentElement?.innerText).includes(needle)))anchor=p;
    }
    return anchor;
  }
  function owner(card){
    const possible=[...tasks.values()].filter(t=>(!t.kind||t.kind===kindOf(card.name))&&!t.baseline.has(card.name)&&!t.failed?.has(card.name));
    const anchors=possible.map(t=>({t,el:promptAnchor(t)})).filter(x=>x.el&&(x.el.compareDocumentPosition(card.button)&Node.DOCUMENT_POSITION_FOLLOWING));
    anchors.sort((a,b)=>a.el===b.el?0:(a.el.compareDocumentPosition(b.el)&Node.DOCUMENT_POSITION_FOLLOWING?1:-1));
    if(anchors.length>1&&anchors[0].el===anchors[1].el)return null;
    if(anchors.length)return anchors[0].t;
    return possible.length===1&&!possible[0].restored&&possible[0].baseline.size===0&&card.score>=2&&!possible[0].text?possible[0]:null;
  }
  function safeOpen(card){
    const b=card.button;
    if(!b.isConnected||!b.matches('button,[role=button]')||b.closest('form,nav,header,aside'))return false;
    if(!cards().some(x=>x.button===b&&x.name===card.name))return false;
    if(/share|delete|send|submit|forward|regenerate|分享|发送|删除|重试/i.test(field(b)))return false;
    b.click();return true;
  }
  async function sendBlob(blob,ticket,name,video){
    const bytes0=new Uint8Array(await blob.slice(0,16).arrayBuffer());
    const sig=String.fromCharCode(...bytes0);
    const ext=audioName.test(name)?name.split('.').pop().toLowerCase():sig.slice(4,8)==='ftyp'?'mp4':sig.startsWith('\x1a\x45\xdf\xa3')?'webm':
      sig.startsWith('\x89PNG')?'png':sig.startsWith('\xff\xd8')?'jpg':sig.slice(8,12)==='WEBP'?'webp':'';
    if(!ext||video!==['mp4','webm'].includes(ext)||!blob.size||blob.size>512*1024*1024)throw Error('format');
    const key=crypto.randomUUID(),size=384*1024;
    for(let i=0;i*size<blob.size;i++){
      const bytes=await new Promise((resolve,reject)=>{
        const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;
        reader.readAsDataURL(blob.slice(i*size,(i+1)*size));
      });
      post({op:'media',ticket,key,ext,name,bytes,index:i,last:(i+1)*size>=blob.size});
      if(i%8===7)await wait(20);
    }
  }
  async function collect(card,ticket,manual,opened){
    if(busy)return;
    busy=true;
    const name=card.name,video=videoName.test(name),audio=audioName.test(name);
    post({op:'expect',ticket,name});
    try{
      const existing=new Set(players().map(source));
      let el=opened||card.button.querySelector(video?'video':audio?'audio':'img');
      const direct=card.button.matches('a[download]')?card.button.href:'';
      if(audio&&!direct&&!el){
        const before=new Set([...document.querySelectorAll('audio')].map(source));
        if(!safeOpen(card))throw Error('open');
        for(let i=0;i<160&&!el;i++){
          await wait(250);
          el=[...document.querySelectorAll('audio')].find(a=>source(a)&&!before.has(source(a))&&!a.closest(excluded)&&(card.button.contains(a)||a.closest('dialog,[role=dialog]')||isOpen(a)));
        }
      }
      if(!direct&&video&&!el){
        if(!safeOpen(card))throw Error('open');
        clicked=card;
        for(let i=0;i<360;i++){
          if(i===48)note(ticket,'正在等待 Muse 加载成片，载入后会自动收取…');
          if(clicked!==card)throw Error('changed');
          await wait(250);
          el=players().find(v=>!existing.has(source(v))&&(v.clientWidth>=innerWidth*.45||v.closest('[role=dialog],dialog')||card.button.contains(v)));
          if(el&&el.readyState>=1)break;
        }
      }
      if(!el&&!direct)throw Error('player');
      if(video&&el){
        if(!manual)el.muted=true;
        for(let i=0;i<120&&el.isConnected&&el.readyState<1&&!el.error;i++)await wait(250);
        if(!el.isConnected||el.readyState<1||el.error)throw Error('not ready');
        if(el.closest(excluded)||el.clientWidth<120||el.clientHeight<80)throw Error('decorative video');
      }
      const src=direct||source(el);
      if(!/^(blob:|https:|data:image\/)/i.test(src))throw Error('url');
      const res=await fetch(src,{credentials:'same-origin',signal:AbortSignal.timeout(45000)});
      if(!res.ok||res.status===206)throw Error('partial');
      const blob=await res.blob();
      await sendBlob(blob,ticket,name,video);
      claimed.add(name);tasks.delete(ticket);
    }catch{
      const t=tasks.get(ticket);
      if(t){t.failed??=new Set();t.failed.add(name)}
      note(ticket,'请在成片预览右上角点「… → 保存」，下载完成后会自动回填。');
    }finally{busy=false}
  }
  function take(ticket,kind){
    if(busy)return 'busy';
    const list=cards().filter(c=>!kind||kindOf(c.name)===kind),open=players().find(v=>v.clientWidth>=innerWidth*.55||v.closest('[role=dialog],dialog'));
    const visibleCards=list.filter(c=>c.score>=2);
    const associated=tasks.has(ticket)?list.filter(x=>owner(x)?.ticket===ticket).at(-1):null;
    const card=associated||(open&&clicked&&(!kind||kind==='video')&&videoName.test(clicked.name)?clicked:
      (visibleCards.filter(c=>videoName.test(c.name)).at(-1)||visibleCards.at(-1)||list.filter(c=>videoName.test(c.name)).at(-1)||list.at(-1)));
    if(!card||(!open&&!visibleCards.length&&!tasks.has(ticket)))return 'empty';
    const actual=open&&videoName.test(card.name)&&(clicked?.name===card.name||card.button.contains(open))?open:null;
    void collect(card,ticket,true,actual);return 'started';
  }
  function scan(){
    const box=editor(),status=box?'ready':'login';
    if(status!==lastState){post({op:'availability',label:status});lastState=status;}
    if(busy||!tasks.size)return;
    for(const t of tasks.values())if(Date.now()>t.until)tasks.delete(t.ticket);
    const list=cards().filter(c=>!claimed.has(c.name)).sort((a,b)=>Number(videoName.test(b.name))-Number(videoName.test(a.name)));
    for(const card of list){
      const t=owner(card);
      if(t){void collect(card,t.ticket,false,null);break}
    }
  }
  window.__mc={fill,take,
    resume(ticket,text,baseline,kind){if(!tasks.has(ticket)&&draft?.ticket!==ticket)tasks.set(ticket,{ticket,text,kind,baseline:new Set(baseline||[]),restored:true,until:Date.now()+30*60*1000})},
    done(ticket,name){claimed.add(name);tasks.delete(ticket);}
  };
  setInterval(scan,1200);scan();
})();
