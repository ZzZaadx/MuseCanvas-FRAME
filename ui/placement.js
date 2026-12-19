export const gap=104;
export function place(n,nodes){
  for(let i=0;i<=nodes.length;i++){
    const hits=nodes.filter(b=>n!==b&&n.x<b.x+b.width+64&&n.x+n.width+64>b.x&&n.y<b.y+b.height+88&&n.y+n.height+88>b.y);
    if(!hits.length)break;
    n.y=Math.max(...hits.map(b=>b.y+b.height))+gap;
  }
  return n;
}
export function snap(n,nodes,scale){
  const guides=[];
  for(const [a,size,b,span] of [['x','width','y','height'],['y','height','x','width']]){
    let best=Math.min(22,9/scale),hit;
    const test=(pos,other,offset,spacing=false)=>{
      const dist=Math.abs(n[a]-pos);
      if(dist>=best)return;
      best=dist;hit={pos,other,offset,spacing};
    };
    for(const other of nodes){
      if(other===n)continue;
      for(const f of [0,.5,1])test(other[a]+(other[size]-n[size])*f,other,n[size]*f);
      if(n[b]<other[b]+other[span]+40&&n[b]+n[span]>other[b]-40){
        test(other[a]+other[size]+gap,other,0,true);
        test(other[a]-gap-n[size],other,n[size],true);
      }
    }
    if(hit){
      const {other,pos,offset,spacing}=hit;
      n[a]=pos;
      const lo=Math.min(n[b],other[b])-18,hi=Math.max(n[b]+n[span],other[b]+other[span])+18;
      const c=pos+offset;
      if(spacing){
        const t=pos>other[a]?other[a]+other[size]:other[a],m=n[b]+n[span]/2;
        guides.push(a==='x'?[t,m,c,m]:[m,t,m,c]);
      }else guides.push(a==='x'?[c,lo,c,hi]:[lo,c,hi,c]);
    }
  }
  return guides;
}
