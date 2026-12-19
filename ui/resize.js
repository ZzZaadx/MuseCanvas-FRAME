// Geometry is in canvas units. Keep the opposite edge fixed even at minimum size.
export function minimumSize(n){
  if(n.type==='prompt')return [328,184];
  if(n.type==='pending')return [248,158];
  if(!n.file)return [n.type==='video'?360:292,244];
  return n.type==='audio'?[268,144]:[188,112];
}
export function resizeFrame(start,dir,dx,dy,scale,lock=false){
  const [minW,minH]=minimumSize(start);
  const west=dir.includes('w'),north=dir.includes('n');
  const horizontal=west||dir.includes('e'),vertical=north||dir.includes('s');
  const dw=horizontal?(west?-dx:dx)/scale:0,dh=vertical?(north?-dy:dy)/scale:0;
  let width=start.width+dw,height=start.height+dh;
  if(lock&&horizontal&&vertical){
    const factor=Math.max(minW/start.width,minH/start.height,
      1+(Math.abs(dw/start.width)>Math.abs(dh/start.height)?dw/start.width:dh/start.height));
    width=start.width*factor;height=start.height*factor;
  }
  width=Math.max(minW,Math.round(width));height=Math.max(minH,Math.round(height));
  return {x:start.x+(west?start.width-width:0),y:start.y+(north?start.height-height:0),width,height};
}
export function defaultSize(n){
  if(n.type==='prompt')return [416,256];
  if(!n.file&&n.type!=='pending')return [490,304];
  return [390,n.type==='audio'?156:219];
}
export const handles=['nw','n','ne','e','se','s','sw','w'].map(dir=>
  '<span class="grip" data-size="'+dir+'" title="拖动调节大小 · Shift 拖角等比缩放 · 双击恢复默认"></span>').join(''); 
export function updateFrame(el,n){
  Object.assign(el.style,{left:n.x+'px',top:n.y+'px',width:n.width+'px',height:n.height+'px'});
  el.dataset.dimensions=n.width+' × '+n.height;
}
