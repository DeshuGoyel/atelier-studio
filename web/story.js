'use strict'
function storyIndices(count){
 const size=Math.min(count,12)
 return Array.from({length:size},(_,i)=>Math.round(i*(count-1)/Math.max(1,size-1)))
}
function storyUnits(cues,frames){
 const units=[]
 for(const cue of cues){
  if(!Number.isFinite(cue.start)||!Number.isFinite(cue.end)||typeof cue.text!=='string'||cue.end<=cue.start)throw Error('Invalid dialogue timings.')
  const start=Math.floor(cue.start*24),end=Math.ceil(cue.end*24)
  if(start<0||end>frames||end<=start||start<(units.at(-1)?.start??0))throw Error('Check subtitle order and source duration.')
  const last=units.at(-1)
  if(last&&start<=last.end){last.end=Math.max(end,last.end);last.text+=' '+cue.text}
  else units.push({start,end,text:cue.text})
 }
 if(!units.length||units.length>120)throw Error('Use 1–120 dialogue groups.')
 return units.map(({start,end,text})=>({offset:start,n:end-start,text}))
}
function localStory(units,brief,budget){
 const terms=new Set(brief.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu)||[])
 const order=units.map(({text},i)=>{
  const words=new Set(text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu)||[])
  let rank=[...terms].filter(x=>words.has(x)).length*8
  if(i===0||i===units.length-1)rank+=2
  if(/[?？!₹0-9]|क्यों|कैसे|लेकिन|आज|why|how|but|book|visit/i.test(text))rank+=3
  return {i,rank}
 }).sort((a,b)=>b.rank-a.rank)
 const picks=[]
 for(const {i} of order)if(units[i].n<=budget){budget-=units[i].n;picks.push(i)}
 return picks.sort((a,b)=>a-b).map((index,i)=>({index,beat:i===0?'Hook':i===picks.length-1?'Close':'Context'}))
}
function storyDraft(units,picks,budget,m){
 let cursor=0,previous=-1
 if(!picks.length)throw Error('Increase the duration to fit a complete dialogue group.')
 return picks.map(({index,beat,broll})=>{
  if(!Number.isInteger(index)||index<=previous||!units[index])throw Error('Invalid story order.')
  previous=index
  const {offset,n}=units[index]
  cursor+=n
  if(cursor>budget)throw Error('Story exceeds the time limit.')
  return {...clip(m),offset,n,beat,broll,Push:beat==='Hook'?7:3,transition:'Cut',speech:true}
 })
}
function musicLevel(project,frame){
 const level=project.gain/100
 if(!project.duck)return level
 let reduction=0
 for(const layer of project.layers||[]){
  if(!layer.speech||layer.mute)continue
  const envelope=Math.min(1,(frame-layer.start+5)/5,(layer.end+10-frame)/10)
  reduction=Math.max(reduction,envelope)
 }
 return level*(1-.75*reduction)
}
$('storyBuilder').onclick=()=>{
 panel('Story cut · dialogue',`<p>Select a video and supply its SRT or enable transcription. Choose complete subtitle groups in source order. Local ranking uses keywords, questions, numbers and opening or closing lines.</p>
 <input type=file id=storyFile accept=".srt">
 <label><input type=checkbox disabled id=storyTranscribe> Missing SRT · transcribe source with Whisper</label>
 <label><input type=checkbox disabled id=storyVision> OpenAI vision · include up to 12 frames and transcript instead of text ranking</label>
 <label>Optional reference grade · local analysis<input type=file id=storyReference accept="video/*"></label>
 <p id=storyAccess class=tip></p><textarea id=storyBrief maxlength=500 placeholder="Focus on price, location and a site visit"></textarea>
 <div class=line><select id=storyModel><option value=local>Local ranking</option></select><label>Maximum seconds <input id=storyTime type=number min=1 max=120 value=30></label></div>
 <label><input type=checkbox checked id=autoDuck> Lower music under dialogue captions</label>
 <p class=tip>Applying replaces the primary track and adds editable captions. Existing independent layers stay fixed. After applying, open AI B-roll to review cutaway suggestions.</p>
 <button id=storyRun>Review story</button><button disabled id=storyUse>Apply story</button>`)
 const use=$('storyUse'),model=$('storyModel'),m=selected()?.m
 let version=0,next
 populateModels(model)
 const transcribe=$('storyTranscribe'),vision=$('storyVision')
 account().then(flags=>{
  if(!use.isConnected)return
  transcribe.disabled=!flags.whisper
  vision.disabled=!flags.vision
  $('storyAccess').textContent=flags.vision?'Remote analysis may use up to two paid requests.':'Local SRT mode is available. Configure OpenAI to unlock speech and vision.'
 }).catch(()=>{})
 vision.onchange=()=>{model.disabled=vision.checked}
 for(const field of $('box').querySelectorAll('input,textarea,select'))field.oninput=()=>{version++;use.disabled=true}
 action('storyRun',async()=>{
  use.disabled=true
  const id=++version,file=$('storyFile').files[0],budget=Number($('storyTime').value)*24,brief=$('storyBrief').value.trim()
  const source=media[m]?.file,requestVision=vision.checked,useSpeech=!file&&transcribe.checked,planner=model.value,ref=$('storyReference').files[0]
  const active=()=>id===version&&use.isConnected&&$('box').open
  if(!media[m]?.video||(!file&&!useSpeech)||file?.size>1000000)throw Error('Select a video and an SRT under 1 MB, or choose transcription.')
  if(!Number.isInteger(budget)||budget<24||budget>2880)throw Error('Use 1–120 seconds.')
  if(useSpeech&&(!source||source.size>24000000||!['video/mp4','video/webm'].includes(source.type)))throw Error('Whisper needs a source MP4 or WebM up to 24 MB.')
  const actions=[]
  if(useSpeech)actions.push('Full video including unused footage to OpenAI for transcription')
  if(requestVision)actions.push('Up to 12 source images, timed transcript and brief to OpenAI')
  else if(planner!=='local')actions.push('Timed transcript and brief to '+model.selectedOptions[0].textContent)
  if(actions.length&&!confirm('Up to '+actions.length+' paid requests. Continue?\n'+actions.join('\n')))return
  const started=performance.now()
  let cues,reference
  if(ref){
   report('Analysing reference locally…')
   reference=profile(await videoSamples(ref,96,30))
   if(!active())return
  }
  if(useSpeech){
   report('Transcribing…')
   const r=await fetch('/api/transcribe',{method:'POST',headers:{'x-studio':'1'},body:source})
   const data=await r.json()
   if(!r.ok)throw Error(data.error)
   cues=data.segments
  }else cues=parseSourceSrt(await file.text())
  if(!active())return
  const units=storyUnits(cues,Math.floor(media[m].el.duration*24))
  let picks
  if(planner==='local'&&!requestVision)picks=localStory(units,brief,budget)
  else{
   const data={planner:requestVision?'vision':planner,budget,brief,units:units.map(({n,text})=>({n,text}))}
   if(new Blob([JSON.stringify(data)]).size>49000)throw Error('Shorten the transcript or use local ranking.')
   if(requestVision){
    report('Selecting visual samples…')
    data.indices=storyIndices(units.length)
    data.pictures=await snapshotFrames(source,()=>data.indices.map(i=>(units[i].offset+units[i].n/2)/24))
    if(!active())return
   }
   report('Planning story…')
   picks=(await postJSON('story',data)).picks
  }
  if(!active())return
  const draft=storyDraft(units,picks,budget,m)
  const clips=finishReel(draft,draft.map(()=>interpret(brief)),reference,'None'),n=clips.reduce((s,c)=>s+c.n,0)
  if(layers().some(l=>l.lock&&l.end>n))throw Error('A locked layer extends beyond the story.')
  const captions=mapCaptions(cues,clips,m).map(row=>({...row,speech:true,id:uid(),kind:'text',m:null,keys:[{...base,Y:82,frame:0}],font:'Arial',color:'#ffffff',ease:'Smooth'}))
  next={clips,layers:[...layers(),...captions],duck:$('autoDuck').checked}
  report('Draft ready in '+((performance.now()-started)/1000).toFixed(1)+'s · '+(n/24).toFixed(2)+' seconds · '+captions.length+' captions\n'+picks.map(({index,beat})=>beat+' · '+units[index].text).join('\n'))
  use.disabled=false
 })
 use.onclick=()=>{checkpoint();Object.assign(p,next);t=0;$('box').close();refresh(0)}
}
function cinemaCue(shot,rate){
 const sweep=shot.cue==='swell'||shot.cue==='rise'||(shot.cue!=='hit'&&['Slide','Fade'].includes(shot.transition))
 const length=Math.min(shot.n/24,sweep?.45:.32),out=new Float32Array(Math.ceil(length*rate))
 const gain=(shot.speech?.045:.12)*(shot.cue==='swell'?.55:1)
 let seed=4301,low=0,phase=0
 for(let i=0;i<out.length;i++){
  const u=i/Math.max(1,out.length-1)
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  low+=(seed/2147483648-1-low)*(.04+.33*u)
  phase+=2*Math.PI*(sweep?(shot.cue==='rise'?100+760*u*u:170+410*u):48+142*Math.exp(-12*u))/rate
  const env=sweep?Math.sin(Math.PI*u)**2:Math.min(1,u*60)*Math.exp(-5*u)*(1-u)
  out[i]=gain*env*(sweep?low+.18*Math.sin(phase):.86*Math.sin(phase)+.1*low)
 }
 return out
}
