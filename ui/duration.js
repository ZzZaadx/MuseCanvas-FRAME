export const minVideo=4,maxVideo=30;
export function videoSeconds(raw){
  const value=Number(raw);
  return raw==null||raw===''||!Number.isFinite(value)?10:Math.min(maxVideo,Math.max(minVideo,Math.round(value*1000)/1000));
}
// Work in whole milliseconds so joins remain exact even for fractional cuts.
export function planSegments(duration,cuts=[]){
  const total=Math.round(duration*1000),min=minVideo*1000,max=maxVideo*1000;
  if(!Number.isSafeInteger(total)||total<1)throw Error('无效的原片时长');
  const count=Math.ceil(total/max),result=[];
  const candidates=cuts.map(c=>Math.round(c.at*1000)).filter(Number.isFinite).sort((a,b)=>a-b);
  let start=0;
  for(let index=0;index<count;index++){
    const left=count-index-1;
    const minEnd=Math.max(start+min,total-left*max),maxEnd=Math.min(start+max,total-left*min);
    const ideal=start+Math.round((total-start)/(left+1));
    let end=total;
    if(left){
      const choices=candidates.filter(t=>t>=minEnd&&t<=maxEnd);
      end=choices.length?choices.reduce((x,y)=>Math.abs(y-ideal)<Math.abs(x-ideal)?y:x):ideal;
    }
    result.push({index,start:start/1000,duration:(end-start)/1000});
    start=end;
  }
  return result;
}

export function retimeDraft(text,seconds,ratio){
  const header=/生成 ([\d.]+) 秒、[\d:]+、720p(?:、24fps)? 视频/;
  const match=text.match(header);if(!match)return text;
  const old=Number(match[1]),target=videoSeconds(seconds);
  let result=text.replace(header,'生成 '+target+' 秒、'+ratio+'、720p 视频');
  if(!old||old===target)return result;
  const scale=t=>(Number(t)*target/old).toFixed(2);
  return result.replace(/(\d+(?:\.\d+)?)(?=\s*[–—~至-]\s*\d+(?:\.\d+)?\s*秒|\s*秒(?!、[\d:]+、720p|一拍))/g,scale)
    .replace(/(在 |段内强拍 )([\d.]+(?:、[\d.]+)+)(?= 秒)/g,(_,prefix,group)=>{
      const times=group.split('、'),last=times.pop();
      return prefix+[...times.map(scale),last].join('、');
    });
}
