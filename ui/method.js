import {videoSeconds,minVideo,maxVideo} from './duration.js';
function measured(data,start,end){
  const from=data.filter(q=>q[0]>=start-.0001&&q[0]<end-.0001);
  if(!from.length)return '';
  const peak=from.reduce((a,b)=>b[2]>a[2]?b:a);
  const low=from[0][1],high=from.at(-1)[1];
  const light=Math.abs(high-low)<=2?'整体明暗保持稳定':'整体亮度从约 '+low+'% 过渡到 '+high+'%';
  return light+(peak[2]>=.5?'，区间内画面变化峰值在第 '+fmt(peak[0]-start)+' 秒处（从区间起点算），按此处的运动强度衔接前后帧。':'，画面变化较小，保留停顿与微小位移。');
}
const portrait=[
  '【开场空间关系】以首个清晰画面建立取景范围，明确头顶留白、眼线高低、肩线斜度和身体朝向。以固定背景的竖线和地平线作为参照。主体靠近镜头时，面部占画比例、衣领遮挡和背景露出量应同步改变。镜头移动时前景和远景应出现符合距离的视差，避免整幅图等比例放大。',
  '【外观连续性】逐帧保持眉眼间距、鼻梁转折、唇形与下颌轮廓的关系。转动头部时，靠近镜头一侧的面部自然展开，远侧随透视压缩。看不到的轮廓应被遮挡，重新露出时回到原有位置。服装领口、缝线与饰品的连接点始终贴合身体，固定细节随动作移动，不能漂在屏幕坐标上。',
  '【光线与材质】依据原有主光位置保持鼻翼、眼窝与下颌投影方向。头部转向时，高光沿皮肤曲面平稳迁移。暗处保留细微颗粒与肤质起伏，亮处保留层次，避免每次眨眼都触发曝光变化。发丝的亮边与背景分开，衣料折痕随肩颈和手部受力改变，松开后逐渐恢复。',
  '【视线与呼吸】按已标记的时间点执行动作。视线改变时先落到新的注视点，眼睑自然跟随，再由头颈带动肩部。保持双眼朝向同一目标，眼内反光跟随光源。表情从局部肌肉逐渐展开，嘴角、眼周和眉峰的变化有轻微先后。没有转折的时段保留自然呼吸，不额外增加说话、点头或手势。',
  '【接触与惯性】如有手部触碰面颊，先靠近再接触，接触面出现轻微受压变化。手指弯曲与手腕角度保持连贯，离开后皮肤自然回弹。转头和停顿时，发梢和衣摆沿原方向继续移动一小段再停稳。遮挡前后保持同一只手的方向和指节关系，不在遮挡中替换动作。',
  '【拍摄节奏】每个时间段从上一段末姿态起步，区分发力、减速和静止余势。焦点跟随主体的实际距离平滑过渡，背景虚化程度与景深变化相符。快速动作只在运动方向出现轻度模糊，静止区域保持清晰。末帧保留最后的注视点、肩颈姿态与背景关系，为下一镜留出连续的落点。'
];
const movement=[
  '【空间与重心】以支撑脚或固定物体为位置基准。跨步先离地，再沿行进方向落脚，重心跟随转移。转身时肩胯有先后，发梢和衣摆稍晚回落，动作结束时不要瞬间冻结。主体在画面内移动时保持肢体比例和空间透视稳定。',
  '【动作衔接】硬切前后保持朝向、支撑点和视线能够对应。全身动作给头顶、指尖和脚底留出余量，服装纹理随转动改变。移除容易干扰主体的小件道具和复杂反射，保持轮廓清楚。'
];


const fmt=n=>Number(n.toFixed(3)).toFixed(2);
export function intervals(s,points=[]){
  const d=s.duration,marks=[0,...points.map(Number).filter(t=>t>0&&t<d),d].sort((x,y)=>x-y);
  const edges=[...new Set(marks.map(n=>+n.toFixed(2)))];
  while(edges.length<5){
    let j=1;
    for(let i=2;i<edges.length;i++)if(edges[i]-edges[i-1]>edges[j]-edges[j-1])j=i;
    const middle=+((edges[j-1]+edges[j])/2).toFixed(2);
    if(!(middle>edges[j-1]&&middle<edges[j]))break;
    edges.splice(j,0,middle);
  }
  return edges.slice(1).map((end,i)=>[edges[i],end]);
}
export function buildPrompt({s,part,total,ratio,st,cuts,hits,beats,data,v,identity}){
  const f=st.fields,micro=st.tier==='micro',image=st.mode!=='text';
  const phases=intervals(s,cuts);
  const timeNotes=Object.keys(st.notes).map(Number).filter(j=>st.notes[j]&&data[j]).sort((x,y)=>x-y);
  const defaults=micro?['先稳住视线与起始姿态，保留呼吸起伏与短暂停顿。','视线先移动，眼睑随后响应，头部和肩颈顺势跟随。','表情逐渐变化，眨眼自然错开。发丝和衣料的惯性稍晚于转身。','保留视线余势，减小动作幅度，呼吸连续，末帧自然停稳。']:['明确支撑点和初始朝向，交代重心、手部与道具的起始位置。','按动作方向转移重心，脚步落稳后上身跟进，视线先于转身。','主要动作到位时明确停顿，发丝和衣摆继续随惯性回落。','重心落稳，保持头脚完整入画，留出动作收尾和下一段衔接。'];
  const rows=phases.map(([start,end],i)=>{
    const observations=timeNotes.filter(j=>data[j][0]-s.start>=start-.001&&data[j][0]-s.start<end-.001).map(j=>fmt(Math.max(0,data[j][0]-s.start))+' 秒 '+st.notes[j]);
    const fallback=defaults[Math.min(3,Math.floor(i*4/phases.length))];
    return fmt(start)+'–'+fmt(end)+' 秒　'+[st.actions?.[i]||(!observations.length?fallback:''),...observations,measured(data,s.start+start,s.start+end)].filter(Boolean).join('。');
  });
  if(s.duration<minVideo)rows.push(fmt(s.duration)+'–4.00 秒　保持末帧构图、姿态和光线至结束。');
  const lines=[
    image?'严格以上传参考图作为开场画面，锁定主体外观、构图、曝光和背景层级。':'根据以下文字独立构建画面，保持同一原创主体、场景与服装连续。',
    '第 '+(part+1)+'/'+total+' 段，生成 '+videoSeconds(s.duration)+' 秒、'+ratio+'、720p 视频。左右方位均以观众视角为准，实际速度 1 倍。',
    part?'延续上段末帧姿态、机位与光线，时间从本段 0 秒重新计算。':'',
    '【主体与恒定锚点】'+(identity||f.subject||(image?'以首帧主体的轮廓、服饰、材质为准，锁定外观。':'保持主体轮廓、服饰色彩和材质一致。'))+(st.anchor?' 固定细节为'+st.anchor+'。':f.anchor?' 固定细节为'+f.anchor+'。':''),
    '【构图与机位】'+(f.device||f.shotType||'区分主体位移与相机运动，保持透视连续。')+(f.headTop?' 头顶位于画高 '+f.headTop+'。':'')+(f.eyeLine?' 眼线在画高 '+f.eyeLine+'。':'')+(f.travel||'')+(cuts.length?' 在 '+cuts.join('、')+' 秒硬切，切点间不加转场。':'一镜到底，避免突然推拉和数字变焦。'),
    '【光线与成像】'+(f.light||'保持光源方向、明暗层级和白平衡一致，高光自然过渡，暗部保留纹理。')+(f.flaws||'快速移动保留轻微动态拖影，避免过度锐化。'),
    ...(micro?portrait:movement),
    (micro?'【逐秒微动作】':'【分段节拍与动作】')+(micro?f.motion||'':f.action||''),...rows,
    '【声音与连续性】'+(f.sound||(v.hasAudio?'保留环境底噪和动作拟音，不额外添加对白。':'全段静音，无配乐、无对白。'))+(beats.bpm?'约 '+beats.bpm+' BPM，每拍 '+beats.beatInterval+' 秒。':'')+(hits.length?'段内强拍 '+hits.join('、')+' 秒。':''),
    '【负面限制】避免主体变形、锚点消失、多指、肢体穿模、磨皮、慢动作、文字、字幕、水印、标识及边框。'+(micro?'避免机械眨眼、蜡质皮肤和面部比例漂移。':'避免头脚裁切、脚底打滑、镜面分身、手提小物瞬移与衣物扭曲。')
  ];
  return lines.filter(Boolean).join('\n');
}
export function audit(text,s){
  const spans=[...text.matchAll(/(\d+(?:\.\d+)?)\s*[–—~至-]\s*(\d+(?:\.\d+)?)\s*秒/g)].map(m=>[+m[1],+m[2]]);
  const vague=text.match(/高级感|绝美|电影级画质|氛围感拉满|动作流畅|超写实8K/g);
  const checks=[
    [s.duration>0&&s.duration<=maxVideo&&Number(text.match(/生成 ([\d.]+) 秒/)?.[1]||videoSeconds(s.duration))===videoSeconds(s.duration),'目标时长 4–30 秒且与分段一致'],
    [spans.length&&spans[0][0]===0&&Math.abs(spans.at(-1)[1]-videoSeconds(s.duration))<.011&&spans.every(([a,b],i)=>b>a&&(!i||spans[i-1][1]===a)),'时间轴连续覆盖全段'],
    [/观众视角|观看者视角/.test(text),'统一观众视角'],
    [/声音|音轨|静音|无声/.test(text),'声音层'],
    [/负面|否定|禁止/.test(text),'负面限制'],
    [!vague,vague?'替换空泛词 '+[...new Set(vague)].join('、'):'用词具体'],
    [!/4k|60\s*fps/i.test(text),'按 720p 评估']
  ];
  return checks.map(([ok,label])=>({ok:!!ok,label}));
}
export function cleanFrame(ratio,description){
  return 'Create a clean, photorealistic opening frame in a '+ratio+' composition. '+(description||'Match the visible subject, wardrobe, pose and spatial arrangement of the supplied visual reference.')+' Preserve the camera height, viewing angle, subject scale and distance between foreground and background. Keep the principal features in sharp focus, with a natural expression and clear, open eyes for a portrait. Use consistent directional light, gentle shadow falloff, accurate textures and subtle sensor grain. Keep the edges of the frame clean. Exclude captions, logos, stickers, watermarks, borders and extra reflections. Avoid artificial skin smoothing or exaggerated sharpening.';
}
