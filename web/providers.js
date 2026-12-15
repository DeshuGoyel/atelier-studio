'use strict'
function importGenerated(slots=[]){
 action('bringVideo',async()=>{
  const project=p,button=$('bringVideo')
  const f=$('generatedFile').files[0]||await (async()=>{
   if(!$('genLink')?.href||!$('genLink').dataset.direct)throw Error('Choose a rendered video first.')
   const blob=await (await api('higgsfield',{op:'import',job:$('genLink').dataset.direct})).blob()
   return new File([blob],'B-roll.mp4',{type:'video/mp4'})
  })()
  if(p!==project||!button.isConnected||!$('box').open)return
  if(!f.type.startsWith('video/'))throw Error('Select a video.')
  const target=$('placement').value,overlay=target==='layer',slot=slots.find(x=>target==='shot'+x.i)
  const i=await localAsset(f)
  if(p!==project||!button.isConnected||!$('box').open)return
  if(slot){
   placeCoverage(slot,i)
   $('box').close()
   return
  }
  $('box').close()
  if(overlay)addLayer('video',i,f.name)
  else append(i)
 })
}
const returnVideo='<h3>Bring a render into ATELIER</h3><input type=file id=generatedFile accept="video/*"><div class=line><select id=placement><option value=end>Append scene</option><option value=layer>Video layer</option></select><button id=bringVideo>Import video</button></div>'
$('videoQuick').onclick=async()=>{
 panel('Generate B-roll',`<div class=line><select id=genModel><option value=kling>Kling 3.0 Standard</option><option value=seedance>Seedance 2.0 · 720p</option><option value=runway>Runway Gen-4.5</option><option value=luma>Luma Ray 2 · Replicate</option><option value=veo>Veo 3.1 Fast · fal · 8s</option></select><select id=genRatio><option>9:16</option><option>16:9</option></select></div>
 <textarea rows=3 maxlength=1200 id=genPrompt placeholder="Slow dolly across a sunlit courtyard, morning mist, natural light"></textarea>
 <label><input id=genSound type=checkbox> Generate audio</label>
 <label><input type=checkbox id=watchRender> Track this new job and place its MP4 on the selected uncovered scene when ready. Keep this dialog open.</label><p class=tip id=genInfo>Checking connection…</p><button class=accent id=genStart disabled>Generate video</button>
 <details id=batchPanel><summary>Offline B-roll · shot list and batch placement</summary>
 <p>Download prompts and exact filenames for available scenes. Create the MP4s in any tool. Use the listed names and minimum lengths. Import up to 24 at once. One Undo removes the new layers. Imported files remain in the vault.</p>
 <button id=saveSheet>Download shot list</button><input id=batchFiles type=file multiple accept="video/mp4"><button id=placeBatch>Place selected MP4s</button></details>
 <h3>Video jobs</h3><button id=syncJobs>Load account jobs</button><button id=resumeJob>Restore original scene</button><p class=tip>Load saved jobs after reopening. Restore checks the cut before selecting a scene. Refresh status to retrieve the result without submitting again.</p><select id=genJobs></select><div class=line><button id=genCheck>Refresh status</button><button id=genCancel>Cancel job</button></div>
 <a target=_blank rel="noopener noreferrer" id=genLink hidden>Open result ↗</a>`+returnVideo)
 const slots=coverageSlots(p)
 importGenerated(slots)
 const original=p,signature=JSON.stringify([cutSignature(p.clips),slots])
 const panelNode=$('batchPanel')
 const current=()=>panelNode.isConnected&&$('box').open&&p===original&&signature===JSON.stringify([cutSignature(p.clips),coverageSlots(p)])
 if(!slots.length)panelNode.hidden=true
 action('saveSheet',async()=>{
  const sheet=await cutawaySheet(p,slots)
  if(current())download(new Blob([JSON.stringify(sheet,null,2)],{type:'application/json'}),'ATELIER-shots.json')
 })
 action('placeBatch',async()=>{
  const files=Array.from($('batchFiles').files)
  const sheet=await cutawaySheet(original,slots)
  const selected=matchCutawayFiles(files,sheet,slots)
  const additions=[]
  for(const {slot,file} of selected){
   if(!current())return
   report('Checking clip '+(additions.length+1)+' / '+selected.length)
   const m=await localAsset(file)
   if(!current())return
   if(media[m].el.duration*24+1e-5<slot.n)throw Error('Scene '+(slot.i+1)+' needs a longer clip. Timeline unchanged.')
   additions.push(coverageLayer(slot,m))
  }
  if(!current())return
  checkpoint()
  p.layers=[...additions,...layers()]
  $('box').close()
  refresh(selected[0].slot.i)
 })
 const placement=$('placement'),prompt=$('genPrompt')
 for(const slot of slots)placement.add(new Option('Cover scene '+(slot.i+1)+' · '+(slot.n/24).toFixed(1)+'s','shot'+slot.i))
 if(slots.length){
  const choice=document.createElement('select')
  choice.add(new Option('Optional · select an uncovered scene','end'))
  for(const s of slots)choice.add(new Option('Scene '+(s.i+1)+(s.prompt?' · suggested visual':' · long take / context'),'shot'+s.i))
  const selectShot=value=>{
   placement.value=value;choice.value=value
   const slot=slots.find(x=>value==='shot'+x.i)
   if(slot)prompt.value=cutawayPrompt(p.clips[slot.i],slot.i)
  }
  choice.onchange=()=>selectShot(choice.value)
  placement.onchange=()=>{if(placement.value.startsWith('shot'))selectShot(placement.value);else choice.value='end'}
  prompt.before(choice)
  const suggested=slots.find(s=>s.prompt)
  if(suggested)selectShot('shot'+suggested.i)
 }
 const jobs=$('genJobs'),link=$('genLink'),start=$('genStart')
 $('genRatio').value=cv.width>cv.height?'16:9':'9:16'
 const reset=()=>{link.hidden=true;link.removeAttribute('href');delete link.dataset.direct;report('')}
 let generation=0
 jobs.onchange=()=>{generation++;reset()}
 const key='atelier:hf:recent'
 let ids=[]
 try{ids=JSON.parse(studioStorage.getItem(key)||'[]').filter(x=>typeof x==='string').slice(0,30)}catch{}
 const records=new Map()
 let cursor
 function list(){
  jobs.replaceChildren(...ids.map(x=>{
   const r=records.get(x)
   return new Option(r?[r.model,r.created?new Date(r.created).toLocaleString():'',x.slice(0,8)].filter(Boolean).join(' · '):x,x)
  }))
 }
 action('syncJobs',async()=>{
  const selected=jobs.value
  const page=await postJSON('higgsfield',{op:'list',cursor})
  if(!jobs.isConnected)return
  for(const row of page.jobs)records.set(row.job,row)
  cursor=page.cursor||undefined
  ids=[...new Set([...records.keys(),...ids])].sort((a,b)=>(records.get(b)?.created||0)-(records.get(a)?.created||0))
  list()
  if(ids.includes(selected))jobs.value=selected
  $('syncJobs').textContent=cursor?'Load more jobs':'Reload account jobs'
  report(records.size+' account jobs loaded.')
 })
 action('resumeJob',async()=>{
  const job=jobs.value,row=records.get(job)
  if(!row)throw Error('Load account jobs and select a saved job first.')
  const slot=await originalSlot(p,media,coverageSlots(p),row.binding)
  if(!current()||jobs.value!==job)return
  if(!slot)throw Error('Original scene unavailable, changed or already covered. Review the output before placing manually.')
  generation++
  reset()
  placement.value='shot'+slot.i
  placement.onchange()
  report('Restored scene '+(slot.i+1)+'. Refresh status to retrieve the result.')
 })
 list()
 action('genStart',async()=>{
  const prompt=$('genPrompt').value.trim()
  if(!prompt)throw Error('Describe your shot first.')
  const watch=$('watchRender'),target=placement.value,project=p
  const automatic=watch.checked
  if(automatic&&(!slots.some(s=>'shot'+s.i===target)||$('generatedFile').files.length))throw Error('Choose an uncovered scene and clear the file picker for automatic placement.')
  if(!confirm(paidVideoPrompt($('genModel').value)))return
  const request=++generation
  const payload={op:'submit',prompt,model:$('genModel').value,ratio:$('genRatio').value,sound:$('genSound').checked}
  const intended=slots.find(s=>'shot'+s.i===target)
  if(intended)payload.binding=intended.i+':'+await sceneBinding(project,media,intended)
  if(!current()||request!==generation||placement.value!==target)return
  const r=await postJSON('higgsfield',payload)
  ids=[r.job,...ids].slice(0,30);list();reset()
  try{studioStorage.setItem(key,JSON.stringify(ids))}catch{}
  if(!start.isConnected||!$('box').open)return
  if(!automatic){report('Submitted · refresh status in a moment.');return}
  const live=()=>current()&&request===generation&&p===project&&start.isConnected&&$('box').open&&watch.checked&&jobs.value===r.job&&placement.value===target&&!$('generatedFile').files.length
  const result=await followGeneration(live,()=>postJSON('higgsfield',{op:'check',job:r.job}),()=>new Promise(done=>setTimeout(done,6000)),report)
  if(!result||!live())return
  link.hidden=false;link.href=result.url
  if(!result.canImport){report('Ready · download the MP4 and choose the file for import.');return}
  link.dataset.direct=r.job
  const slot=slots.find(x=>'shot'+x.i===target)
  const blob=await (await api('higgsfield',{op:'import',job:r.job})).blob()
  if(!live())return
  if(blob.type!=='video/mp4')throw Error('Expected an MP4.')
  const m=await localAsset(new File([blob],'Cutaway-'+r.job+'.mp4',{type:'video/mp4'}))
  if(!live())return
  placeCoverage(slot,m)
  $('box').close()
 })
 for(const op of ['check','cancel'])action(op==='check'?'genCheck':'genCancel',async()=>{
  const job=jobs.value
  if(!job)throw Error('Select a job first.')
  if(op==='cancel'&&!confirm('Request cancellation? Charges may still apply.'))return
  if(op==='cancel')generation++
  reset()
  const r=await postJSON('higgsfield',{op,job})
  if(jobs.value!==job)return
  if(r.url){link.hidden=false;link.href=r.url;if(r.canImport)link.dataset.direct=job}
  report(r.status+(r.url?(r.canImport?' · Import video directly with file field empty.':' · Download the result and choose the file above.'):''))
 })
 const info=$('genInfo')
 const select=$('genModel')
 const flags=await account().catch(()=>({}))
 if(!start.isConnected)return
 bindVideoModels(select,start,flags)
 const sound=$('genSound')
 select.onchange=()=>{
  sound.disabled=['runway','luma'].includes(select.value)
  if(sound.disabled)sound.checked=false
 }
 select.onchange()
 info.textContent=flags.runway||flags.luma||flags.fal||flags.higgsfield?'Paid generation · sends prompt only.':'Generation offline. Configure provider credentials and project storage. File import works offline.'
}
function bindVideoModels(select,button,flags){
 for(const option of select.options)option.disabled=!(option.value==='veo'?flags.fal:['runway','luma'].includes(option.value)?flags[option.value]:flags.higgsfield)
 const first=Array.from(select.options).find(x=>!x.disabled)
 if(first)select.value=first.value
 button.disabled=!first

}
function framesHTML(paths){
 let frame=0,body='',motion=''
 for(const [i,c] of p.clips.entries()){
  const t=frame/24,d=c.n/24,src=paths[c.m],video=media[c.m].video
  const timing=' class="clip" data-start="'+t+'" data-duration="'+d+'"'
  const trim=' data-playback-start="'+(c.offset||0)/24+'"'
  body+='<'+(video?'video muted playsinline'+trim:'img')+' id="s'+i+'" src="'+src+'"'+timing+' data-track-index="0">'+(video?'</video>':'')
  if(video)body+='<audio src="'+src+'"'+timing+trim+' data-track-index="1"></audio>'
  if(c.title){
   const title=String(c.title).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
   body+='<div id="t'+i+'"'+timing+' data-track-index="2">'+title+'</div>'
   motion+='tl.from("#t'+i+'",{opacity:0,y:32,duration:'+Math.min(.45,d/2)+'},'+t+');\n'
  }
  if(c.motion&&c.motion!=='Still')motion+='tl.to("#s'+i+'",{scale:1.09,ease:"none",duration:'+d+'},'+t+');\n'
  frame+=c.n
 }
 return `<!doctype html><meta charset=utf-8><title>ATELIER cut</title><style>body{margin:0;background:black}main{position:relative;overflow:hidden;width:${cv.width}px;height:${cv.height}px}img,video{position:absolute;width:100%;height:100%;object-fit:cover}div{position:absolute;left:7%;bottom:12%;width:86%;font:700 ${Math.round(cv.width*.055)}px Arial;color:white;text-shadow:0 2px 12px #000;white-space:pre-wrap}</style>
 <main data-composition-id="main" data-width="${cv.width}" data-height="${cv.height}" data-start="0" data-duration="${frame/24}">${body}</main>
 <script src="https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/gsap.min.js"></script><script>window.__timelines={};const tl=window.__timelines.main=gsap.timeline({paused:true});${motion}</script>`
}
$('framesQuick').onclick=()=>{
 panel('HyperFrames · Editable handoff','<p>Exports the primary cut, trims, simple animated titles and approximate zoom. Original video audio is included even for muted clips. Grades, layers, transitions, audio mix and masks are omitted.</p><p class=tip>Includes full source files, even trimmed sections. Keep the folder private. The composition loads GSAP from jsDelivr. Run <code>npx hyperframes render</code> inside the new folder.</p><button class=accent id=framesSave>Save project folder</button>'+returnVideo)
 importGenerated()
 action('framesSave',async()=>{
  if(!p.clips.length)throw Error('Add a scene first.')
  if(!window.showDirectoryPicker)throw Error('Use a desktop browser with folder access, such as Chrome or Edge.')
  const parent=await window.showDirectoryPicker({mode:'readwrite'})
  const name='Atelier-'+crypto.randomUUID(),dir=await parent.getDirectoryHandle(name,{create:true})
  const assets=await dir.getDirectoryHandle('assets',{create:true}),paths={}
  async function write(folder,file,data){
   const stream=await (await folder.getFileHandle(file,{create:true})).createWritable()
   await stream.write(data);await stream.close()
  }
  for(const m of new Set(p.clips.map(c=>c.m))){
   const a=media[m],data=a.file||await new Promise(resolve=>a.el.toBlob(resolve))
   const ext=({'video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov','image/jpeg':'jpg','image/png':'png','image/webp':'webp'})[data?.type]
   if(!ext)throw Error('Unsupported file · '+a.name)
   const file='shot-'+m+'.'+ext
   await write(assets,file,data);paths[m]='assets/'+file
  }
  await write(dir,'index.html',framesHTML(paths));report('Saved '+name)
 })
}
function paidVideoPrompt(model){
 const service={runway:'Runway Gen-4.5 · 5s',luma:'Luma Ray 2 via Replicate · model default duration',veo:'Veo via fal · 8s'}[model]||'Higgsfield · 5s'
 return 'Send this prompt for paid generation with '+service+'?'
}

async function followGeneration(live,check,delay,progress){
 for(let i=0;i<100&&live();i++){
  progress('Waiting for video · check '+(i+1)+' / 100')
  await delay()
  if(!live())return
  const r=await check()
  if(!live())return
  if(r.status==='completed'&&r.url)return r
  if(!['processing','queued','in_progress','submitted'].includes(r.status))throw Error('Generation stopped · '+r.status)
 }
 if(live())progress('Automatic checks finished. Use Refresh status for this job.')
}

async function sceneBinding(project,vault,slot){
 if(!slot)return ''
 const clips=project.clips.map(c=>{
  const m=vault[c.m],f=m?.file
  return [f?.name??m?.name,f?.size,f?.lastModified,c.offset,c.n]
 })
 const data=JSON.stringify([project.title,project.ratio,clips,slot.i,slot.start,slot.n])
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(data))
 return Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('')
}
async function originalSlot(project,vault,slots,binding){
 if(!binding)return null
 // The scene number narrows lookup to one slot. Verify its original timeline too.
 const [index,hash]=binding.split(':')
 const slot=slots.find(s=>String(s.i)===index)
 return slot&&hash===await sceneBinding(project,vault,slot)?slot:null
}
