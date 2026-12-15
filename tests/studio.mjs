import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import test from 'node:test'
const obj={},env={Blob,TextEncoder,structuredClone,document:{createElement(){return {}}},crypto,init(){},window:{addEventListener(){}},location:{search:''},$:id=>obj[id]??={},media:[{name:'a.mp4',video:true,el:{duration:12}}],clip:m=>({m}),p:{clips:[{m:0,n:36,offset:12},{m:0,n:24,offset:48}]},begin:i=>i*36,cv:{width:1280,height:720}}
vm.createContext(env)
for(let name of ['motion','analysis','production','suite','production-hub','matte','team','providers','templates','director','story','montage','finish','encoder'])vm.runInContext(readFileSync('web/'+name+'.js','utf8'),env)
test('recipe validation and unsupported field',()=>{assert.throws(()=>env.validate('{"bad":"a"}'));assert.equal(env.validate('{"Push":1}').Push,1)})
test('local command parsing',()=>assert.equal(env.interpret('warm film 2 sec').seconds,2))
test('Bezier midpoint',()=>assert.ok(Math.abs(env.curve(.5,[.2,0,.8,1])-.5)<.001))
test('reference cut at second 2',()=>assert.equal(env.profile([{lum:[0],time:0},{lum:[180],time:2}]).style.seconds,2))
test('auto-editor import export roundtrip and gap rejection',()=>{let r=env.autoEditorTimeline();assert.equal(env.importCuts(r)[1].offset,48);r.v[0][1].start=38;assert.throws(()=>env.importCuts(r))})
test('all file paths accounted for',()=>assert.equal(JSON.parse(readFileSync('web/catalog.json')).reduce((a,x)=>a+x.copies,0),821))
test('one minute conserves 1440 frames with mixed assets',()=>{env.media.push({name:'still'});const cuts=env.fitMinute([{m:0,offset:24},{m:1},{m:1}]);assert.equal(cuts[0].n,264);assert.equal(cuts.reduce((s,x)=>s+x.n,0),1440)})
test('reject missing footage rather than padding',()=>assert.throws(()=>env.fitMinute([{m:0,offset:0}])))
test('soundtrack transients align edits across loops without timeline drift',()=>{
 const data=new Float32Array(1000)
 data.fill(.6,100,140)
 const peaks=env.accents(data,1000)
 assert.equal(peaks.length,1)
 const clips=[24,24,24].map(n=>({m:0,n,offset:0}))
 assert.equal(env.alignCuts(clips,peaks,1),2)
 assert.deepEqual(clips.map(c=>c.n),[26,24,22])
})
test('music sync respects source trim and silence',()=>{
 const clips=[{m:0,n:24,offset:264},{m:0,n:24,offset:0}]
 assert.equal(env.alignCuts(clips,[.1],1),0)
 assert.equal(env.accents(new Float32Array(500),1000).length,0)
})
test('shot order survives median estimation and repeats on longer edits',()=>{
 const frames=[0,1,4,6].map((time,i)=>({time,lum:[i%2*180],light:100+i*10,contrast:50,sat:45,warm:10}))
 const stats=env.profile(frames)
 assert.equal(stats.style.seconds,2)
 const clips=env.sequencePlan(stats.steps,Array.from({length:4},()=>({m:0,offset:0})))
 assert.deepEqual(Array.from(clips,c=>c.n),[24,72,48,24])
 assert.ok(clips[0].Exposure<clips[1].Exposure)
})
test('untrusted steps rejected atomically',()=>{
 const before=JSON.stringify(env.p)
 assert.throws(()=>env.sequencePlan([{seconds:2},{command:'run'}]))
 assert.equal(JSON.stringify(env.p),before)
})
test('portable model prompt omits filenames and captions',()=>{
 const prompt=env.portableBrief('fast',[{m:0,n:48,title:'private'}])
 assert.ok(!prompt.includes('private')&&!prompt.includes('a.mp4'))
 assert.match(prompt,/"seconds":2/)
})
test('automatic routing, budget and explicit dual calls',()=>{
 const a={rate:2},b={rate:.1}
 assert.equal(env.pickRoute('auto','fast',2,a,b)[0],a)
 assert.equal(env.pickRoute('auto','story',2,a,b)[0],b)
 assert.equal(env.pickRoute('budget','',2,a,b)[0],b)
 assert.throws(()=>env.pickRoute('budget','',2,a,{}))
 for(const mode of ['team','compare'])assert.equal(env.pickRoute(mode,'',2,a,b).length,2)
})
test('team preserves timing, grade wins and inputs unchanged',()=>{
 const a=[{seconds:2,look:'Amber',Push:6}]
 const merged=env.combineRoles(a,[{seconds:5,look:'Noir',Push:12}])
 assert.equal(merged[0].seconds,2)
 assert.equal(merged[0].look,'Noir')
 assert.equal(merged[0].Push,6)
 assert.equal(a[0].look,'Amber')
})
test('local compare produces two reviewable timelines',()=>{
 const shots=[{seconds:4},{seconds:2}]
 const run=style=>env.sequencePlan(env.ruleDraft('warm reel',shots,style))
 assert.notEqual(run('soft')[0].n,run('pulse')[0].n)
})
test('scene split conserves frames and isolates sharp change',()=>{
 const parts=env.shotRanges([0,0,200,200].map((v,i)=>({time:i,lum:[v]})),96)
 assert.deepEqual(Array.from(parts,p=>p.n),[36,60])
})
test('stereo pause trim retains right channel and handles silence',()=>{
 const a=new Float32Array(4800),b=a.slice()
 b.fill(.9,600,1200);b.fill(.9,3000,3400)
 assert.equal(env.speechRanges([a,b],2400,48,.1).length,2)
 assert.equal(env.speechRanges([a],2400,48,.1).length,0)
})
test('director ranks with source bounds and preserves original',()=>{
 const source=[{offset:4,n:48},{offset:9,n:96}]
 const result=env.rankedCut(source,[{score:2,frame:4},{score:3,frame:105}],2,true)
 assert.equal(result[0].n+result[0].offset,105)
 assert.equal(source[1].n,96)
})
test('quality inspector identifies range and title issues',()=>{
 assert.equal(env.auditFilm({clips:[{m:0,n:12,title:'short',offset:280}]},env.media).length,2)
})
test('key leaves foreground opaque',()=>{
 const pixels=[0,255,0,255,255,0,0,255]
 env.removeGreen(pixels,50)
 assert.equal(pixels[3],0);assert.equal(pixels[7],255)
})
test('speed ramp integrates and highlight path is monotonic',()=>{
 assert.equal(env.rampPosition(48,48,1,2).position,72)
 const frames=[1,40].map(x=>({lum:Array.from({length:1296},(_,i)=>i===x?240:0)}))
 const keys=env.followBright(frames,36,{})
 assert.ok(keys[1].X>keys[0].X);assert.equal(keys[1].frame,35)
})
test('timed filler removal respects source offset',()=>{
 const parts=env.trimWords({offset:24,n:72},[{word:'Um,',start:2,end:2.5}],['um'])
 assert.deepEqual(Array.from(parts,x=>[x.offset,x.n]),[[24,24],[60,36]])
})
test('review import rejects invalid playheads and strips extra fields',()=>{
 assert.throws(()=>env.validateNotes([{frame:10,body:'a'}],10))
 assert.equal(env.validateNotes([{frame:0,body:'a',other:1}],10)[0].other,undefined)
})
test('profile learns typical pacing without reference-only rows',()=>{
 const step=env.preferenceRecipe([{font:'Arial',steps:[{seconds:3,look:'Noir'},{seconds:1,look:'Noir'},{seconds:2,look:'Amber'}]},{steps:[{seconds:9}]}])
 assert.equal(step.seconds,2);assert.equal(step.look,'Noir')
})
test('repair keeps originals and locks',()=>{
 const project={clips:[{m:0,offset:280,n:30}],layers:[{start:0,end:9,keys:[{frame:0},{frame:8}]},{lock:true,end:40}]}
 const result=env.repairFilm(project,env.media)
 assert.equal(result.clips[0].n,8);assert.equal(result.layers[0].keys.length,1);assert.equal(result.layers[1].end,40);assert.equal(project.clips[0].n,30)
})
test('detect small translation between matched sampled frames',()=>{
 const a=Array.from({length:1296},(_,i)=>i*i%251)
 assert.equal(env.estimateMotion(a,[0,...a.slice(0,-1)]).dx,1)
})
test('AE and vision title import bounds transforms and rejects invalid values',()=>{
 const key={X:150,Y:0,Size:100,Opacity:150,Rotation:10}
 const layer=env.textBridge({keys:[key,key],text:'Title',font:'Georgia'},72)
 assert.equal(layer.keys[1].frame,71)
 assert.equal(layer.keys[0].X,100)
 assert.throws(()=>env.textBridge({keys:[{...key,Size:null}]},72))
})
test('team merges different fields and flags competing titles',()=>{
 const base=[{source:'a',title:'A',look:'Amber',n:48}]
 const mine=[{...base[0],title:'B',look:'Noir'}],other=[{...base[0],title:'C',n:72}]
 const result=env.mergeTimeline(base,mine,other)
 assert.equal(result.conflicts.length,1)
 assert.equal(result.conflicts[0].key,'title')
 assert.equal(result.rows[0].look,'Noir');assert.equal(result.rows[0].n,72)
 assert.equal(mine[0].n,48)
 assert.equal(env.mergeTimeline(base,mine,mine).conflicts.length,0)
 assert.throws(()=>env.mergeTimeline(base,mine,[{source:'b'}]))
 assert.throws(()=>env.mergeTimeline(base,mine,[]))
})
test('merged trim preserves local media and checks length and locks',()=>{
 const vault=[{video:true,el:{duration:2}}],clips=[{m:0,n:48}]
 const merge=(offset,layers=[])=>env.materializeCut([{source:'x',offset,n:24}],clips,vault,layers)
 assert.equal(merge(24)[0].m,0)
 assert.equal(merge(24)[0].source,undefined)
 assert.throws(()=>merge(25))
 assert.throws(()=>merge(1,[{end:30,lock:true}]))
})

test('matte vertices interpolate and hold endpoints',()=>{
 const keys=[{frame:1,points:[[0,0],[1,0],[1,1]]},{frame:5,points:[[1,1],[1,0],[1,1]]}]
 assert.equal(env.matteAt(keys,3)[0][0],.5)
 assert.equal(env.matteAt(keys,0)[0][0],0)
 assert.equal(env.matteAt(keys,6)[0][0],1)
})
test('patch tracker follows moving textured point and holds flat field',()=>{
 const make=x=>({lum:Array.from({length:1296},(_,i)=>i===x+48*10?255:0)})
 const path=env.patchPath([make(12),make(14),make(15)],12,10)
 assert.equal(path[2][0],15)
 assert.equal(env.patchPath([make(40),make(40)],12,10)[1][0],12)
})
test('bridge relinks unique video assets and rejects short or ambiguous sources',()=>{
 const row={start:0,end:24,sourceIn:12,kind:'video',text:'cut.mov',keys:[{X:50,Y:50,Size:100,Opacity:100,Rotation:0}]}
 const asset={name:'cut.mov',video:true,el:{duration:2}}
 const vault=[...Array(6).fill({}),asset]
 assert.equal(env.linkedLayer(row,vault).m,6)
 assert.throws(()=>env.linkedLayer({...row,end:48},vault))
 assert.throws(()=>env.linkedLayer(row,[...vault,asset]))
})
test('HyperFrames preserves trim, cut positions and escapes title',()=>{
 const before=env.p
 try{
  env.p={clips:[{m:0,n:36,offset:12,title:'</div><script>bad()'},{m:0,n:24}]}
  const html=env.framesHTML(['assets/shot-0.mp4'])
  for(const s of ['data-start="1.5"','data-duration="2.5"','data-playback-start="0.5"','&lt;script&gt;'])assert.ok(html.includes(s))
  assert.ok(!html.includes('<script>bad'))
 }finally{env.p=before}
})
test('highlight reel respects bounds and cannot invent footage',()=>{
 const samples=Array.from({length:100},(_,i)=>({time:i/3,score:i%9}))
 for(const n of [24,25,359,799,800]){
  const rows=env.selectHighlights(samples,800,n,48)
  let prev=0,t=0
  for(const r of rows){assert.ok(r.offset>=prev);prev=r.offset+r.n;assert.equal(r.start,t);t+=r.n}
  assert.equal(t,n);assert.ok(prev<=800)
 }
 assert.throws(()=>env.selectHighlights(samples,800,801,48))
})
test('captions respect trims, repeats and intervening sources',()=>{
 const rows=env.mapCaptions([{start:1,end:3,text:' hello '}],[{m:0,n:36,offset:12},{m:1,n:24},{m:0,n:36,offset:48}],0)
 assert.deepEqual(structuredClone(rows),[{start:12,end:36,text:'hello'},{start:60,end:84,text:'hello'}])
})
test('SRT handles Hindi, CRLF and invalid times',()=>{
 const cue=env.parseSourceSrt('1\r\n00:00:01,500 --> 00:00:02,000\r\nनमस्ते')[0]
 assert.equal(cue.start,1.5);assert.equal(cue.text,'नमस्ते')
 assert.throws(()=>env.parseSourceSrt('00:00:02,000 --> 00:00:01,500\nHi'))
})
test('quiet edits keep duration and source order and avoid loud boundaries',()=>{
 const pcm=new Float32Array(160000).fill(.8)
 for(const f of [18,42,66,90])pcm.fill(0,Math.round(f*16000/24)-810,Math.round(f*16000/24)+810)
 const result=env.protectDialogue([{start:0,offset:24,n:24},{start:24,offset:72,n:24}],240,pcm)
 assert.deepEqual(Array.from(result,x=>x.offset),[18,66])
 assert.equal(result.reduce((t,r)=>t+r.n,0),48)
})
test('cue guard refuses impossible cuts and allows uninterrupted speech',()=>{
 const cues=[{start:0,end:4}]
 assert.throws(()=>env.protectDialogue([{start:0,offset:24,n:24}],120,null,cues))
 const out=env.protectDialogue([{start:0,offset:0,n:48},{start:48,offset:48,n:48}],120,null,cues)
 assert.equal(out.length,1);assert.equal(out[0].n,96)
})
test('director preserves source ranges through reference and planner styling',()=>{
 const clips=[{m:0,n:72,offset:48},{m:1,n:108,offset:64}]
 const out=env.finishReel(clips,[{seconds:1,Exposure:120},{Push:8}],{steps:[{seconds:2,Exposure:90}]},'Film')
 assert.equal(out[0].Exposure,90);assert.equal(out[1].Push,8)
 assert.equal(out[1].fx,'Film')
 assert.equal(out[0].n+out[1].n,180);assert.equal(out[1].offset,64)
 assert.throws(()=>env.finishReel(clips,[{offset:5},{Push:5}]))
 assert.throws(()=>env.finishReel(clips,[]))
})
test('director places silent cutaways within alternate shots and asset lengths',()=>{
 const rows=env.cutawayLayers(Array.from({length:4},()=>({n:96})),[{m:9,duration:1},{m:12,duration:8}])
 assert.equal(rows.length,2)
 assert.ok(rows[0].start>=96&&rows[0].end<=192&&rows[0].end-rows[0].start===24)
 assert.ok(rows[1].start>=288&&rows[1].end<=384&&rows[1].cover)
 assert.equal(rows[1].keys.at(-1).Opacity,0)
})
test('director chooses a local route when vision is unavailable or over capacity',()=>{
 assert.equal(env.reelRoute('smart',12,true),'frames')
 assert.equal(env.reelRoute('smart',13,true),'local')
 assert.equal(env.reelRoute('smart',3,false),'local')
 assert.throws(()=>env.reelRoute('frames',13,true))
})
test('local Director reviews a combined draft before committing template, grade, captions and B-roll',async()=>{
 const controls={}
 class Option{constructor(name,value){this.value=value}}
 const get=id=>controls[id]??={files:[],options:[],value:'',isConnected:true,add(o){this.options.push(o)},replaceChildren(){}}
 const app={init(){},location:{search:""},structuredClone,crypto,Option,document:{createElement(){return {}}},$:get,performance,window:{addEventListener(){}},p:{clips:[{m:0,n:24}]},media:[0,1].map(i=>({video:true,file:{},name:String(i),el:{duration:12}})),clip:m=>({m}),selected:()=>({m:0}),checkpoint(){},refresh(){},popup(){},t:0}
 vm.createContext(app)
 for(const file of ['motion','analysis','production','production-hub','templates','director'])vm.runInContext(readFileSync('web/'+file+'.js','utf8'),app)
 get('box').open=true;get('box').querySelectorAll=()=>[];get('box').close=()=>{}
 app.account=async()=>({});app.videoSamples=async()=>Array.from({length:36},(_,i)=>({time:i/3,score:i}))
 get('autoHighlights').onclick()
 Object.assign(get('reelRoll'),{selectedOptions:[{value:1}]})
 for(const [id,value] of Object.entries({sourceHighlight:0,cutLength:6,cutPace:48,reelBrief:'warm',reelModel:'local',reelFx:'Dust'}))get(id).value=value
 get('cueGuard').files=[{text:async()=> '00:00:02,500 --> 00:00:03,000\nHello'}]
 get('reelSubs').checked=true
 get('reelAE').files=[{text:async()=>JSON.stringify({format:'atelier-ae-1',layers:[{start:2,end:22,text:'Title',keys:[{X:50,Y:40,Opacity:100,Rotation:0,Size:100}]}]})}]
 await get('scanSource').onclick()
 assert.equal(get('acceptHighlights').disabled,false,get('report').textContent)
 assert.equal(app.p.clips.length,1)
 get('acceptHighlights').onclick()
 assert.equal(app.p.clips.reduce((n,c)=>n+c.n,0),144)
 assert.equal(app.p.clips[0].look,'Amber')
 assert.ok(app.p.layers.some(l=>l.start===2&&l.end===22&&l.text==='Title'))
 assert.ok(app.p.layers.some(l=>l.cover))
 assert.ok(app.p.layers.some(l=>l.text==='Hello'))
})
test('Blender manifest keeps timing and excludes muted audio',()=>{
 const track=[{start:0,dur:24},{start:24,dur:72}]
 const result=env.blenderManifest({v:[track],a:[track]},[{Volume:0},{Volume:55}])
 assert.equal(result.a[0].length,1);assert.equal(result.a[0][0].volume,.55)
 assert.equal(result.v[0][1].start,24);assert.equal(track[1].volume,undefined)
})
test('transcript story keeps complete dialogue and prioritizes a Hindi brief',()=>{
 const units=env.storyUnits([{start:0,end:1,text:'First'},{start:2,end:3,text:'कीमत'},{start:2.8,end:4,text:'कितनी है?'},{start:5,end:6,text:'Last'}],144)
 assert.equal(units.length,3)
 const picks=env.localStory(units,'कीमत',48)
 const draft=env.storyDraft(units,picks,48,0)
 assert.equal(draft[0].offset,48);assert.equal(draft[0].n,48)
 assert.throws(()=>env.storyDraft(units,picks,32,0))
 assert.throws(()=>env.storyDraft(units,[{index:1},{index:0}],120,0))
})
test('speech music fades respect mute and global music level',()=>{
 const project={gain:80,duck:true,layers:[{speech:true,start:24,end:48}]}
 assert.equal(env.musicLevel(project,24),.2);assert.equal(env.musicLevel(project,58),.8)
 assert.ok(env.musicLevel(project,54)>.2&&env.musicLevel(project,54)<.8)
 project.layers[0].mute=true
 assert.equal(env.musicLevel(project,30),.8)
})
test('cinematic cues are bounded and softer on speech',()=>{
 const clip={n:6,transition:'Slide'}
 const loud=env.cinemaCue(clip,48000),quiet=env.cinemaCue({...clip,speech:true},48000)
 assert.equal(loud.length,12000)
 assert.ok(Math.max(...quiet)<Math.max(...loud))
 assert.ok(loud.every(v=>Math.abs(v)<.2))
})
test('team idle sync applies remote edits and pauses on conflicts',async()=>{
 const app={...env,document:{hidden:false},window:{},$:()=>({open:false}),playing:false,rec:null,index:0,notice(){},checkpoint(){},refresh(){},p:{clips:[{m:0,n:24,offset:0,title:'a'}]},layers:()=>[]}
 vm.createContext(app)
 vm.runInContext(readFileSync('web/team.js','utf8'),app)
 const row={source:'a',title:'a',offset:0,n:24}
 app.current={auto:true,project:app.p,rev:1,rows:[row]}
 vm.runInContext('sessionCut=current',app)
 app.sceneSnapshot=async()=>[{...row,title:app.p.clips[0].title}]
 let remote='b'
 app.postJSON=async()=>({rows:[{...row,title:remote}],rev:2})
 await app.syncIdleCut(app.current)
 assert.equal(app.p.clips[0].title,'b')
 app.p.clips[0].title='mine';remote='theirs'
 await app.syncIdleCut(app.current)
 assert.equal(app.current.auto,false);assert.equal(app.p.clips[0].title,'mine')
})
test('Lottie timeline conversion preserves timed text and reports skipped layers',()=>{
 const layer={ty:5,ip:10,op:40,ks:{p:{a:1,k:[{t:10,s:[0,100]},{t:40,s:[100,100]}]}},t:{d:{k:[{s:{t:'नमस्ते',s:20,fc:[1,0,0]}}]}}}
 const input={w:100,h:200,fr:30,ip:10,op:40,layers:[layer,{ty:4}]}
 const {layers,skipped}=env.decodeTemplate(input)
 assert.equal(skipped,1);assert.equal(layers[0].text,'नमस्ते')
 assert.equal(layers[0].end,24);assert.equal(layers[0].keys[12].X,50)
 assert.equal(layers[0].color,'#ff0000')
 assert.throws(()=>env.decodeTemplate({...input,fr:0}))
})
test('story samples unique groups spanning opening to closing for vision',()=>{
 for(const n of [1,3,12,120]){
  const picks=env.storyIndices(n)
  assert.equal(new Set(picks).size,Math.min(12,n));assert.equal(picks[0],0);assert.equal(picks.at(-1),n-1)
 }
})
test('multi-clip reel redistributes unused time and rejects impossible requests',()=>{
 assert.deepEqual(Array.from(env.reelBudgets([24,200,120],241)),[24,109,108])
 assert.throws(()=>env.reelBudgets([24,48],73))
 assert.throws(()=>env.reelBudgets([24,48],20))
 assert.throws(()=>env.reelBudgets([24],24))
})
test('multiple sources alternate without reusing footage, even near full capacity',()=>{
 for(const mix of [false,true])for(let target=36;target<=385;target++){
  const sources=[24,161,200].map((frames,m)=>({m,frames,samples:Array.from({length:20},(_,i)=>({time:i*frames/480,score:i,lum:[i*2]}))}))
  const rows=env.reelPlan(sources,target,48,mix)
  let head=0
  const ends=[0,0,0]
  for(const r of rows){
   assert.equal(r.start,head);assert.ok(r.offset>=ends[r.m]);assert.ok(r.n>0)
   ends[r.m]=r.offset+r.n;assert.ok(ends[r.m]<=sources[r.m].frames);head+=r.n
  }
  assert.equal(head,target);assert.ok(ends.every(x=>x>0))
  if(mix&&target===385)assert.deepEqual(Array.from(rows.slice(0,5),x=>x.m),[0,1,2,1,2])
 }
})
test('multi-clip prefers a distinct exposure when sample quality ties',()=>{
 const a={m:0,frames:120,samples:[{time:1,score:20,lum:[120]}]}
 const b={m:1,frames:120,samples:[...a.samples,{time:4,score:20,lum:[170]}]}
 assert.equal(env.reelPlan([a,b],48,48,true)[1].offset,84)
 assert.throws(()=>env.reelPlan([a,a],48,48,true))
})
test('trim sliders constrain each source separately across interleaved shots',()=>{
 const clips=[{m:0,offset:1,n:30},{m:1,offset:0,n:50},{m:0,offset:60,n:25},{m:0,offset:105,n:24}]
 assert.deepEqual(structuredClone(env.trimLimits(clips,2,144)),{lo:31,hi:80})
 assert.deepEqual(structuredClone(env.trimLimits(clips,1,90)),{lo:0,hi:40})
})
test('multicam tracks isolated microphones and applies source offsets',()=>{
 const audio=new Float32Array(64000).fill(.5,0,16000)
 const cams=[{m:0,offset:12,frames:150,levels:env.channelLevels(audio,0,96)},{m:1,offset:0,frames:100,levels:env.channelLevels(audio.map(v=>.5-v),0,96)}]
 const plan=env.cameraPlan(cams,96,24,'')
 assert.deepEqual(JSON.parse(JSON.stringify(plan)),[{m:0,n:24,offset:12},{m:1,n:72,offset:24}])
 assert.equal(env.cameraPlan(cams,96,24,'0 2\n1.5 1')[0].n,36)
 assert.throws(()=>env.cameraPlan(cams,96,24,'0 2\n2 2\n1 1'))
 assert.throws(()=>env.cameraPlan(cams,101,24,''))
})
test('flat footage stays centered and crops interpolate',()=>{
 assert.equal(env.autoFocus([{lum:new Uint8Array(1296)}])[0].join(), '0.5,0.5')
 assert.equal(env.focusPosition([[0,1],[1,0]],.25).join(),'0.25,0.75')
})
test('kinetic captions page to final word',()=>{
 const seen=[]
 env.kineticLine({measureText:()=>({width:8}),save(){},restore(){},scale(){},fillText(word){seen.push([word,this.fillStyle])}},'one two three four five',95,100,500,'red')
 assert.deepEqual(seen,[['five','red']])
})
test('coverage excludes covered shots and preserves suggested visual',()=>{
 const out=env.coverageSlots({clips:[{n:120},{n:60,broll:'gate'}],layers:[{cover:true,start:10,end:60}]})
 assert.equal(out.length,1);assert.equal(out[0].start,129);assert.equal(out[0].prompt,'gate')
})
test('finish respects caption locks',()=>{
 const layer={kind:'text',speech:true,start:0,end:24,keys:[{frame:0,X:50,Y:99}]}
 const {fixed}=env.finishQuality({clips:[{m:0,n:24,offset:0}],layers:[layer,{...layer,lock:true,keys:structuredClone(layer.keys)}]},env.media)
 assert.equal(fixed.layers[0].keys[0].Y,82);assert.equal(fixed.layers[1].keys[0].Y,99)
})
test('word timestamps survive trimming and repeated clips',()=>{
 const words=[{word:'a',start:0,end:.4},{word:'b',start:.5,end:1},{word:'c',start:1.1,end:2}]
 const rows=env.wordCaptions(words,[{m:0,n:24,offset:12},{m:0,n:12,offset:0}],0)
 assert.equal(rows[0].text,'b c');assert.equal(rows[0].timing.starts.join(), '0,14')
 assert.equal(rows[0].end,24);assert.equal(rows[1].start,24)
 assert.throws(()=>env.wordCaptions(words.reverse(),[],0))
})
test('kinetic accent respects uneven word starts',()=>{
 const hot=[]
 env.kineticLine({measureText:()=>({width:5}),save(){},restore(){},scale(){},fillText(w){if(this.fillStyle==='red')hot.push(w)}},'a b',15,20,500,'red',{text:'a b',starts:[0,18]})
 assert.equal(hot.join(),'a')
})
test('face crop holds missed detections and resists distant subjects',()=>{
 assert.equal(env.facePath([{}]),null)
 const path=env.facePath([{}, {faces:[[.2,.4,99]]},{},{faces:[[.9,.5,110],[.21,.4,90]]}])
 assert.equal(path[0][0],.2);assert.equal(path[2][0],.2);assert.ok(path[3][0]<.21)
})
test('director single source and mixed arc protect exact runtime',()=>{
 const sources=[0,1].map(m=>({m,frames:240,samples:Array.from({length:30},(_,i)=>({time:i/3,score:i,lum:[i*2]}))}))
 for(const list of [sources.slice(0,1),sources]){
  const cut=env.directedRows(list,144,48,true)
  assert.equal(cut.reduce((n,c)=>n+c.n,0),144)
  assert.ok(cut.every(c=>c.offset>=0&&c.n+c.offset<=240))
  const arc=env.directArc(cut,'tour')
  assert.equal(arc[0].beat,'Reveal');assert.equal(arc.at(-1).beat,'Hero view')
 }
})
test('director B-roll skips existing coverage and stays inside shots',()=>{
 const clips=Array.from({length:4},()=>({n:48,beat:'Detail'}))
 const out=env.directorOverlays(clips,[{m:5,frames:18},{m:7,frames:40}],[{cover:true,start:50,end:90}])
 assert.equal(out.length,1);assert.equal(out[0].end-out[0].start,18)
 assert.ok(out[0].start>=96&&out[0].end<=144)
})
test('quiet points respect adjacent trims and preserve length',()=>{
 const pcm=new Float32Array(64000).fill(.5)
 pcm.fill(0,19000,21000);pcm.fill(0,35000,37000)
 const rows=[{m:0,n:24,offset:24},{m:0,n:24,offset:56}]
 env.quietInPoints(rows,{m:0,frames:96},pcm)
 assert.equal(rows[0].offset,30);assert.ok(rows[1].offset>=54)
})
test('director finds complete Hindi brief matches without crossing another trim',()=>{
 const items=[{m:0,frames:240,samples:Array.from({length:10},(_,i)=>({time:i+.25,score:40,light:125}))}]
 const rows=[{m:0,n:48,offset:0},{m:0,n:48,offset:144}]
 const cues=[{text:'खुला आंगन',start:3,end:4.5}]
 const report=env.reviewTrims(rows,items,cues,'आंगन',true)
 assert.equal(report.hits,1);assert.equal(report.partial,0)
 assert.ok(rows[0].offset+48<=rows[1].offset)
 const before=JSON.stringify(rows)
 env.reviewTrims(rows,items,cues,'garden',false)
 assert.equal(JSON.stringify(rows),before)
})
test('exposure repair replaces dark frames and preserves duration',()=>{
 const items=[{m:1,frames:96,samples:[{time:.5,light:8,score:5},{time:2.5,light:120,score:40}]}]
 const rows=[{m:1,n:24,offset:0}]
 assert.equal(env.reviewTrims(rows,items,[],'',false).dark,1)
 assert.equal(env.reviewTrims(rows,items,[],'',true).changes,1)
 assert.equal(rows[0].n,24);assert.equal(rows[0].offset,48)
})
test('music matcher rejects silence and favours steady audio for warmth',()=>{
 const steady=new Float32Array(16000).fill(.2)
 const pulse=steady.map((v,i)=>i%2400<800?0:v)
 assert.equal(env.trackFit(new Float32Array(800),'energy',1),-Infinity)
 assert.ok(env.trackFit(steady,'warm',1)>env.trackFit(pulse,'warm',1))
 assert.ok(env.trackFit(steady,'energy',1)<env.trackFit(pulse,'energy',1))
})
test('mood accents preserve offsets and duration',()=>{
 const shots=[0,1,2].map(i=>({offset:i*48,n:48,transition:'Cut'}))
 const out=env.moodEffects(shots,'energy')
 assert.equal(out[1].fx,'Prism');assert.equal(out[1].offset,48);assert.equal(out[1].n,48)
 assert.equal(env.moodEffects(shots,'warm')[2].transition,'Fade')
})
test('v3 compares distinct edits and merges identical trims',()=>{
 const src=[{m:0,frames:960,samples:Array.from({length:80},(_,i)=>({time:i/2,score:40,light:100,lum:[i*2]}))}]
 const ranked=env.rankCuts(env.cutOptions(src,360,72,false,[],'',false),src,72,[],'')
 assert.equal(ranked.length,3)
 assert.ok(ranked.every((x,i)=>x.rows.reduce((n,c)=>n+c.n,0)===360&&(!i||ranked[i-1].score>=x.score)))
 const same=env.rankCuts(env.cutOptions(src,24,96,false,[],'',false),src,96,[],'')
 assert.equal(same.length,1);assert.ok(same[0].names.includes('Slow build'))
})
test('v3 scene tone selects a different sound envelope',()=>{
 const a=env.sceneDirection({n:48,tone:'gentle'},'energy')
 const b=env.sceneDirection({n:48,tone:'tense'},'energy')
 assert.equal(a.cue,'swell');assert.equal(b.cue,'rise')
 assert.notEqual(env.cinemaCue(a,16000)[1500],env.cinemaCue(b,16000)[1500])
})
test('v4 repairs improve local score and stop at convergence',()=>{
 const items=[{m:1,frames:96,samples:[{time:.5,light:8,score:5,lum:[0]},{time:2.5,light:120,score:40,lum:[100]}]}]
 const out=env.improveCut({name:'test',rows:[{m:1,n:24,offset:0}],refined:{changes:0}},items,24,[],'')
 assert.ok(out.score>out.initialScore);assert.equal(out.passes,1)
})
test('v4 onset alignment preserves media bounds and total',()=>{
 const pcm=new Float32Array(32000);pcm.fill(.5,18000,18600)
 const beats=env.onsetFrames(pcm,48)
 assert.equal(beats[0],27)
 const rows=[{m:0,start:0,n:24,offset:0},{m:1,start:24,n:24,offset:0}]
 assert.equal(env.alignOnsets(rows,[{m:0,frames:24},{m:1,frames:24}],beats),0)
 assert.equal(env.alignOnsets(rows,[{m:0,frames:32},{m:1,frames:24}],beats),1)
 assert.equal(rows[1].start,27);assert.equal(rows[1].n+rows[1].offset,24);assert.equal(rows[0].n+rows[1].n,48)
})
test('v4 motion title remains editable on a one second timeline',()=>{
 const [l]=env.directorTitle('Opening',24)
 assert.equal(l.kind,'text');assert.equal(l.keys.at(-1).frame,23)
 assert.ok(l.keys.every((k,i)=>!i||k.frame>l.keys[i-1].frame))
})
test('v4 preference tie favours most recent selection',()=>{
 const history=['warm','energy','warm','energy'].map(directorMood=>({directorMood}))
 assert.equal(env.favoriteSettings(history).directorMood,'energy')
})
test('director caption placement follows revised in-points',()=>{
 const clips=[{m:1,n:48,offset:24}]
 const words=[{word:'hello',start:1.5,end:2}]
 assert.equal(env.directorCaptions(clips,1,[],words)[0].start,12)
 clips[0].offset=36
 assert.equal(env.directorCaptions(clips,1,[],words)[0].start,0)
 clips[0].offset=60
 assert.throws(()=>env.directorCaptions(clips,1,[],words))
})
test('Adobe bridge surfaces partial exports',()=>{
 const out=env.decodeTemplate({format:'atelier-ae-1',layers:[{}],skipped:3,flatten:2})
 assert.equal(out.skipped,3);assert.equal(out.flatten,2)
})
test('Adobe queue script stages only confirmed active comp',()=>{
 class CompItem{duration=8}
 const activeItem=new CompItem(),item={}
 let calls=0
 const ctx={CompItem,app:{project:{activeItem,renderQueue:{items:{add(c){assert.equal(c,activeItem);calls++;return item}}}}},confirm:()=>false,alert(){}}
 const code=readFileSync('web/QueueComposition.jsx','utf8')
 vm.runInNewContext(code,ctx);assert.equal(calls,0)
 ctx.confirm=()=>true;vm.runInNewContext(code,ctx);assert.equal(calls,1);assert.equal(item.timeSpanDuration,8)
})
test('generation only imports completed jobs while the selected scene is active',async()=>{
 let count=0
 const done=await env.followGeneration(()=>true,async()=>++count===2?{status:'completed',url:'https://example.org'}:{status:'queued'},async()=>{},()=>{})
 assert.equal(done.status,'completed');assert.equal(count,2)
 let active=true
 assert.equal(await env.followGeneration(()=>active,async()=>{active=false;return done},async()=>{},()=>{}),undefined)
 await assert.rejects(env.followGeneration(()=>true,async()=>({status:'failed'}),async()=>{},()=>{}))
})
test('browser benchmark distinguishes target length and combined processing time',()=>{
 const clips=[{m:1,n:1440,offset:0}]
 const run=env.directorMetrics([{frames:2160}],clips,'local',2)
 const report=env.recordingMetrics(run,clips,60,5000,720,1280,0,true)
 assert.equal(report.sourceSeconds,90);assert.equal(report.combinedSeconds,62)
 assert.equal(report.withinMinute,false)
 assert.equal(env.recordingMetrics(run,clips,3,100,720,1280,0,false).withinMinute,null)
 clips[0].offset++
 assert.equal(env.recordingMetrics(run,clips,3,100,720,1280,0,true).combinedSeconds,null)
})
test('WebM recorder stop produces a benchmark reflecting measured elapsed time',async()=>{
 const nodes={},children=[]
 const $=id=>nodes[id]??={prepend(){},append(...els){children.push(...els)},close(){},querySelector(){return {}},value:'1'}
 class Recorder{
  static isTypeSupported(){return true}
  start(){this.ondataavailable({data:new Blob(['demo'])})}
 }
 const context={$,document:{createElement:()=>({})},window:{MediaRecorder:Recorder,addEventListener(){}},MediaRecorder:Recorder,Blob,URL,
  cv:{width:720,height:1280,captureStream:()=>({getVideoTracks:()=>[{stop(){}}]})},
  performance:{now:()=>context.ms},ms:0,p:{music:-1,clips:[{m:0,n:48,offset:0}]},media:[{el:{}}],audio:{resume(){}},rec:null,
  duration:()=>48,selected:()=>({m:0}),auditFilm:()=>[],popup(){},paint(){},seek(){},setInterval(){},clearInterval(){},
  play(){context.ms=2250;context.t=47;context.rec.onstop()},download(blob){context.output=blob}}
 vm.createContext(context)
 vm.runInContext(readFileSync('web/montage.js','utf8'),context)
 const studio=readFileSync('web/studio.js','utf8')
 vm.runInContext(studio.slice(studio.indexOf('function exportMovie()'),studio.indexOf('function noticeDialog(')),context)
 vm.runInContext('latestDirectorRun=directorMetrics([{frames:96}],p.clips,"local",1);exportMovie()',context)
 await $('render').onclick()
 children.find(x=>x.textContent==='Download benchmark JSON').onclick()
 const report=JSON.parse(await context.output.text())
 assert.equal(report.combinedSeconds,3.25);assert.equal(report.bytes,4);assert.equal(report.withinMinute,true)
})
test('playback checks warn on short video, low frame counts and missing expected audio',()=>{
 const r={outputTargetSeconds:2,targetFps:24,audioExpected:true,bytes:100,playbackReachedEnd:true}
 assert.equal(env.checkPlayback(r,2,48,0,'decoded').warnings.length,0)
 assert.equal(env.checkPlayback(r,1,20,3,'silent').warnings.length,4)
 assert.equal(env.checkPlayback({...r,audioExpected:false},2,48,0,'not requested').warnings.length,0)
})
test('exact export frame and sound limits',()=>{
 assert.equal(env.exactLimit({},1440),'')
 for(const n of [0,1.5,1441])assert.ok(env.exactLimit({},n))
 assert.ok(env.exactLimit({compress:true},24))
 assert.ok(env.exactLimit({foley:true},24))
 assert.equal(env.exactLimit({foley:true,cueMode:'cinema'},24),'')
})
test('WebM emits optional stereo Opus and VP8 tracks',async()=>{
 for(const audio of [true,false]){
  const blob=env.muxLocal([{track:1,key:true,time:0,data:new Uint8Array([1])}],640,360,42,audio)
  const bytes=Buffer.from(await blob.arrayBuffer())
  assert.equal(bytes.readUInt32BE(),0x1a45dfa3)
  assert.ok(bytes.includes('V_VP8'))
  assert.equal(bytes.includes('OpusHead'),audio)
 }
})
test('automatic Director render preflight blocks conflicting settings',()=>{
 const codecs={VideoEncoder:true,AudioEncoder:true}
 assert.equal(env.directorExportLimit({foley:true},1440,false,codecs),'')
 assert.match(env.directorExportLimit({},1441,false,codecs),/1440/)
 assert.match(env.directorExportLimit({},120,true,codecs),/B-roll/)
 assert.match(env.directorExportLimit({},120,false,{}),/WebCodecs/)
 assert.match(env.directorExportLimit({compress:true},120,false,codecs),/compression/)
})
test('queued close of progress dialog leaves new result playable',()=>{
 const listeners=new Set(),box={open:true,append(){},addEventListener(_,fn){listeners.add(fn)},removeEventListener(_,fn){listeners.delete(fn)}}
 const video={isConnected:true,play(){},pause(){},load(){},src:'blob:qa',removeAttribute(){this.src=''}}
 const ctx={document:{createElement(){return {}}},$:()=>box,URL:{revokeObjectURL(){}}}
 vm.runInNewContext(env.showMetrics.toString(),Object.assign(ctx,{minuteReview:env.minuteReview}))
 ctx.showMetrics({recordingSeconds:1,planningSeconds:null,combinedSeconds:null},{size:1},video)
 for(const fn of listeners)fn()
 assert.equal(video.src,'blob:qa')
 box.open=false
 for(const fn of listeners)fn()
 assert.equal(video.src,'')
 assert.equal(listeners.size,0)
})
test('Director trims animation at the last visible frame without mutating originals',()=>{
 const l={start:10,end:31,keys:[0,20].map(frame=>({frame,X:frame,Y:0,Size:100,Opacity:100,Rotation:0}))}
 const result=env.fitDirectorLayers([l,{start:25,end:60}],21)
 assert.equal(result.length,1)
 assert.equal(result[0].end,21)
 assert.equal(result[0].keys.at(-1).frame,10)
 assert.equal(result[0].keys.at(-1).X,10)
 assert.equal(l.keys.at(-1).frame,20)
 assert.throws(()=>env.fitDirectorLayers([{...l,lock:true}],21),/locked/)
})
test('Lottie timed title changes preserve composition offsets and colour',()=>{
 const docs=[{t:0,s:{t:'First',s:10}},{t:20,s:{t:'दूसरा',s:12,fc:[0,1,0]}}]
 const input={ip:10,op:30,fr:24,w:100,h:100,layers:[{ty:5,ks:{},t:{d:{k:docs}}}]}
 const result=env.decodeTemplate(input)
 assert.equal(result.skipped,0)
 assert.deepEqual(Array.from(result.layers,l=>[l.start,l.end,l.text,l.color]),[[0,10,'First','#ffffff'],[10,20,'दूसरा','#00ff00']])
 docs[1].t=0
 assert.throws(()=>env.decodeTemplate(input),/title changes/)
})
test('Adobe bridge samples parent scale and rotation and splits source text',()=>{
 class CompItem{}
 class AVLayer{}
 class TextLayer extends AVLayer{}
 function node(x,scale,angle){
  const values={'ADBE Anchor Point':[0,0],'ADBE Position':[x,0],'ADBE Scale':[scale,scale],'ADBE Rotate Z':angle,'ADBE Opacity':85}
  return {property:name=>({numProperties:0,property:k=>({valueAtTime:t=>k==='ADBE Text Document'?{text:t<.5?'One':'Two',fontSize:10,font:'Arial'}:values[k]})})}
 }
 const layer=Object.assign(new TextLayer(),node(10,100,0),{enabled:true,inPoint:0,outPoint:1,startTime:0,parent:node(50,200,90),sourceRectAtTime:()=>({width:0,height:0,left:0,top:0})})
 const comp=Object.assign(new CompItem(),{numLayers:1,width:100,height:100,duration:1,layer:()=>layer})
 let saved
 const run=()=>vm.runInNewContext(readFileSync('web/Atelier.jsx','utf8'),{app:{project:{activeItem:comp}},CompItem,TextLayer,AVLayer,alert:m=>{throw Error(m)},File:{saveDialog:()=>({open:()=>true,write:s=>saved=JSON.parse(s),close(){}})}})
 run()
 const writes=[]
 function File(path){this.exists=path.includes('_3_');this.open=()=>true;this.close=()=>{};this.write=value=>writes.push([path,JSON.parse(value)])}
 const selection=[1,2,3].map(id=>Object.assign(new CompItem(),comp,{id,name:'Scene / '+id}))
 vm.runInNewContext(readFileSync('web/Atelier.jsx','utf8'),{app:{project:{selection}},CompItem,TextLayer,AVLayer,alert:m=>assert.match(m,/Exported 2 of 3/),File,Folder:{selectDialog:()=>({fsName:'/out'})}})
 assert.equal(writes.length,2)
 assert.equal(writes[0][0],'/out/Atelier_1_Scene___1.json')
 assert.deepEqual(writes[0][1],saved)
 const [a,b]=saved.layers
 assert.deepEqual([a.start,a.end,b.start,b.end,b.text,b.keys[0].frame],[0,12,12,24,'Two',0])
 assert.deepEqual([a.keys[0].X,a.keys[0].Y,a.keys[0].Rotation,a.keys[0].Opacity],[50,20,90,85])
 const child=Object.assign(new CompItem(),{numLayers:1,duration:1,layer:()=>layer})
 const group=Object.assign(new AVLayer(),node(10,50,0),{enabled:true,source:child,inPoint:.375,outPoint:1,startTime:.25,stretch:100})
 comp.layer=()=>group
 run()
 const [first,second]=saved.layers
 assert.deepEqual([first.start,first.end,second.start,second.end,second.text],[9,18,18,24,'Two'])
 assert.deepEqual([first.keys[0].X,first.keys[0].Y,first.keys[0].Rotation,first.keys[0].Opacity],[35,10,90,72.25])
 group.timeRemapEnabled=true
 assert.throws(run,/No supported/)
 group.timeRemapEnabled=false
 group.source=comp
 assert.throws(run,/No supported/)
 comp.layer=()=>layer
 layer.parent.threeDLayer=true
 assert.throws(run,/No supported/)
})
test('reference rhythm repeats unequal intervals and preserves source bounds',()=>{
 const source={m:4,frames:300,samples:[{time:1,score:12},{time:7,score:5}]}
 const rows=env.referenceRows(source,150,[{seconds:1},{seconds:2}])
 assert.deepEqual(Array.from(rows,r=>r.n),[24,48,24,54])
 assert.ok(rows.every((r,i)=>r.m===4&&r.offset+r.n<=300&&(!i||r.offset>=rows[i-1].offset+rows[i-1].n)))
 assert.throws(()=>env.referenceRows(source,301,[{seconds:1}]))
})
test('Blender shot titles preserve shot offsets and avoid duplicate beats',()=>{
 const clips=[{n:72,beat:'Hook'},{n:24,beat:'Detail'},{n:24,beat:'Detail'},{n:24,title:'  Visit  ',beat:'Close'}]
 assert.deepEqual(Array.from(env.blenderTitles(clips,'Intro',true),x=>[x.shot,x.text]),[[1,'Detail'],[3,'Visit']])
 assert.equal(env.blenderTitles(clips,'',false).length,1)
 assert.throws(()=>env.blenderTitles([{n:11,title:'Short'}],'',false))
 assert.throws(()=>env.blenderTitles(Array(33).fill({n:24,title:'Title'}),'',false))
})
test('B-roll follows Hindi dialogue and reassigns on trims',()=>{
 const clips=[{m:1,n:48,offset:0},{m:1,n:48,offset:96}]
 const assets=[{m:2,tag:'garden',frames:60},{m:3,tag:'बालकनी',frames:60}]
 const cues=[{start:0,end:1,text:'सुंदर बालकनी'},{start:4,end:5,text:'garden'}]
 const match=()=>Array.from(env.directorOverlays(clips,assets,[],cues,'garden'),l=>l.m)
 assert.deepEqual(match(),[3,2])
 clips[0].offset=48
 cues.push({start:2,end:3,text:'garden'})
 assert.deepEqual(match(),[2,3])
})
test('B-roll prioritizes a scene match and avoids dark samples and overrun',()=>{
 const samples=[{time:0,score:70,light:5},{time:3.99,score:45,light:110}]
 const assets=[{m:1,tag:'garden',frames:96},{m:2,tag:'terrace',frames:96,samples}]
 const [cover]=env.directorOverlays([{offset:0,n:72,scene:'terrace view'}],assets,[],[],'garden')
 assert.equal(cover.m,2)
 assert.equal(cover.sourceIn+cover.end-cover.start,96)
 assert.match(cover.text,/shot description/)
})
test('B-roll suggestions preserve user terms and deduplicate across scripts',()=>{
 const tags=env.mergeCoverTags(['Garden','x'.repeat(119)],['garden बगीचा trees trees','river'])
 assert.equal(tags[0],'Garden बगीचा trees')
 assert.equal(tags[1].length,119)
 assert.throws(()=>env.mergeCoverTags(['garden'],[]))
})
test('local cutaways avoid primary trims and other cutaways, skip dark samples',()=>{
 const clips=[{m:1,n:96,offset:0},{m:1,n:96,offset:200}]
 const sources=[{m:1,frames:420,samples:[{time:5,score:51,light:100},{time:7,score:90,light:0},{time:15,score:45,light:90}]}]
 const rows=env.spareCutaways(clips,sources)
 assert.equal(rows.length,2)
 assert.ok(rows[0].offset>=96&&rows[0].offset+rows[0].n<=200)
 assert.ok(rows[1].offset>=296&&rows[1].offset+rows[1].n<=420)
 const layer=env.spareLayer(rows[0])
 assert.equal(layer.sourceIn,rows[0].offset)
 assert.equal(layer.end-layer.start,48)
 assert.equal(env.spareCutaways(clips,sources,[{kind:'video',m:1}]).length,0)
 assert.equal(env.spareCutaways(clips,sources,[{cover:true,start:0,end:192}]).length,0)
})
test('local cutaways leave fully used media alone',()=>{
 assert.equal(env.spareCutaways([{m:0,n:120,offset:0}],[{m:0,frames:120,samples:[{time:2,light:90,score:90}]}]).length,0)
})
test('offline B-roll sheet matches out-of-order files and rejects stale cuts',async()=>{
 const project={title:'City tour',ratio:'9:16',clips:[{m:1,offset:0,n:120,scene:'Metro station',look:'Amber'},{m:1,offset:120,n:96,broll:'Garden'}]}
 const slots=env.coverageSlots(project)
 const sheet=await env.cutawaySheet(project,slots)
 assert.equal(sheet.shots.length,2)
 assert.match(sheet.shots[0].prompt,/Metro station.*warm golden/)
 assert.equal(sheet.shots[1].prompt,'Garden')
 const files=sheet.shots.map(s=>({name:s.file,type:'video/mp4'})).reverse()
 assert.deepEqual(Array.from(env.matchCutawayFiles(files,sheet,slots),x=>x.slot.i),[0,1])
 assert.throws(()=>env.matchCutawayFiles([files[0],files[0]],sheet,slots))
 assert.throws(()=>env.matchCutawayFiles(files,sheet,slots.slice(1)))
 project.clips[0].offset=1
 const revised=await env.cutawaySheet(project,slots)
 assert.throws(()=>env.matchCutawayFiles(files,revised,slots))
})
test('batch coverage preparation does not mutate the timeline',()=>{
 const before=JSON.stringify(env.p)
 const layer=env.coverageLayer({i:1,start:54,n:32},0)
 assert.equal(layer.end,86)
 assert.ok(layer.cover)
 assert.equal(JSON.stringify(env.p),before)
})
test('video job recovery restores only the same eligible shot and source',async()=>{
 const p={title:'Tour',ratio:'9:16',clips:[{m:1,n:120,offset:0}],layers:[]}
 const vault=[null,{file:{name:'city.mp4',size:1200,lastModified:10}}]
 const slots=env.coverageSlots(p),key='0:'+await env.sceneBinding(p,vault,slots[0])
 const restore=()=>env.originalSlot(p,vault,env.coverageSlots(p),key)
 assert.equal((await restore()).i,0)
 p.clips[0].offset=1
 assert.equal(await restore(),null)
 p.clips[0].offset=0
 vault[1].file.size++
 assert.equal(await restore(),null)
 vault[1].file.size--
 p.layers.push({cover:true,start:5,end:90})
 assert.equal(await restore(),null)
 assert.equal(await env.originalSlot(p,vault,slots,''),null)
})

test('Director keeps continuous speech across scene boundaries and repairs groups within limits',()=>{
 const clips=[{m:0,offset:4,n:24},{m:0,offset:28,n:24}]
 const cues=[{start:0,end:1.5}]
 assert.equal(env.dialogueReview(clips,cues).issues.length,1)
 assert.equal(env.dialogueReview(clips,cues,60,true).moved,2)
 assert.deepEqual(clips.map(c=>c.offset),[0,24])
 assert.equal(env.dialogueReview(clips,cues).issues.length,0)
})
test('Director leaves impossible repairs for review and blocks invalid media',()=>{
 const clips=[{m:0,offset:6,n:24}]
 const cues=[{start:0,end:0.75},{start:1,end:1.25}]
 assert.equal(env.dialogueReview(clips,cues,30,true).moved,0)
 assert.equal(clips[0].offset,6)
 const check=env.directorPreflight({clips},env.media,cues,1)
 assert.equal(check.blocked,false)
 assert.equal(check.issues.length,2)
 assert.equal(env.directorPreflight({clips},[],[],0).blocked,true)
 assert.equal(env.directorPreflight({clips:[{m:0,offset:280,n:24}]},env.media,[],0).blocked,true)
})

test('Lottie samples independent easing channels, hold and reverse seeks',()=>{
 const read=env.trackReader({a:1,k:[{t:0,s:[0,0],o:{x:[.25],y:[0,1]},i:{x:[.75],y:[0,1]}},{t:24,s:[100,100],h:1},{t:48,s:[50,50]}]})
 assert.equal(read(36)[0],100)
 assert.deepEqual([...read(12)],[12.5,87.5])
 assert.throws(()=>env.templateEase({o:{x:2,y:0},i:{x:1,y:1}},.5,0))
})
test('Lottie imports split axes and curved positions as editable title keys',()=>{
 const decode=p=>env.decodeTemplate({w:100,h:100,fr:24,op:25,layers:[{ty:5,ks:{p},t:{d:{k:[{s:{t:'Hello',s:10}}]}}}]}).layers[0].keys
 const split=decode({s:true,x:{a:1,k:[{t:0,s:[100]},{t:24,s:[0]}]},y:{k:30}})
 assert.equal(split[12].X,50);assert.equal(split[12].Y,30)
 const arc=decode({a:1,k:[{t:0,s:[0,0],to:[0,100],ti:[0,100]},{t:24,s:[100,0]}]})
 assert.ok(Math.abs(arc[12].Y-75)<.001)
 assert.ok(Math.abs(arc[12].X-50)<.001)
 assert.equal(arc[24].X,100)
})

test('Nested templates preserve local time, translation, holds and visible ranges',()=>{
 const title={ty:5,ip:0,op:48,ks:{p:{a:1,k:[{t:0,s:[0,0]},{t:24,s:[24,0]}]}},t:{d:{k:[{s:{t:'First',s:12}},{t:12,s:{t:'Second',s:12}}]}}}
 const group={ty:0,refId:'inner',ip:12,op:32,st:10,ks:{p:{k:[10,20]},a:{k:[5,0]}}}
 const input={w:100,h:100,fr:24,op:48,layers:[group],assets:[{id:'inner',layers:[title]}]}
 const {layers}=env.decodeTemplate(input)
 assert.equal(layers.length,2)
 assert.equal(layers[0].start,12);assert.equal(layers[0].end,22)
 assert.equal(layers[1].start,22);assert.equal(layers[1].end,32)
 assert.equal(layers[1].keys[0].X,17);assert.equal(layers[1].keys[0].Y,20)
 group.ks.r={k:45}
 assert.equal(env.decodeTemplate({...input,layers:[group,title]}).skipped,1)
 delete group.ks.r
 input.assets[0].layers=[group]
 assert.throws(()=>env.decodeTemplate(input),/Circular/)
})

test('Blender tracked title bakes local frames without changing the text layer',()=>{
 const a={frame:0,X:10,Y:20,Size:100,Rotation:-10,Opacity:100}
 const layer={kind:'text',start:9,end:12,text:'Home',keys:[a,{...a,frame:2,X:30,Rotation:10,Opacity:50}]}
 const baked=env.blenderMotion(layer,12)
 assert.equal(baked.start,9)
 assert.deepEqual([...baked.frames[1]],[20,20,100,0,75])
 assert.equal(layer.keys.length,2)
 assert.throws(()=>env.blenderMotion(layer,11))
 assert.throws(()=>env.blenderMotion({...layer,mute:true},12))
})

test('Tracked lettering exports foreground polygons independently of title movement',()=>{
 const key={frame:0,X:10,Y:50,Rotation:0,Opacity:100,Size:100}
 const layer={kind:'text',text:'Home',start:10,end:13,keys:[key,{...key,frame:2,X:50}]}
 assert.equal(env.blenderMotion(layer,13).occlusion,undefined)
 layer.matte=[{frame:0,points:[[0,0],[1,0],[1,1]]},{frame:2,points:[[.5,.5],[1,0],[1,1]]}]
 const result=env.blenderMotion(layer,13)
 assert.equal(result.frames[1][0],30)
 assert.deepEqual([...result.occlusion[1][0]],[.25,.25])
 assert.equal(result.occlusion.length,3)
})

test('Foreground tracking follows texture, refuses missing detail and preserves manual keys',()=>{
 const w=80,h=64,a=new Uint8Array(w*h),b=a.slice(),blank=a.slice()
 const points=[[.25,.25],[.75,.25],[.75,.75],[.25,.75]]
 for(let y=16;y<48;y++)for(let x=20;x<60;x++){
  a[y*w+x]=b[(y-3)*w+x+4]=(x*y*31+x*x+17*y)%256
 }
 const moved=env.foregroundShift(a,b,w,h,points)
 assert.equal(moved[0][0],.3)
 assert.equal(moved[0][1],.25-3/h)
 assert.equal(env.foregroundShift(a,blank,w,h,points),null)
 assert.equal(env.foregroundShift(blank,blank,w,h,points),null)
 const keys=[{frame:0},{frame:1,auto:true},{frame:4},{frame:7,auto:true}]
 assert.deepEqual(Array.from(env.trackedMaskKeys(keys,0,3,[{frame:2,auto:true}]),k=>k.frame),[0,2,4,7])
})

test('Local outline finds the main subject and rejects a flat background',()=>{
 const pixels=new Uint8Array(100*100*4)
 assert.throws(()=>env.localContour(pixels,100,100))
 for(let y=20;y<80;y++)for(let x=30;x<70;x++)pixels[(y*100+x)*4]=220
 const pts=env.localContour(pixels,100,100)
 assert.equal(pts.length,24)
 assert.ok(Math.abs(pts[0][0]-.7)<.01&&Math.abs(pts[6][1]-.8)<.01)
})

test('One-minute review requires matching input, complete automatic render and verified playback',()=>{
 const source={file:{name:'a.mp4',size:50,lastModified:1},el:{duration:90}}
 assert.equal(env.benchmarkInputs([source]),'')
 assert.match(env.benchmarkInputs([source,source]),/Repeated/)
 assert.match(env.benchmarkInputs([{...source,el:{duration:37.7}}]),/52.4s/)
 const r={sourceSeconds:90,outputTargetSeconds:60,targetFps:24,automaticSeconds:59,issueCount:0,playbackReachedEnd:true,bytes:10,encodedFrames:1440,audioExpected:true,playback:{frames:1440,dropped:0,warnings:[],audioState:'decoded'}}
 assert.ok(env.minuteReview(r).technicalPass)
 for(const bad of [{sourceSeconds:89},{outputTargetSeconds:30},{automaticSeconds:61},{playback:null},{audioExpected:false},{encodedFrames:1439},{issueCount:1}]){
  assert.equal(env.minuteReview({...r,...bad}).technicalPass,false)
 }
})
