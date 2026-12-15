'use strict'
function storyUnits(cues,frames){
 const units=[]
 for(const cue of cues){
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
 return picks.map(({index,beat})=>{
  if(!Number.isInteger(index)||index<=previous||!units[index])throw Error('Invalid story order.')
  previous=index
  const {offset,n}=units[index]
  cursor+=n
  if(cursor>budget)throw Error('Story exceeds the time limit.')
  return {...clip(m),offset,n,beat,Push:beat==='Hook'?7:3,transition:'Cut',speech:true}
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
 panel('Story cut · dialogue',`<p>Use the selected video and its original SRT. Choose complete subtitle groups in source order. Local ranking uses keywords, questions, numbers and opening or closing lines.</p>
 <input type=file id=storyFile accept=".srt"><textarea id=storyBrief maxlength=500 placeholder="Focus on price, location and a site visit"></textarea>
 <div class=line><select id=storyModel><option value=local>Local ranking</option></select><label>Maximum seconds <input id=storyTime type=number min=1 max=120 value=30></label></div>
 <label><input type=checkbox checked id=autoDuck> Lower music under dialogue captions</label>
 <p class=tip>Applying replaces the primary track and adds editable captions. Existing independent layers stay fixed.</p>
 <button id=storyRun>Review story</button><button disabled id=storyUse>Apply story</button>`)
 const use=$('storyUse'),model=$('storyModel'),m=selected()?.m
 let version=0,next
 populateModels(model)
 for(const field of $('box').querySelectorAll('input,textarea,select'))field.oninput=()=>{version++;use.disabled=true}
 action('storyRun',async()=>{
  use.disabled=true
  const id=++version,file=$('storyFile').files[0],budget=Number($('storyTime').value)*24,brief=$('storyBrief').value.trim()
  if(!media[m]?.video||!file||file.size>1000000)throw Error('Select a video and an SRT under 1 MB.')
  if(!Number.isInteger(budget)||budget<24||budget>2880)throw Error('Use 1–120 seconds.')
  const cues=parseSourceSrt(await file.text()),units=storyUnits(cues,Math.floor(media[m].el.duration*24))
  if(id!==version||!use.isConnected)return
  let picks
  if(model.value==='local')picks=localStory(units,brief,budget)
  else{
   const data={planner:model.value,budget,brief,units:units.map(({n,text})=>({n,text}))}
   if(new Blob([JSON.stringify(data)]).size>49000)throw Error('Shorten the transcript or use local ranking.')
   if(!confirm('Send the subtitle text, durations and brief to the selected model? Charges may apply.'))return
   picks=(await postJSON('story',data)).picks
  }
  if(id!==version||!use.isConnected)return
  const clips=storyDraft(units,picks,budget,m),n=clips.reduce((s,c)=>s+c.n,0)
  if(layers().some(l=>l.lock&&l.end>n))throw Error('A locked layer extends beyond the story.')
  const captions=mapCaptions(cues,clips,m).map(row=>({...row,speech:true,id:uid(),kind:'text',m:null,keys:[{...base,Y:82,frame:0}],font:'Arial',color:'#ffffff',ease:'Smooth'}))
  next={clips,layers:[...layers(),...captions],duck:$('autoDuck').checked}
  report((n/24).toFixed(2)+' seconds · '+captions.length+' captions\n'+picks.map(({index,beat})=>beat+' · '+units[index].text).join('\n'))
  use.disabled=false
 })
 use.onclick=()=>{checkpoint();Object.assign(p,next);t=0;$('box').close();refresh(0)}
}
function cinemaCue(shot,rate){
 const sweep=['Slide','Fade'].includes(shot.transition)
 const length=Math.min(shot.n/24,sweep?.45:.32),out=new Float32Array(Math.ceil(length*rate))
 const gain=shot.speech?.045:.12
 let seed=4301,low=0,phase=0
 for(let i=0;i<out.length;i++){
  const u=i/Math.max(1,out.length-1)
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  low+=(seed/2147483648-1-low)*(.04+.33*u)
  phase+=2*Math.PI*(sweep?170+410*u:48+142*Math.exp(-12*u))/rate
  const env=sweep?Math.sin(Math.PI*u)**2:Math.min(1,u*60)*Math.exp(-5*u)*(1-u)
  out[i]=gain*env*(sweep?low+.18*Math.sin(phase):.86*Math.sin(phase)+.1*low)
 }
 return out
}
