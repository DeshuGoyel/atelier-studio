'use strict'
const postJSON=async(path,data)=>(await api(path,data)).json()
const exchangeCall=data=>postJSON('v1/exchange',data)
function hub(){
 panel('Production tools','<div class=labGrid><button id=bridges>Local tools</button><button id=connections>Service status</button><button id=visionCut>Vision director</button><button id=refType>Reference titles</button><button id=ae>AE & Lottie templates</button><button id=pluginsTool>Custom rules</button><button id=storeTools>Community exchange</button><button id=roomTools>Live recipe room</button><button id=jobs>Encoding jobs</button><button id=planInfo>Credits & branding</button></div><p class=tip>Remote services use your private workspace. Media is sent only when you request analysis or encoding.</p>')
 $('bridges').onclick=bridgeTools;$('connections').onclick=serviceStatus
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
 panel('Community exchange','<p>Share an edit sequence with everyone who has site access. No source media, titles or account details are included. Recipes run as validated editing commands.</p><input id=listing maxlength=60 placeholder="Recipe name"><button id=publishRecipe>Share recipe</button><button id=loadMarket>Browse</button><input id=marketSearch placeholder="Filter recipes and plugins"><div id=marketList></div>')
 action('publishRecipe',async()=>{
  const title=$('listing').value.trim()
  if(!title)throw Error('Enter a recipe name.')
  await exchangeCall({op:'publish',title,steps:editDNA(p.clips)})
  $('loadMarket').click()
 })
 $('marketSearch').oninput=()=>{
  const query=$('marketSearch').value.trim().toLowerCase()
  for(const row of $('marketList').children)row.hidden=!row.textContent.toLowerCase().includes(query)
 }
 action('loadMarket',async()=>{
  const list=$('marketList'),records=await exchangeCall({op:'catalog'})
  list.replaceChildren()
  report(records.length+' shared recipes')
  for(const {key,title,mine,kind} of records){
   const row=document.createElement('div')
   list.append(row)
   const b=document.createElement('button')
   b.id='item'+key;b.className='line';b.textContent='Review '+kind+' · '+title;row.append(b)
   if(mine){
    const remove=document.createElement('button')
    remove.id='remove'+key;remove.textContent='Unpublish';row.append(remove)
    if(row.isConnected)action(remove.id,async()=>{
     if(!confirm('Remove this listing for all workspace users?'))return
     await exchangeCall({op:'unpublish',key});row.remove()
    })
   }
   if(list.isConnected)action(b.id,async()=>{const {steps}=await exchangeCall({op:'load',key,shots:p.clips.map(c=>media[c.m].video?'video':'still')});sequencePlan(steps);if(b.isConnected)runSequence(steps)})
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
 panel('Encoding jobs','<p>Status refreshes every 15 seconds while this panel is open. Download completed MP4s promptly. Jobs can expire after 24 hours.</p><div id=jobList></div>')
 for(const job of JSON.parse(studioStorage.studioJobs||'[]')){
  const b=document.createElement('button');b.id='job'+job;b.textContent='Check · '+job.slice(0,8);$('jobList').append(b)
  const label=document.createElement('span')
  $('jobList').append(label)
  const live=()=>label.isConnected&&$('box').open
  async function refreshStatus(){
   if(!live())return
   try{
    const {status}=await postJSON('render',{job,statusOnly:true})
    if(!live())return
    label.textContent=' · '+status
    if(status==='ready')b.textContent='Download MP4 · '+job.slice(0,8)
    if(status==='queued'||status==='encoding')setTimeout(refreshStatus,15000)
   }catch{label.textContent=' · status unavailable, check manually'}
  }
  refreshStatus()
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
 panel(reference?'Reference titles':'Vision director','<p class=tip>'+(reference?'Send 8 small reference frames to OpenAI to estimate text placement, colour and motion on the selected scene. Three font families are available.':'Send a three-frame strip for each video, one image per still and your brief to OpenAI. Up to 12 shots. No audio. Independent layers keep their positions.')+' Provider charges may apply.</p>'+(reference?'<input id=typeFile type=file accept="video/*"><input id=ownTitle placeholder="Your title">':'<select id=storyArc aria-label="Story arc"><option>Hook, development, payoff</option><option>Problem, solution, proof</option><option>Establishing shot, details, reveal</option><option>Chronological documentary</option></select><textarea id=visualBrief maxlength=800 placeholder="Describe the story"></textarea>')+'<button class=accent id=seeFrames>Send samples & plan</button><button disabled id=useVision>Apply</button>')
 const accept=$('useVision'),scene=selected()
 let draft,rev=0
 for(const input of $('box').querySelectorAll('input,textarea,select'))input.oninput=()=>{rev++;accept.disabled=true}
 action('seeFrames',async()=>{
  const stamp=++rev;accept.disabled=true
  if(!(await account()).vision)throw Error('Configure OpenAI vision on the server first.')
  if(!accept.isConnected)return
  const pictures=[],arc=reference?null:$('storyArc').value
  const prompt=reference?'Estimate main heading animation.':$('visualBrief').value.trim()
  if(reference){
   const file=$('typeFile').files[0]
   if(!file)throw Error('Choose a reference video.')
   pictures.push(...await snapshotFrames(file,n=>Array.from({length:8},(_,i)=>Math.min(10,n)*(i+.5)/8)))
  }else{
   if(!prompt||p.clips.length>12)throw Error('Provide a brief and up to 12 scenes.')
   for(const c of p.clips){
    if(!accept.isConnected||stamp!==rev||!$('box').open)return
    const m=media[c.m]
    report('Preparing shot '+(pictures.length+1)+' / '+p.clips.length)
    pictures.push(m.video?await storyStrip(m,c):frameJPEG(m.el))
   }
  }
  if(!accept.isConnected||stamp!==rev||!$('box').open)return
  report('Analyzing frames…')
  const result=await postJSON('vision',{reference,pictures,prompt,arc})
  if(!accept.isConnected||stamp!==rev)return
  if(reference){
   draft={...textBridge({...result,text:$('ownTitle').value},scene.n),start:begin(index),end:begin(index)+scene.n}
   report(draft.font+' · '+draft.color+' · '+draft.keys.length+' motion keys')
  }else{
   const order=result.shots.map(s=>p.clips[s.index])
   draft=sequencePlan(result.shots.map(({index,beat,scene,tone,broll,...fields})=>fields),order)
   report(draft.map((c,i)=>(result.shots[i].beat||'Shot '+(i+1))+' · '+media[c.m].name+' · '+(c.n/24).toFixed(2)+'s · '+c.look).join('\n'))
  }
  accept.disabled=false
 })
 action('useVision',()=>reference?switchFilm(p.clips,{layers:[...layers(),draft]}):switchFilm(draft))
}
function aePanel(){
 panel('AE & Lottie templates','<p>Choose Lottie JSON directly, or use the Adobe exporter. Lottie imports simple 2D text and external images, including nested groups with fixed translation. Easing, separate X/Y tracks and curved paths are sampled at 24 fps. Timed text changes become separate editable titles. Shapes, parents, masks and expressions are omitted.</p><p>Open a licensed project in After Effects, select up to 32 compositions in the Project panel and run the JSX exporter. Multiple selections create individual JSON files in a chosen folder. Existing files are skipped. Import matching footage into the vault first. JSON links text, image and normal-speed video layers by unique filename. The JSX exporter samples 2D parent motion and splits changing text at 24 fps. Normal-speed 2D precomps expand up to eight levels. Use positive uniform scale. Render 3D, mirrored or stretched layers, effects, plugins, masks, collapsed transforms and group blending separately. Check font substitutions and transform limits.</p><a href="/Atelier.jsx" download>Download JSX exporter</a><h3>Full composition · flattened</h3><a href="/QueueComposition.jsx" download>Download Adobe queue script</a><p>Run on your active licensed comp. Render to H.264 MP4 in Adobe. The rendered scene keeps visible effects and loses individual layer controls.</p><input type=file id=bakedComp accept="video/mp4"><button id=addBaked>Append full render</button><h3>Editable layers</h3><input type=file id=aeJson accept=".json"><button id=loadAE>Review</button><button disabled id=applyAE>Add layers</button><div id=copyFields></div>')
 let draft,rev=0
 const fields=$('copyFields')
 action('addBaked',async()=>{
  const file=$('bakedComp').files[0],project=p
  if(file?.type!=='video/mp4')throw Error('Choose a rendered MP4.')
  const m=await localAsset(file)
  if(!fields.isConnected||!$('box').open||project!==p)return
  const frames=Math.floor(media[m].el.duration*24)
  if(!Number.isSafeInteger(frames)||frames<1)throw Error('Invalid render duration.')
  const clips=[...p.clips]
  for(let f=0;f<frames;f+=1440)clips.push({...clip(m),offset:f,n:Math.min(1440,frames-f),transition:'Cut',Push:0})
  switchFilm(clips)
 })
 $('aeJson').onchange=()=>{rev++;fields.replaceChildren();$('applyAE').disabled=true}
 action('loadAE',async()=>{
  const file=$('aeJson').files[0],current=++rev
  if(!file||file.size>4000000)throw Error('Choose bridge JSON up to 4 MB.')
  $('applyAE').disabled=true
  const value=JSON.parse((await file.text()).replace(/^\uFEFF/,''))
  if(current!==rev||!fields.isConnected)return
  const decoded=decodeTemplate(value)
  fields.replaceChildren()
  draft=decoded.layers.map(l=>{
   if(!Number.isInteger(l.start)||!Number.isInteger(l.end)||l.start<0||l.start>=l.end||t+l.end>duration())throw Error('Move playhead earlier or extend the film.')
   return {...linkedLayer(l,media),start:t+l.start,end:t+l.end}
  })
  for(const layer of draft)if(layer.kind==='text'){
   const label=document.createElement('label'),input=document.createElement('input')
   input.value=layer.text;input.maxLength=150;input.oninput=()=>{layer.text=input.value}
   label.append('Replace title · '+(layer.start/24).toFixed(1)+'s',input);fields.append(label)
  }
  report((decoded.flatten||0)+' layers with effects or masks omitted · '+decoded.skipped+' skipped layers · '+draft.map(l=>l.text+' · '+l.keys.length+' keys').join('\n'));$('applyAE').disabled=false
 })
 $('applyAE').onclick=()=>switchFilm(p.clips,{layers:[...layers(),...draft]})
}

if(typeof window!=='undefined'&&typeof fetch==='function')postJSON('v1/brand',{}).then(studioBrand).catch(()=>{})
function pluginPanel(){
 panel('Custom editing rules','<p class=tip>Rules run in order. Use all, first, last, odd, even, video or still. Only JSON editing commands are accepted. No scripts. Shot types and rules are sent to this workspace.</p><textarea id=rulesInput rows=9></textarea><button id=rulesReview>Run & review</button><button id=rulesDownload>Save plugin</button><input id=pluginFile type=file accept=".json"><input id=pluginName maxlength=60 placeholder="Plugin name"><button id=shareRules>Publish rules to workspace</button>')
 const input=$('rulesInput')
 input.value=JSON.stringify([{when:'all',set:{look:'Amber',seconds:3}},{when:'first',set:{Push:12,seconds:1.5}},{when:'still',set:{motion:'Rise'}}],null,2)
 $('pluginFile').onchange=async e=>{
  const f=e.target.files[0]
  if(!f||f.size>40000)return report('Use a JSON plugin under 40 KB.')
  try{input.value=JSON.stringify(JSON.parse(await f.text()),null,2)}catch{report('Invalid JSON.')}
 }
 action('shareRules',async()=>{
  const title=$('pluginName').value.trim()
  if(!title)throw Error('Name this plugin first.')
  const rules=JSON.parse(input.value)
  if(!confirm('Share these rules with everyone who can open this workspace?'))return
  await exchangeCall({op:'shareRules',title,rules});report('Published to Community exchange.')
 })
 action('rulesReview',async()=>{
  const result=await postJSON('v1/plugins/run',{version:1,shots:p.clips.map(c=>media[c.m].video?'video':'still'),rules:JSON.parse(input.value)})
  if(input.isConnected)runSequence(result.steps)
 })
 action('rulesDownload',()=>download(new Blob([JSON.stringify(JSON.parse(input.value),null,2)],{type:'application/json'}),'atelier-rules.json'))
}

async function storyStrip(m,c){
 const images=await snapshotFrames(m.file,()=>[.12,.5,.88].map(x=>(c.offset+c.n*x)/24))
 const plate=document.createElement('canvas')
 plate.width=864;plate.height=162
 const g=plate.getContext('2d')
 for(const [i,url] of images.entries()){
  const image=new Image()
  image.src=url;await image.decode()
  g.drawImage(image,i*288,0,288,162)
 }
 return plate.toDataURL('image/jpeg',.7)
}

function linkedLayer(row,vault){
 const layer=textBridge(row,row.end-row.start)
 if(row.kind===undefined||row.kind==='text')return layer
 if(!['image','video'].includes(row.kind))throw Error('Unsupported template layer.')
 const match=vault.flatMap((m,i)=>i>=6&&!m.audio&&!!m.video===(row.kind==='video')&&m.name===row.text?[i]:[])
 if(match.length!==1)throw Error('Import exactly one matching asset: '+String(row.text).slice(0,160))
 const m=match[0],sourceIn=row.kind==='video'?row.sourceIn:0
 if(!Number.isSafeInteger(sourceIn)||sourceIn<0||row.kind==='video'&&sourceIn+row.end-row.start>Math.floor(vault[m].el.duration*24))throw Error('Footage is shorter than the exported layer.')
 return {...layer,kind:row.kind,m,sourceIn}
}

async function serviceStatus(){
 panel('Service status','<p class=tip>Refresh checks configuration. Test services reads storage and Stripe price settings and asks the encoder to process one blank frame. No checkout or media upload.</p><div id=serviceList></div><button id=serviceRefresh>Refresh</button><button id=probeServices>Test services</button>')
 const list=$('serviceList')
 async function check(){
  const a=await account()
  list.replaceChildren()
  for(const [title,ready] of Object.entries({
   'Project storage':a.cloud,'Text planners':a.ai,'OpenAI vision':a.vision,'Whisper':a.whisper,'ElevenLabs':a.voice,
   'Runway':a.runway,'Luma via Replicate':a.luma,'Veo via fal':a.fal,'Kling & Seedance':a.higgsfield,'Cloud encoding':a.cloud&&a.gpu,
   'Stripe subscriptions':a.paid&&a.cloud,'Credit metering':a.metered&&a.paid&&a.cloud,'Developer API':a.developer
  })){
   const row=document.createElement('p')
   row.textContent=title+' · '+(ready?'Configured':'Setup needed')
   list.append(row)
  }
 }
 action('probeServices',async()=>{
  report('Testing services…')
  const result=await postJSON('v1/preflight',{})
  if(list.isConnected)report(Object.entries(result).map(([k,v])=>k+' · '+v).join('\n'))
 })
 action('serviceRefresh',check)
 await $('serviceRefresh').onclick()
}

function bridgeTools(){
 panel('Local media tools',`<a href="/atelier_local.py" download="atelier_local.py">Download Python bridge</a>
 <p>Run locally with installed tools and trusted assets only. Use a new filename for each output.</p>
 <h3>After Effects · licensed projects</h3><p>Use an installed aerender and a QuickTime output module. For MP4, install FFmpeg and FFprobe too. The bridge converts the Adobe render to 24 fps and checks its duration. The result is flattened. Use After Effects bridge for editable supported layers.</p>
 <pre style="white-space:pre-wrap">python atelier_local.py ae template.aep "Main" render.mp4</pre>
 <h3>Depth and foreground compositing</h3>
 <a href="/depth_maps.py" download>Download depth tool</a>
 <p>Use the Blender camera solver first for geometric depth, or supply a trusted fixed-size RGB inverse-depth ONNX model. Requires Python, NumPy, SciPy and FFmpeg. The model option also requires ONNX Runtime. White means near. For compositing, titles.mp4 must be the same shot with added graphics.</p>
 <pre style="white-space:pre-wrap">python depth_maps.py shot.mp4 depth.mp4 --solve solve.json
python depth_maps.py shot.mp4 model-depth.mp4 --model depth.onnx --frames 24
python depth_maps.py shot.mp4 result.mp4 --solve solve.json --composite titles.mp4 --threshold 0.6</pre>
 <h3>ComfyUI · vertical still</h3><p>Start ComfyUI on localhost port 8188 and substitute your installed SD 1.5 checkpoint.</p>
 <pre style="white-space:pre-wrap">python atelier_local.py comfy model.safetensors "Morning courtyard" shot.png</pre>
 <h3>SAM 2.1 · still cutout</h3><p>Requires PyTorch, Pillow, NumPy and SAM 2.1 Tiny. Set x and y to a point on your subject.</p>
 <pre style="white-space:pre-wrap">python atelier_local.py sam2 sam2.1_hiera_tiny.pt photo.jpg cutout.png --x 0.5 --y 0.4</pre>
 <input id=bridgeFile type=file accept="video/*,image/png"><button id=bridgeImport>Import output to vault</button>`)
 action('bridgeImport',async()=>{
  const f=$('bridgeFile').files[0]
  if(!f||!(f.type.startsWith('video/')||f.type==='image/png'))throw Error('Choose a PNG or playable video.')
  await localAsset(f);report('Imported '+f.name)
 })
}
