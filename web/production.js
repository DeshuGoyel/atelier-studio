'use strict'
const uid=()=>crypto.randomUUID()
async function api(path,data){
 const res=await fetch('/api/'+path,data===undefined?{}:{method:'POST',headers:{'x-studio':'1','Content-Type':'application/json'},body:JSON.stringify(data)})
 if(!res.ok)throw Error((await res.json().catch(()=>({}))).error||'Cloud unavailable')
 return res
}
async function putFile(path,blob){
 let r=await fetch('/api/'+path,{method:'PUT',headers:{'x-studio':'1'},body:blob})
 if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||'Upload failed')
}
const account=()=>api('me').then(r=>r.json())
function curve(t,[x1,y1,x2,y2]){
 const b=(v,a,z)=>3*(1-v)**2*v*a+3*(1-v)*v*v*z+v**3
 let lo=0,hi=1
 for(let i=0;i<18;i++){let m=(lo+hi)/2;if(b(m,x1,x2)<t)lo=m;else hi=m}
 return b((lo+hi)/2,y1,y2)
}
function finishFX(c,f,w,h){
 if(c.fx==='Dust')dust(f,w,h)
 if(c.fx==='Prism'){
  ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=.22;ctx.filter='hue-rotate(130deg)';ctx.drawImage(cv,Math.sin(f*.6)*w*.014,0);ctx.restore()
 }
 if(c.fx==='Film'){
  ctx.save();let v=(f%29)*.003
  let g=ctx.createLinearGradient(0,0,w,h);g.addColorStop(0,'rgba(255,112,32,'+(.21+v)+')');g.addColorStop(.56,'transparent');g.addColorStop(1,'#12497742')
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);ctx.restore()
 }
}
let ringing=[]
function chime(){
 if(!audio||!bus)return
 const now=audio.currentTime,o=audio.createOscillator(),g=audio.createGain()
 o.type='sine';o.frequency.setValueAtTime([330,392,440,494][index%4],now);o.frequency.exponentialRampToValueAtTime(90,now+.19)
 g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(.085,now+.012);g.gain.exponentialRampToValueAtTime(.0001,now+.32)
 o.connect(g);g.connect(bus);g.connect(audio.destination);o.start();o.stop(now+.34)
 ringing.push(o);o.onended=()=>{ringing=ringing.filter(x=>x!==o);o.disconnect();g.disconnect()}
}
function inspectPixels(m){
 let c=document.createElement('canvas');c.width=48;c.height=27
 let x=c.getContext('2d',{willReadFrequently:true});x.drawImage(m,0,0,48,27)
 let a=x.getImageData(0,0,48,27).data,light=0,sat=0,sq=0,red=0,edges=0,lum=[]
 for(let i=0;i<a.length;i+=4){
  let r=a[i],g=a[i+1],b=a[i+2],y=.21*r+.72*g+.07*b
  if(lum.length%48)edges+=Math.abs(lum.at(-1)-y)
  lum.push(y);light+=y;sq+=y*y;sat+=Math.max(r,g,b)-Math.min(r,g,b);red+=r-b
 }
 let n=lum.length;light/=n
 let contrast=Math.sqrt(Math.max(0,sq/n-light*light))
 return {lum,light,sat:sat/n,warm:red/n,contrast,score:contrast+edges/n-.55*Math.abs(light-120)}
}
function once(e,evt,run){
 return new Promise((yes,no)=>{
  let timer=setTimeout(()=>done(false),8000)
  function done(ok){clearTimeout(timer);e.removeEventListener(evt,success);e.removeEventListener('error',error);ok?yes():no(Error('Could not decode this media. Try a shorter MP4 or WebM.'))}
  function success(){done(true)}function error(){done(false)}
  e.addEventListener(evt,success);e.addEventListener('error',error);run()
 })
}
async function videoSamples(file,num,range,report,startTime=0){
 const e=document.createElement('video'),url=URL.createObjectURL(file)
 e.muted=true;e.preload='auto';e.playsInline=true
 try{
  await once(e,'loadeddata',()=>e.src=url)
  if(!Number.isFinite(e.duration))throw Error('Missing duration')
  const end=Math.min(e.duration-startTime,range||60),data=[]
  for(let i=0;i<num;i++){
   let time=end*(i+.25)/num
   await once(e,'seeked',()=>e.currentTime=startTime+time)
   data.push({...inspectPixels(e),time});report?.(i+1,num)
  }
  return data
 }finally{e.removeAttribute('src');e.load();URL.revokeObjectURL(url)}
}
function profile(frames){
 let cuts=[],last=0,moving=0
 for(let i=1;i<frames.length;i++){
  const a=frames[i],b=frames[i-1]
  const error=a.lum.reduce((n,v,j)=>n+Math.abs(v-b.lum[j]),0)/a.lum.length
  if(error<=42&&a.lum.length===1296){
   const {dx,dy}=estimateMotion(b.lum,a.lum)
   if(dx||dy)moving++
  }
  if(error>42&&a.time-last>.45){cuts.push(a.time-last);last=a.time}
 }
 const mean=k=>frames.reduce((n,f)=>n+f[k],0)/frames.length
 const bounded=(v,a,b)=>clamp(Math.round(v),a,b)
 let style={Exposure:bounded(mean('light')/1.12,65,140),Contrast:bounded(mean('contrast')*2.1,70,145),Saturation:bounded(mean('sat')*2,35,160),Warmth:bounded(mean('warm')*.72,0,65)}
 if(cuts.length)style.seconds=clamp(+[...cuts].sort((a,b)=>a-b)[Math.floor(cuts.length/2)].toFixed(2),.5,10)
 const steps=[]
 let start=0
 for(const span of cuts.slice(0,100)){
  const end=start+span,part=frames.filter(x=>x.time>=start&&x.time<end)
  if(part.length){
   const avg=k=>part.reduce((s,x)=>s+x[k],0)/part.length
   steps.push({seconds:clamp(span,.5,10),Exposure:bounded(avg('light')/1.12,65,140),Contrast:bounded(avg('contrast')*2.1,70,145),Saturation:bounded(avg('sat')*2,35,160),Warmth:bounded(avg('warm')*.72,0,65)})
  }
  start=end
 }
 return {style,cuts:cuts.length,steps,moving}
}
function interpret(raw){
 let q=raw.toLowerCase(),o={}
 if(/cinema|filmy|film look/.test(q))Object.assign(o,{transition:'Fade',look:'Amber',overlay:'Letterbox',Push:7})
 if(/fast|quick|rapid|tez|jaldi/.test(q))Object.assign(o,{seconds:1.5,transition:'Slide',Push:14})
 if(/slow|calm|dheere|quiet/.test(q))Object.assign(o,{seconds:4,transition:'Fade',Push:4})
 if(/black and white|monochrome|noir|b&w/.test(q))o.look='Noir'
 if(/warm|golden/.test(q))o.look='Amber'
 if(/cool|cold|frost/.test(q))o.look='Frost'
 if(/vignette/.test(q))o.overlay='Vignette'
 if(/letterbox|wide bars/.test(q))o.overlay='Letterbox'
 if(/no bars|remove bars/.test(q))o.overlay='None'
 if(/bright|roshni/.test(q))o.Exposure=118
 if(/dark|moody/.test(q))o.Exposure=80
 if(/fade/.test(q))o.transition='Fade'
 if(/no zoom|static/.test(q))o.Push=0
 let seconds=q.match(/(\d+(?:\.\d+)?)\s*(?:s\b|sec)/)
 if(seconds)o.seconds=clamp(+seconds[1],.25,60)
 return o
}
function panel(title,content){
 popup('<h2>'+title+'</h2>'+content+'<p id=report role=status></p>');$('box').className='wide'
}
function report(s){if($('report'))$('report').textContent=s}
function action(id,fn){
 let b=$(id);b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){report(e.message)}finally{b.disabled=false}}
}
$('quick').onclick=()=>{
 panel('Auto edit','<p class=tip>Build a cut from the current timeline. Local analysis samples visual detail and exposure. Your clips stay in order.</p><div class=tools><button class=accent id=hubBtn>Production tools</button><button class=accent id=suite>Creative tools</button><button class=accent id=lab>Model studio</button><button id=chatPlan>ChatGPT</button><button id=sequence>Run sequence</button><button id=skills>Skill library</button><button id=reference>Match video</button><button id=broll>Generate B-roll</button><button id=exchange>Auto-Editor</button><button id=importPack>Asset pack</button></div><textarea id=brief rows=2 placeholder="Try fast warm reel, 2 sec per scene, fade">Cinematic warm film, 3 seconds per scene</textarea><div class=line><select id=engine><option>Local commands</option></select><select id=target><option>Whole film</option><option>Selected scene</option></select></div><label><input id=minute type=checkbox> Fit full film to 60 seconds · uses available source ranges</label><label><input id=pick type=checkbox> Find a clear opening frame in each video · replaces source trims</label><label><input id=beats type=checkbox> Align cuts to music accents · ±8 frames</label><label><input id=sfx type=checkbox> Synthesized sound cues on cuts · whole film</label><div class=line><select id=styleFX><option>Keep effects</option><option>Film</option><option>Prism</option><option>Dust</option><option>None</option></select><button class=accent id=prepare>Build proposal</button><button disabled id=applyEdit>Apply cut</button></div>')
 populateModels($('engine'))
 $('sfx').checked=!!p.foley
 $("hubBtn").onclick=hub;$("suite").onclick=studioShelf;$("lab").onclick=modelStudio;$("chatPlan").onclick=chatPlan;$("sequence").onclick=runSequence;$("exchange").onclick=cuts;$("skills").onclick=skillBrowser;$('reference').onclick=matchVideo;$('broll').onclick=broll;$('importPack').onclick=importPack
 let proposal,stamp=0
 const invalidate=()=>{stamp++;proposal=null;$('applyEdit').disabled=true;report('')}
 for(let x of $('box').querySelectorAll('textarea,select,input'))x.oninput=invalidate
 action('prepare',async()=>{
  invalidate();let rev=stamp,prompt=$('brief').value,ai=$('engine').selectedIndex,all=!$('target').selectedIndex
  let opts=ai?validate((await (await api('direct',{prompt,planner:$('engine').value})).json()).recipe):interpret(prompt)
  const pick=$('pick').checked,fx=$('styleFX').value
  if(!Object.keys(opts).length&&!$('minute').checked&&!pick&&!$("beats").checked&&fx==='Keep effects'&&$('sfx').checked===!!p.foley)throw Error('No matching command. Try fast, slow, warm, noir, bright, fade or a duration in seconds.')
  let minute=$('minute').checked
  if(minute&&!all)throw Error('Choose Whole film to fit one minute.')
  let {clips}=plan(opts,all,!minute)
  if(minute){
   if(layers().some(l=>l.lock&&l.end>1440))throw Error('A locked layer would be cut off.')
   fitMinute(clips);delete opts.seconds
  }
  let changes=[]
  if($('beats').checked){
   if(!all)throw Error('Music sync requires Whole film.')
   const count=await syncMusic(clips)
   if(rev!==stamp||!$('applyEdit'))return
   changes.push(count+' cuts aligned to music')
  }
  for(let [i,c] of clips.entries()){
   if(!all&&i!==index)continue
   let m=media[c.m]
   if(fx!=='Keep effects')c.fx=fx
   if(pick&&m.video){
    report('Sampling scene '+(i+1)+'…')
    let samples=await videoSamples(m.file,8,m.el.duration)
    let best=samples.sort((a,b)=>b.score-a.score)[0]
    c.offset=clamp(Math.round(best.time*24),0,Math.floor(m.el.duration*24)-c.n)
   }
   if(rev!==stamp||!$('applyEdit'))return
   changes.push((i+1)+' · '+m.name+' · '+(c.n/24).toFixed(2)+'s from '+(c.offset/24).toFixed(2)+'s')
  }
  proposal={clips,foley:$('sfx').checked}
  report('Matched edits: '+JSON.stringify(opts)+'\n'+changes.join('\n')+'\nOnly the settings shown above and selected effects will change. Independent layers stay fixed.')
  $('applyEdit').disabled=false
 })
 $('applyEdit').onclick=()=>{if(!proposal)return;checkpoint();Object.assign(p,proposal);$('box').close();refresh(index);notice('Edit applied. Use Undo to restore.')}
}
function matchVideo(){
 panel('Match video','<p class=tip>Sample the first 60 seconds locally. Approximate brightness, contrast, warmth, saturation and large visual cuts. Camera movement can look like a cut.</p><input id=ref type=file accept="video/*"><label><input id=ordered type=checkbox> Repeat detected shot lengths and grades in order (overrides median)</label><label><input type=checkbox id=pace> Apply median shot duration</label><div class=line><button id=keepLook disabled>Save Style DNA</button><button id=scan>Analyze</button><button class=accent disabled id=useLook>Apply to film</button></div>')
 let stats
 action('keepLook',()=>{
  if(!stats)throw Error('Analyze a reference first.')
  keepRecord('studioStyles',{name:$('ref').files[0].name,steps:stats.steps.length?stats.steps:[stats.style]})
  report('Reference saved in Brand & edit library.')
 })
 $('ref').onchange=()=>{$('useLook').disabled=true;stats=null}
 action('scan',async()=>{
  let file=$('ref').files[0];if(!file)throw Error('Choose a video.')
  stats=profile(await videoSamples(file,180,60,(n,total)=>report('Sample '+n+' / '+total)))
  if($('ref')?.files[0]!==file)return
  report(stats.cuts+' cut candidates · '+stats.moving+' samples with frame shifts · '+JSON.stringify(stats.style)+' · Shot lengths (s) '+stats.steps.map(x=>x.seconds.toFixed(2)).join(', '));$('keepLook').disabled=false;$('useLook').disabled=false
 })
 action('useLook',()=>{let q=$('ordered').checked?{clips:sequencePlan(stats.steps)}:plan(stats.style,true,$('pace').checked);checkpoint();p.clips=q.clips;$('box').close();refresh()})
}
async function skillBrowser(){
 panel('Skill library','<p class=tip>Search content-hash groups. Open the original instructions or use a local starting preset. Presets are approximations by category. Third-party code never runs here.</p><input id=findSkill style="width:100%" placeholder="Search caption, motion, grade, repository…"><small id=totals></small><div id=results></div><button id=more>Show more</button>')
 const [list,src]=await Promise.all(['catalog','sources'].map(k=>fetch(k+'.json').then(r=>r.json())))
 if(!$('findSkill'))return
 let max=20
 function show(){
  const items=list.filter(o=>(o.repo+' '+o.path+' '+o.group).toLowerCase().includes($('findSkill').value.toLowerCase()))
  $('totals').textContent=items.length+' distinct files · '+items.reduce((a,x)=>a+x.copies,0)+' paths'
  $('results').replaceChildren()
  for(let item of items.slice(0,max)){
   let row=document.createElement('div'),a=document.createElement('a')
   a.href=src.find(x=>x.repository===item.repo).url.replace('/tree/','/blob/')+'/'+item.path.split('/').map(encodeURIComponent).join('/')
   a.target='_blank';a.rel='noreferrer';a.textContent=item.group+' · '+item.repo+' / '+item.path
   row.append(a)
   let map={Motion:1,Grade:3,Cut:0}
   if(Object.hasOwn(map,item.group)){
    let b=document.createElement('button');b.textContent='Try '+item.group+' preset';row.append(b)
    b.onclick=()=>{$('box').close();$('director').click();$('preset').value=map[item.group];$('preset').onchange();$('check').click()}
   }
   $('results').append(row)
  }
  $('more').hidden=max>=items.length
 }
 $('more').onclick=()=>{max+=20;show()};$('findSkill').oninput=()=>{max=20;show()};show()
}
async function localAsset(file){
 await load(file);let i=media.length-1
 if(db)await new Promise((yes,no)=>{let tx=db.transaction('files','readwrite');tx.oncomplete=yes;tx.onabort=()=>no(Error('Local storage full'));tx.objectStore('files').put(file,i)})
 return i
}
function importPack(){
 panel('Import a resource folder','<p class=tip>Use cleared VideoHive exports or personal media. Images, decoded video and sound go to the vault only. Native After Effects projects, fonts, LUTs and plugins are skipped.</p><input id=folder type=file webkitdirectory multiple><button id=addFiles>Import to vault</button>')
 action('addFiles',async()=>{
  let accepted=0,skip=[]
  for(let file of [...$('folder').files]){
   if(!/^(image|audio|video)\//.test(file.type)){skip.push(file.name);continue}
   try{await localAsset(file);accepted++}catch{skip.push(file.name)}
   report(accepted+' added')
  }
  report(accepted+' imported · '+skip.length+' skipped\n'+skip.slice(0,20).join('\n'))
 })
}
function broll(){
 panel('Generate B-roll','<p class=tip>Generate a still or request a four-second MP4 from the configured provider. Only your prompt is sent. Provider charges can apply.</p><textarea id=bprompt placeholder="Describe an original cutaway"></textarea><button id=createStill>Generate image</button><button disabled id=createVideo>Video offline</button>')
 const button=$('createVideo')
 account().then(a=>{if(a.video){button.disabled=false;button.textContent='Generate video · 4s'}}).catch(()=>{})
 action('createVideo',async()=>{
  const response=await api('video',{prompt:$('bprompt').value})
  const i=await localAsset(new File([await response.blob()],'Generated shot.mp4',{type:'video/mp4'}))
  report('Video added to media vault.')
  if(!button.isConnected)return
  const add=document.createElement('button')
  add.textContent='Append video';add.onclick=()=>{append(i);$('box').close()};$('box').append(add)
 })
 action('createStill',async()=>{
  let {image}=await (await api('broll',{prompt:$('bprompt').value})).json()
  const file=new File([Uint8Array.from(atob(image),x=>x.charCodeAt(0))],'Generated cutaway.png',{type:'image/png'})
  let i=await localAsset(file);report('Added to media vault.');let b=document.createElement('button');b.textContent='Append animated still';b.onclick=()=>{append(i);$('box').close()};$('box').append(b)
 })
}
async function gpuExport(blob){
 const label=$('gpuResult');$('gpu').disabled=true
 try{
  if(!(await account()).gpu)throw Error('GPU service is not connected. Download WebM locally.')
  if(blob.size>90*1048576)throw Error('Cloud render limit is 90 MB.')
  if(!confirm('Send this draft to the configured render server for MP4 encoding?'))return
  const media=uid();label.textContent='Uploading…';await putFile('media/'+media,blob)
  if(confirm('Queue in background? Cancel selects synchronous encoding.')){
   const {job}=await postJSON('render',{media,background:true})
   localStorage.studioJobs=JSON.stringify([job,...JSON.parse(localStorage.studioJobs||'[]')].slice(0,32))
   label.textContent='Queued. Open Production tools → Encoding jobs.';return
  }
  label.textContent='Encoding…';let result=await api('render',{media})
  download(await result.blob(),p.title+'.mp4');label.textContent='Encoded'
 }catch(e){label.textContent=e.message}finally{if($('gpu'))$('gpu').disabled=false}
}
async function cloudSave(){
 let snapshot=structuredClone(p),uses=new Set([...p.clips.map(c=>c.m),p.music,...layers().filter(l=>l.kind!=='text').map(l=>l.m)].filter(n=>n>=6))
 let assets=[]
 for(let m of uses){
  const f=media[m].file
  if(!f||f.size>90*1048576)throw Error('Missing media or file over 90 MB. Keep this project locally.')
  report('Uploading '+f.name)
  let key=uid();await putFile('media/'+key,f)
  assets.push({key,m,name:f.name,type:f.type})
 }
 await putFile('projects/'+uid()+'?name='+encodeURIComponent(snapshot.title),new Blob([JSON.stringify({snapshot,assets})]))
 await cloud();report('New snapshot saved')
}
async function openCloud(id){
 const {snapshot:s,assets}=await (await api('projects/'+id)).json()
 let map=new Map()
 for(let a of assets){
  report('Restoring '+a.name)
  let f=await (await api('media/'+a.key)).blob()
  map.set(a.m,await localAsset(new File([f],a.name,{type:a.type})))
 }
 const remap=n=>n<6?n:map.get(n)
 s.clips.forEach(c=>c.m=remap(c.m));s.music=remap(s.music)
 for(let l of s.layers||[])if(l.kind==='video'||l.kind==='image')l.m=remap(l.m)
 checkpoint();p=s;refresh(0);$('box').close()
}
async function cloud(){
 panel('Private workspace','<p class=tip id=who>Connecting…</p><div class=line><button id=sync disabled>Save cloud snapshot</button><button id=pay disabled>Plan</button></div><div id=results></div>')
 try{
  const a=await account()
  if(!$('who'))return
  $('who').textContent=a.email+' · '+(a.ai?'AI configured':'Local editing')+' · '+(a.gpu?'GPU configured':'Browser rendering')+'. Save uploads the project and its media. Limit 90 MB per file. Restoring adds media to this device.'
  $('sync').disabled=!a.cloud;action('sync',cloudSave)
  if(a.cloud){
   const snapshots=await (await api('projects')).json()
   for(let s of snapshots){
    let b=document.createElement('button');b.textContent=s.name+' · '+new Date(s.date).toLocaleString();b.className='line';b.id='id'+s.id
    $('results').append(b);action(b.id,()=>openCloud(s.id))
   }
   if(!snapshots.length)$('results').textContent='No cloud snapshots yet.'
  }
  if(a.paid){
   let session=new URLSearchParams(location.search).get('session')
   let state=await (await api('billing',{session})).json()
   if(session)history.replaceState(null,'',location.pathname)
   let free=['Free','canceled'].includes(state.status)
   $('pay').disabled=false;$('pay').textContent=free?'View subscription checkout':'Manage · '+state.status
   action('pay',async()=>{let res=await (await api('billing',{action:free?'subscribe':'manage'})).json();if(res.url)location.assign(res.url);else report(res.status)})
  }else $('pay').textContent='Billing offline'
 }catch(e){report(e.message);if($('who'))$('who').textContent='Cloud connection unavailable. Local editing is still available.'}
}
$('cloud').onclick=cloud
if(location.search.includes('session='))window.addEventListener('load',cloud)
function autoEditorTimeline(){
 const v=p.clips.map((c,i)=>({src:media[c.m].name,start:begin(i),dur:c.n,offset:c.offset,stream:0}))
 return {version:'3',templateFile:'',timebase:'24/1',resolution:[cv.width,cv.height],background:'#000000',samplerate:48000,layout:'stereo',langs:[],v:[v],a:[v.filter((x,i)=>media[p.clips[i].m].video)],c:[],sidecar:[]}
}
function importCuts(data){
 if(data.version!=='3'||data.timebase!=='24/1'||data.v?.length!==1||!data.v[0].length||data.v[0].length>1000||data.transitions)throw Error('Expected a 24 fps, single-track Auto-Editor v3 cut list.')
 let start=0
 return data.v[0].map(row=>{
  const name=String(row.src).split(/[\\/]/).pop(),ids=media.map((m,i)=>m.name===name&&!m.audio?i:-1).filter(i=>i>=0)
  if(ids.length!==1)throw Error('Import one matching source first: '+name)
  if(row.start!==start||row.effects?.length||![row.dur,row.offset].every(Number.isSafeInteger)||row.dur<1||row.offset<0||row.dur>864000)throw Error('Remove effects, gaps and overlaps before import.')
  const m=media[ids[0]]
  if(m.video&&row.offset+row.dur>Math.floor(m.el.duration*24))throw Error('Source too short: '+name)
  start+=row.dur
  return {...clip(ids[0]),n:row.dur,offset:row.offset,Push:0}
 })
}
function cuts(){
 panel('Auto-Editor · v3','<p class=tip>Exchange the primary 24 fps cut list only. Source files are matched by exact filename. No layers, sound mix, grades or effects are transferred. Import replaces primary scenes. Other layers stay fixed.</p><div class=line><button id=saveCuts>Export cut list</button><input type=file id=edl accept=".json"><button id=loadCuts>Check cuts</button><button id=replace disabled>Replace scenes</button></div>')
 $('saveCuts').onclick=()=>download(new Blob([JSON.stringify(autoEditorTimeline(),null,2)],{type:'application/json'}),'cuts.v3.json')
 let selectedCuts
 $('edl').onchange=()=>$('replace').disabled=true
 action('loadCuts',async()=>{
  $('replace').disabled=true
  const file=$('edl').files[0]
  if(!file||file.size>2000000)throw Error('Select a JSON file under 2 MB.')
  selectedCuts=importCuts(JSON.parse(await file.text()))
  let n=selectedCuts.reduce((sum,c)=>sum+c.n,0)
  if(layers().some(l=>l.lock&&l.end>n))throw Error('Locked layer exceeds new film duration.')
  report(selectedCuts.length+' shots · '+n+' frames');$('replace').disabled=false
 })
 $('replace').onclick=()=>{checkpoint();p.clips=selectedCuts;refresh(0);$('box').close()}
}
const players=new Map()
function overlayPlayer(layer){
 const src=media[layer.m].el
 let player=players.get(layer.id)
 if(!player||player.src!==src.src){
  player?.pause()
  player=document.createElement('video')
  player.muted=true;player.playsInline=true;player.preload='auto';player.src=src.src
  player.onloadeddata=player.onseeked=()=>{if(!playing&&layers().some(x=>x.id===layer.id))paint()}
  players.set(layer.id,player)
 }
 if(player.readyState<2)return null
 const ramp=rampPosition(t-layer.start,layer.end-layer.start,layer.rateIn,layer.rateOut)
 player.playbackRate=ramp.rate
 const target=((ramp.position+(layer.sourceIn||0))/24)%player.duration
 if(!player.seeking&&Math.abs(player.currentTime-target)>(playing?.12:.015))player.currentTime=target
 if(playing&&player.paused)player.play().catch(()=>{})
 return player
}
function pauseLayers(all=false){
 for(let [id,player] of players){
  const l=layers().find(v=>v.id===id)
  if(all||!l||l.mute||t<l.start||t>=l.end)player.pause()
  if(!l){player.removeAttribute('src');player.load();players.delete(id)}
 }
}
function fitMinute(clips){
 if(clips.length>1440)throw Error('More shots than available frames.')
 const caps=clips.map(c=>media[c.m].video?Math.floor(media[c.m].el.duration*24)-c.offset:1440)
 if(caps.reduce((x,y)=>x+y,0)<1440)throw Error('Need 60 seconds of usable source footage. Add more clips or stills.')
 let left=1440
 const order=caps.map((n,i)=>i).sort((a,b)=>caps[a]-caps[b])
 for(let [k,i] of order.entries()){
  clips[i].n=Math.min(caps[i],Math.floor(left/(order.length-k)));left-=clips[i].n
 }
 return clips
}
const surface=document.createElement('canvas')
function projectPlane(l,a,w,h,texture){
 const source=media[l.m],text=l.kind==='text'
 let tw=text?w:source.w,th=text?Math.ceil(w*.12):source.h
 if(text){
  if(surface.width!==tw||surface.height!==th){surface.width=tw;surface.height=th}
  const q=surface.getContext('2d');q.clearRect(0,0,tw,th);q.font='bold '+Math.round(w*.043)+'px '+l.font
  q.fillStyle=l.color;q.textAlign='center';q.textBaseline='middle';q.fillText(l.text,tw/2,th/2,w*.93);texture=surface
 }
 const r=2*Math.PI*(t-l.start)/Math.max(1,l.end-l.start),scale=text?1:Math.min(w*.32/tw,h*.32/th)
 const cos=Math.cos(r),sin=Math.sin(r),z=tw*1.6
 if(Math.abs(cos)<.002)return
 ctx.save()
 if(cos<0)ctx.scale(-1,1)
 const count=Math.min(320,tw)
 function project(x){const X=x-tw/2;return X*Math.abs(cos)*scale*z/(z+X*sin)}
 for(let j=0;j<count;j++){
  let x=j*tw/count,end=(j+1)*tw/count,dy=th*scale*z/(z+(x-tw/2)*sin)
  ctx.drawImage(texture,x,0,end-x,th,project(x),-dy/2,project(end)-project(x)+.45,dy)
 }
 ctx.restore()
}

// Return onset times in seconds. Keep the loop period fractional until frame rounding.
function accents(data,rate){
 const hop=Math.max(1,Math.round(rate/100)),peaks=[]
 let baseline=0,previous=0
 for(let i=0;i<data.length;i+=hop){
  let power=0
  for(let j=i;j<Math.min(i+hop,data.length);j++)power+=data[j]*data[j]
  let level=Math.sqrt(power/hop),time=i/rate
  if(level>.025&&level>baseline*1.7&&level>previous*1.25&&time-(peaks.at(-1)??-1)>.14)peaks.push(time)
  baseline=.9*baseline+.1*level;previous=level
 }
 return peaks
}
function alignCuts(clips,peaks,period){
 let end=0,count=0
 for(let i=0;i<clips.length-1;i++){
  const a=clips[i],b=clips[i+1]
  end+=a.n
  const room=c=>(media[c.m].video?Math.floor(media[c.m].el.duration*24)-c.offset:1440)-c.n
  let best=null
  for(let d=-8;d<=8;d++){
   if(a.n+d<6||b.n-d<6||d>room(a)||-d>room(b))continue
   const time=(end+d)/24
   if(peaks.some(x=>Math.abs(time-x-Math.max(0,Math.round((time-x)/period))*period)<=1/48)
     &&(best===null||Math.abs(d)<Math.abs(best)))best=d
  }
  if(best!==null){a.n+=best;b.n-=best;end+=best;count++}
 }
 return count
}
async function syncMusic(clips){
 const m=media[p.music]
 if(!m?.audio||!m.file)throw Error('Add a soundtrack first.')
 if(m.el.duration>300||m.file.size>24000000)throw Error('Use up to five minutes of music under 24 MB.')
 const ctx=new OfflineAudioContext(1,1,16000)
 const buffer=await ctx.decodeAudioData(await m.file.arrayBuffer())
 const peaks=accents(buffer.getChannelData(0),buffer.sampleRate)
 const count=alignCuts(clips,peaks,buffer.duration)
 if(!count)throw Error('No strong accents near these cuts. Try a different pace or soundtrack.')
 return count
}

// Keep shot chronology separate from summary statistics.
function sequencePlan(steps,source=p.clips){
 if(!Array.isArray(steps)||!steps.length||steps.length>100)throw Error('Use 1–100 steps.')
 const edits=steps.map(s=>validate(JSON.stringify(s)))
 const clips=structuredClone(source)
 for(const [i,c] of clips.entries()){
  const {name,seconds,...fields}=edits[i%edits.length]
  Object.assign(c,fields)
  const cap=media[c.m].video?Math.floor(media[c.m].el.duration*24)-c.offset:1440
  if(seconds!==undefined)c.n=Math.min(cap,Math.round(seconds*24))
  if(c.n<1)throw Error('No usable frames in scene '+(i+1))
 }
 const total=clips.reduce((s,c)=>s+c.n,0)
 if(layers().some(l=>l.lock&&l.end>total))throw Error('A locked layer extends beyond this edit.')
 return clips
}
function runSequence(prefill){
 panel('Run a shot sequence','<p class=tip>Each JSON recipe controls one scene. The list repeats across the timeline. Only approved editor fields run locally.</p><textarea id=shotBrief rows=2 placeholder="Start energetic, slow down for the final reveal"></textarea><select aria-label="AI model" id=shotModel><option value="">Select model</option></select><button id=shotAI disabled>AI planner offline</button><p class=tip>AI uses your brief and each clip’s type and duration. No files or filenames are sent. Provider charges may apply.</p><button id=external>Prepare prompt for any LLM</button><textarea id=portable rows=5 readonly hidden></textarea><input id=seqFile type=file accept=".json,.md"><textarea id=steps rows=7></textarea><button id=reviewSteps>Review sequence</button><button id=commitSteps disabled>Apply sequence</button>')
 const box=$('steps'),ok=$('commitSteps')
 box.value=JSON.stringify(Array.isArray(prefill)?prefill:[{seconds:1.5,look:'Amber',Push:12},{seconds:3,look:'Original',Push:3}],null,2)
 let draft
 const planner=$('shotAI')
 populateModels($('shotModel'),planner)
 $('external').onclick=()=>{
  const out=$('portable')
  out.hidden=false
  out.value=portableBrief($('shotBrief').value,p.clips)
  out.select()
  report('Copy this prompt to your preferred model. Paste its JSON over the example below and click Review sequence.')
 }
 action('shotAI',async()=>{
  const shots=p.clips.map(c=>({type:media[c.m].video?'video':'still',seconds:c.n/24}))
  if(shots.length>100)throw Error('Use at most 100 shots.')
  const prompt=$('shotBrief').value
  const {recipe}=await (await api('direct',{prompt,shots,planner:$('shotModel').value})).json()
  if(!box.isConnected)return
  const edits=JSON.parse(recipe)
  if(!Array.isArray(edits)||edits.length!==shots.length)throw Error('AI returned the wrong number of shots.')
  sequencePlan(edits)
  box.value=JSON.stringify(edits,null,2);box.oninput();$('reviewSteps').click()
 })
 box.oninput=()=>{draft=null;ok.disabled=true;report('')}
 $('seqFile').onchange=async e=>{
  box.oninput()
  const file=e.target.files[0]
  if(!file||file.size>30000)return report('Choose a file under 30 KB.')
  const raw=await file.text()
  box.value=raw.match(/```json\s+([\s\S]*?)```/i)?.[1]||raw
  box.oninput()
 }
 action('reviewSteps',()=>{
  box.oninput()
  if(box.value.length>30000)throw Error('Sequence too long.')
  draft=sequencePlan(JSON.parse(box.value.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'')))
  report(draft.map((c,i)=>(i+1)+' · '+c.look+' · '+(c.n/24).toFixed(2)+'s · push '+c.Push).join('\n'))
  ok.disabled=false
 })
 ok.onclick=()=>{if(draft){checkpoint();p.clips=draft;$('box').close();refresh()}}
}
function dust(f,w,h){
 ctx.save()
 ctx.globalCompositeOperation='screen'
 for(let i=1;i<=190;i++){
  const z=1+((i*37+10000-(f%1000)*.1)%100)/10
  const x=w*(.5+Math.sin(i*7.23+f*.003)*2/z)
  const y=h*(.5+Math.cos(i*33.15+f*.002)*2/z)
  ctx.fillStyle='rgba(255,229,179,'+(.72/z)+')'
  ctx.beginPath();ctx.arc(x,y,w*.005/z,0,Math.PI*2);ctx.fill()
 }
 ctx.restore()
}
function chatPlan(){
 panel('Edit with ChatGPT','<p class=tip>Share shot types and durations only with your private workspace. Codes expire in one hour. Keep this dialog open while using the ATELIER plugin in ChatGPT.</p><button id=startChat>Create code</button><textarea readonly rows=5 id=chatPrompt></textarea><button disabled id=getChat>Load draft</button>')
 let code,original
 const prompt=$('chatPrompt'),loadDraft=$('getChat')
 action('startChat',async()=>{
  loadDraft.disabled=true
  if(p.clips.length>100)throw Error('Use up to 100 scenes.')
  original=JSON.stringify(p.clips)
  const shots=p.clips.map(c=>({type:media[c.m].video?'video':'still',seconds:c.n/24}))
  code=(await (await api('plans',{shots})).json()).code
  prompt.value='Use ATELIER read_timeline with code '+code+', then propose_cut for a warm cinematic reel with a fast opening and a slower ending. Keep all shots in order.'
  loadDraft.disabled=false
  report('Copy the prompt into ChatGPT. Change the creative brief as needed.')
 })
 action('getChat',async()=>{
  const {steps}=await (await api('plans',{code})).json()
  if(!steps)throw Error('No draft yet. Ask ChatGPT to save a proposal.')
  if(!prompt.isConnected)return
  if(original!==JSON.stringify(p.clips))throw Error('Timeline changed. Create a new code.')
  sequencePlan(steps)
  runSequence(steps);$('reviewSteps').click()
 })
}
async function populateModels(select,button){
 try{
  const {planners=[]}=await account()
  for(const {id,label} of planners)select.add(new Option(label,id))
  if(!planners.length){const o=new Option('API offline · manual prompt in Run sequence','');o.disabled=true;select.add(o)}
  if(button){
   select.onchange=()=>{button.disabled=!select.value;button.textContent=select.value?'Draft with AI':'Select model'}
   if(planners.length)select.onchange()
  }
 }catch{}
}
function portableBrief(brief,clips){
 const shots=clips.map(c=>({type:media[c.m].video?'video':'still',seconds:c.n/24}))
 return 'Plan a video edit. Return only a JSON array of exactly '+shots.length+' nonempty objects, one per input shot in order. Allowed fields: seconds (0.25–60), Push (0–50), look (Original, Amber, Noir, Frost), transition (Cut, Fade, Flash, Slide), motion (Still, Fade, Rise), Exposure (20–180), Saturation (0–200). No explanations.\n'+JSON.stringify({brief,shots})
}

function pickRoute(mode,brief,n,a,b){
 if(mode==='compare'||mode==='team')return [a,b]
 if(mode==='budget'){
  if(![a,b].every(x=>Number.isFinite(x.rate)&&x.rate>=0))throw Error('Enter both blended prices.')
  return [a.rate<=b.rate?a:b]
 }
 if(mode==='auto')return [n>12||brief.length>140||/scene.by.scene|narrative|story|multiple|montage|contrast|chapter|kahani/i.test(brief)?b:a]
 return [a]
}
function combineRoles(cut,grade){
 if(cut.length!==grade.length)throw Error('Scene counts differ.')
 return cut.map((step,i)=>{
  const result={...step}
  for(const field of ['Exposure','Contrast','Saturation','Warmth','look','overlay'])
   if(Object.hasOwn(grade[i],field))result[field]=grade[i][field]
  return result
 })
}
function ruleDraft(brief,shots,style){
 const edits=interpret(brief)
 return shots.map((s,i)=>({
  look:style==='pulse'?'Frost':'Amber',Push:style==='pulse'?12:5,
  transition:style==='pulse'?'Cut':'Fade',...edits,seconds:clamp(edits.seconds??(style==='pulse'?(i%3===0?1.25:2):Math.min(s.seconds,4)),.25,60)
 }))
}
function modelStudio(){
 const slot=k=>'<fieldset><legend>'+k+(k==='A'?' · quick / timing':' · complex / grade')+'</legend><select aria-label="Route '+k+'" id="route'+k+'"><option value="soft">Local rules · Film</option><option value="pulse">Local rules · Pulse</option><option value="personal">My API key</option></select><div hidden id="own'+k+'"><select aria-label="Provider '+k+'" id="provider'+k+'"><option value="openai">OpenAI</option><option value="anthropic">Claude</option><option value="gemini">Gemini</option><option value="router">OpenRouter</option></select><input id="model'+k+'" placeholder="Exact model ID"><input type=password autocomplete=off id="key'+k+'" placeholder="One-run API key"></div><label>USD / 1M tokens · blended<input id="rate'+k+'" type=number min=0 step=any placeholder="Enter rate"></label></fieldset>'
 panel('Model studio','<textarea id=labBrief rows=2 placeholder="Describe your edit">Warm reel</textarea><select id=labMode aria-label="Planning mode"><option value=auto>Auto · quick or complex</option><option value=single>Only A</option><option value=budget>Cost optimizer · lowest rate</option><option value=team>Team · A timing + B grade</option><option value=compare>Compare both drafts</option></select><div class=labGrid>'+slot('A')+slot('B')+'</div><p class=tip>Local rules work offline. Ollama appears on configured local installs. Remote calls send brief, scene types and lengths. Personal keys pass through the studio server to the selected provider for one run. Charges may apply.</p><p id=routeInfo></p><button class=accent id=labRun>Build drafts</button><div class=labGrid id=labResults></div>')
 const root=$('labResults'),brief=$('labBrief'),mode=$('labMode'),keys=['A','B']
 const shots=p.clips.map(c=>({type:media[c.m].video?'video':'still',seconds:c.n/24}))
 $('routeB').value='pulse'
 for(const k of keys){
  const input=$('key'+k),wipe=()=>{input.value=''}
  $('provider'+k).onchange=wipe
  $('route'+k).onchange=wipe
  $('box').addEventListener('close',wipe,{once:true})
 }
 account().then(a=>{
  if(!root.isConnected)return
  for(const k of keys)for(const r of a.planners||[])$('route'+k).add(new Option(r.label,r.id))
 }).catch(()=>{})
 let rev=0
 function chosen(){
  const slots=keys.map(k=>{
   const id=$('route'+k).value,price=$('rate'+k),local=['soft','pulse'].includes(id)
   $('own'+k).hidden=id!=='personal'
   price.disabled=local
   return {k,id,local,rate:local?0:price.value===''?NaN:Number(price.value)}
  })
  return pickRoute(mode.value,brief.value,shots.length,...slots)
 }
 function update(){
  rev++;root.replaceChildren();report('')
  try{
   const selection=chosen()
   $('routeInfo').textContent=selection.map(x=>x.k+' · '+(x.id==='personal'?$('provider'+x.k).selectedOptions[0].textContent+' / '+$('model'+x.k).value:$('route'+x.k).selectedOptions[0].textContent)+(x.local?' · $0':Number.isFinite(x.rate)?' · ~$'+((250+brief.value.length/3+shots.length*65)*x.rate/1e6).toFixed(6):' · price unknown')).join('  +  ')+' · '+selection.filter(x=>!x.local).length+' model calls. Estimates only.'
  }catch(e){$('routeInfo').textContent=e.message}
 }
 for(const field of $('box').querySelectorAll('input,select,textarea'))field.oninput=update
 update()
 action('labRun',async()=>{
  update()
  const stamp=rev,selection=chosen(),prompt=brief.value.trim(),team=mode.value==='team'
  if(!prompt||prompt.length>1450||!shots.length||shots.length>100)throw Error('Use 1–100 shots and a brief of 1–1450 characters.')
  for(const s of selection)if(s.id==='personal'){
   const k=s.k
   s.personal={provider:$('provider'+k).value,model:$('model'+k).value.trim(),token:$('key'+k).value.trim()}
   if(!/^[a-zA-Z0-9_.:/@+-]{1,160}$/.test(s.personal.model)||!/^[!-~]{8,512}$/.test(s.personal.token))throw Error('Check model and API key for '+k)
  }
  for(const k of keys)$('key'+k).value=''
  report('Planning…')
  const results=await Promise.allSettled(selection.map(async s=>{
   if(s.local)return ruleDraft(prompt,shots,s.id)
   const role=team?(s.k==='A'?' Focus on pacing, transitions and camera motion.':' Focus on colour, exposure and overlays. Use a look per shot.'):''
   const result=await (await api('direct',{prompt:prompt+role,shots,planner:s.id,personal:s.personal})).json()
   return JSON.parse(result.recipe)
  }))
  if(!root.isConnected||stamp!==rev)return
  function show(label,steps){
   const clips=sequencePlan(steps),card=document.createElement('section'),title=document.createElement('strong'),details=document.createElement('pre'),use=document.createElement('button')
   title.textContent=label+' · '+(clips.reduce((n,c)=>n+c.n,0)/24).toFixed(2)+'s'
   details.textContent=clips.map((c,i)=>(i+1)+' · '+(c.n/24).toFixed(2)+'s · '+c.look+' · '+c.transition+' · push '+c.Push+' · exposure '+c.Exposure+' · saturation '+c.Saturation).join('\n')
   use.textContent='Review '+label
   use.onclick=()=>{runSequence(steps);$('reviewSteps').click()}
   card.append(title,details,use);root.append(card)
  }
  report(results.map((r,i)=>r.status==='rejected'?selection[i].k+' · '+r.reason.message:'').filter(Boolean).join('\n'))
  if(team&&results.every(r=>r.status==='fulfilled'))show('Team',combineRoles(results[0].value,results[1].value))
  results.forEach((r,i)=>{if(r.status==='fulfilled')show(selection[i].k,r.value)})
 })
}
