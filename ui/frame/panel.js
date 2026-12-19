import {call,asset} from '../host.js';
import {skillCatalog as skills} from './public/skill-catalog.js';
import {buildPromptRequest} from './prompt-engine.js';

export async function openFrame({n,category,linked,modal,close,esc,settings,apply}){
  const prev=n.frame||{}, images=linked.filter(r=>r.type==='image');
  const fields={subject:['主体与目标',1500],reference:['参考与保留项',900],scene:['场景与构图',700],mood:['视觉风格',300],copy:['准确文案',300]};
  const option=([key,label])=>`<option value="${esc(key)}">${esc(label)}</option>`;
  const groups=[...new Set(skills.map(s=>s.group))];
  modal('FRAME  ·  灵感助手',`
    <section id="framePanel">
      <div class="fGrid">
        <div>
          <label>视觉专长 · ${skills.length}<select id="fSkill">${groups.map(g=>`<optgroup label="${esc(g)}">${skills.filter(s=>s.group===g).map(s=>option([s.id,s.name])).join('')}</optgroup>`).join('')}</select></label>
          <p id="fHint"></p>
          <div class="fOptions">
            <label>形式<select id="fVariant"></select></label>
            <label>画幅<select id="fRatio">${['auto','1:1','2:3','3:4','4:5','16:9','21:9'].map(r=>option([r,r==='auto'?'自动':r])).join('')}</select></label>
            <label>输出语言<select id="fLang"><option value="zh">中文</option><option value="en">English</option></select></label>
          </div>
          <label>主体与目标<textarea id="subject" maxlength="1500" rows="4"></textarea></label>
          <details><summary>补充参考、构图、风格与文案</summary>
          ${Object.entries(fields).slice(1).map(([k,[label,max]])=>`<label>${label}<textarea rows="2" id="${k}" maxlength="${max}"></textarea></label>`).join('')}</details>
          ${images.length?`<p>仅勾选的图片会发给模型，WebP 发送原图，其余发送缩略图。</p><div class="fImages">${images.map((r,i)=>`<label><input type="checkbox" value="${i}"><img src="${esc(asset(r.file))}" alt="">@${esc(r.alias)}</label>`).join('')}</div>`:''}
        </div>
        <div class="fPreview">
          <label>提示词预览<textarea id="fText" maxlength="30000" placeholder="生成后可以继续编辑。采用只会更新当前节点。"></textarea></label>
          <small id="fModel"></small>
          <div id="fStatus" role="status"></div>
        </div>
      </div>
      <div class="row"><button id="fClose">取消</button><div class="grow"></div><button id="fRun" disabled>生成提示词</button><button class="primary" id="fUse" disabled>采用提示词</button></div>
    </section>`,true);
  const root=document.querySelector('#framePanel'), get=id=>root.querySelector('#'+id);
  const skill=get('fSkill'),variant=get('fVariant'),ratio=get('fRatio'),lang=get('fLang'),
    output=get('fText'),run=get('fRun'),use=get('fUse'),status=get('fStatus');
  const valid=()=>root.isConnected&&root.closest('dialog').open;
  let generated=null;
  function refresh(){
    const s=skills.find(x=>x.id===skill.value);
    get('fHint').textContent=s.focus;
    get('subject').placeholder=s.sample.subject;
    variant.innerHTML=(s.variants||[['','默认']]).map(option).join('');
    variant.disabled=!s.variants;
    ratio.disabled=s.id==='fantasy-ppt-concept';
    if(ratio.disabled)ratio.value='16:9';
  }
  skill.value=category;
  if(document.documentElement.lang==='en')lang.value='en';
  refresh();
  skill.onchange=refresh;
  if(prev.options){
    if(category===prev.options.category)variant.value=prev.options.variant;
    if(!ratio.disabled)ratio.value=prev.options.ratio;
    lang.value=prev.options.language;
  }
  for(const k of Object.keys(fields))get(k).value=prev.brief?.[k]||'';
  if(n.text!==prev.result)get('subject').value=n.text||'';
  if(get('subject').value.length>1500)status.textContent='原文超过 1500 字，请先精简主体。';
  get('fClose').onclick=close;
  output.oninput=()=>use.disabled=!generated||!output.value.trim()||run.disabled;
  use.onclick=()=>{
    try{apply(output.value.trim(),{...generated,result:output.value.trim()})}
    catch(e){status.textContent=e.message}
  };
  const config=await call('settings');
  if(!valid())return;
  run.disabled=false;
  if(!config.model){
    get('fModel').textContent='请先配置兼容 Chat Completions 的提示词助手，再打开 FRAME。';
    run.textContent='配置模型';run.onclick=settings;return;
  }
  get('fModel').textContent='提示词助手 · '+config.model;
  run.onclick=async()=>{
    const brief=Object.fromEntries(Object.keys(fields).map(k=>[k,get(k).value.trim()]));
    const options={category:skill.value,variant:variant.value,language:lang.value,ratio:ratio.value};
    const chosen=[...root.querySelectorAll('input:checked')].map(el=>images[Number(el.value)]);
    try{
      if(brief.subject.length>1500)throw Error('请将主体精简至 1500 字以内');
      if(!Object.values(brief).some(Boolean)&&chosen.length)brief.subject='根据所选参考图片创作';
      const [system,user]=buildPromptRequest(brief,options);
      const aliases=chosen.map(r=>'@'+r.alias);
      const text=user.content+(chosen.length?'\n附图顺序：'+aliases.join('、')+'。保留引用编号。':'');
      run.disabled=use.disabled=output.disabled=true;
      root.querySelector('.fGrid>div').inert=true;
      status.textContent='正在生成，关闭面板将忽略结果。';
      const result=await call('frameWrite',{system:system.content,text,pictures:chosen.map(r=>r.file)});
      if(!valid())return;
      if(result.length>30000)throw Error('结果超过节点上限，请精简要求后重试');
      output.value=result;
      generated={brief,options};
      run.textContent='重新生成';
      status.textContent='可编辑后采用，原文可撤销。';
    }catch(e){status.textContent=e.message}
    finally{
      root.querySelector('.fGrid>div').inert=false;
      run.disabled=output.disabled=false;
      output.oninput();
    }
  };
}
