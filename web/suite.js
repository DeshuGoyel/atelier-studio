'use strict'
function shotRanges(frames,total,threshold=44){
 const edges=[0]
 for(let i=1;i<frames.length;i++){
  const a=frames[i],b=frames[i-1],at=Math.round((a.time+b.time)*12)
  const change=a.lum.reduce((n,x,j)=>n+Math.abs(x-b.lum[j]),0)/a.lum.length
  if(change>=threshold&&at-edges.at(-1)>=12&&total-at>=12)edges.push(at)
 }
 edges.push(total)
 return edges.slice(1).map((end,i)=>({offset:edges[i],n:end-edges[i]}))
}
function speechRanges(samples,rate,total,threshold){
 // Union across channels, padded by 125 ms. Preserve short pauses.
 const ranges=[]
 for(let f=0;f<total;f++){
  const start=Math.floor(f*rate/24),end=Math.floor((f+1)*rate/24)
  if(!samples.some(channel=>{
   let energy=0
   for(let i=start;i<end;i++)energy+=(channel[i]||0)**2
   return energy>(end-start)*threshold**2
  }))continue
  const last=ranges.at(-1)
  if(last&&f-last.end<10)last.end=Math.min(total,f+4)
  else ranges.push({offset:Math.max(0,f-3),end:Math.min(total,f+4)})
 }
 return ranges.map(({offset,end})=>({offset,n:end-offset}))
}
function editDNA(clips){
 if(clips.length>100)throw Error('Keep saved recipes to 100 shots or fewer.')
 return clips.map(c=>validate(JSON.stringify({seconds:clamp(c.n/24,.25,60),...Object.fromEntries(Object.entries(c).filter(([k])=>k!=='seconds'&&(Object.hasOwn(values,k)||Object.hasOwn(ranges,k))))})))
}
function auditFilm(project,vault){
 const issues=[],total=project.clips.reduce((n,c)=>n+c.n,0)
 project.clips.forEach((c,i)=>{
  const m=vault[c.m],label='Scene '+(i+1)+' · '
  if(!m||m.audio)issues.push(label+'missing source')
  else if(m.video&&(c.offset<0||c.offset+c.n>Math.floor(m.el.duration*24)))issues.push(label+'source range exceeded')
  if(c.n<6)issues.push(label+'under ¼ second')
  if(c.title&&c.title.length>32)issues.push(label+'long title may be squeezed')
  if(c.title&&c.n<24)issues.push(label+'short title hold')
 })
 for(const l of project.layers||[]){
  if(l.mute)continue
  if(l.end>total||l.start<0||l.start>=l.end)issues.push(l.text+' · outside timeline')
  if(l.kind!=='text'&&l.kind!=='adjust'&&!vault[l.m])issues.push(l.text+' · missing layer media')
  if(l.keys.some(k=>k.frame>=l.end-l.start))issues.push(l.text+' · key outside trim')
 }
 for(const n of project.notes||[])if(!n.done)issues.push('Open review note at frame '+n.frame)
 if(project.music>=0&&!vault[project.music]?.audio)issues.push('Soundtrack missing')
 return issues
}
function switchFilm(clips,extra={}){
 if(!clips.length)throw Error('No usable scenes.')
 const end=clips.reduce((sum,c)=>sum+c.n,0)
 if(layers().some(l=>l.lock&&l.end>end))throw Error('A locked layer would be cut off.')
 checkpoint();Object.assign(p,{clips},extra);$('box').close();refresh(0)
}
function studioShelf(){
 panel('Creative tools','<div class=labGrid><button id=autoFilm class=accent>Director mode</button><button id=wordsTool>Transcript cuts</button><button id=rebuild>Split scenes / trim silence</button><button id=memory>Brand & edit library</button><button id=styles>Style DNA</button><button id=notesTool>Review notes</button><button id=identityTool>Workspace label</button><button id=versions>Local versions</button><button id=reviewFilm>Quality inspector</button><button id=studioLab>Compare drafts</button><button id=makeTool>Prompt to preset</button></div>')
 $('wordsTool').onclick=wordPanel;$('autoFilm').onclick=directorPanel;$('rebuild').onclick=splitPanel;$('memory').onclick=memoryPanel;$('styles').onclick=matchVideo
 $('notesTool').onclick=notesPanel;$('identityTool').onclick=identityPanel
 $('versions').onclick=versionsPanel;$('studioLab').onclick=modelStudio
 $('reviewFilm').onclick=inspectFilm
 $('makeTool').onclick=()=>{
  panel('Prompt to preset','<textarea id=toolText placeholder="Fast warm reel, 2 seconds, fade"></textarea><button id=createTool>Create local recipe</button>')
  action('createTool',()=>{const step=validate(JSON.stringify(interpret($('toolText').value)));runSequence([step])})
 }
}
function splitPanel(){
 const c=selected(),m=media[c.m],i=index
 panel('Rebuild selected scene','<p class=tip>Analyze only the selected video trim, up to 120 seconds. Cuts are estimated at six samples per second. Quiet removal uses loudness and may trim soft speech. Independent layers keep their positions.</p><select id=splitMode><option>Detect scene cuts</option><option>Remove quiet pauses</option></select><label>Silence threshold (dB)<input type=number id=dbCut min=-70 max=-15 value=-42></label><div class=line><button id=analyzeShot>Analyze</button><button id=useShots class=accent disabled>Apply</button></div>')
 const apply=$('useShots')
 let draft,revision=0
 const reset=()=>{revision++;apply.disabled=true;draft=null}
 $('splitMode').onchange=reset;$('dbCut').oninput=reset
 action('analyzeShot',async()=>{
  reset();const id=revision
  if(!m.video||!m.file||c.n>2880)throw Error('Select an imported video trim of up to 120 seconds.')
  let parts
  if($('splitMode').selectedIndex){
   if(m.file.size>90000000||m.el.duration>300)throw Error('Audio analysis supports files up to 90 MB and 5 minutes.')
   const threshold=10**(clamp(+$('dbCut').value,-70,-15)/20)
   const buffer=await new OfflineAudioContext(1,1,16000).decodeAudioData(await m.file.arrayBuffer())
   if(buffer.duration*24<c.offset+c.n-2)throw Error('Audio is shorter than the selected video. Trim first.')
   const channels=Array.from({length:buffer.numberOfChannels},(_,j)=>buffer.getChannelData(j).subarray(Math.round(c.offset*buffer.sampleRate/24)))
   parts=speechRanges(channels,buffer.sampleRate,c.n,threshold)
  }else{
   const frames=await videoSamples(m.file,Math.ceil(c.n/4),c.n/24,(a,b)=>{if(apply.isConnected)report(a+' / '+b)},c.offset/24)
   parts=shotRanges(frames,c.n)
  }
  if(id!==revision||!apply.isConnected)return
  if(!parts.length)throw Error('No audible section found. Try a lower threshold.')
  draft=parts.map((r,j)=>({...c,n:r.n,offset:c.offset+r.offset,title:j?'':c.title,transition:j?'Cut':c.transition,Zoom:c.Zoom+c.Push*r.offset/c.n,Push:c.Push*r.n/c.n}))
  report(parts.length+' segments · '+(parts.reduce((s,x)=>s+x.n,0)/24).toFixed(2)+'s kept\n'+parts.map(x=>(x.offset/24).toFixed(2)+'s · '+(x.n/24).toFixed(2)+'s').join('\n'))
  apply.disabled=false
 })
 apply.onclick=()=>switchFilm([...p.clips.slice(0,i),...draft,...p.clips.slice(i+1)])
}
function rankedCut(clips,stats,pace,rank){
 const rows=clips.map((c,i)=>({c,i,...stats[i]}))
 if(rank)rows.sort((a,b)=>b.score-a.score)
 return rows.map(({c,frame},i)=>{
  const n=Math.min(c.n,Math.round(24*pace*(i?1:0.72)))
  return {...c,n,offset:clamp(frame-Math.floor(n/3),c.offset,c.offset+c.n-n),transition:i%3?'Cut':'Fade',Push:i%2?5:10}
 })
}
function directorPanel(){
 panel('Director mode','<p class=tip>Build a local draft from sampled contrast, detail and exposure. Originals stay available through Undo. Layers remain at their original times.</p><label>Seconds per scene<input id=paceGoal type=number min=1 max=10 value=3></label><label><input id=rankShots type=checkbox checked> Strongest visuals first</label><label><input id=addStock type=checkbox> Add unused imported visuals as silent cutaways</label><label><input id=cueCuts type=checkbox> Synthesized cut sounds</label><input id=hookLine placeholder="Opening title (optional)" maxlength=80><div class=line><button id=makeFilm>Build draft</button><button id=variation disabled>New variation</button><button id=useFilm disabled class=accent>Apply</button></div>')
 const btn=$('useFilm'),alt=$('variation')
 let stats,draft,epoch=0,elapsed
 function compose(){
  const clips=rankedCut(p.clips,stats,clamp(+$('paceGoal').value,1,10),$('rankShots').checked)
  if($('hookLine').value.trim())clips[0].title=$('hookLine').value.trim()
  const list=[...layers()],unused=media.map((m,i)=>i).filter(i=>i>=6&&!media[i].audio&&!clips.some(c=>c.m===i)&&!list.some(l=>l.m===i))
  let start=0
  clips.forEach((c,i)=>{
   if($('addStock').checked&&i%2&&unused.length){
    const m=unused.shift()
    list.push({id:uid(),kind:media[m].video?'video':'image',m,text:media[m].name,start,end:start+c.n,keys:[{...base,Y:50,Size:280,frame:0}],ease:'Smooth'})
   }
   start+=c.n
  })
  draft={clips,extra:{layers:list,foley:$('cueCuts').checked}}
  report('Analysis '+elapsed+'s · draft '+(start/24).toFixed(2)+'s · '+(list.length-layers().length)+' cutaways\n'+clips.map((c,i)=>(i+1)+' · '+media[c.m].name+' · '+(c.n/24).toFixed(2)+'s').join('\n'))
  btn.disabled=alt.disabled=false
 }
 for(const el of $('box').querySelectorAll('input'))el.oninput=()=>{epoch++;btn.disabled=alt.disabled=true}
 action('makeFilm',async()=>{
  const start=performance.now(),current=++epoch
  btn.disabled=alt.disabled=true;stats=[]
  for(const [i,c] of p.clips.entries()){
   const m=media[c.m];report('Analyzing '+(i+1)+' of '+p.clips.length)
   const samples=m.video?await videoSamples(m.file,8,c.n/24,null,c.offset/24):[{...inspectPixels(m.el),time:0}]
   if(epoch!==current||!btn.isConnected)return
   const best=samples.sort((a,b)=>b.score-a.score)[0]
   stats.push({score:best.score,frame:c.offset+Math.round(best.time*24)})
  }
  elapsed=((performance.now()-start)/1000).toFixed(2);compose()
 })
 alt.onclick=()=>{stats=stats.map((s,i)=>({...s,score:s.score+Math.random()*40,frame:p.clips[i].offset+Math.floor(Math.random()*p.clips[i].n)}));$('paceGoal').value=(1+Math.random()*4).toFixed(1);compose()}
 action('useFilm',()=>switchFilm(draft.clips,draft.extra))
}
function keepRecord(key,value,limit=20){
 const entries=JSON.parse(localStorage.getItem(key)||'[]')
 localStorage.setItem(key,JSON.stringify([value,...entries].slice(0,limit)))
}
function memoryPanel(){
 panel('Brand & edit library','<p class=tip>Save client settings and repeating shot recipes on this browser. Brand settings apply to unlocked text layers. Logos use the local media library. Type a client name to limit suggestions, or leave blank to combine all saved edits.</p><input id=clientName maxlength=60 placeholder="Client or style name"><input type=color id=brandColor value="#ffffff"><select id=brandFont><option>Arial</option><option>Georgia</option><option>monospace</option></select><select id=brandLogo><option value="">No logo</option></select><div class=line><button id=storeBrand>Save profile + Edit DNA</button><button id=learnStyle>Suggest from saved edits</button><button id=exportDNA>Download recipe</button></div><div id=libraryRows></div>')
 media.forEach((m,i)=>{if(i>=6&&!m.video&&!m.audio)$('brandLogo').add(new Option(m.name,i))})
 action('learnStyle',()=>{
  const name=$('clientName').value.trim()
  const records=JSON.parse(localStorage.getItem('studioStyles')||'[]').filter(r=>!name||r.name===name)
  runSequence([preferenceRecipe(records)])
 })
 action('exportDNA',()=>download(new Blob([JSON.stringify(editDNA(p.clips),null,2)],{type:'application/json'}),'atelier-recipe.json'))
 action('storeBrand',()=>{
  const logo=$('brandLogo').value
  keepRecord('studioStyles',{name:$('clientName').value.trim()||p.title,color:$('brandColor').value,font:$('brandFont').value,logo:logo?media[+logo].name:null,steps:editDNA(p.clips)})
  memoryPanel()
 })
 for(const record of JSON.parse(localStorage.getItem('studioStyles')||'[]')){
  const row=document.createElement('div'),edit=document.createElement('button')
  row.className='line';row.append(document.createTextNode(record.name),edit)
  edit.textContent='Review style';edit.onclick=()=>runSequence(record.steps)
  if(record.font){
   const brand=document.createElement('button');row.append(brand);brand.textContent='Apply brand'
   brand.onclick=()=>{
    const matches=media.flatMap((m,i)=>m.name===record.logo&&!m.video&&!m.audio?[i]:[])
    if(record.logo&&matches.length!==1)return report('Import a unique image named '+record.logo)
    checkpoint()
    for(const l of layers())if(l.kind==='text'&&!l.lock)Object.assign(l,{color:record.color,font:record.font})
    if(record.logo&&!layers().some(l=>l.m===matches[0]))(p.layers??=[]).push({id:uid(),m:matches[0],kind:'image',text:record.logo,start:0,end:duration(),ease:'Smooth',keys:[{...base,X:88,Y:12,Size:45,frame:0}]})
    $('box').close();refresh()
   }
  }
  $('libraryRows').append(row)
 }
}
function versionLinks(v){
 return [...new Set([...v.clips.map(c=>c.m),v.music,...(v.layers||[]).filter(l=>l.kind==='image'||l.kind==='video').map(l=>l.m)])].filter(i=>i>=6).map(i=>[i,media[i]?.name,media[i]?.file?.size,media[i]?.file?.lastModified])
}
function versionsPanel(){
 panel('Local versions','<p class=tip>Keep up to 10 named timeline versions in this browser. Media stays in the vault. Use Cloud for a separate snapshot with media.</p><input maxlength=60 id=vname placeholder="Version name"><button id=storeV>Save version</button><div id=vrows></div>')
 action('storeV',()=>{keepRecord('studioVersions',{name:$('vname').value||p.title,date:new Date().toLocaleString(),film:p,links:versionLinks(p)},10);versionsPanel()})
 for(const v of JSON.parse(localStorage.getItem('studioVersions')||'[]')){
  const row=document.createElement('button');row.className='line';row.textContent='Restore '+v.name+' · '+v.date
  row.onclick=()=>{
   if(JSON.stringify(versionLinks(v.film))!==JSON.stringify(v.links))return report('Media links have changed. Restore a cloud snapshot instead.')
   checkpoint();p=structuredClone(v.film);$('box').close();refresh(0)
  }
  $('vrows').append(row)
 }
}
function removeGreen(data,amount){
 for(let i=0;i<data.length;i+=4){
  const excess=data[i+1]-Math.max(data[i],data[i+2])
  data[i+3]=Math.round(data[i+3]*clamp((amount+20-excess)/20,0,1))
 }
}
const keyBuffers=new WeakMap()
function maskedMedia(l,texture,w,h){
 let s=keyBuffers.get(l)
 if(!s){s=document.createElement('canvas');keyBuffers.set(l,s)}
 const width=clamp(Math.round(w),1,1280),height=clamp(Math.round(h),1,1280)
 if(s.width!==width)s.width=width
 if(s.height!==height)s.height=height
 const g=s.getContext('2d',{willReadFrequently:true})
 g.clearRect(0,0,s.width,s.height);g.drawImage(texture,0,0,s.width,s.height)
 const pixels=g.getImageData(0,0,s.width,s.height)
 removeGreen(pixels.data,l.green);g.putImageData(pixels,0,0)
 return s
}
function curveEditor(area,l,input){
 const graph=document.createElement('canvas')
 graph.width=240;graph.height=140;graph.style.cssText='width:100%;touch-action:none;cursor:crosshair'
 area.append(graph)
 const g=graph.getContext('2d')
 function draw(){
  const [a,b,c,d]=l.curve||[.16,1,.3,1]
  g.fillStyle='#15161a';g.fillRect(0,0,240,140)
  g.strokeStyle='#636774';g.beginPath();g.moveTo(10,130);g.lineTo(10+a*220,130-b*120);g.moveTo(230,10);g.lineTo(10+c*220,130-d*120);g.stroke()
  g.strokeStyle='#ff896f';g.beginPath();g.moveTo(10,130);g.bezierCurveTo(10+a*220,130-b*120,10+c*220,130-d*120,230,10);g.stroke()
  for(const [x,y] of [[a,b],[c,d]]){g.beginPath();g.arc(10+x*220,130-y*120,5,0,7);g.fillStyle='white';g.fill()}
 }
 draw()
 let handle
 graph.onpointerdown=e=>{
  checkpoint();graph.setPointerCapture(e.pointerId)
  const [x,y]=coords(e),[a,b,c,d]=l.curve||[.16,1,.3,1]
  handle=Math.hypot(x-a,y-b)<Math.hypot(x-c,y-d)?0:2
 }
 function coords(e){
  const r=graph.getBoundingClientRect()
  return [clamp(((e.clientX-r.left)*240/r.width-10)/220,0,1),clamp((130-(e.clientY-r.top)*140/r.height)/120,0,1)].map(x=>+x.toFixed(3))
 }
 graph.onpointermove=e=>{
  if(!graph.hasPointerCapture(e.pointerId))return
  l.curve??=[.16,1,.3,1];l.curve.splice(handle,2,...coords(e));input.value=l.curve.join(', ');draw();paint();save()
 }
}

function rampPosition(frame,duration,from=1,to=1){
 const rate=from+(to-from)*frame/duration
 return {rate,position:frame*(from+rate)/2}
}
function followBright(frames,total,prior){
 return frames.map(({lum},j)=>{
  let sum=0,x=0,y=0
  const peak=Math.max(...lum)
  for(let i=0;i<lum.length;i++){
   const weight=Math.max(0,lum[i]-peak+12)
   sum+=weight;x+=weight*(i%48+.5);y+=weight*(Math.floor(i/48)+.5)
  }
  return {...prior,frame:Math.round(j*(total-1)/Math.max(1,frames.length-1)),X:100*x/sum/48,Y:100*y/sum/27}
 })
}
async function trackLight(l){
 const scene=selected(),m=media[scene.m],start=begin(index),stamp=JSON.stringify(l)
 if(!m.video||l.start<start||l.end>start+scene.n)return notice('Keep the layer inside one video scene to track its brightest area.')
 notice('Sampling highlights…')
 try{
  const span=l.end-l.start
  const frames=await videoSamples(m.file,Math.min(60,Math.ceil(span/6)),span/24,null,(scene.offset+l.start-start)/24)
  if(focused()!==l||JSON.stringify(l)!==stamp||selected()!==scene)return
  checkpoint();l.keys=followBright(frames,span,l.keys[0]);l.ease='Linear';inspect();update()
 }catch{notice('Could not track highlights.')}
}
function trimWords(c,words,fillers){
 if(!Array.isArray(words)||words.length>20000)throw Error('Expected up to 20,000 timed words.')
 const ranges=[]
 let cursor=c.offset
 for(const w of words){
  if(!w||typeof w.word!=='string'||!Number.isFinite(w.start)||!Number.isFinite(w.end)||w.start<0||w.end<=w.start)throw Error('Invalid word timing.')
  const left=Math.max(c.offset,Math.round(w.start*24)),right=Math.min(c.offset+c.n,Math.round(w.end*24))
  if(right<=left||!fillers.includes(w.word.toLowerCase().replace(/[.,!?]/g,'').trim()))continue
  if(left<cursor)throw Error('Sort words and remove overlapping filler intervals.')
  if(left>cursor)ranges.push({offset:cursor,n:left-cursor})
  cursor=right
 }
 if(cursor<c.offset+c.n)ranges.push({offset:cursor,n:c.offset+c.n-cursor})
 if(!ranges.length||ranges.reduce((n,r)=>n+r.n,0)===c.n)throw Error('No removable filler intervals.')
 return ranges.map((r,i)=>({...c,...r,title:i?'':c.title,transition:i?'Cut':c.transition}))
}
function wordPanel(){
 const current=selected(),i=index
 panel('Transcript cuts','<p class=tip>Paste a time-ordered array of words with source timestamps in seconds. The selected video is split around the listed words. Independent layers stay at their current times.</p><input id=fillers value="um, uh, umm, erm"><textarea id=timedWords rows=6></textarea><button id=checkWords>Preview cuts</button><button id=useWords disabled>Apply</button>')
 $('timedWords').placeholder='[{"word":"um","start":1.2,"end":1.5}]'
 let parts
 $('fillers').oninput=$('timedWords').oninput=()=>{$('useWords').disabled=true}
 action('checkWords',()=>{
  if(!media[current.m].video)throw Error('Select an imported video scene.')
  parts=trimWords(current,JSON.parse($('timedWords').value),$('fillers').value.toLowerCase().split(',').map(s=>s.trim()).filter(Boolean))
  report(parts.length+' segments · '+((current.n-parts.reduce((s,c)=>s+c.n,0))/24).toFixed(2)+'s removed\n'+parts.map(c=>'Keep '+(c.offset/24).toFixed(2)+'–'+((c.offset+c.n)/24).toFixed(2)+'s').join('\n'))
  $('useWords').disabled=false
 })
 $('useWords').onclick=()=>switchFilm([...p.clips.slice(0,i),...parts,...p.clips.slice(i+1)])
}
function validateNotes(notes,frames){
 if(!Array.isArray(notes)||notes.length>250)throw Error('Use up to 250 notes.')
 return notes.map(n=>{
  if(!n||!Number.isInteger(n.frame)||n.frame<0||n.frame>=frames||typeof n.body!=='string'||!n.body.trim()||n.body.length>500)throw Error('Check note text and timeline length.')
  return {frame:n.frame,body:n.body,done:n.done===true}
 })
}
function notesPanel(){
 panel('Review notes','<p class=tip>Notes travel with your project. Exchange a JSON copy with a reviewer using the same cut.</p><textarea id=reviewNote maxlength=500 rows=2 placeholder="Add feedback at the playhead"></textarea><div class=line><button id=noteAt>Add at '+fmt(t)+'</button><button id=saveNotes>Download notes</button><input type=file accept=".json" id=noteFile><button id=noteImport>Merge notes</button></div><div id=notesList></div>')
 function merge(items){
  const notes=validateNotes([...(p.notes||[]),...items],duration())
  checkpoint();p.notes=notes.sort((a,b)=>a.frame-b.frame);save();notesPanel()
 }
 action('noteAt',()=>merge([{frame:t,body:$('reviewNote').value.trim()}]))
 action('noteImport',async()=>{
  const file=$('noteFile').files[0]
  if(!file||file.size>500000)throw Error('Choose a JSON notes file under 500 KB.')
  const value=JSON.parse(await file.text())
  if(value.frames!==duration())throw Error('Timeline lengths differ.')
  merge(validateNotes(value.notes,duration()))
 })
 $('saveNotes').onclick=()=>download(new Blob([JSON.stringify({frames:duration(),notes:p.notes||[]})],{type:'application/json'}),'review-notes.json')
 for(const n of p.notes||[]){
  const row=document.createElement('div'),jump=document.createElement('button'),done=document.createElement('button')
  row.className='line';jump.textContent=fmt(n.frame);done.textContent=n.done?'Reopen':'Resolve'
  jump.onclick=()=>{$('box').close();seek(n.frame)}
  done.onclick=()=>{checkpoint();n.done=!n.done;save();notesPanel()}
  row.append(jump,document.createTextNode(n.body),done);$('notesList').append(row)
 }
}
function setIdentity(name){
 const title=name?.trim().slice(0,22)||'ATELIER'
 document.querySelector('header b').textContent=title
 document.title=title+' · Motion Studio'
}
function identityPanel(){
 panel('Workspace label','<p class=tip>Customize the header on this browser. Leave blank to restore ATELIER.</p><input maxlength=22 id=workspaceName><button class=accent id=renameStudio>Save</button>')
 $('workspaceName').value=localStorage.studioLabel||''
 action('renameStudio',()=>{localStorage.studioLabel=$('workspaceName').value;setIdentity(localStorage.studioLabel);$('box').close()})
}
if(typeof localStorage!=='undefined'&&localStorage.studioLabel)setIdentity(localStorage.studioLabel)
function preferenceRecipe(records){
 const steps=records.filter(r=>r.font).flatMap(r=>r.steps)
 if(!steps.length)throw Error('Save one or more client edits first.')
 const out={}
 for(const key of Object.keys(ranges)){
  const nums=steps.map(s=>s[key]).filter(Number.isFinite).sort((a,b)=>a-b)
  if(nums.length)out[key]=nums[Math.floor(nums.length/2)]
 }
 for(const key of Object.keys(values)){
  const freq=new Map()
  for(const step of steps)if(step[key])freq.set(step[key],(freq.get(step[key])||0)+1)
  if(freq.size)out[key]=[...freq].sort((a,b)=>b[1]-a[1])[0][0]
 }
 return validate(JSON.stringify(out))
}
function repairFilm(project,vault){
 const result=structuredClone(project)
 for(const c of result.clips){
  const m=vault[c.m]
  if(!m||m.audio)throw Error('Relink missing footage before repair.')
  const max=m.video?Math.floor(m.el.duration*24):1440
  c.offset=clamp(c.offset,0,max-1)
  c.n=clamp(c.n,1,max-c.offset)
 }
 const total=result.clips.reduce((n,c)=>n+c.n,0)
 for(const l of result.layers||[]){
  if(l.lock||l.start>=total)continue
  l.end=Math.min(total,l.end)
  if(l.end<=l.start)continue
  const keys=l.keys.filter(k=>k.frame<l.end-l.start)
  if(keys.length)l.keys=keys
 }
 return result
}
function inspectFilm(){
 panel('Quality inspector','<p class=tip>Review source bounds, title holds, unresolved notes and layer timing. Repair shortens overlong clips, trims unlocked overlapping layers and removes their out-of-range keys. Undo restores the previous state.</p><button id=repairFilm>Repair ranges</button>')
 function summary(){report(auditFilm(p,media).join('\n')||'Media and timing checks passed.')}
 summary()
 action('repairFilm',()=>{const fixed=repairFilm(p,media);checkpoint();p=fixed;refresh();summary()})
}
function estimateMotion(a,b){
 let best=Infinity,dx=0,dy=0,baseline=0
 for(let x=-3;x<=3;x++)for(let y=-2;y<=2;y++){
  let error=0
  for(let j=3;j<24;j+=2)for(let i=4;i<44;i+=2)error+=Math.abs(a[j*48+i]-b[(j+y)*48+i+x])
  if(x===0&&y===0)baseline=error
  if(error<best){best=error;dx=x;dy=y}
 }
 return baseline>0&&best<baseline*.72?{dx,dy}:{dx:0,dy:0}
}
