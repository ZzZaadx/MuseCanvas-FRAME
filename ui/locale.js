import {groupEnglish,skillEnglish} from './frame/public/english.js';
import {skillCatalog} from './frame/public/skill-catalog.js';

const labels = new Map(`海岸 · 参考图|Coast · Reference
保存失败|Save failed
双击断开连线|Double-click to disconnect
自定义时长 4–30 秒|Duration: 4–30 seconds
单框最多 8 份参考素材，请减少选择数量|Select up to eight references per node.
请先停止等待，再放入本地素材|Stop waiting before importing local media.
拖动连接节点|Drag to connect
请连接已上传的参考素材|Connect imported media first.
正在导入素材…|Importing media…
画布已切换，请重新拖入|Canvas changed. Drop the file again.
网页启动失败|Could not open the website
Muse · 等待成片|Muse · Pending
请切回生成此素材的账号|Switch back to the account used to generate this asset.
请切回生成该片的 Muse 账号|Switch back to the Muse account used to generate this clip.
目标画布已移除|The target canvas was removed.
原提示词已移除，未将成片放入其他节点|The source prompt was removed. The result was not added.
原素材框已移除或已使用，请从网页重新收取|The original node is unavailable. Collect the result from Muse again.
附件类型不匹配，已保留空框|Media type mismatch. The node remains empty.
正在收取 Muse 生成结果…|Collecting the result from Muse…
正在收取 Muse 生成附件…|Collecting attachments…
这条成片已在画布中，已定位到原结果框|Already on this canvas. Showing the existing result.
Muse 连接失败|Muse connection failed
请检查代理是否运行，确认当前线路可访问 Muse 和 Meta 登录服务。|Check your network connection to Muse and Meta sign-in.
上一条正在提交，请稍候|Wait for the previous submission.
先写下镜头内容|Enter a prompt first.
此框正在等待，请先停止等待|Stop waiting for this result first.
上游提示词引用已断开，请检查连线|Check the upstream prompt connections.
正在检查网页和附件，请勿重复提交…|Checking attachments. Please do not submit again.
当前仍有画布或复刻记录使用此素材，不能彻底删除|This file is still in use and cannot be deleted.
已彻底删除本机素材副本|Local copy deleted permanently.
已移入最近删除，可从资产库右上角恢复|Moved to Trash. Restore it from Assets.
已恢复至历史资产|Restored to Assets
素材将移入「最近删除」，可以随时恢复。已放入画布的素材、连线和本机文件都会保留。|Move to Trash? You can restore it later. Existing nodes, connections and local files will be kept.
同时移除会还原此素材的撤销和重做记录。|This also removes undo and redo entries for this asset.
彻底删除素材？|Delete permanently?
从历史资产中删除？|Remove from Assets?
画布、节点或参考已改变，请复制结果后重新打开。|Canvas or references changed. Copy the result and reopen.
该参考来自旧提示词节点，请在原节点移除|Remove this reference from the original prompt.
项目文件不完整，请检查本地备份。|Incomplete project. Check your backup.
文件已复制，可粘贴到文件夹或画布|File copied. Paste into a folder or canvas.
无法打开历史 · 资产|Could not open Assets
FRAME 专长选择|FRAME skills
正在启动 WebView2|Starting WebView2
视频复刻|Video analysis
历史 · 资产|Assets
撤销  Ctrl Z|Undo  Ctrl Z
重做  Ctrl Y|Redo  Ctrl Y
操作指南|Help
提示词助手设置|Prompt settings
Muse 网页|Muse Web
灵感助手|Studio
收起 FRAME|Collapse FRAME
展开 FRAME 灵感助手|Expand FRAME
搜索 Skill 或用途|Search skills
搜索 Skill|Search skills
选择 Skill|Choose a skill
没有匹配项，请换个关键词|No matching skills
采用后新建提示词节点|Apply to a new prompt node
无限画布|Canvas
从一张图或一句话开始|Start with an image or an idea
将图片、视频或音频拖到画布，或双击空白处写提示词|Drop media onto the canvas or double-click to write a prompt.
导入素材|Import
新建提示词|New prompt
新建提示词  T|New prompt  T
选择  V|Select  V
平移  H / 按住空格|Pan  H / Space
导入图片、视频或音频  I|Import media  I
视频复刻  R|Video analysis  R
缩小|Zoom out
放大|Zoom in
恢复 100%|Reset zoom
适应画布  F|Fit canvas  F
空格|Space
拖动画布|Pan
全部适应|Fit all
返回|Back
主页|Home
Muse 首页|Muse home
刷新|Reload
正在连接|Connecting
收起网页|Hide browser
正在打开 Muse 网页|Opening Muse
首次连接需要经过多个登录页面，请稍候。|The first login may take a moment.
重新连接|Reconnect
关闭后只填入草稿，不自动点击发送|Disable to prepare a draft without sending it
一键提交|Auto-submit
收取当前结果|Collect result
关闭|Close
提交|Submit
填入 Muse|Fill in Muse
上传附件并发送一次，可能消耗 Muse 额度|Upload attachments and submit once. Muse credits may be used.
只填入草稿，在网页确认发送|Fill the draft and confirm on the website
已保存|Saved
保存中…|Saving…
未命名画布|Untitled
雾岸 · 镜头练习|Misty Coast
镜头提示词|Shot prompt
参考图|Reference
视频|Video
图片|Image
音频|Audio
提示词|Prompt
添加节点|Add node
连接新节点|Connect node
双击重命名|Double-click to rename
示例素材|Sample
节点操作|Node actions
等待 Muse 成片|Waiting for Muse
生成后自动回填到这里|Results will appear here
收取成片|Collect
移除节点|Remove node
添加参考素材|Add reference
引用接线素材|Mention a reference
写下主体、动作和镜头变化…|Describe the subject, action and camera movement…
润色提示词|Polish prompt
复制提示词|Copy prompt
FRAME 灵感助手|FRAME Studio
再创作|Remix
查看复刻|View analysis
接提示词|Add prompt
预览|Preview
另存为|Save as
参考生成|From references
文字生成|From text
将本框用作本地素材|Use as a local asset
接线后输入 @ 引用|Type @ to reference linked media
秒|s
目标时长|Duration
目标比例|Aspect ratio
目标规格，以返回文件为准|Target resolution. Actual output may vary.
停止等待|Stop waiting
结果会在此框显示|Results appear here
FRAME  ·  灵感助手|FRAME Studio
形式|Format
画幅|Ratio
输出语言|Output
中文|Chinese
自动|Auto
默认|Default
主体与目标|Subject and goal
参考与保留项|Details to preserve
场景与构图|Scene and composition
视觉风格|Visual style
准确文案|Exact wording
补充参考、构图、风格与文案|References, composition, style and copy
仅勾选的图片会发给模型，WebP 发送原图，其余发送缩略图。|Only checked images are sent. WebP files are sent at full size, others as thumbnails.
提示词预览|Prompt preview
生成后可以继续编辑。采用只会更新当前节点。|Edit the result here before applying it to the canvas.
取消|Cancel
生成提示词|Generate prompt
采用提示词|Apply prompt
重新生成|Regenerate
配置模型|Set up model
请先配置兼容 Chat Completions 的提示词助手，再打开 FRAME。|Configure a Chat Completions model, then reopen FRAME.
正在生成，关闭面板将忽略结果。|Generating… Closing this panel discards the result.
可编辑后采用，原文可撤销。|Edit before applying. You can undo this change.
已写入提示词，可撤销|Prompt applied. You can undo this change.
请填写创作要求或选择参考图|Enter a brief or select a reference.
请将主体精简至 1500 字以内|Limit the subject to 1,500 characters.
我的画布|My canvases
名称|Name
确定|OK
重命名|Rename
删除画布|Delete canvas
＋ 新建画布|＋ New canvas
新建画布|New canvas
重命名画布|Rename canvas
确认删除|Confirm deletion
提示词助手|Prompt assistant
润色只发送文字。视频复刻的视觉辅助需要另行确认，届时发送预览中的采样图、所选人物图和本段文字。|Polishing sends text only. Video analysis asks before sending sampled frames, the selected portrait and segment text.
兼容 OpenAI 的接口地址|OpenAI-compatible endpoint
模型名称|Model
填写服务商提供的模型 ID|Enter your provider’s model ID
已加密保存，留空沿用|Encrypted. Leave blank to keep.
本地免密模型可留空|Optional for local models
支持 Chat Completions。更换地址后需重新填写密钥。|Supports Chat Completions. Enter the key again if you change the endpoint.
保存设置|Save settings
清除配置|Clear settings
提示词助手配置已保存|Model settings saved
配置已清除|Settings cleared
先写一句创作意图|Write a draft first.
正在整理这个镜头的文字…|Polishing your prompt…
润色预览|Review prompt
确认后才会替换原文，替换后可撤销。|Apply to replace the original. You can undo it.
保留原文|Keep original
Muse 账号|Muse accounts
主账号|Main account
每个账号使用独立的网页登录空间。请在 Muse 网页完成登录。|Each account uses its own browser profile. Sign in on Muse.
新增账号|Add account
清除当前登录态|Clear session
账号备注|Account label
确认清除|Clear
节点名称|Node name
保存名称|Save name
复制节点|Duplicate
选择参考素材|Choose references
画布素材|Canvas assets
选择图片、视频或音频，或从电脑导入。|Choose an image, video or audio file, or import from disk.
点击素材定位到对应节点。|Click an asset to locate it on the canvas.
从电脑导入|Import from disk
最近删除|Trash
收起历史资产  Esc|Close assets  Esc
收起历史资产|Close assets
搜索素材或画布|Search assets or canvases
筛选素材来源|Filter by source
全部来源|All sources
本地上传|Imported
Muse 生成|From Muse
画布提取|From canvas
素材类型|Media type
全部|All
拖到画布使用 · 点击缩略图预览|Drag onto canvas · Click to preview
调整历史资产宽度|Resize assets
左右拖动调整宽度 · 双击恢复默认|Drag to resize · Double-click to reset
复制文件|Copy file
删除|Delete
恢复|Restore
彻底删除|Delete permanently
返回历史资产|Back to assets
按删除日期排序 · 不会自动清空|Sorted by date · Kept until deleted
已复制提示词|Prompt copied
请先连入图片或视频素材|Connect an image or video first.
操作失败|Action failed
提示词反推|Prompt extraction
Muse 网页 · 当前账号|Muse Web · Current account
LLM API · 自有密钥|LLM API · Your key
确认后调用已配置的视觉模型，按该服务计费。|After confirmation your vision provider may charge for the request.
使用当前 Muse 账号，沿用网页栏的提交设置。不会调用 LLM API。|Uses your current Muse account and submission settings without calling the LLM API.
选择原片|Source clip
拖入原片或点击选择视频|Drop a clip or click to browse
还没有视频。可以直接将本地视频拖入左侧。|Drop a local video on the left to start.
导入视频|Import video
打开分析|View analysis
开始本地分析|Analyze locally
01　测量时长与切点|01  Detect cuts
02　逐帧读图|02  Inspect frames
03　交给所选模型反推|03  Extract prompts
04　核对并回填|04  Review and apply
支持 MP4、MOV、M4V、WebM。分析在本机完成，选定原片后可逐帧检查并编辑每段提示词。|MP4, MOV, M4V and WebM. Inspect frames locally and edit each segment’s prompt.
请拖入视频文件|Drop a video file.
正在分析原片，请稍候|Analyzing source clip…
视频复刻 · 本地分析|Local analysis
检测切镜与音轨，生成关键帧和逐帧变化曲线。可以关闭窗口，稍后从视频框查看。|Finding cuts, audio and keyframes. Return to the video node later to see results.
换片|Change clip
上一帧|Previous frame
下一帧|Next frame
−1 帧|−1 frame
+1 帧|+1 frame
播放|Play
暂停|Pause
开声|Unmute
静音|Mute
网格|Grid
▥ 画面变化|▥ Changes
┃ 切镜|┃ Cuts
• 强拍|• Beats
逐帧笔记|Frame notes
点击画面读取坐标|Click for coordinates
记录本帧手势、视线、光线或运镜，自动写入本段模板|Note gestures, gaze, lighting or camera moves.
设为参考帧|Set reference
提取当前帧|Extract frame
接触表|Contact sheet
音轨|Audio
人物与参考|Cast and references
人物模式|Cast mode
保留原人物|Keep cast
替换人物|Replace cast
人物图|Portrait
选择人物参考图|Select portrait
上传图片|Upload image
沿用原片服装|Keep wardrobe
保留原场景|Keep scene
保留动作与节奏|Keep motion and rhythm
保留运镜|Keep camera moves
开场图|Opening image
原片构图参考|Original composition
其他要求，如只替换画面左侧人物|Additional instructions
生成方案|Generation mode
方案 A　首帧驱动 · I2V|A · Image to video
方案 B　纯文字直出 · T2V|B · Text to video
分段|Segment
复刻模板|Template
微生理 · 近景|Close-up
强动词 · 动作|Action
调整主体、构图、动作与声音|Subject, composition, action and sound
动作时间轴|Motion timeline
本段提示词|Segment prompt
按模板重建|Rebuild
复刻提示词|Extract prompt
查看反推结果|Review result
查看交付检查|Review checklist
预览复刻指令和采样帧|Preview instructions and frames
将发送的复刻指令|Instructions to send
确认发送采样帧和本段提示词|Confirm sending frames and this prompt
复制|Copy
添加到画布|Add to canvas
选择参考图|Choose reference
测量原片|Source
坐标与首帧|First frame
提示词方案|Prompts
交付检查|Checklist
成片对照|Compare
原片|Original
镜头起点|Shot start
分段方案|Segments
音轨和强拍|Audio and beats
抽帧接触表 · 每秒两帧|Contact sheet · 2 fps
记入本帧|Save note
检查当前参考帧|Inspect reference
复制英文稿|Copy English
创建生图框|Create image node
已复制|Copied
干净首帧|Clean first frame
上传前再核对|Before upload
返回提示词方案|Back to prompts
选择画布成片|Select result
导入成片|Import result
只替换当前段落|Replace segment
手动修订|Edit
反推结果|Extracted prompt
采用当前方案|Apply option
收起|Collapse
恒定锚点|Continuity
位移与机位|Camera and movement
场景与光线|Scene and lighting
成像细节|Image details
段内切点|Cuts
无|None
强拍|Beats
变化峰值|Peak changes
亮度|Brightness
准备 Muse 采样帧|Prepare samples
确认调用我的 LLM API|Use my LLM API
提交反推至 Muse|Submit to Muse
准备 Muse 草稿|Prepare Muse draft
返回复刻|Back to analysis
取消本次反推|Cancel extraction
粘贴 Muse 回复|Paste Muse reply
采用 Muse 回复|Apply Muse reply
加入画布|Add to canvas
画布操作|Canvas guide
从画布到 Muse|From canvas to Muse
调整框的大小|Resize nodes
快捷操作|Shortcuts
项目保存在本机。登录信息由 WebView2 分账号管理。|Projects are local. WebView2 keeps sign-ins separate.
请先配置提示词助手|Configure the prompt assistant first.
请输入名称|Enter a name.
请填写模型名|Enter a model ID.
请填写 HTTPS 接口地址，本机服务可以用 HTTP|Use HTTPS, or HTTP for localhost.
没有收到提示词文本，请检查接口兼容性|No text received. Check endpoint compatibility.
素材仍在使用|Asset in use
知道了|OK
重试|Retry
重新生成|Regenerate`.split('\n').map(line=>line.split('|')));
for(const [key,value] of Object.entries(groupEnglish))labels.set(key,value);
for(const skill of skillCatalog){
  const en=skillEnglish[skill.id];
  if(!en)continue;
  for(const k of ['name','focus','summary'])labels.set(skill[k],en[k]);
  labels.set(skill.sample.subject,en.sample.subject);
  for(const [id,title] of skill.variants||[]){
    const v=en.variants?.find(item=>item[0]===id);
    if(v)labels.set(title,v[1]);
  }
}
for(const [zh,en] of [['图片','image'],['视频','video'],['音频','audio']]){
  labels.set('上传'+zh,'Upload '+en);
  labels.set('收取'+zh,'Collect '+en);
  labels.set('描述想生成的'+zh+'…','Describe your '+en+'…');
  labels.set('等待 Muse 返回'+zh,'Waiting for '+en);
  labels.set(zh+'提示词',en+' prompt');
}
const guide=[
 ['右键创建生成框','Right-click to create a node. Connect media, then type @ to mention a reference. Submit uploads attachments and tries to send once, which may use credits. Disable Auto-submit to review the draft. Use Collect if results do not appear automatically.'],
 ['选中框后','Drag an edge or corner. Shift locks the ratio. Double-click a handle to reset. Escape cancels and Ctrl+Z undoes.'],
 ['点击顶部或左侧','Open Assets to preview files and drag them onto the canvas. Deleted files can be restored from Trash. Assets in use are protected.'],
 ['点场记板','Choose a clip to detect shots and beats locally, inspect frames and edit prompts.'],
 ['滚轮缩放','Scroll to zoom, hold Space to pan, F to fit. Double-click to add a prompt or disconnect a link. Delete removes a node. Ctrl+Z / Ctrl+Y undo and redo.']
];
export const isEnglish=()=>document.documentElement.lang==='en';
export function searchTerms(s){
  const en=skillEnglish[s.id];
  return [s.name,s.id,s.group,s.summary,s.focus,en?.name,en?.summary,groupEnglish[s.group]].join(' ').toLowerCase();
}
function translate(t){
  const v=t.trim();
  if(labels.has(v))return t.replace(v,()=>labels.get(v));
  for(const [prefix,en] of guide)if(v.startsWith(prefix))return en;
  return t.replace(/^视觉专长 · /,'Skill · ').replace(/^提示词助手 · /,'Model · ')
    .replace(/^写入选中节点 · (.*)$/,(_,name)=>'Apply to · '+(labels.get(name)||name))
    .replace(/^(\d+) 份参考$/,'$1 linked').replace(/^(\d+) 秒$/,'$1 s')
    .replace(/^视频复刻 · /,'Video analysis · ').replace(/^删除「(.*)」和其中的节点？本地素材文件会保留。此操作无法撤销。$/,'Delete “$1” and its nodes? Files are kept. This cannot be undone.')
    .replace(/^这会移除「(.*)」在网页中的浏览数据。再次使用时需要重新登录。画布内容会保留。$/,'Clear browser data for “$1”? Sign in again next time. Your canvas is kept.');
}

// Translate visible labels only. Keep original text for instant switching and preserve form values.
const originals=new WeakMap();
const attrs=['title','placeholder','aria-label','label'];
function localize(node,key){
  const value=key?node.getAttribute(key):node.data;
  if(!value)return;
  const saved=originals.get(node)||new Map();
  const old=saved.get(key);
  const source=old?.shown===value?old.source:value;
  const shown=isEnglish()?translate(source):source;
  if(shown!==value){
    saved.set(key,{source,shown});originals.set(node,saved);
    if(key)node.setAttribute(key,shown);else node.data=shown;
  }
}
function walk(n){
  if(n.nodeType===3){
    if(n.parentElement&&!n.parentElement.closest('textarea,script,style,[data-project],[data-profile],#uiLang,[contenteditable]'))localize(n,'');
    return;
  }
  if(n.nodeType!==1||n.matches('svg,script,style,#uiLang'))return;
  if(n.tagName==='OPTION'&&!n.hasAttribute('value'))n.value=n.textContent;
  for(const key of attrs)if(n.hasAttribute(key))localize(n,key);
  if(n.tagName!=='TEXTAREA')for(const child of n.childNodes)walk(child);
}
export function installLanguage(){
  const toggle=document.getElementById('uiLang');
  function set(lang){
    document.documentElement.lang=lang;
    toggle.textContent=isEnglish()?'中文':'EN';
    toggle.title=isEnglish()?'切换到中文':'Switch to English';
    walk(document.body);
  }
  set(localStorage.getItem('muse.uiLanguage')==='en'?'en':'zh-CN');
  toggle.onclick=()=>{
    set(isEnglish()?'zh-CN':'en');
    localStorage.setItem('muse.uiLanguage',document.documentElement.lang);
  };
  new MutationObserver(records=>{
    if(!isEnglish())return;
    for(const m of records){
      if(m.type==='childList')m.addedNodes.forEach(walk);
      else if(m.type==='attributes')localize(m.target,m.attributeName);
      else walk(m.target);
    }
  }).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs});
}
