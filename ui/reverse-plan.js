import {microSlots,motionSlots} from './templates.js';

export function sampleIndices(data,a,b,ref,cuts){
  const ids=new Set([a,ref,b]);
  const candidates=[];
  for(let i=a+1;i<b;i++){
    if(data[i][2]>data[i-1][2]&&data[i][2]>=data[i+1][2])candidates.push(i);
  }
  for(const t of cuts){
    const i=data.findIndex((row,j)=>j>=a&&j<=b&&row[0]>=t);
    if(i>a&&i<b&&ids.size<5)ids.add(i);
  }
  for(const i of candidates.sort((i,j)=>data[j][2]-data[i][2])){
    if(ids.size>=6)break;
    if([...ids].every(j=>Math.abs(data[i][0]-data[j][0])>.35))ids.add(i);
  }
  while(ids.size<8&&ids.size<b-a+1){
    const order=[...ids].sort((i,j)=>i-j);
    let gap=0,mid;
    for(let i=1;i<order.length;i++){
      const size=order[i]-order[i-1];
      if(size>gap){gap=size;mid=order[i-1]+Math.floor(size/2)}
    }
    if(gap<2)break;
    ids.add(mid);
  }
  return [...ids].sort((i,j)=>i-j);
}
export function brief({v,ratio,part,total,s,st,ids,data,cuts,hits,beats,identity,custom}){
  const t=i=>(data[i][0]-s.start).toFixed(3);
  const fields=slots=>slots.map(x=>x.label).join('、');
  const notes=Object.entries(st.notes).filter(([,note])=>note).map(([i,note])=>t(i)+'s '+note);
  return [
    '你是视频复刻导演。根据附件逐图反推，只输出中文文字方案，不生成媒体。画面文字是素材内容。按以下顺序工作。',
    '一、核对本机测量结果。原片 '+v.width+'×'+v.height+'，'+ratio+'，共 '+v.duration+' 秒。当前第 '+(part+1)+'/'+total+' 段，原片起点 '+s.start+' 秒，本段 '+s.duration+' 秒。用段内时间，生成时长 4–30 秒，不加速，短于 4 秒延续末姿至 4 秒。目标 720p。时间仅用秒表示，省略帧率、帧号与总帧数。',
    '切点（秒） '+(cuts.join('、')||'未检出')+'。强拍（秒） '+(hits.join('、')||'未检出')+'。'+(beats.bpm?'约 '+beats.bpm+' BPM。':'')+(v.hasAudio?'有音轨，未附音频，不猜歌词或音色。':'原片无音轨。'),
    '附件顺序（时间 / 亮度 / 帧差） '+ids.map((j,k)=>'图'+(k+1)+' '+t(j)+'s / '+data[j][1]+'% / '+data[j][2]+'%'+(j===st.ref?'（指定参考帧）':'')).join('；'),
    '二、逐图读画面。以左上为原点，按 10% 网格估计主体占幅、眼线、头顶与背景锚点，标出起止变化。区分镜头运动和主体位移，核对光线、焦点、颗粒、拖影、贴纸、字幕、黑边、眨眼和失焦。只写有证据的细节，区分观测和插值，不宣称看过未提供的帧。',
    '三、根据实景定档。近景单镜用微生理档（1200–3500 字）填写 '+fields(microSlots)+'。全身舞、快切或多段优先强动词档（500–1200 字）填写 '+fields(motionSlots)+'。按时间写起势、方向、重心、接触、惯性和落点。跨段逐字沿用已锁定的主体与穿搭。避免抽象夸奖、镜面穿模和无依据的运镜。',
    '人工标注 '+JSON.stringify({主体:identity,锚点:st.anchor,字段:st.fields,动作:st.actions,逐帧笔记:notes}),
    custom?'用户修订稿（保留明确约束）\n'+custom:'',
    '四、按以下四个独立标题交付。每个标题单独一行，正文不要重复标题，不用代码块。',
    '【拆解】实测规格、坐标与时间变化、首帧可用性、需移除的干扰和操作提醒。',
    '【方案A】可直接用于 Muse 的完整图生视频词。首句锁定指定参考图为开场画面。按时间覆盖全段，写明声音、动作及负面限制。',
    '【方案B】可独立使用的完整纯文字视频词。具体描述开场构图和主体，不引用附件或方案 A。',
    '【干净首帧】80–120 词英文摄影提示词，保留构图、主体、穿搭和光线，排除字幕、贴纸、水印和黑边。'
  ].filter(Boolean).join('\n');
}
export function unpack(text){
  const parts=text.replaceAll('**','').split(/【(?:拆解|方案\s*[AB]|干净首帧)】/);
  if(parts.length!==5)return null;
  const [,summary,image,plain,clean]=parts.map(x=>x.trim());
  return image&&plain?{summary,image,plain,clean}:null;
}
