import test from 'node:test';
import {secondsOnly} from '../ui/references.js';
test('generation instructions use seconds, not frame counts, including legacy drafts',()=>{
  const draft=retimeDraft('生成 10 秒、16:9、720p、24fps 视频。第 0 帧参考原图。共 240 帧。',15,'9:16');
  const text=secondsOnly(draft);
  assert.match(text,/生成 15 秒、9:16、720p 视频/);
  assert.doesNotMatch(text,/fps|\d+\s*帧/i);
  assert.equal(secondsOnly('镜头在 2.5 秒转向，比例 16:9。'),'镜头在 2.5 秒转向，比例 16:9。');
});
test('actor and new opening image have separate attachment roles',()=>{
  const refs=aliases({},[{file:'actor.png',type:'image'},{file:'start.png',type:'image'}]);
  const text=composeRequest('向左走',refs,'video','',true,'actor.png','start.png');
  assert.match(text,/ref_1.png.*唯一人物/);assert.match(text,/ref_2.png.*新开场/);
  assert.throws(()=>composeRequest('走',refs.slice(1),'video','',true,'actor.png'),/人物参考图已断开/);
  assert.doesNotMatch(composeRequest('走',refs,'video','',true),/替换人物/);
});
import {shelfItems,projectUses} from '../ui/history.js';
test('trash survives project reload and restores in the original date order',()=>{
  const assets=[{at:5,file:'1',deletedAt:8},{at:3,file:'2'},{at:1,file:'3',deletedAt:9}];
  const saved=JSON.parse(JSON.stringify(assets));
  assert.deepEqual(shelfItems(saved,false).map(x=>x.file),['2']);
  assert.deepEqual(shelfItems(saved,true).map(x=>x.file),['3','1']);
  delete saved[0].deletedAt;
  assert.deepEqual(shelfItems(saved,false).map(x=>x.file),['1','2']);
  assert.deepEqual(saved.map(x=>x.file),['1','2','3']);
});
test('protect all project references including extracted files still needed by a report',()=>{
  const projects=[{nodes:[]},{nodes:[{file:'clip.mp4',report:{dir:'study'}}]}];
  for(const file of ['clip.mp4','study/still_1.png','study/audio.wav'])
    assert(projects.some(p=>projectUses(p,file)));
  assert(!projects.some(p=>projectUses(p,'study2/still_1.png')));
  assert(!projects.some(p=>projectUses(p,'another.mp4')));
});
import {resizeFrame,minimumSize,defaultSize} from '../ui/resize.js';

test('resizing keeps the opposite edge fixed at any zoom',()=>{
  const box={x:40,y:60,width:490,height:304,type:'video'};
  for(const scale of [.08,.5,1,2,3]){
    for(const dir of ['nw','n','ne','w','e','sw','s','se']){
      const next=resizeFrame(box,dir,-24*scale,-17*scale,scale);
      assert.equal(next.x,dir.includes('w')?16:40);
      assert.equal(next.y,dir.includes('n')?43:60);
      assert.equal(next.x+next.width,dir.includes('e')?506:530);
      assert.equal(next.y+next.height,dir.includes('s')?347:364);
    }
  }
});
test('minimum frame sizes respect the controls and Shift preserves aspect',()=>{
  for(const type of ['prompt','image','video','audio','pending']){
    for(const file of [undefined,'item']){
      const box={x:1,y:2,width:640,height:360,type,file};
      const small=resizeFrame(box,'nw',2000,2000,1);
      assert.deepEqual([small.width,small.height],minimumSize(box));
      assert.equal(small.x+small.width,641);assert.equal(small.y+small.height,362);
      const next=resizeFrame(box,'se',160,12,1,true);
      assert.equal(next.width,800);assert.equal(next.height,450);
      assert(defaultSize(box).every((n,i)=>n>=minimumSize(box)[i]));
    }
  }
});
import assert from 'node:assert/strict';
import {planSegments} from '../engine/reverse.mjs';
import {canvasNeighbors} from '../ui/graph.js';

test('prefers a natural cut and preserves the remaining shot',()=>{
  assert.deepEqual(planSegments(35,[{at:18}]),[{index:0,start:0,duration:18},{index:1,start:18,duration:17}]);
});
test('slices a continuous shot without dropping a short tail',()=>{
  for(const seconds of [0.7,9.999,10,10.001,10.05,17,20,20.02,30.02,104.87]){
    const segments=planSegments(seconds,[]);
    assert(segments.every(s=>s.duration>0 && s.duration<=30 && (seconds<4||s.duration>=4)));
    assert(Math.abs(segments.at(-1).start+segments.at(-1).duration-seconds)<.002);
  }
});
test('reference order follows the links and survives moving nodes',()=>{
  const nodes=['one','two','shot'].map(id=>({id,x:1}));
  const connections=['two','one'].map(fromNodeId=>({fromNodeId,toNodeId:'shot'}));
  const refs=()=>canvasNeighbors({nodes,connections},'shot','upstream','connection').map(n=>n.id);
  assert.deepEqual(refs(),['two','one']); nodes[0].x=9;assert.deepEqual(refs(),['two','one']);
});

import {snap,place,gap} from '../ui/placement.js';
test('snaps to a column and leaves room for the caption',()=>{
  const a={x:0,y:0,width:390,height:219},b={...a,x:4,y:320};
  assert.equal(snap(b,[a,b],1).length,2);
  assert.deepEqual([b.x,b.y],[0,a.height+gap]);
  const c={...a};place(c,[a,b]);assert.equal(c.y,b.y+b.height+gap);
});
test('matches centers on differently sized cards and respects zoom',()=>{
  const a={x:0,y:0,width:390,height:220},b={x:498,y:-15,width:416,height:256};
  snap(b,[a],1);assert.deepEqual([b.x,b.y],[494,-18]);
  b.y=-11;snap(b,[a],2);assert.equal(b.y,-11);
});


import {stableBeat} from '../engine/reverse.mjs';
test('keeps steady beats and excludes uneven or implausible peaks',()=>{
  const events=xs=>xs.map(at=>({at}));
  assert.equal(stableBeat(events([0,.5,1,1.5,2]),120,.5),true);
  assert.equal(stableBeat(events([0,.21,.42,.63,.84]),286,.21),false);
  assert.equal(stableBeat(events([0,.5,.8,1.6,2.1]),120,.5),false);
});

import {buildPrompt,intervals,audit,cleanFrame} from '../ui/method.js';
test('action timeline covers the full segment including a real cut',()=>{
  const s={duration:7.5,start:0},rows=intervals(s,[2.01,5.73]);
  assert.equal(rows[0][0],0);assert.equal(rows.at(-1)[1],7.5);
  assert.ok(rows.some(r=>r[0]===2.01));
  assert.ok(rows.every(([a,b],i)=>a<b&&(!i||rows[i-1][1]===a)));
});
test('text-only and reference drafts have different instructions and pass the final checks',()=>{
  const s={duration:10,start:0};
  for(const mode of ['image','text'])for(const tier of ['micro','motion']){
    const text=buildPrompt({s,part:0,total:1,ratio:'16:9',st:{mode,tier,fields:{},notes:{}},cuts:[],hits:[],beats:{},v:{hasAudio:false},data:Array.from({length:240},(_,i)=>[i/24,40,1])});
    assert.equal(text.includes('上传参考图'),mode==='image');
    assert.ok(audit(text,s).every(q=>q.ok));
    assert.ok(text.length>=(tier==='micro'?1200:500));
  }
  assert.ok(audit('绝美 4k 0.00–2.00 秒',s).some(q=>!q.ok));
  const words=cleanFrame('9:16').split(/\s+/).length;
  assert.ok(words>=80&&words<=120);
});



import {videoSeconds,retimeDraft} from '../ui/duration.js';
test('custom video duration supports both boundaries and no longer splits at 10s',()=>{
  for(const t of [4,7,10.01,12,17,23,29.5,30]){
    assert.equal(videoSeconds(t),t);
    assert.deepEqual(planSegments(t,[{at:6},{at:10}]),[{index:0,start:0,duration:t}]);
  }
  assert.deepEqual([3,31,'',undefined].map(videoSeconds),[4,30,10,10]);
});
test('short tails never force a segment under four seconds',()=>{
  for(const t of [30.001,31,33,59.8,60,60.001,90.033,101.1]){
    const parts=planSegments(t,[{at:1},{at:29.8},{at:30},{at:60},{at:90}]);
    assert.equal(parts.length,Math.ceil(t/30));
    assert.ok(parts.every(x=>x.duration>=4&&x.duration<=30));
    assert.ok(Math.abs(parts.reduce((sum,x)=>sum+x.duration,0)-t)<1e-6);
  }
});
test('short clips hold last frame and retimed drafts keep the target and timeline in sync',()=>{
  const s={duration:2.5,start:0};
  const draft=buildPrompt({s,part:0,total:1,ratio:'16:9',st:{mode:'image',tier:'motion',fields:{},notes:{}},cuts:[],hits:[],beats:{},v:{hasAudio:false},data:[]});
  assert.ok(draft.includes('生成 4 秒')&&draft.includes('2.50–4.00 秒'));
  assert.ok(audit(draft,s).every(q=>q.ok));
  const result=retimeDraft(draft,23,'9:16');
  assert.ok(result.includes('生成 23 秒、9:16')&&result.includes('–23.00 秒'));
  assert.ok(audit(result,{duration:23}).every(q=>q.ok));
  assert.equal(retimeDraft('第 5 秒灯塔亮起',23,'9:16'),'第 5 秒灯塔亮起');
});



import {aliases,composeRequest} from '../ui/references.js';
test('mixed references retain identity, deduplicate files and map to actual upload order',()=>{
  const n={},a={file:'a.png',type:'image'},b={file:'b.mp4',type:'video'},c={file:'c.jpg',type:'image'};
  assert.deepEqual(aliases(n,[a,b,c,b]).map(r=>r.alias),['图片1','视频1','图片2']);
  const refs=aliases(n,[b,c]);
  const text=composeRequest('@图片2 参考 @视频1 的动作',refs,'video','时长 17 秒');
  assert.match(text,/^请直接生成并返回一段可播放的视频文件/);
  assert.match(text,/@视频1 = 附件 1（ref_1.mp4）/);
  assert.match(text,/@图片2 = 附件 2（ref_2.jpg）/);
  assert.throws(()=>composeRequest('@图片1',refs,'video',''),/引用已断开/);
  assert(!composeRequest('山',[],'image','生成图片').includes('视频文件'));
});
