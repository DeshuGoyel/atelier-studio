'use strict'
const postJSON=async(path,data)=>(await api(path,data)).json()
const exchangeCall=data=>postJSON('v1/exchange',data)
function hub(){
 panel('Production tools','<div class=labGrid><button id=visionCut>Vision director</button><button id=refType>Reference titles</button><button id=ae>After Effects bridge</button><button id=pluginsTool>Custom rules</button><button id=storeTools>Recipe exchange</button><button id=roomTools>Live recipe room</button><button id=jobs>Encoding jobs</button><button id=planInfo>Credits & branding</button></div><p class=tip>Remote services use your private workspace. Media is sent only when you request analysis or encoding.</p>')
 $('visionCut').onclick=()=>visionPanel(false)
 $('refType').onclick=()=>visionPanel(true)
 $('ae').onclick=aePanel
 $("pluginsTool").onclick=pluginPanel;$("storeTools").onclick=market
 $('roomTools').onclick=roomPanel
 $('jobs').onclick=jobPanel
 $('planInfo').onclick=brandPanel
}
function studioBrand(brand){
 if(!brand.name&&!brand.color)return
 setIdentity(brand.name)
 document.documentElement.style.setProperty('--brand',brand.color)
 document.querySelector('header svg').setAttribute('fill',brand.color)
}
function brandPanel(){
 panel('Credits & branding','<p>Save this display name and accent colour across your signed-in devices.</p><input id=whiteName maxlength=22 placeholder="Studio name"><input type=color id=whiteColor value="#ff5545"><button id=brandSave>Save</button><button id=credits>Check credit balance</button><button id=openPlan>Subscription</button>')
 action('brandSave',async()=>{const value=await postJSON('v1/brand',{action:'save',name:$('whiteName').value,color:$('whiteColor').value});studioBrand(value);report('Saved')})
 action('credits',async()=>{const {remaining,limit}=await postJSON('v1/credits',{});report(remaining+' / '+limit+' requests remaining this billing period')})
 $('openPlan').onclick=cloud
}
function market(){
 panel('Recipe exchange','<p>Share an edit sequence with everyone who has site access. No source media, titles or account details are included. Recipes run as validated editing commands.</p><input id=listing maxlength=60 placeholder="Recipe name"><button id=publishRecipe>Share recipe</button><button id=loadMarket>Browse</button><div id=marketList></div>')
 action('publishRecipe',async()=>{
  const title=$('listing').value.trim()
  if(!title)throw Error('Enter a recipe name.')
  await exchangeCall({op:'publish',title,steps:editDNA(p.clips)})
  $('loadMarket').click()
 })
 action('loadMarket',async()=>{
  const list=$('marketList'),records=await exchangeCall({op:'catalog'})
  list.replaceChildren()
  report(records.length+' shared recipes')
  for(const {key,title} of records){
   const b=document.createElement('button')
   b.id='item'+key;b.className='line';b.textContent='Review · '+title;list.append(b)
   if(list.isConnected)action(b.id,async()=>{const {steps}=await exchangeCall({op:'load',key});sequencePlan(steps);if(b.isConnected)runSequence(steps)})
  }
 })
 $('loadMarket').click()
}
function roomPanel(){
 panel('Live recipe room','<p class=tip>Participants with site access and this code can review and replace the shared recipe for 24 hours. Only timing and styling are synchronized. Local media stays private.</p><input id=roomId placeholder="Room code"><div class=line><button id=createRoom>Create</button><button id=joinRoom>Join</button><button disabled id=receive>Review latest</button><button disabled id=pushRoom>Share my edit</button></div><div id=roomState></div>')
 const field=$('roomId'),state=$('roomState')
 let baseRev=0,current=null,serial=0,room=null
 function reset(){
  serial++;room=null;current=null;state.textContent='';$('receive').disabled=$('pushRoom').disabled=true
 }
 field.oninput=reset
 async function read(first=false){
  const seq=serial
  const value=await exchangeCall({op:'read',room})
  if(seq!==serial||!field.isConnected||!$('box').open)return
  if(first)baseRev=value.rev
  current=value
  state.textContent='Revision '+value.rev+' · '+value.steps.length+' shots'+(baseRev!==value.rev?' · review the new draft before replacing it':'')
  $('pushRoom').disabled=baseRev!==value.rev;$('receive').disabled=false
  setTimeout(()=>{if(seq===serial&&field.isConnected&&$('box').open)read().catch(()=>{state.textContent='Connection paused. Join again.'})},4000)
 }
 action('createRoom',async()=>{
  reset()
  const result=await exchangeCall({op:'create',steps:editDNA(p.clips)})
  if(!field.isConnected)return
  room=field.value=result.room;await read(true)
 })
 action('joinRoom',async()=>{reset();room=field.value.trim();await read(true)})
 $('receive').onclick=()=>runSequence(current.steps)
 action('pushRoom',async()=>{
  const value=await exchangeCall({op:'push',room,rev:baseRev,steps:editDNA(p.clips)})
  baseRev=value.rev;state.textContent='Shared revision '+baseRev
 })
}
async function jobPanel(){
 panel('Encoding jobs','<p>Refresh jobs submitted from this browser. Download completed MP4s promptly. Jobs can expire after 24 hours.</p><div id=jobList></div>')
 for(const job of JSON.parse(localStorage.studioJobs||'[]')){
  const b=document.createElement('button');b.id='job'+job;b.textContent='Check · '+job.slice(0,8);$('jobList').append(b)
  action(b.id,async()=>{
   const r=await api('render',{job})
   if(r.status===202)return report('Pending · check again later.')
   download(await r.blob(),'atelier-'+job.slice(0,8)+'.mp4');report('Downloaded.')
  })
 }
 if(!$('jobList').children.length)report('No submitted jobs. Export a WebM and choose cloud encoding.')
}
function frameJPEG(el){
 const cv=document.createElement('canvas')
 cv.width=384;cv.height=216
 const g=cv.getContext('2d'),w=el.videoWidth||el.width,h=el.videoHeight||el.height
 const z=Math.min(384/w,216/h)
 g.drawImage(el,(384-w*z)/2,(216-h*z)/2,w*z,h*z)
 return cv.toDataURL('image/jpeg',.77)
}
async function snapshotFrames(file,positions){
 const v=document.createElement('video'),url=URL.createObjectURL(file)
 v.muted=true;v.playsInline=true
 try{
  await once(v,'loadeddata',()=>v.src=url)
  const result=[]
  for(const time of positions(v.duration)){
   await once(v,'seeked',()=>v.currentTime=Math.max(.001,Math.min(time,v.duration-.001)))
   result.push(frameJPEG(v))
  }
  return result
 }finally{v.removeAttribute('src');v.load();URL.revokeObjectURL(url)}
}
function textBridge(input,n){
 if(!Array.isArray(input.keys)||!input.keys.length||input.keys.length>1500||!Number.isInteger(n)||n<1)throw Error('Invalid title animation.')
 const keys=new Map()
 input.keys.forEach((key,i)=>{
  const frame=clamp(Math.round(key.frame??i*(n-1)/Math.max(1,input.keys.length-1)),0,n-1)
  if(!Number.isFinite(frame))throw Error('Invalid timing.')
  const row={frame}
  for(const [name,[lo,hi]] of Object.entries(limits)){
   if(!Number.isFinite(key[name]))throw Error('Invalid transform.')
   row[name]=clamp(key[name],lo,hi)
  }
  keys.set(frame,row)
 })
 return {kind:'text',m:null,id:uid(),text:String(input.text||'Title').slice(0,150),color:/^#[0-9a-f]{6}$/i.test(input.color)?input.color:'#ffffff',font:['Arial','Georgia','monospace'].includes(input.font)?input.font:'Arial',keys:[...keys.values()].sort((a,b)=>a.frame-b.frame),ease:'Linear'}
}
function visionPanel(reference){
 panel(reference?'Reference titles':'Vision director','<p class=tip>'+(reference?'Send 8 small reference frames to OpenAI to estimate text placement, colour and motion on the selected scene. Three font families are available.':'Send one small image per shot plus your brief to OpenAI to order and trim up to 12 shots. Sound is not sent. Independent layers keep their positions.')+' Provider charges may apply.</p>'+(reference?'<input id=typeFile type=file accept="video/*"><input id=ownTitle placeholder="Your title">':'<textarea id=visualBrief placeholder="Describe the story"></textarea>')+'<button class=accent id=seeFrames>Send samples & plan</button><button disabled id=useVision>Apply</button>')
 const accept=$('useVision'),scene=selected()
 let draft,rev=0
 for(const input of $('box').querySelectorAll('input,textarea'))input.oninput=()=>{rev++;accept.disabled=true}
 action('seeFrames',async()=>{
  const stamp=++rev;accept.disabled=true
  if(!(await account()).vision)throw Error('Configure OpenAI vision on the server first.')
  if(!accept.isConnected)return
  const pictures=[]
  const prompt=reference?'Estimate main heading animation.':$('visualBrief').value.trim()
  if(reference){
   const file=$('typeFile').files[0]
   if(!file)throw Error('Choose a reference video.')
   pictures.push(...await snapshotFrames(file,n=>Array.from({length:8},(_,i)=>Math.min(10,n)*(i+.5)/8)))
  }else{
   if(!prompt||p.clips.length>12)throw Error('Provide a brief and up to 12 scenes.')
   for(const c of p.clips){
    const m=media[c.m]
    pictures.push(m.video?(await snapshotFrames(m.file,()=>[(c.offset+c.n/2)/24]))[0]:frameJPEG(m.el))
   }
  }
  if(!accept.isConnected||stamp!==rev||!$('box').open)return
  report('Analyzing frames…')
  const result=await postJSON('vision',{reference,pictures,prompt})
  if(!accept.isConnected||stamp!==rev)return
  if(reference){
   draft={...textBridge({...result,text:$('ownTitle').value},scene.n),start:begin(index),end:begin(index)+scene.n}
   report(draft.font+' · '+draft.color+' · '+draft.keys.length+' motion keys')
  }else{
   const order=result.shots.map(s=>p.clips[s.index])
   draft=sequencePlan(result.shots.map(({index,...fields})=>fields),order)
   report(draft.map(c=>media[c.m].name+' · '+(c.n/24).toFixed(2)+'s · '+c.look).join('\n'))
  }
  accept.disabled=false
 })
 action('useVision',()=>reference?switchFilm(p.clips,{layers:[...layers(),draft]}):switchFilm(draft))
}
function aePanel(){
 panel('After Effects bridge','<p>Open a licensed project in After Effects, select a composition and run the JSX exporter. Import its JSON to add editable 2D text layers starting at the playhead. Effects, plugins, masks and precomps must be rendered separately.</p><a href="/Atelier.jsx" download>Download JSX exporter</a><input type=file id=aeJson accept=".json"><button id=loadAE>Review</button><button disabled id=applyAE>Add titles</button>')
 let draft
 $('aeJson').onchange=()=>{$('applyAE').disabled=true}
 action('loadAE',async()=>{
  const file=$('aeJson').files[0]
  if(!file||file.size>4000000)throw Error('Choose bridge JSON up to 4 MB.')
  const value=JSON.parse(await file.text())
  if(value.format!=='atelier-ae-1'||!Array.isArray(value.layers)||!value.layers.length||value.layers.length>100)throw Error('Expected 1–100 exported text layers.')
  draft=value.layers.map(l=>{
   if(!Number.isInteger(l.start)||!Number.isInteger(l.end)||l.start<0||l.start>=l.end||t+l.end>duration())throw Error('Move playhead earlier or extend the film.')
   return {...textBridge(l,l.end-l.start),start:t+l.start,end:t+l.end}
  })
  report(draft.map(l=>l.text+' · '+l.keys.length+' keys').join('\n'));$('applyAE').disabled=false
 })
 $('applyAE').onclick=()=>switchFilm(p.clips,{layers:[...layers(),...draft]})
}

if(typeof window!=='undefined'&&typeof fetch==='function')postJSON('v1/brand',{}).then(studioBrand).catch(()=>{})
function pluginPanel(){
 panel('Custom editing rules','<p class=tip>Rules run in order. Use all, first, last, odd, even, video or still. Only JSON editing commands are accepted. No scripts. Shot types and rules are sent to this workspace.</p><textarea id=rulesInput rows=9></textarea><button id=rulesReview>Run & review</button><button id=rulesDownload>Save plugin</button>')
 const input=$('rulesInput')
 input.value=JSON.stringify([{when:'all',set:{look:'Amber',seconds:3}},{when:'first',set:{Push:12,seconds:1.5}},{when:'still',set:{motion:'Rise'}}],null,2)
 action('rulesReview',async()=>{
  const result=await postJSON('v1/plugins/run',{version:1,shots:p.clips.map(c=>media[c.m].video?'video':'still'),rules:JSON.parse(input.value)})
  if(input.isConnected)runSequence(result.steps)
 })
 action('rulesDownload',()=>download(new Blob([JSON.stringify(JSON.parse(input.value),null,2)],{type:'application/json'}),'atelier-rules.json'))
}
