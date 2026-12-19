import {secondsOnly} from './references.js';
import {brief,sampleIndices,unpack} from './reverse-plan.js';
import {videoSeconds,planSegments} from './duration.js';
import {buildPrompt,audit,cleanFrame,intervals} from './method.js';
import {call,asset,importFile} from './host.js';
import {microSlots,motionSlots,translationTable} from './templates.js';
const time=t=>Number(t).toFixed(2);
const gcd=(a,b)=>b?gcd(b,a%b):a;
export function setupReverse(ctx){
  const {$,all,modal,esc,icon,get,find,save,put,importItems,close,notice,remember,node,edge,freePlace,draw,choose,fit}=ctx;
  let analyzing=false;
  const routeKey='muse.reverseRoute';
  const route=()=>localStorage.getItem(routeKey)==='api'?'api':'muse';
  const routes='<div class="reverseRoute"><label>提示词反推<select id="reverseRoute"><option value="muse">Muse 网页 · 当前账号</option><option value="api">LLM API · 自有密钥</option></select></label><small id="costHint"></small></div>';
  function bindRoute(change){
    const select=$('#reverseRoute');
    const show=()=>{$('#costHint').textContent=select.value==='api'?'确认后调用已配置的视觉模型，按该服务计费。':'使用当前 Muse 账号，沿用网页栏的提交设置。不会调用 LLM API。'};
    select.value=route();show();
    select.onchange=()=>{localStorage.setItem(routeKey,select.value);show();change?.()};
  }
  function button(id,fn){
    const b=$('#'+id);if(!b)return;
    b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){notice(e.message)}finally{b.disabled=false}};
  }
  return function reverse(source){
    const list=get().nodes.filter(n=>n.type==='video'&&n.file);
    let current=source?.type==='video'&&source.file?source:null;
    const box=null;
    function home(){
      if(box&&!box.file&&!list.length)current=null;
      modal('视频复刻',`<section class="lab home">
        <div class="labgrid"><div id="inbox">${current?`<video controls preload="metadata" src="${asset(current.file)}"></video>`:`<button id="bigplus">${icon('Plus')}拖入原片或点击选择视频</button>`}</div>
        <div><h3>选择原片</h3><div class="sources">${list.map((n,i)=>`<button data-source="${i}" class="${n===current?'chosen':''}"><video muted preload="metadata" src="${asset(n.file)}"></video><span>${esc(n.name)}</span></button>`).join('')||'<p>还没有视频。可以直接将本地视频拖入左侧。</p>'}</div>
        <div class="row"><button id="pickfilm">${icon('Plus')} 导入视频</button><button id="startfilm" class="primary" ${current?'':'disabled'}>${current?.report?.report?.frameCount?'打开分析':'开始本地分析'}</button></div></div></div>
        ${routes}<div class="pipeline">${['01　测量时长与切点','02　逐帧读图','03　交给所选模型反推','04　核对并回填'].map(t=>'<span>'+t+'</span>').join('')}</div>
        <small>支持 MP4、MOV、M4V、WebM。分析在本机完成，选定原片后可逐帧检查并编辑每段提示词。</small></section>`,true);
      bindRoute();const preview=$('#inbox video');if(preview)$('dialog').addEventListener('close',()=>preview.pause(),{once:true});
      all('[data-source]').forEach(b=>b.onclick=()=>{current=list[+b.dataset.source];home()});
      function add(a){
        if(!a)return;
        current=box&&!box.file?put(box,[a]):importItems([a]);if(!current)return;
        list.unshift(current);home();
      }
      const pick=async()=>add((await call('pick',{kind:'video'}))[0]);
      button('pickfilm',pick);button('bigplus',pick);
      $('#inbox').ondrop=async e=>{
        e.preventDefault();e.stopPropagation();const f=e.dataTransfer.files[0];
        if(!f||!/[.](mp4|mov|webm|m4v)$/i.test(f.name))return notice('请拖入视频文件');
        add(await importFile(f));
      };
      button('startfilm',()=>analyze(current));
    }
    async function analyze(n){
      if(analyzing)return notice('正在分析原片，请稍候');
      analyzing=true;
      modal('视频复刻 · 本地分析',`<section class="lab progress"><video muted autoplay loop src="${asset(n.file)}"></video><h3>${esc(n.name)}</h3><progress></progress><p>检测切镜与音轨，生成关键帧和逐帧变化曲线。可以关闭窗口，稍后从视频框查看。</p></section>`,true);
      const wait=$('.progress');
      try{
        if(!n.report?.report?.sheetPages){n.report=await call('reverse',{file:n.file});save(true)}
        const frames=JSON.parse(await call('timeline',{dir:n.report.dir}));
        if(!wait.isConnected||!$('dialog').open||find(n.id)!==n)return notice('视频分析完成，请从视频框查看');
        inspect(n,frames);
      }catch(e){
        if(wait.isConnected&&$('dialog').open)home();
        notice(e.message);
      }finally{analyzing=false}
    }
    function inspect(n,data,legacy=false){
      const {dir,report:r}=n.report,{probe:v,cuts,beats,frames}=r;
      const modern=planSegments(v.duration,cuts);
      const changed=JSON.stringify(modern)!==JSON.stringify(r.segments);
      const segments=legacy?r.segments:modern;
      const oldDrafts=changed&&Object.keys(n.studies||{}).length>0;
      const g=gcd(v.width,v.height),ratio=v.width/g+':'+v.height/g;
      const draft=changed&&!legacy?(n.studies30??={}):(n.studies??={});
      let part=0,index=0,a=0,b=0,st;
      const nearest=t=>{
        let lo=0,hi=data.length-1;
        while(lo<hi){const m=(lo+hi+1)>>1;if(data[m][0]<=t+.000001)lo=m;else hi=m-1}
        return lo;
      };
      modal('视频复刻 · '+n.name,`<section class="lab">
        <nav id="rail"></nav><div class="facts"><b>${time(v.duration)} 秒</b><span>${v.width} × ${v.height}</span><span>${v.fps} fps</span><span>${data.length} 帧</span><span>${cuts.length} 镜</span><span>${beats.bpm?'约 '+beats.bpm+' BPM':v.hasAudio?'无稳定节拍':'无音轨'}</span>${v.duration<4?'<span>原片不足 4 秒，末帧延长至 4 秒</span>':''}${oldDrafts?'<button id="switchPlan">'+(legacy?'使用 4–30 秒分段':'查看旧分段草稿')+'</button>':''}<button id="backfilm">换片</button></div>
        <div class="labgrid"><div class="viewer">
          <div class="monitor"><div id="screen"><video muted playsinline preload="auto" src="${asset(n.file)}"></video><div id="grid"></div></div></div>
          <div class="transport"><button id="prev" title="上一帧">−1 帧</button><button id="play">播放</button><button id="next">+1 帧</button><b id="tc"></b><button id="soundtoggle">开声</button><button id="mesh">网格</button></div>
          <div class="track"><canvas width="1000" height="100" id="plot"></canvas><i></i><input id="scrub" type="range" min="0" max="${data.length-1}" step="1" value="0" aria-label="逐帧定位"></div>
          <div class="legend"><span>▥ 画面变化</span><em>┃ 切镜</em><strong>• 强拍</strong><span id="metric"></span></div>
          <div class="filmstrip">${frames.map(f=>`<button data-at="${f.at}"><img src="${asset(dir+'/'+f.file)}"><span>${time(f.at)}s</span></button>`).join('')}</div>
          <div class="between"><b>逐帧笔记</b><span id="coord">点击画面读取坐标</span></div>
          <input id="memo" placeholder="记录本帧手势、视线、光线或运镜，自动写入本段模板">
          <div class="row"><button id="mark">设为参考帧</button><button id="frame">提取当前帧</button>${r.contactSheet?'<button id="sheet">接触表</button>':''}${beats.audioFile?'<button id="audio">音轨</button>':''}</div>
        </div>
        <div id="methodPane" hidden></div><div class="script"><section class="castPanel">
          <div class="between"><b>人物与参考</b><select aria-label="人物模式" id="castMode"><option value="keep">保留原人物</option><option value="replace">替换人物</option></select></div>
          <div id="castOptions" hidden>
            <div class="row"><img id="castThumb" alt="人物图" hidden><select id="castPick" aria-label="选择人物参考图"></select><button id="castUpload">上传图片</button></div>
            <div class="castRules"><label><input type="checkbox" id="castClothes">沿用原片服装</label><label><input type="checkbox" id="castScene">保留原场景</label><label><input type="checkbox" id="castAction">保留动作与节奏</label><label><input type="checkbox" id="castCamera">保留运镜</label></div>
            <select id="castStart" aria-label="开场图"><option value="">原片构图参考</option></select><input id="castNotes" placeholder="其他要求，如只替换画面左侧人物">
            <small>所有分段共用。人物图会随反推和生成上传。先生成新首图时，请在「坐标与首帧」创建生图框。</small>
          </div></section><select id="scheme" aria-label="生成方案"><option value="image">方案 A　首帧驱动 · I2V</option><option value="text">方案 B　纯文字直出 · T2V</option></select>
          <div class="pair"><select id="part" aria-label="分段">${segments.map((s,i)=>`<option value="${i}">第 ${i+1} 段 · ${time(s.start)}–${time(s.start+s.duration)}s</option>`).join('')}</select>
          <select id="tier" aria-label="复刻模板"><option value="micro">微生理 · 近景</option><option value="motion">强动词 · 动作</option></select></div>
          <div id="timing"></div><div id="events"></div>
          <details><summary>调整主体、构图、动作与声音</summary><div id="fields"></div><h4>动作时间轴</h4><div id="phases"></div></details>
          <div class="between"><b>本段提示词</b><button id="refresh">按模板重建</button></div>
          <textarea id="script" aria-label="复刻提示词" maxlength="30000"></textarea>
          <button id="reviewReply" hidden>查看反推结果</button><div id="reviewPane"></div><div id="draftstatus"></div><button id="grade" title="查看交付检查"></button>
          ${routes}<details id="vision"><summary>预览复刻指令和采样帧</summary><p id="recipient"></p><div id="samples"></div><textarea readonly id="briefPreview" aria-label="将发送的复刻指令"></textarea><button id="rewrite">确认发送采样帧和本段提示词</button><div id="proposal"></div></details>
          <div class="row"><button id="copytext">复制</button><button class="primary" id="create">添加到画布</button></div>
        </div></div>
        <details><summary>复刻检查与用词参考</summary><p>检查首帧遮挡、占画比例、动作衔接和原声。4–30 秒原片保留整段，超过 30 秒优先按切点拆段，下一段可用上段末帧继续。目标 720p，实际以 Muse 返回为准。</p>${translationTable.map(t=>'<p>'+esc(t.vague)+' → '+esc(t.concrete)+'</p>').join('')}</details></section>`,true);
      const video=$('#screen video'),scrub=$('#scrub'),script=$('#script');
      const cast=n.cast??={enabled:false,scene:true,action:true,camera:true,clothes:false};
      const castMode=$('#castMode'),pick=$('#castPick'),thumb=$('#castThumb');
      const actor=()=>cast.enabled&&get().nodes.find(x=>x.id===cast.id&&x.file&&x.type==='image');
      function castWords(){
        return ['唯一人物身份参考为指定人物图，按该图还原五官、发型和体态。原片人物外观不作为身份依据。',
          cast.clothes?'保留原片服装。':'服装与造型以人物参考图为准。',
          cast.scene?'保留原场景和光线。':'可重新设计场景。',
          cast.action?'复现原片动作、节奏和落点。':'动作与节奏可调整。',
          cast.camera?'保留原片运镜和构图。':'允许重新设计运镜。',cast.notes||''].join('');
      }
      function refreshCast(){
        castMode.value=cast.enabled?'replace':'keep';$('#castOptions').hidden=!cast.enabled;
        const pics=get().nodes.filter(x=>x.type==='image'&&x.file);
        const history=ctx.db.assets.filter(x=>x.type==='image'&&!x.deletedAt&&!pics.some(y=>y.file===x.file));
        pick.innerHTML='<option value="">选择参考图</option>'+pics.map(x=>'<option value="'+esc(x.id)+'">画布 · '+esc(x.name)+'</option>').join('')+
          history.map((x,i)=>'<option value="asset:'+i+'">历史 · '+esc(x.name)+'</option>').join('');
        const first=$('#castStart');
        first.innerHTML='<option value="">方案 A · 原片构图参考</option>'+pics.filter(x=>x.id!==cast.id).map(x=>'<option value="'+esc(x.id)+'">新开场图 · '+esc(x.name)+'</option>').join('');
        first.value=pics.some(x=>x.id===cast.start&&x.id!==cast.id)?cast.start:'';
        first.onchange=()=>{cast.start=first.value;save()};
        pick.value=actor()?.id||'';thumb.hidden=!actor();if(actor())thumb.src=asset(actor().file);
        pick.onchange=()=>{
          if(pick.value.startsWith('asset:')){
            const {file,name}=history[+pick.value.split(':')[1]];
            cast.id=importItems([{file,name,type:'image'}]).id;
          }else cast.id=pick.value;
          changedCast();
        };
        $('#scheme').options[0].textContent=cast.enabled?'方案 A　人物图 + 原片构图参考':'方案 A　首帧驱动 · I2V';
        $('#scheme').options[1].textContent=cast.enabled?'方案 B　仅人物图 + 文字动作':'方案 B　纯文字直出 · T2V';
      }
      function changedCast(){
        $('#vision').open=false;$('#proposal').replaceChildren();refreshCast();save(true);
      }
      castMode.onchange=()=>{cast.enabled=castMode.value==='replace';changedCast()};
      for(const k of ['Clothes','Scene','Action','Camera']){
        const box=$('#cast'+k),key=k.toLowerCase();box.checked=cast[key];
        box.onchange=()=>{cast[key]=box.checked;changedCast()};
      }
      $('#castNotes').value=cast.notes||'';
      $('#castNotes').oninput=e=>{cast.notes=e.target.value;$('#vision').open=false;save()};
      button('castUpload',async()=>{
        const items=await call('pick',{kind:'image'});
        if(!items.length||!video.isConnected||!$('dialog').open)return;
        cast.id=importItems(items.slice(0,1)).id;changedCast();
      });
      refreshCast();
      const rail=$('#rail'),drawer=$('#methodPane');
      const names=['测量原片','坐标与首帧','提示词方案','交付检查','成片对照'];
      rail.innerHTML=names.map((name,i)=>'<button data-step="'+i+'"><small>0'+(i+1)+'</small>'+name+'</button>').join('');
      let step=2;
      function syncMode(){
        if(st.mode==='text')st.textDraft=script.value;else st.imageDraft=script.value;
      }
      function mode(m){
        if(st.mode===m)return;
        if(st.custom!=null)syncMode();
        $('#reviewPane').replaceChildren();st.mode=m;st.custom=m==='text'?st.textDraft:st.imageDraft;
        $('#vision').open=false;$('#proposal').innerHTML='';script.value=st.custom??compose();update();
      }
      function refreshChecks(){
        const result=audit(script.value,segments[part]),issues=result.filter(x=>!x.ok);
        $('#grade').textContent=script.value.length+' 字 · '+(st.tier==='micro'?'目标 1200–3500':'目标 500–1200')+' · '+(issues.length?issues.length+' 项待核对':'格式已核对');
        $('#grade').classList.toggle('warn',!!issues.length);
        $('#scheme').value=st.mode;
        if($('#checks'))$('#checks').innerHTML=result.map(x=>'<div class="'+(x.ok?'pass':'warn')+'">'+(x.ok?'✓ ':'○ ')+esc(x.label)+'</div>').join('');
      }
      $('#scheme').onchange=e=>mode(e.target.value);
      function viewStep(next){
        step=next;all('[data-step]').forEach(x=>x.classList.toggle('on',+x.dataset.step===step));
        $('.script').hidden=step!==2;drawer.hidden=step===2;drawer.replaceChildren();
        if(step===2)return;
        const s=segments[part];
        const heading='<h3>'+names[step]+'</h3>';
        if(step===0){
          drawer.innerHTML=heading+'<p>原片 '+v.width+' × '+v.height+'，'+ratio+'，'+v.duration+' 秒。'+(v.hasAudio?'含音轨。':'无音轨。')+(v.exceedsMuseNative?'超过本工作区的 720p 生成目标。':'')+'</p><h4>镜头起点</h4><div class="jumpList">'+cuts.map(k=>'<button data-pos="'+k.at+'">'+time(k.at)+'s</button>').join('')+'</div><h4>分段方案</h4>'+segments.map((q,i)=>'<button class="partrow" data-seg="'+i+'">第 '+(i+1)+' 段　'+time(q.start)+' – '+time(q.start+q.duration)+' 秒</button>').join('')+'<h4>音轨和强拍</h4>'+(beats.audioFile?'<audio controls src="'+asset(dir+'/'+beats.audioFile)+'"></audio>':'无可用音轨')+'<div class="jumpList">'+beats.peaks.map(k=>'<button data-pos="'+k.at+'">'+time(k.at)+'s · +'+k.strength+' dB</button>').join('')+'</div>'+(r.contactSheet?'<h4>抽帧接触表 · 每秒两帧</h4>'+r.sheetPages.map((file,k)=>'<img loading="lazy" class="sheet" src="'+asset(dir+'/'+file)+'"><button data-page="'+k+'">导出第 '+(k+1)+' 页</button>').join(''):'');
          all('[data-page]').forEach(x=>x.onclick=()=>call('export',{file:dir+'/'+r.sheetPages[+x.dataset.page]}));
          all('[data-pos]').forEach(x=>x.onclick=()=>seek(nearest(+x.dataset.pos)));
          all('[data-seg]').forEach(x=>x.onclick=()=>{load(+x.dataset.seg);seek(a);viewStep(1)});
        }
        if(step===1){
          $('#grid').classList.add('on');
          drawer.innerHTML=heading+'<p>打开 10% 网格，选位置再点击左侧画面。记录会带上本段时间，写入逐帧笔记。</p><div class="pair"><select id="location">'+['头顶','左眼','右眼','肩线','脚底','主体中心','背景锚点'].map(t=>'<option>'+t+'</option>').join('')+'</select><button id="pin">记入本帧</button></div><div id="memoList"></div><h4>检查当前参考帧</h4><button id="gotoRef">定位到第 '+(st.ref+1)+' 帧</button><p>逐帧检查闭眼、失焦、字幕、贴纸、水印与黑边。若起始画面过暗，会尝试后移。选好后点左侧「设为参考帧」。</p><label>干净首帧的英文主体与场景描述<input id="cleanDesc" placeholder="Subject, outfit, location, lighting"></label><textarea id="cleanText"></textarea><div class="row"><button id="cleanCopy">复制英文稿</button><button id="cleanMake">创建生图框</button></div>';
          $('#cleanDesc').value=st.cleanDesc||'';
          $('#cleanText').value=st.cleanText||cleanFrame(ratio,st.cleanDesc);
          $('#cleanText').oninput=e=>{st.cleanText=e.target.value;save()};
          $('#cleanDesc').oninput=e=>{st.cleanDesc=e.target.value;$('#cleanText').value=st.cleanText=cleanFrame(ratio,st.cleanDesc);save()};
          button('cleanCopy',async()=>{await navigator.clipboard.writeText($('#cleanText').value);$('#cleanCopy').textContent='已复制'});
          button('cleanMake',()=>{if(cast.enabled&&!actor())throw Error('先在提示词方案选择人物图');const q=node('image',n.x+n.width+104,n.y,{width:490,height:304,ratio,seconds:10,text:(actor()?castWords()+'\n':'')+$('#cleanText').value,actorFile:actor()?.file,name:'干净首帧'});remember();if(actor())get().connections=[...get().connections,edge(actor(),q)];freePlace(q);get().nodes=[...get().nodes,q];close();draw();choose(q.id);fit();save(true)});
          $('#gotoRef').onclick=()=>seek(st.ref);
          $('#pin').onclick=()=>{
            const point=$('#coord').dataset.point;if(!point){$('#coord').textContent='请先点击左侧画面';return}
            st.notes[index]=[st.notes[index],$('#location').value+' '+point].filter(Boolean).join('，');
            $('#memo').value=st.notes[index];update();listNotes();
          };
          listNotes();
        }
        if(step===3){
          drawer.innerHTML=heading+'<div id="checks"></div><h4>上传前再核对</h4><ol><li>首帧用英文数字文件名，先图后文。纯文字方案不附图。</li><li>每段 4–30 秒，下一段优先选用上段成片末帧，保持主体描述一致。</li><li>核对环境声、拟音和节拍。原曲可在剪辑时同步。</li><li>生成目标为 720p，原片高规格可后期处理。</li><li>检查高速动作中的小物件、大镜面、手部和衣物遮挡。</li></ol><p>复杂口播、长镜多人舞蹈或精细手部动作建议拆短并逐段检查。</p><button id="returnEdit" class="primary">返回提示词方案</button>';
          refreshChecks();$('#returnEdit').onclick=()=>viewStep(2);
        }
        if(step===4){
          const choices=get().nodes.filter(x=>x.type==='video'&&x.file&&x.file!==n.file);
          drawer.innerHTML=heading+'<p>选择成片后拖动左侧时间线。右侧按本段相对时间定位，便于对照同一时刻。</p><div class="pair"><select id="candidate"><option value="">选择画布成片</option>'+choices.map((x,i)=>'<option value="'+i+'">'+esc(x.name)+'</option>').join('')+'</select><button id="pickCompare">导入成片</button></div><video id="compare" muted playsinline></video><div id="compareAt"></div><select id="line"></select><input id="why" placeholder="偏差原因，例如 4 秒时镜头前推"><textarea id="patch"></textarea><button id="applyLine" class="primary">只替换当前段落</button><div id="delta"></div>';
          const compare=$('#compare');
          compare.onloadedmetadata=syncCompare;
          $('#candidate').onchange=e=>{if(e.target.value==='')return;compare.src=asset(choices[+e.target.value].file)};
          button('pickCompare',async()=>{const items=await call('pick',{kind:'video'});if(items.length){const item=importItems(items);compare.src=asset(item.file)}});
          const rows=script.value.split('\n');
          $('#line').innerHTML=rows.map((line,i)=>line?'<option value="'+i+'">'+esc(line.slice(0,30))+'</option>':'').join('');
          const editLine=()=>{$('#patch').value=rows[+$('#line').value]||''};
          $('#line').onchange=editLine;editLine();
          const delta=()=>{$('#delta').textContent=st.delta||''};delta();
          $('#applyLine').onclick=()=>{
            const k=+$('#line').value,after=$('#patch').value.trim();if(!after||after===rows[k])return;
            st.delta='第 '+time(data[index][0]-s.start)+' 秒　'+($('#why').value||'手动修订')+'\n原文　'+rows[k]+'\n改为　'+after;
            rows[k]=after;script.value=st.custom=rows.join('\n');update();delta();
          };
        }
      }
      function listNotes(){
        if(!$('#memoList'))return;
        $('#memoList').innerHTML=Object.keys(st.notes).filter(j=>st.notes[j]).map(j=>'<button data-note="'+j+'">'+time(data[j][0])+'s　'+esc(st.notes[j])+'</button>').join('');
        all('[data-note]').forEach(q=>q.onclick=()=>seek(+q.dataset.note));
      }
      function syncCompare(){
        const el=$('#compare');if(!el||!Number.isFinite(el.duration))return;
        const t=Math.max(0,data[index][0]-segments[part].start);el.currentTime=Math.min(t,el.duration);
        $('#compareAt').textContent=t>el.duration?'成片已到结尾':'段内 '+time(t)+' 秒';
      }
      rail.onclick=e=>{const t=e.target.closest('[data-step]');if(t)viewStep(+t.dataset.step)};


      $('#grade').onclick=()=>viewStep(3);
      const size=()=>{const m=$('.monitor');if(!m)return;const w=Math.min(m.clientWidth,m.clientHeight*v.width/v.height);$('#screen').style.cssText='width:'+w+'px;height:'+w*v.height/v.width+'px'};
      const observer=new ResizeObserver(size);observer.observe($('.monitor'));size();
      $('dialog').addEventListener('close',()=>{video.pause();observer.disconnect()},{once:true});
      button('switchPlan',()=>{observer.disconnect();video.pause();inspect(n,data,!legacy)});
      button('backfilm',()=>{observer.disconnect();video.pause();home()});
      const plot=$('#plot'),c=plot.getContext('2d');
      const px=t=>t/v.duration*1000;
      c.fillStyle='#96be65';
      const max=data.reduce((m,d)=>Math.max(m,d[2]),1);
      for(const [t,,diff] of data){const h=3+88*Math.sqrt(diff/max);c.fillRect(px(t),100-h,Math.max(1,950/data.length),h)}
      c.fillStyle='#ffa275';for(const cut of cuts)c.fillRect(px(cut.at),0,3,100);
      c.fillStyle='#88c7ff';for(const beat of beats.peaks)c.fillRect(px(beat.at),3,5,12);
      const relative=points=>points.filter(k=>k.at>segments[part].start+.001&&k.at<segments[part].start+segments[part].duration).map(k=>time(k.at-segments[part].start));
      function compose(){
        return buildPrompt({s:segments[part],part,total:segments.length,ratio,st,cuts:relative(cuts),hits:relative(beats.peaks),beats,data,v,identity:n.identity});
      }
      function review(){
        const pane=$('#reviewPane'),parsed=unpack(st.pendingReply);
        pane.innerHTML='<p></p><textarea aria-label="反推结果"></textarea><button>采用当前方案</button><button>收起</button>';
        pane.querySelector('p').textContent=parsed?parsed.summary:'未识别完整分栏，请核对并保留当前方案正文。';
        const box=pane.querySelector('textarea'),[apply,hide]=pane.querySelectorAll('button');
        box.value=parsed?(st.mode==='text'?parsed.plain:parsed.image):st.pendingReply;
        if(parsed)apply.textContent='同时保存 A / B 和干净首帧，采用当前方案';
        hide.onclick=()=>pane.replaceChildren();
        apply.onclick=()=>{
          if(!box.value.trim())return;
          if(parsed){st.imageDraft=parsed.image;st.textDraft=parsed.plain;st.cleanText=parsed.clean}
          script.value=st.custom=box.value.trim();syncMode();update();pane.replaceChildren();
        };
        box.scrollIntoView({block:'nearest'});
      }
      $('#reviewReply').onclick=review;
      function update(force=false){
        $('#reviewReply').hidden=!st.pendingReply;
        if(force||st.custom==null)script.value=compose();
        $('#draftstatus').textContent=(st.custom!=null?'手动稿已保留，重建可更新模板':'本地草稿 · 展开下方反推获取模型方案')+' · 参考帧 #'+(st.ref+1);
        refreshChecks();save();
      }
      function fields(){
        const slots=(st.tier==='micro'?microSlots:motionSlots).filter(k=>!['seconds','ratio','segment','total','bpm','beats'].includes(k.key));
        for(const [key,label,hint] of [['anchor','恒定锚点','全程不变的 2–3 个细节'],['travel','位移与机位','主体移动或相机推进，写明时间'],['light','场景与光线','前中后景、主光、色温与阴影方向'],['flaws','成像细节','高感颗粒、拖影、不等间隔眨眼']])if(!slots.some(t=>t.key===key))slots.push({key,label,hint});
        $('#fields').innerHTML=slots.map(k=>`<label>${k.label}<input data-field="${k.key}" value="${esc(k.key==='subject'?n.identity||st.fields.subject:k.key==='anchor'?n.lockedAnchor||st.fields.anchor:st.fields[k.key])}" placeholder="${esc(k.hint)}"></label>`).join('');
        all('[data-field]').forEach(x=>x.oninput=()=>{st.fields[x.dataset.field]=x.value;if(x.dataset.field==='subject')n.identity=x.value;if(x.dataset.field==='anchor'){n.lockedAnchor=x.value;for(const state of Object.values(draft))state.anchor=x.value}update()});
        $('#phases').innerHTML=intervals(segments[part],relative(cuts)).map(([start,end],i)=>'<label>'+time(start)+'–'+time(end)+' 秒<input data-phase="'+i+'" placeholder="动作、重心、视线、节拍" value="'+esc(st.actions[i])+'"></label>').join('');
        all('[data-phase]').forEach(x=>x.oninput=()=>{st.actions[x.dataset.phase]=x.value;update()});
      }
      function load(i){
        $('#reviewPane').replaceChildren();part=i;const s=segments[i];a=nearest(s.start);if(data[a][0]<s.start-.001&&a<data.length-1)a++;
        b=Math.max(a,nearest(s.start+s.duration-.001));
        st=draft[i]??={tier:relative(cuts).length?'motion':r.suggestedTier,fields:{},notes:{},ref:a};
        st.anchor=n.lockedAnchor;st.actions??={};st.mode??='image';
        if(!st.checkedStart){
          if(st.ref===a&&data[a][1]<10){
            const good=data.findIndex((q,j)=>j>a&&j<=b&&q[0]-s.start<1.2&&q[1]>=12);
            if(good>=0)st.ref=good;
          }
          st.checkedStart=true;
        }
        $('#part').value=i;$('#tier').value=st.tier;fields();
        $('#timing').textContent='段内切点 '+(relative(cuts).join('、')||'无')+'　强拍 '+(relative(beats.peaks).join('、')||'无');
        const peaks=[];
        for(let j=a+1;j<=b;j++)if(data[j][2]>.1&&data[j][2]>=(data[j-1]?.[2]||0)&&data[j][2]>=(data[j+1]?.[2]||0))peaks.push(j);
        const top=[];
        for(const j of peaks.sort((x,y)=>data[y][2]-data[x][2])){
          if(top.every(k=>Math.abs(data[j][0]-data[k][0])>.36))top.push(j);
          if(top.length>=4)break;
        }
        $('#events').innerHTML='<span>变化峰值</span>'+(top.sort((x,y)=>x-y).map(j=>'<button data-jump="'+j+'">'+time(data[j][0])+'s</button>').join('')||'无明显变化');
        all('[data-jump]').forEach(q=>q.onclick=()=>seek(+q.dataset.jump));
        script.value=st.custom??compose();$('#vision').open=false;$('#samples').innerHTML='';$('#proposal').innerHTML='';update();if(step!==4)viewStep(step);
      }
      function show(i){
        index=Math.max(0,Math.min(data.length-1,i));const [t,l,d]=data[index];
        if(index<a||index>b){const k=segments.findIndex(s=>t>=s.start-.001&&t<s.start+s.duration-.001);if(k>=0&&k!==part){if(step===4){video.pause();index=b;video.currentTime=data[b][0];syncCompare();return}load(k)}}
        scrub.value=index;$('.track i').style.left=100*t/v.duration+'%';
        $('#tc').textContent='#'+(index+1)+' · '+t.toFixed(3)+'s';
        $('#metric').textContent='亮度 '+l+'%　帧差 '+d+'%';
        $('#memo').value=st.notes[index]||'';
        $('#grid').innerHTML='';delete $('#coord').dataset.point;$('#coord').textContent='点击画面读取坐标';syncCompare();
        all('[data-at]').forEach(q=>q.classList.toggle('chosen',nearest(+q.dataset.at)===index));
      }
      function seek(i){
        video.pause();show(i);
        video.currentTime=data[index][0]+Math.min(.003,((data[index+1]?.[0]||v.duration)-data[index][0])/2);
      }
      video.onplay=()=>{$('#play').textContent='暂停'};
      video.onpause=()=>{$('#play').textContent='播放'};
      video.ontimeupdate=()=>{if(!video.paused&&video.isConnected)show(nearest(video.currentTime))};
      video.onended=()=>show(data.length-1);
      scrub.oninput=()=>seek(+scrub.value);
      $('#play').onclick=()=>video.paused?video.play():video.pause();
      $('#prev').onclick=()=>seek(index-1);$('#next').onclick=()=>seek(index+1);
      $('#soundtoggle').hidden=!v.hasAudio;
      $('#soundtoggle').onclick=e=>{video.muted=!video.muted;e.currentTarget.textContent=video.muted?'开声':'静音'};
      $('#mesh').onclick=()=>$('#grid').classList.toggle('on');
      $('#screen').onclick=e=>{const r=e.currentTarget.getBoundingClientRect();const x=Math.round((e.clientX-r.left)*100/r.width),y=Math.round((e.clientY-r.top)*100/r.height);$('#coord').textContent='横向 '+x+'% · 画高 '+y+'%';$('#coord').dataset.point=$('#coord').textContent;$('#grid').classList.add('on');$('#grid').innerHTML='<i style="left:'+x+'%;top:'+y+'%"></i>'};
      $('#memo').oninput=e=>{st.notes[index]=e.target.value;listNotes();update()};
      $('#mark').onclick=()=>{vision.open=false;st.ref=index;update();if(step===1)viewStep(1)};
      $('#part').onchange=e=>{load(+e.target.value);seek(st.ref)};
      $('#tier').onchange=e=>{st.tier=e.target.value;fields();update()};
      script.oninput=()=>{st.custom=script.value;update()};
      $('#refresh').onclick=()=>{if(st.custom!=null&&script.value!==compose()&&!confirm('用最新的模板与逐帧笔记替换本段手动稿？'))return;delete st.custom;delete st[st.mode==='text'?'textDraft':'imageDraft'];update(true)};
      all('[data-at]').forEach(q=>q.onclick=()=>seek(nearest(+q.dataset.at)));
      const still=async i=>({type:'image',file:await call('still',{dir,file:n.file,index:i}),name:'参考帧 · '+time(data[i][0])+' s'});
      button('sheet',()=>call('export',{file:dir+'/'+r.contactSheet}));
      button('audio',()=>call('export',{file:dir+'/'+beats.audioFile}));
      button('frame',async()=>{const frame=await still(index);if(!video.isConnected||!$('dialog').open)return;close();importItems([frame])});
      button('copytext',async()=>{await navigator.clipboard.writeText(script.value);$('#copytext').textContent='已复制'});
      let revision=0;
      const vision=$('#vision');
      bindRoute(()=>{revision++;vision.open=false;$('#proposal').replaceChildren();$('#samples').replaceChildren()});
      vision.ontoggle=async e=>{
        const token=++revision,viaMuse=route()==='muse';
        const active=()=>token===revision&&vision.open&&video.isConnected&&$('dialog').open;
        if(!e.target.open||!e.target.isConnected)return;
        const holder=$('#samples'),recipient=$('#recipient'),go=$('#rewrite'),original=st;
        $('#briefPreview').value='';go.disabled=true;go.textContent=viaMuse?'准备 Muse 采样帧':'确认调用我的 LLM API';holder.innerHTML='';recipient.textContent='正在读取模型设置…';
        try{
          const config=viaMuse?null:await call('settings');
          if(!active())return;
          if(!viaMuse&&(!config.model||!config.hasKey)){recipient.textContent='请在设置中配置支持图片输入的模型和 API Key。本地模板可直接使用。';return}
          const person=actor();
          if(cast.enabled&&!person)throw Error('请选择或上传人物参考图');
          const ids=sampleIndices(data,a,b,st.ref,cuts.map(c=>c.at));
          if(person&&ids.length===8)ids.splice(ids[3]===st.ref?4:3,1);
          const files=[];
          go.textContent=viaMuse?($('#autoSubmit').checked?'提交反推至 Muse':'准备 Muse 草稿'):'确认调用我的 LLM API';
          recipient.textContent=viaMuse?'将在网页填入以下采样帧和本段文字。网页发送后自动匹配回复，未识别时可返回粘贴。':'将向 '+new URL(config.url).host+' 的 '+config.model+' 发送下列缩略图和本段文字。不会发送原视频或音轨。';
          for(const j of ids){
            const pic=await still(j);if(original!==st||!active())return;files.push(pic.file);
            holder.insertAdjacentHTML('beforeend','<div><img src="'+asset(pic.file)+'"><small>'+time(data[j][0])+'s</small></div>');
          }
          if(person){
            files.push(person.file);
            holder.insertAdjacentHTML('beforeend','<div><img src="'+esc(asset(person.file))+'"><small>人物参考</small></div>');
          }
          const composeBrief=()=>secondsOnly(brief({v,ratio,part,total:segments.length,s:segments[part],st,ids,data,cuts:relative(cuts),hits:relative(beats.peaks),beats,identity:person?'以人物参考图为准':n.identity,custom:st.custom})+(person?'\n【优先执行人物替换】最后一张附件是人物图，其余按时间顺序为原片。'+castWords()+'两套稿和英文开场描述均改用新人物。方案 A 仅以原视频画面参考构图，不要锁定原脸。':''));
          const preview=$('#briefPreview');preview.value=composeBrief();
          go.disabled=false;
          go.onclick=async()=>{
            if(!active()||original!==st)return;video.pause();go.disabled=true;const out=$('#proposal');out.textContent='正在根据采样帧撰写提示词…';
            try{
              const text=composeBrief();if(text!==preview.value){preview.value=text;throw Error('指令已更新，请核对后再次确认')}
              if(viaMuse){
                const segment=part,modeAtStart=st.mode,project=get();
                const ticket=crypto.randomUUID(),tag=ticket.replaceAll('-','').slice(0,16);
                const task=text+'\n回复格式要求：在所有内容之前单独一行写 MCBEGIN 紧接编号 '+tag+'，最后一行写 MCEND 紧接同一编号。标记内部不留空格。';
                const bar=document.createElement('div');
                if($('#reverseTask'))throw Error('已有待处理的 Muse 反推，请先返回或关闭该任务。');
                bar.id='reverseTask';bar.onpointerdown=bar.ondblclick=e=>e.stopPropagation();
                bar.innerHTML='<b></b><p></p><button class="primary">填入 Muse</button><button>返回复刻</button><button title="取消本次反推">关闭</button>';
                bar.querySelector('b').textContent=n.name+' · 第 '+(segment+1)+' 段';
                const msg=bar.querySelector('p'),[send,back,cancel]=bar.querySelectorAll('button');
                msg.textContent='请先打开空白对话。将上传 '+files.length+' 张图片和本段文字。';
                const auto=$('#autoSubmit').checked;send.textContent=auto?'提交':'填入 Muse';
                send.onclick=async()=>{
                  if(get()!==project||find(n.id)!==n){msg.textContent='请切回原画布和视频';return}
                  send.disabled=true;
                  try{
                    if($('aside').hidden)await ctx.browser();
                    if(!bar.isConnected||project!==get())return;
                    await call('fill',{ticket,kind:'text',files,text:task,submit:auto});
                    msg.textContent=auto?'请查看网页提交状态，收到回复后可返回复刻。':'请核对附件并在 Muse 发送。发送后等待自动匹配，也可复制回复并返回粘贴。';
                    send.textContent=auto?'已请求提交':'已填入';
                  }catch(err){msg.textContent=err.message;send.disabled=false}
                };
                const received=({detail:d})=>{
                  if(d.evt!=='reverseReply'||d.ticket!==ticket||!bar.isConnected)return;
                  if(project.nodes.includes(n)){original.pendingReply=d.text;save(true)}
                  bar.reply=d.text;msg.textContent='已收到本段回复，返回复刻核对两套方案。';
                  back.textContent='查看反推结果';
                };
                window.addEventListener('studio-event',received);
                const dispose=()=>{window.removeEventListener('studio-event',received);bar.remove()};
                cancel.onclick=dispose;
                back.onclick=()=>{
                  if(get()!==project||find(n.id)!==n){msg.textContent='原视频不在当前画布，请切回或关闭任务';return}
                  dispose();inspect(n,data,legacy);
                  const sel=$('#part');sel.value=segment;sel.dispatchEvent(new Event('change'));
                  const scheme=$('#scheme');scheme.value=modeAtStart;scheme.dispatchEvent(new Event('change'));
                  const draftBox=$('#script'),reply=document.createElement('div');$('#vision').open=false;if(bar.reply){$('#reviewReply').click();return}
                  reply.innerHTML='<label>粘贴 Muse 回复<textarea maxlength="30000" placeholder="核对后再采用，原稿在下方"></textarea></label><button>采用 Muse 回复</button>';
                  draftBox.before(reply);
                  const input=reply.querySelector('textarea');
                  reply.querySelector('button').onclick=()=>{
                    if(+sel.value!==segment||scheme.value!==modeAtStart)return notice('请先切回对应分段和方案');
                    if(!input.value.trim())return notice('请先粘贴 Muse 回复');
                    original.pendingReply=input.value.trim();save();reply.remove();$('#reviewReply').click();
                  };
                  input.focus();
                };
                close();$('#stage').append(bar);
                if(auto)await send.onclick();else if($('aside').hidden)await ctx.browser().catch(err=>{msg.textContent=err.message});
                return;
              }
              const next=await call('vision',{dir,indices:ids,text,actor:person?.file||''});
              if(original!==st||!active())return;
              st.pendingReply=next;update();vision.open=false;review();
            }catch(error){out.textContent=error.message}finally{if(active())go.disabled=false}
          };
        }catch(error){if(active())recipient.textContent=error.message}
      };
      button('create',async()=>{
        const text=script.value.trim(),i=part,ref=st.ref;if(!text)throw Error('提示词不能为空');
        const issues=audit(text,segments[i]).filter(q=>!q.ok);
        if(issues.length&&!confirm('尚未通过 '+issues.map(q=>q.label).join('、')+'。仍将草稿放入画布？'))return;
        const person=actor();if(cast.enabled&&!person)throw Error('请先选择人物参考图');
        const cleanStart=person&&st.mode==='image'&&$('#castStart').value?find($('#castStart').value):null;
        const selected=st.mode==='text'||cleanStart?null:await still(ref);
        if(!video.isConnected||!$('dialog').open||find(n.id)!==n)return;
        const p=get();remember();let base=cleanStart||n;
        if(selected){
          base=node('image',n.x+n.width+104,n.y,selected);freePlace(base);p.nodes=[...p.nodes,base];
        }
        const prompt=node('video',base.x+base.width+104,base.y,{width:490,height:304,openingFile:cleanStart?.file,text:person?castWords()+'\n'+text.replace(/严格以上传参考图作为开场画面[^。]*。/g,''):text,actorFile:person?.file,edited:true,rebuild:true,seconds:videoSeconds(segments[i].duration),ratio,name:'复刻 · 第 '+(i+1)+' 段'});
        freePlace(prompt);p.nodes=[...p.nodes,prompt];
        if(person)p.connections=[...p.connections,edge(person,prompt)];
        if(selected||cleanStart)p.connections=[...p.connections,edge(base,prompt)];
        close();draw();choose(prompt.id);fit();save(true);
      });
      load(0);seek(st.ref);if(!st.pendingReply)vision.open=true;
    }
    home();
  };
}
