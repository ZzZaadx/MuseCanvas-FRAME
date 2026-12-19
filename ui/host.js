const api=globalThis.chrome?.webview;
export const desktop=!!api;
const pending=new Map();
let serial=0;
api?.addEventListener('message',({data})=>{
  if(data.evt){window.dispatchEvent(new CustomEvent('studio-event',{detail:data}));return}
  const p=pending.get(data.id); if(!p)return;
  pending.delete(data.id);data.error?p.reject(Error(data.error)):p.resolve(data.result);
});
export async function call(op,args={}){
  if(!api){
    if(op==='load')return localStorage.getItem('studio');
    if(op==='save')return localStorage.setItem('studio',args.value);
    if(op==='settings')return {};
    throw Error('请从 MuseCanvas.exe 启动桌面版使用此功能');
  }
  return new Promise((resolve,reject)=>{
    const id=String(++serial);pending.set(id,{resolve,reject});
    api.postMessage({op,id,...args});
  });
}
export function layout(){
  const rect=document.querySelector('#view').getBoundingClientRect();
  api?.postMessage({op:'layout',vw:innerWidth,x:rect.x,y:rect.y,w:document.querySelector('dialog').open?0:rect.width,h:rect.height});
}
export const asset=f=>f==='sample'?'coast.png':'https://assets.musecanvas.local/'+f;
export async function importFile(file){
  const ext=file.name.split('.').at(-1).toLowerCase();
  if(!/^(png|jpg|jpeg|webp|gif|mp3|wav|m4a|ogg|flac|mp4|webm|mov|m4v)$/.test(ext)||!file.size)throw Error('请选择 PNG、JPG、WebP、GIF、MP4、MOV、WebM 或常用音频文件');
  const key=crypto.randomUUID(),size=384*1024;
  if(file.size>512*1024*1024)throw Error('超过 512 MB 的素材请用工具栏导入');
  let name;
  for(let i=0;i*size<file.size;i++){
    const bytes=await new Promise((resolve,reject)=>{
      const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=reject;
      r.readAsDataURL(file.slice(i*size,(i+1)*size));
    });
    name=await call('import',{key,index:i,ext,bytes,last:(i+1)*size>=file.size});
  }
  return {file:name,name:file.name,type:/^(mp4|webm|mov|m4v)$/.test(ext)?'video':/^(mp3|wav|m4a|ogg|flac)$/.test(ext)?'audio':'image'};
}
