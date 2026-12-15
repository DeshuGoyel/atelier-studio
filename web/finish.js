'use strict'
function cameraPlan(cameras,frames,hold,manual){
 if(cameras.length<2||cameras.length>6||new Set(cameras.map(x=>x.m)).size!==cameras.length)throw Error('Choose 2–6 distinct cameras.')
 if(!Number.isInteger(frames)||frames<24||frames>14400||!Number.isInteger(hold)||hold<24||cameras.some(c=>!Number.isInteger(c.offset)||c.offset<0||c.offset+frames>c.frames))throw Error('Check camera start times and common duration (1–600s).')
 const cuts=[]
 let previous=-1
 function change(i,t){
  if(!cameras[i]||!Number.isInteger(t)||t<0||t>=frames||t<=previous)throw Error('Use increasing switch times within the shared duration.')
  previous=t
  if(cuts.at(-1)?.i!==i)cuts.push({i,start:t})
 }
 if(manual){
  for(const line of manual.split(/\n+/)){
   const parts=line.trim().split(/\s+/)
   if(parts.length!==2)throw Error('Each line needs seconds and a camera number.')
   change(Number(parts[1])-1,Math.round(Number(parts[0])*24))
  }
  if(cuts[0]?.start!==0)throw Error('Start your switch list at 0 seconds.')
 }else{
  for(let f=0;f<frames;f+=12){
   const db=cameras.map(c=>c.levels[f/12]??-100)
   const i=db.indexOf(Math.max(...db)),last=cuts.at(-1)
   if(!last||f-last.start>=hold&&frames-f>=24&&db[i]>-50&&db[i]-db[last.i]>=5)change(i,f)
  }
 }
 return cuts.map(({i,start},j)=>({m:cameras[i].m,n:(cuts[j+1]?.start??frames)-start,offset:cameras[i].offset+start}))
}
function channelLevels(data,offset,frames){
 const levels=[]
 for(let f=0;f<frames;f+=12){
  const lo=Math.round((offset+f)*16000/24),hi=Math.min(data.length,lo+8000)
  let power=0
  for(let i=lo;i<hi;i++)power+=data[i]**2
  levels.push(10*Math.log10(1e-10+power/Math.max(1,hi-lo)))
 }
 return levels
}
$('podcast').onclick=()=>{
 panel('Podcast · camera switcher',`<p>Select synchronized camera files in vault order. Set the seconds to skip at the beginning of each file to align them. Automatic mode selects the louder isolated microphone. Each cut uses the selected camera’s audio.</p>
 <div id=camList></div><div class=line><label>Seconds <input type=number min=1 max=600 value=30 id=camTime></label><label>Minimum hold <select id=camHold><option>2</option><option>3</option><option>5</option></select></label></div>
 <label>Optional switch list · seconds then camera number, starting at 1<textarea id=camManual rows=3 placeholder="0 1&#10;4.5 2&#10;9 1"></textarea></label>
 <p class=tip>Use a switch list for cameras with identical audio. Applying replaces the main track. Independent layers and music remain.</p>
 <button id=camRun>Review switches</button><button disabled class=accent id=camUse>Apply cut</button>`)
 const cameras=[],apply=$('camUse')
 let version=0,draft
 media.forEach((item,m)=>{
  if(!item.file||!item.video)return
  const row=document.createElement('label'),check=document.createElement('input'),skip=document.createElement('input')
  check.type='checkbox';check.checked=cameras.length<2
  skip.type='number';skip.value=0;skip.min=0;skip.step=.01;skip.setAttribute('aria-label','Skip seconds for '+item.name)
  row.className='camRow';row.append(check,item.name,skip);$('camList').append(row)
  cameras.push({m,check,skip})
 })
 for(const el of $('box').querySelectorAll('input,textarea,select'))el.oninput=()=>{version++;apply.disabled=true}
 action('camRun',async()=>{
  apply.disabled=true
  const id=++version,frames=Math.round(+$('camTime').value*24),hold=+$('camHold').value*24,manual=$('camManual').value.trim()
  const sources=cameras.filter(c=>c.check.checked).map(c=>({m:c.m,offset:Math.round(+c.skip.value*24),frames:Math.floor(media[c.m].el.duration*24),levels:[]}))
  cameraPlan(sources,frames,hold,manual)
  if(layers().some(l=>l.lock&&l.end>frames))throw Error('A locked layer extends past the new cut.')
  if(!manual)for(const [i,c] of sources.entries()){
   const item=media[c.m]
   if(c.frames>14400||item.file.size>200000000)throw Error('For sources over ten minutes or 200 MB, use manual switches.')
   report('Analysing microphone '+(i+1))
   const buffer=await new OfflineAudioContext(1,1,16000).decodeAudioData(await item.file.arrayBuffer())
   if(!apply.isConnected||id!==version)return
   c.levels=channelLevels(buffer.getChannelData(0),c.offset,frames)
  }
  draft=cameraPlan(sources,frames,hold,manual).map(c=>({...clip(c.m),...c,Push:0}))
  report(draft.map(c=>media[c.m].name+' · '+(c.offset/24).toFixed(2)+'s for '+(c.n/24).toFixed(2)+'s').join('\n'))
  apply.disabled=false
 })
 apply.onclick=()=>switchFilm(draft)
}
function focusPosition(path,u){
 if(!path?.length)return [.5,.5]
 const pos=clamp(u,0,1)*(path.length-1),i=Math.floor(pos),a=path[i],b=path[i+1]||a
 return a.map((v,j)=>v+(b[j]-v)*(pos-i))
}
function facePath(samples){
 let last,found=0
 const path=samples.map(({faces=[]})=>{
  const score=([x,y,size])=>size/(1+(last?8*Math.hypot(x-last[0],y-last[1]):0))
  const face=faces.reduce((a,b)=>!a||score(b)>score(a)?b:a,null)
  if(face){
   found++
   last=face.slice(0,2).map((v,j)=>clamp(last?.[j]*.55+v*.45||v,0,1))
  }
  return last
 })
 if(!found)return null
 const first=path.find(Boolean)
 return path.map(x=>x||first)
}
function autoFocus(samples){
 const first=samples[0].lum
 let best=-1,x=24,y=13
 for(let j=3;j<24;j++)for(let i=3;i<45;i++){
  const k=j*48+i
  let score=Math.abs(first[k]-first[k+1])+Math.abs(first[k]-first[k+48])
  if(samples[1])score+=Math.abs(first[k]-samples[1].lum[k])
  score/=1+Math.hypot((i-24)/16,(j-13)/10)
  if(score>best){best=score;x=i;y=j}
 }
 if(best<10)return [[.5,.5]]
 const path=patchPath(samples,x,y)
 return path.map((_,i)=>{
  const group=path.slice(Math.max(i-2,0),i+3)
  return [0,1].map(j=>group.reduce((sum,a)=>sum+a[j],0)/group.length/(j?26:47))
 })
}
function kineticLine(g,text,frame,span,width,accent,timing){
 const words=text.trim().split(/\s+/),step=Math.max(1,span/words.length),synced=timing?.text===text&&timing.starts?.length===words.length
 const active=synced?Math.max(0,timing.starts.findLastIndex(t=>t<=frame)):Math.min(words.length-1,Math.floor(frame/step))
 const phase=synced?(frame-timing.starts[active])/Math.max(1,(timing.starts[active+1]??span)-timing.starts[active]):frame/step-active
 const start=Math.floor(active/4)*4,shown=words.slice(start,start+4),space=g.measureText(' ').width
 const widths=shown.map(word=>g.measureText(word).width),total=widths.reduce((s,x)=>s+x,0)+space*(shown.length-1)
 g.save();g.scale(Math.min(1,width*.87/Math.max(total,1)),1)
 let x=-total/2
 for(const [i,word] of shown.entries()){
  const hot=start+i===active
  g.fillStyle=hot?accent:'#fff'
  g.fillText(word,x+widths[i]/2,hot?-width*.009*Math.sin(Math.PI*phase):0)
  x+=widths[i]+space
 }
 g.restore()
}
function finishQuality(project,vault){
 const fixed=repairFilm(project,vault)
 for(const l of fixed.layers||[]){
  if(l.lock||l.mute||l.start>=l.end||l.start>=durationOf(fixed.clips))continue
  l.start=Math.max(0,l.start)
  if(l.speech&&l.kind==='text')for(const k of l.keys){
   k.Y=clamp(k.Y,12,82);k.X=clamp(k.X,15,85)
  }
 }
 return {fixed,issues:auditFilm(fixed,vault)}
}
function durationOf(clips){return clips.reduce((a,c)=>a+c.n,0)}
$('finishing').onclick=()=>{
 panel('Finish & reframe',`<p>Switch format and repair unlocked ranges and caption margins. Existing source media stays unchanged. Use Undo to restore the cut.</p>
 <div class=tools><button id=fmtTall>Reels · 9:16</button><button id=fmtSquare>Square · 1:1</button><button id=fmtWide>YouTube · 16:9</button></div>
 <label><input id=autoFrame type=checkbox> Follow faces locally when supported, otherwise track moving detail. Review crops.</label>
 <label><input id=popSubs type=checkbox> Animate speech captions in four-word groups. Uses word timestamps when available. Otherwise estimates timing.</label>
 <label><input id=compress type=checkbox> Dialogue compression for preview and recording</label>
 <button class=accent id=finishApply>Finish current format</button><button id=clearFocus>Reset tracking</button>`)
 const apply=$('finishApply'),auto=$('autoFrame'),pop=$('popSubs'),compress=$('compress')
 pop.checked=!!p.kinetic;compress.checked=!!p.compress
 const buttons=['fmtTall','fmtSquare','fmtWide','finishApply','clearFocus'].map($)
 let busy=false
 for(const [i,b] of buttons.entries())b.onclick=async()=>{
  if(busy)return
  busy=true;buttons.forEach(x=>x.disabled=true)
  try{
   const {fixed,issues}=finishQuality(p,media)
   fixed.ratio=['9:16','1:1','16:9'][i]||p.ratio
   fixed.kinetic=pop.checked;fixed.compress=compress.checked
   let detector,tracked=0,total=0
   if(auto.checked&&typeof FaceDetector==='function')try{detector=new FaceDetector({fastMode:true,maxDetectedFaces:5})}catch{}
   if(i===4)for(const c of fixed.clips)delete c.focusPath
   else if(auto.checked)for(const [j,c] of fixed.clips.entries()){
    const item=media[c.m]
    if(!item.video||!item.file||c.n<3)continue
    report('Tracking scene '+(j+1)+' / '+fixed.clips.length)
    total++
    const samples=await videoSamples(item.file,Math.min(90,Math.max(2,Math.ceil(c.n/5))),c.n/24,null,c.offset/24,detector)
    const faces=facePath(samples)
    if(faces)tracked++
    c.focusPath=faces||autoFocus(samples)
    if(!apply.isConnected||!$('box').open)return
   }
   checkpoint();p=fixed;$('box').close();refresh(index)
   notice((total?tracked+' face tracks · '+(total-tracked)+' motion fallbacks · ':'')+(issues.length?issues.length+' checks still need review · Inspect cut':'Finished · timing checks passed'))
  }catch(e){report(e.message)}finally{busy=false;buttons.forEach(x=>x.disabled=false)}
 }
}
function coverageSlots(project){
 const result=[]
 let start=0
 for(const [i,c] of project.clips.entries()){
  const end=start+c.n
  const covered=(project.layers||[]).some(l=>l.cover&&!l.mute&&l.start<end&&l.end>start)
  if(!covered&&c.n>=24&&(c.broll||c.n>=96||c.beat==='Proof'||c.beat==='Context')){
   result.push({i,start:start+Math.floor(c.n*.15),n:Math.min(96,Math.floor(c.n*.7)),prompt:c.broll||''})
  }
  start=end
 }
 return result
}
function coverageLayer(slot,m){
 const span=Math.min(slot.n,Math.floor(media[m].el.duration*24+1e-5))
 if(span<12)throw Error('Use at least half a second of footage.')
 const key={...base,X:50,Y:50,Size:100}
 return {id:uid(),kind:'video',m,text:'Cutaway · '+(slot.i+1),cover:true,start:slot.start,end:slot.start+span,ease:'Smooth',
  keys:[{...key,frame:0,Opacity:0},{...key,frame:4},{...key,frame:span-5,Size:104},{...key,frame:span-1,Size:104,Opacity:0}]}
}
function placeCoverage(slot,m){
 const layer=coverageLayer(slot,m)
 checkpoint()
 p.layers=[layer,...layers()]
 refresh(slot.i)
}

function cutawayPrompt(c,i){
 const supplied=String(c.broll||'').trim()
 if(supplied)return supplied.slice(0,1200)
 const subject=String(c.scene||c.title||'the main subject in its surroundings').trim().slice(0,180)
 const camera=['Slow push toward','Side tracking view of','Close detail of','Wide establishing view of'][i%4]
 const light=({Amber:'warm golden light',Frost:'cool daylight',Noir:'monochrome high contrast'})[c.look]||'natural light'
 return camera+' '+subject+'. '+light+', realistic movement and stable framing. No captions, graphics or logos.'
}
async function cutawaySheet(project,slots){
 const fingerprint=JSON.stringify([project.title,project.ratio,project.clips.map(c=>[c.m,c.offset,c.n,c.scene,c.title,c.broll,c.look])])
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(fingerprint))
 const code=Array.from(new Uint8Array(digest).slice(0,8),v=>v.toString(16).padStart(2,'0')).join('')
 return {fps:24,ratio:project.ratio,shots:slots.map(s=>({
  file:'cut-'+code+'-'+String(s.i+1).padStart(3,'0')+'.mp4',scene:s.i+1,startFrame:s.start,frames:s.n,
  minimumSeconds:Math.ceil(s.n/24*1000)/1000,prompt:cutawayPrompt(project.clips[s.i],s.i)
 }))}
}
function matchCutawayFiles(files,sheet,slots){
 if(!files.length||files.length>24)throw Error('Select 1–24 MP4 files.')
 const seen=new Set()
 return files.map(file=>{
  const name=file.name.toLowerCase()
  const shot=sheet.shots.find(s=>s.file===name)
  if(!shot||seen.has(name)||file.type!=='video/mp4')throw Error('Duplicate or unexpected MP4. Use names from this cut’s shot list.')
  const slot=slots.find(s=>s.i+1===shot.scene&&s.start===shot.startFrame&&s.n===shot.frames)
  if(!slot)throw Error('Shot changed. Download a fresh list.')
  seen.add(name)
  return {slot,file}
 }).sort((a,b)=>a.slot.start-b.slot.start)
}
