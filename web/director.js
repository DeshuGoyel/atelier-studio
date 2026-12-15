// Select a continuous window in each chronological chapter, preserving source order.
function selectHighlights(samples,frames,target,pace){
 if(![frames,target,pace].every(Number.isSafeInteger)||pace<12||target<24||target>frames||!samples.length)throw Error('Choose a duration within the source length.')
 const count=Math.min(samples.length,Math.max(1,Math.round(target/pace)))
 const rows=[]
 for(let i=0;i<count;i++){
  const start=Math.floor(i*target/count),n=Math.floor((i+1)*target/count)-start
  const lo=Math.floor(frames*i/count),hi=Math.floor(frames*(i+1)/count)-n
  const group=samples.slice(Math.floor(i*samples.length/count),Math.floor((i+1)*samples.length/count))
  let offset=lo,best=-Infinity
  for(const s of group){
   const a=Math.max(lo,Math.min(hi,Math.round(s.time*24-n/2)))
   const inside=group.filter(x=>x.time*24>=a&&x.time*24<a+n)
   const score=inside.reduce((v,x)=>v+x.score,0)/(inside.length||1)
   if(inside.length&&score>best){best=score;offset=a}
  }
  const last=rows.at(-1)
  if(last&&last.offset+last.n===offset)last.n+=n
  else rows.push({start,offset,n})
 }
 return rows
}
if(typeof document!=='undefined')$('autoHighlights').onclick=()=>{
 panel('ATELIER Director · Highlights',`<p class=tip>Choose one video. The local editor compares exposure and detail across chapters, keeps the original order and trims weaker sections. Cuts may interrupt speech. Local mode keeps media on this device.</p>
 <select id=sourceHighlight></select><div class=line><label>Output seconds <input id=cutLength type=number min=1 max=120 value=15></label>
 <select id=cutPace><option value=48>Fast · 2s</option><option value=96>Story · 4s</option><option value=144>Slow · 6s</option></select></div>
 <label><input id=quietEdges type=checkbox> Prefer quieter cut points (up to 10 minutes)</label>
 <label>Protect dialogue · optional original SRT <input id=cueGuard type=file accept=".srt"></label>
 <p class=tip>Adjust cuts by up to 0.5s. SRT blocks cuts inside cues. Quiet audio alone cannot identify words.</p>
 <details open><summary>Style & sound</summary>
 <input id=reelBrief placeholder="Warm, cinematic, slow fade" maxlength=600>
 <select id=reelModel aria-label="Style planner"><option value=local>Local rules</option><option value=smart>Auto · vision if available, otherwise local</option></select>
 <label>Reference video · pace and grade override brief <input type=file accept="video/*" id=reelRef></label>
 <div class=line><select id=reelFx aria-label="Effect"><option>None</option><option>Film</option><option>Prism</option><option>Dust</option></select>
 <label><input type=checkbox id=reelChime> Sound cues at cuts</label></div></details>
 <details><summary>Cutaways, captions & template</summary>
 <label>Silent B-roll from vault · one per alternate shot<select multiple size=3 id=reelRoll></select></label>
 <label><input id=reelSubs type=checkbox> Add caption layers from protected SRT</label>
 <label>AE bridge or Lottie JSON · insert at opening <input type=file id=reelAE accept=".json"></label>
 <p class=tip>Import linked template assets first. Generate one silent cutaway from your brief. Keep this window open or resume in AI B-roll.</p></details>
 <div class=line><select id=reelProvider aria-label="B-roll model"><option value=kling>Kling 3.0</option><option value=seedance>Seedance 2.0</option><option value=runway>Runway Gen-4.5</option><option value=luma>Luma Ray 2 · Replicate</option><option value=veo>Veo 3.1 Fast · 8s</option></select><button disabled id=reelGenerate>Generate B-roll</button><button disabled id=reelFetch>Check & add</button></div>
 <p id=reelJob></p><a id=reelLink hidden target=_blank rel="noopener noreferrer">Download result ↗</a>
 <p id=reelCloud class=tip></p>
 <p>Applying replaces the main track. Independent layers stay at their original times.</p><div class=line><button id=scanSource>Find highlights</button><button disabled class=accent id=acceptHighlights>Apply cut</button></div>`)
 const source=$('sourceHighlight'),accept=$('acceptHighlights')
 media.forEach((m,i)=>{if(m.video&&m.file)source.add(new Option(m.name,i,false,i===selected()?.m))})
 if(!source.options.length){report('Import a video first.');$('scanSource').disabled=true;return}
 const roll=$('reelRoll'),model=$('reelModel')
 $('reelChime').checked=!!p.foley
 function options(){
  roll.replaceChildren()
  media.forEach((a,i)=>{if(a.video&&a.file&&i!==+source.value)roll.add(new Option(a.name,i))})
 }
 options();source.onchange=options
 let vision=false,job
 const generate=$('reelGenerate'),fetchJob=$('reelFetch'),status=$('reelJob'),link=$('reelLink')
 action('reelGenerate',async()=>{
  if(job)throw Error('Finish the current generation first.')
  const brief=$('reelBrief').value.trim()
  if(!brief)throw Error('Describe your cutaway in the brief first.')
  const prompt='A single continuous cinematic cutaway, no text or logos. '+brief
  if(!confirm(paidVideoPrompt($('reelProvider').value)+'\n'+prompt))return
  const r=await postJSON('higgsfield',{op:'submit',model:$('reelProvider').value,ratio:cv.width>cv.height?'16:9':'9:16',sound:false,prompt})
  job=r.job
  try{
   const key='atelier:hf:recent',ids=JSON.parse(studioStorage.getItem(key)||'[]')
   studioStorage.setItem(key,JSON.stringify([job,...ids].slice(0,30)))
  }catch{}
  status.textContent='Submitted · '+job
  fetchJob.disabled=false
 })
 action('reelFetch',async()=>{
  if(!job)return
  const r=await postJSON('higgsfield',{op:'check',job})
  status.textContent=r.status
  if(['failed','nsfw','canceled'].includes(r.status)){job=null;return}
  if(r.status!=='completed'||!accept.isConnected)return
  if(!r.canImport){
   link.href=r.url;link.hidden=false
   status.textContent='Download and import through the vault. Direct import is disabled for this host.'
   return
  }
  const blob=await (await api('higgsfield',{op:'import',job})).blob()
  if(!accept.isConnected)return
  const m=await localAsset(new File([blob],'Cutaway-'+job+'.mp4',{type:'video/mp4'}))
  job=null
  roll.add(new Option(media[m].name,m,true,true))
  rev++;accept.disabled=true
  status.textContent='Selected in the vault. Run Find highlights to place it.'
 })
 account().then(a=>{
  if(!accept.isConnected)return
  bindVideoModels($('reelProvider'),generate,a)
  vision=!!a.vision
  if(vision)model.add(new Option('OpenAI · vision','frames'))
  for(const x of a.planners||[])model.add(new Option(x.label,x.id))
  $('reelCloud').textContent=a.gpu&&a.cloud?'Export → Record draft → GPU for background MP4 encoding.':'Local WebM export available. Cloud encoding offline.'
 }).catch(()=>{})
 let rev=0,proposal
 for(const el of $('box').querySelectorAll('input,select'))el.oninput=()=>{rev++;accept.disabled=true}
 action('scanSource',async()=>{
  const version=++rev,m=+source.value,v=media[m],seconds=v.el.duration,target=Number($('cutLength').value)*24,pace=+$('cutPace').value
  accept.disabled=true
  if(!Number.isFinite(seconds)||target>seconds*24||target<24||target>2880||!Number.isInteger(target))throw Error('Choose 1–120 seconds within your footage.')
  if(layers().some(l=>l.lock&&l.end>target))throw Error('A locked layer extends past the new end.')
  const live=()=>version===rev&&accept.isConnected&&$('box').open
  const brief=$('reelBrief').value.trim(),ref=$('reelRef').files[0],ae=$('reelAE').files[0]
  const subs=$('reelSubs').checked,fx=$('reelFx').value,foley=$('reelChime').checked
  const assets=Array.from(roll.selectedOptions,x=>({m:+x.value,duration:media[+x.value].el.duration}))
  let reference,template=[]
  const started=performance.now()
  const guard=$('cueGuard').files[0]
  if(guard?.size>1000000)throw Error('Choose SRT or JSON under 1 MB.')
  const cues=guard?parseSourceSrt(await guard.text()):[]
  if(guard&&!cues.some(c=>c.start<seconds))throw Error('Subtitle times fall outside this video.')
  if(subs&&!guard)throw Error('Choose a source SRT for captions.')
  if(ae){
   if(ae.size>4000000)throw Error('Use a bridge file up to 4 MB.')
   const data=JSON.parse((await ae.text()).replace(/^\uFEFF/,''))
   const decoded=decodeTemplate(data)
   if(decoded.skipped||decoded.flatten)throw Error('Contains unsupported layers. Review with AE & Lottie templates first.')
   template=decoded.layers.map(l=>{
    if(!Number.isInteger(l.start)||!Number.isInteger(l.end)||l.start<0||l.start>=l.end||l.end>target)throw Error('Template does not fit the requested duration.')
    return {...linkedLayer(l,media),start:l.start,end:l.end}
   })
  }
  if(ref){
   report('Sampling reference pace and colour…')
   reference=profile(await videoSamples(ref,96,30))
  }
  if(!live())return
  let pcm
  if($('quietEdges').checked){
   if(seconds>600||v.file.size>200000000)throw Error('Quiet cut analysis supports up to 10 minutes and 200 MB.')
   report('Analysing audio locally…')
   try{
    const decoded=await new OfflineAudioContext(1,1,16000).decodeAudioData(await v.file.arrayBuffer())
    pcm=decoded.getChannelData(0)
   }catch{throw Error('Cannot decode audio. Disable quiet cuts or use an MP4 with AAC audio.')}
  }
  if(version!==rev||accept!==$('acceptHighlights'))return
  const samples=await videoSamples(v.file,Math.min(240,Math.ceil(seconds*3)),seconds,(i,n)=>{
   if(version!==rev||accept!==$('acceptHighlights'))throw Error('Scan stopped.')
   report('Checking frame '+i+' / '+n)
  })
  if(version!==rev||accept!==$('acceptHighlights'))return
  let rows=selectHighlights(samples,Math.floor(seconds*24),target,reference?.style.seconds?Math.round(reference.style.seconds*24):pace)
  if(pcm||guard)rows=protectDialogue(rows,Math.floor(seconds*24),pcm,cues)
  const cuts=rows.map(({offset,n})=>({...clip(m),offset,n,Push:0}))
  const route=reelRoute(model.value,cuts.length,vision)
  const captions=subs?mapCaptions(cues,cuts,m).map(row=>({...row,speech:true,id:uid(),kind:'text',m:null,keys:[{...base,Y:82,frame:0}],font:'Arial',color:'#ffffff',ease:'Smooth'})):[]
  const inserts=cutawayLayers(cuts,assets)
  const steps=await styleReel(cuts,route,brief,live)
  if(!live())return
  const clips=finishReel(cuts,steps,reference,fx)
  proposal={clips,foley,layers:[...inserts,...layers(),...template,...captions]}
  report(route+' · '+inserts.length+'/'+assets.length+' cutaways · '+captions.length+' captions · '+template.length+' template layers'+(reference?' · '+reference.cuts+' reference cuts':'')+'\n'+(guard?'SRT protected · ':'')+(pcm?'Quiet cuts · ':'')+rows.length+' shots · '+target/24+'s · analysed in '+((performance.now()-started)/1000).toFixed(1)+'s\n'+rows.map(r=>(r.offset/24).toFixed(2)+'s → '+((r.offset+r.n)/24).toFixed(2)+'s').join('\n'))
  accept.disabled=false
 })
 accept.onclick=()=>{checkpoint();Object.assign(p,proposal);t=0;$('box').close();refresh(0)}
}

function wordCaptions(words,clips,m){
 if(!Array.isArray(words)||!words.length||words.length>10000)throw Error('Expected 1–10000 timestamped words.')
 let prev=-1
 const items=words.map(({word,start,end})=>{
  if(typeof word!=='string'||!word.trim()||word.length>150||!Number.isFinite(start)||!Number.isFinite(end)||start<0||start<prev||end<=start)throw Error('Use ordered word, start and end values in seconds.')
  prev=start
  const a=Math.round(start*24)
  return {a,b:Math.max(a+1,Math.round(end*24)),word:word.trim()}
 })
 const rows=[]
 let cursor=0
 for(const c of clips){
  let row
  if(c.m===m)for(const {a,b,word} of items){
   if(a>=c.offset+c.n)break
   if(b<=c.offset)continue
   const start=cursor+Math.max(0,a-c.offset),end=cursor+Math.min(c.n,b-c.offset)
   if(!row||start-row.end>12||row.timing.starts.length>=4){
    if(row)row.end=Math.min(row.end,start)
    row={start,end,text:'',timing:{starts:[]}}
    rows.push(row)
    if(rows.length>300)throw Error('More than 300 captions. Use a shorter cut.')
   }
   row.end=Math.max(row.end,end)
   row.text=row.timing.text=(row.text+' '+word).trim()
   for(const token of word.split(/\s+/))row.timing.starts.push(start-row.start)
  }
  cursor+=c.n
 }
 return rows
}
function mapCaptions(segments,clips,m){
 const out=[]
 let cursor=0
 for(const c of clips){
  if(c.m===m)for(const s of segments){
   if(!Number.isFinite(s.start)||!Number.isFinite(s.end)||typeof s.text!=='string'||!s.text.trim())continue
   const start=Math.max(0,Math.round(s.start*24)-c.offset),end=Math.min(c.n,Math.round(s.end*24)-c.offset)
   if(end>start)out.push({start:cursor+start,end:cursor+end,text:s.text.trim()})
   if(out.length>300)throw Error('More than 300 captions. Use a shorter sequence.')
  }
  cursor+=c.n
 }
 return out
}
if(typeof document!=='undefined')$('speechStudio').onclick=async()=>{
 panel('Voice & captions',`<h3>Whisper · timed text</h3><p class=tip>Transcribes the selected scene’s full source video (MP4 or WebM up to 24 MB). Captions follow its trims across the timeline. Review text at cut boundaries.</p>
 <label>Local SRT or JSON array of {word, start, end} in seconds <input type=file id=localSubs accept=".srt,.json"></label><button disabled id=listenClip>Transcribe source</button><button disabled id=writeSubs>Add caption layers</button>
 <h3>ElevenLabs · narration</h3><textarea rows=3 id=voiceText maxlength=1000 placeholder="Enter narration in Hindi or English"></textarea><button disabled id=makeVoice>Create MP3 in media</button><p id=voiceState class=tip>Checking services…</p>`)
 const state=$('voiceState'),apply=$('writeSubs'),listen=$('listenClip'),voice=$('makeVoice')
 const flags=await account().catch(()=>({}))
 if(state!==$('voiceState'))return
 const m=selected()?.m,file=media[m]?.file
 state.textContent='Whisper '+(flags.whisper?'connected to server configuration':'offline')+' · ElevenLabs '+(flags.voice?'configured':'offline')+'. Select a video scene for captions. Paid services require confirmation.'
 listen.disabled=!flags.whisper||!media[m]?.video||!file
 voice.disabled=!flags.voice
 let rows,stamp
 $('localSubs').onchange=async e=>{
  apply.disabled=true
  try{
   const f=e.target.files[0]
   if(!f||f.size>1000000||!media[m]?.video)throw Error('Select a video scene and SRT or JSON under 1 MB.')
   const raw=await f.text()
   rows=/[.]json$/i.test(f.name)?wordCaptions(JSON.parse(raw),p.clips,m):mapCaptions(parseSourceSrt(raw),p.clips,m)
   stamp=JSON.stringify(p.clips)
   report(rows.length+' matching captions · '+(rows[0]?.text||'Check the source timing.'))
   apply.disabled=!rows.length
  }catch(err){report(err.message)}
 }
 action('listenClip',async()=>{
  apply.disabled=true
  if(file.size>24000000||!['video/mp4','video/webm'].includes(file.type))throw Error('Choose an MP4 or WebM up to 24 MB.')
  if(!confirm('Send the full source file, including trimmed material, to OpenAI for paid transcription?'))return
  const r=await fetch('/api/transcribe',{method:'POST',headers:{'x-studio':'1'},body:file})
  const data=await r.json()
  if(!r.ok)throw Error(data.error)
  if(state!==$('voiceState'))return
  stamp=JSON.stringify(p.clips)
  rows=data.words?.length?wordCaptions(data.words,p.clips,m):mapCaptions(data.segments,p.clips,m)
  report(rows.length+' matching captions\n'+rows.slice(0,5).map(x=>x.text).join('\n'))
  apply.disabled=!rows.length
 })
 action('writeSubs',async()=>{
  if(stamp!==JSON.stringify(p.clips))throw Error('Timeline changed. Scan again.')
  checkpoint()
  ;(p.layers??=[]).push(...rows.map(row=>({...row,speech:true,id:uid(),kind:'text',m:null,keys:[{...base,Y:82,frame:0}],font:'Arial',color:'#ffffff',ease:'Smooth'})))
  $('box').close();refresh(index)
 })
 action('makeVoice',async()=>{
  const text=$('voiceText').value.trim()
  if(!text||!confirm('Send this text to ElevenLabs for paid narration?'))return
  const blob=await (await api('narrate',{text})).blob()
  await localAsset(new File([blob],'Narration-'+Date.now()+'.mp3',{type:'audio/mpeg'}))
  report('Added to media. Selecting the MP3 will replace the soundtrack.')
 })
}

function parseSourceSrt(text){
 const blocks=text.trim().replaceAll('\r','').split(/\n[ \t]*\n+/)
 if(blocks.length>1000)throw Error('Choose at most 1000 subtitle cues.')
 function time(s){
  const m=/^(\d{1,3}):([0-5]\d):([0-5]\d)[,.](\d{3})$/.exec(s)
  if(!m)throw Error('Invalid subtitle timestamp.')
  return +m[1]*3600 + +m[2]*60 + +m[3] + +m[4]/1000
 }
 return blocks.map(block=>{
  const lines=block.split('\n')
  if(/^\d+$/.test(lines[0].trim()))lines.shift()
  const [a,b]=lines.shift().trim().split(/\s+-->\s+/)
  const start=time(a),end=time(b),text=lines.join(' ').trim()
  if(end<=start||!text||text.length>500)throw Error('Check cue length and end time.')
  return {start,end,text}
 })
}

// Relative audio energy around a 24 fps edit boundary, in dBFS.
function boundaryLevel(pcm,frame){
 const center=Math.round(frame*16000/24)
 const lo=Math.max(0,center-800),hi=Math.min(pcm.length,center+800)
 if(lo>=hi)return 0
 let power=0
 for(let i=lo;i<hi;i++)power+=pcm[i]*pcm[i]
 return Math.max(-80,10*Math.log10(power/(hi-lo)))
}
function protectDialogue(rows,frames,pcm,cues=[]){
 const cache=new Map()
 function cost(f){
  if(f===0||f===frames)return 0
  if(!cache.has(f)){
   const inside=cues.some(c=>f>Math.floor(c.start*24)&&f<Math.ceil(c.end*24))
   cache.set(f,inside?Infinity:pcm?80+boundaryLevel(pcm,f):0)
  }
  return cache.get(f)
 }
 let prev=[{end:0,score:0,path:[]}]
 for(const row of rows){
  const next=[]
  for(let a=Math.max(0,row.offset-12);a<=Math.min(frames-row.n,row.offset+12);a++){
   const end=a+row.n
   let best=Infinity,from
   for(const prior of prev){
    if(prior.end>a)continue
    const score=prior.score+Math.abs(a-row.offset)*.75+(a===prior.end?0:cost(prior.end)+cost(a))
    if(score<best){best=score;from=prior}
   }
   if(from)next.push({end,score:best,path:[...from.path,{...row,offset:a}]})
  }
  prev=next
 }
 const winner=prev.filter(x=>Number.isFinite(cost(x.end))).sort((a,b)=>a.score+cost(a.end)-b.score-cost(b.end))[0]
 if(!winner)throw Error('No cut can protect these subtitle timings within ±0.5s. Try a different length or pace.')
 const merged=[]
 for(const r of winner.path){
  const last=merged.at(-1)
  if(last&&last.offset+last.n===r.offset)last.n+=r.n
  else merged.push({...r})
 }
 return merged
}

// Keep source ranges authoritative even when a remote planner proposes new timings.
function finishReel(clips,steps,reference,fx){
 if(steps.length!==clips.length)throw Error('Planner returned the wrong scene count.')
 return clips.map((c,i)=>{
  const raw=steps[i],fields=Object.keys(raw).length?validate(JSON.stringify(raw)):{}
  const ref=reference?.steps?.length?reference.steps[i%reference.steps.length]:reference?.style||{}
  const {seconds,name,...style}={...fields,...ref}
  return {...c,...style,fx,offset:c.offset,n:c.n,m:c.m}
 })
}
function cutawayLayers(clips,assets){
 let cursor=0,used=0
 const result=[]
 for(const [i,c] of clips.entries()){
  const a=assets[used],start=cursor+Math.floor(c.n*.15)
  cursor+=c.n
  if(!a||i%2===0)continue
  const n=Math.min(72,Math.floor(c.n*.7),Math.floor(a.duration*24))
  if(n<12)continue
  used++
  const key={...base,X:50,Y:50,Size:100}
  result.push({id:uid(),kind:'video',m:a.m,text:'Cutaway '+used,start,end:start+n,cover:true,
   keys:[{...key,frame:0,Opacity:0},{...key,frame:4},{...key,frame:n-5,Size:104},{...key,frame:n-1,Opacity:0,Size:104}],ease:'Smooth'})
 }
 return result
}
function reelRoute(route,count,vision){
 if(route==='smart')return vision&&count<=12?'frames':'local'
 if(route==='frames'&&(!vision||count>12))throw Error('Vision needs an enabled server and 12 shots or fewer.')
 return route
}
async function styleReel(clips,route,brief,live){
 if(route==='local')return clips.map(()=>interpret(brief))
 const frames=route==='frames'
 if(!brief)throw Error('Enter a brief for the selected model.')
 if(!confirm('Send your brief and '+(frames?'three small frames per shot to OpenAI':'shot lengths to the selected model')+'? Provider charges may apply.'))throw Error('Cancelled before sending.')
 if(!frames){
  const shots=clips.map(c=>({type:'video',seconds:c.n/24}))
  return JSON.parse((await postJSON('direct',{prompt:brief,planner:route,shots})).recipe)
 }
 const pictures=[]
 for(const c of clips){
  if(!live())throw Error('Draft changed.')
  report('Preparing visual samples '+(pictures.length+1)+' / '+clips.length)
  pictures.push(await storyStrip(media[c.m],c))
 }
 if(!live())throw Error('Draft changed.')
 const result=await postJSON('vision',{pictures,reference:false,prompt:brief,arc:'Chronological documentary'})
 return result.shots.map(({index,beat,scene,tone,broll,...style})=>{for(const [key,value] of Object.entries({beat,scene,tone,broll}))if(value)clips[index][key]=value;return style})
}

function blenderTitles(clips,opening,beats){
 const titles=[]
 let start=0,lastBeat=''
 for(const [shot,c] of clips.entries()){
  const beat=String(c.beat||'').trim()
  const text=String(c.title||'').trim()||(beats&&beat!==lastBeat?beat:'')
  if(text&&!(opening&&start<72)){
   if(c.n<12||text.length>50)throw Error('Shot '+(shot+1)+' needs at least 12 frames and a title up to 50 characters.')
   titles.push({shot,text})
  }
  lastBeat=beat
  start+=c.n
 }
 if(titles.length>32)throw Error('Choose at most 32 shot titles.')
 return titles
}
function blenderMotion(layer,total){
 const {start,end,text}=layer
 if(layer.kind!=='text'||layer.mute||!text?.trim()||text.length>50||!Number.isInteger(start)||!Number.isInteger(end)||start<0||end>total||end<=start||end-start>2880)
  throw Error('Choose a visible text layer within the cut, up to 50 characters and 120 seconds.')
 const frames=Array.from({length:end-start},(_,i)=>{
  const {X,Y,Size,Rotation,Opacity}=sample(layer,i)
  const values=[X,Y,Size,Rotation,Opacity]
  if(!values.every(Number.isFinite)||X<0||X>100||Y<0||Y>100||Size<5||Size>300||Math.abs(Rotation)>180||Opacity<0||Opacity>100)
   throw Error('Check text layer transform limits before exporting.')
  return values
 })
 const result={start,text,frames}
 if(layer.matte?.length)result.occlusion=frames.map((_,i)=>matteAt(layer.matte,i))
 return result
}
function blenderManifest(data,clips){
 const rows=data.v[0].map((row,i)=>({...row,volume:(clips[i].Volume??100)/100}))
 return {...data,v:[rows],a:[rows.filter((row,i)=>row.volume>0&&data.a[0].some(x=>x.start===row.start))]}
}
if(typeof document!=='undefined')$('blendOut').onclick=()=>{
 panel('Blender · editable timeline',`<p>Transfer the primary cut, source audio and shot markers. Use original 24 fps videos or stills. Grades, effects, unselected layers and music stay in ATELIER.</p>
 <details><summary>3D camera solve · local beta</summary>
 <p>Use one steady, translating 24 fps MP4 shot, with textured objects at different distances. Place both scripts next to the clip. Requires Python with NumPy and SciPy, FFmpeg, FFprobe and Blender. Replace 65 with your horizontal field of view in degrees.</p>
 <a href="/camera_fit.py" download>Download camera solver</a> · <a href="/camera_scene.py" download>Download Blender camera importer</a>
 <pre style="white-space:pre-wrap">python camera_fit.py shot.mp4 solve.json --hfov 65 --seconds 3
blender -b --factory-startup --python-exit-code 1 --python camera_scene.py -- solve.json camera.blend</pre>
 <p>Open camera.blend to inspect the separate camera path and relative depth points. The background movie is a viewport guide. Avoid pure rotation, zoom and cuts.</p></details>
 <p>Save both timeline files next to your original media. Run this command in that folder with Blender installed.</p>
 <pre style="white-space:pre-wrap">blender -b --factory-startup --python-exit-code 1 --python atelier_blender.py -- cuts.json edit.blend</pre>
 <label>Convert a text layer to tracked 3D lettering<select id=blendMotion><option value="">None</option></select></label>
 <small>Use Track from layer centre first or animate manually. Position, relative size, rotation and opacity are sampled at 24 fps. Uses a fixed camera. Enable backing for contrast on bright footage.</small>
 <label>Optional animated 3D title · Blender Cycles<input id=blendTitle maxlength=50 placeholder="Opening text"></label><label>Lettering finish <select id=blendFinish><option value="brass">Warm brass</option><option value="silver">Brushed silver</option><option value="custom">Brand colour</option></select></label><label>Brand colour <input type=color id=blendTint value="#28c9be"></label><label><input type=checkbox id=blendShadow> Cast soft 3D shadows onto footage · slower Cycles render</label><label><input type=checkbox id=blendOrbit> Perspective camera orbit and animated brass rules</label><label><input type=checkbox id=blendFocus> Rack focus and moving rim light · enables orbit</label><label><input type=checkbox id=blendDepth> Beveled 3D backing and motion blur · Blender 4.3</label><label><input type=checkbox id=blendShots> Convert scene titles to editable 3D text · up to 32 titles, 12 frames minimum. Opening text takes priority for 3 seconds.</label><label><input type=checkbox id=blendBeats> Include Director story labels when the beat changes and the title is empty</label><div class=line><button class=accent id=blendCuts>Download cuts.json</button><a href="/atelier_blender.py" download="atelier_blender.py">Download importer</a></div>`)
 const choices=layers().filter(l=>l.kind==='text'&&!l.mute)
 choices.forEach((l,i)=>$('blendMotion').add(new Option((l.start/24).toFixed(2)+'s · '+l.text.slice(0,50),String(i))))
 action('blendCuts',async()=>{
  if(!p.clips.length||p.clips.some(c=>!media[c.m].file))throw Error('Use imported media only. Replace demo scenes.')
  const manifest=blenderManifest(autoEditorTimeline(),p.clips)
  if($('blendMotion').value!=='')manifest.motionTitle=blenderMotion(choices[Number($('blendMotion').value)],duration())
  manifest.titleShadow=$('blendShadow').checked
  manifest.titleFinish=$('blendFinish').value
  if(manifest.titleFinish==='custom')manifest.titleTint=$('blendTint').value
  manifest.titleDepth=$('blendDepth').checked
  manifest.rackFocus=$('blendFocus').checked
  manifest.cameraMove=manifest.rackFocus||$('blendOrbit').checked?'orbit':'fixed'
  manifest.openingTitle=$('blendTitle').value.trim()
  if($('blendShots').checked||$('blendBeats').checked)manifest.shotTitles=blenderTitles(p.clips,manifest.openingTitle,$('blendBeats').checked)
  importCuts(manifest)
  download(new Blob([JSON.stringify(manifest,null,2)],{type:'application/json'}),'cuts.json')
 })
}
