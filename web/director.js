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
 panel('ATELIER Director · Highlights',`<p class=tip>Choose one video. The local editor compares exposure and detail across chapters, keeps the original order and trims weaker sections. Cuts may interrupt speech. No upload or API charge.</p>
 <select id=sourceHighlight></select><div class=line><label>Output seconds <input id=cutLength type=number min=1 max=120 value=15></label>
 <select id=cutPace><option value=48>Fast · 2s</option><option value=96>Story · 4s</option><option value=144>Slow · 6s</option></select></div>
 <p>Applying replaces the main track. Independent layers stay at their original times.</p><div class=line><button id=scanSource>Find highlights</button><button disabled class=accent id=acceptHighlights>Apply cut</button></div>`)
 const source=$('sourceHighlight'),accept=$('acceptHighlights')
 media.forEach((m,i)=>{if(m.video&&m.file)source.add(new Option(m.name,i,false,i===selected()?.m))})
 if(!source.options.length){report('Import a video first.');$('scanSource').disabled=true;return}
 let rev=0,proposal
 for(const el of [source,$('cutLength'),$('cutPace')])el.oninput=()=>{rev++;accept.disabled=true}
 action('scanSource',async()=>{
  const version=++rev,m=+source.value,v=media[m],seconds=v.el.duration,target=Number($('cutLength').value)*24,pace=+$('cutPace').value
  accept.disabled=true
  if(!Number.isFinite(seconds)||target>seconds*24||target<24||target>2880||!Number.isInteger(target))throw Error('Choose 1–120 seconds within your footage.')
  if(layers().some(l=>l.lock&&l.end>target))throw Error('A locked layer extends past the new end.')
  const started=performance.now()
  const samples=await videoSamples(v.file,Math.min(240,Math.ceil(seconds*3)),seconds,(i,n)=>{
   if(version!==rev||accept!==$('acceptHighlights'))throw Error('Scan stopped.')
   report('Checking frame '+i+' / '+n)
  })
  if(version!==rev||accept!==$('acceptHighlights'))return
  const rows=selectHighlights(samples,Math.floor(seconds*24),target,pace)
  proposal=rows.map(({offset,n})=>({...clip(m),offset,n,Push:0}))
  report(rows.length+' shots · '+target/24+'s · analysed in '+((performance.now()-started)/1000).toFixed(1)+'s\n'+rows.map(r=>(r.offset/24).toFixed(2)+'s → '+((r.offset+r.n)/24).toFixed(2)+'s').join('\n'))
  accept.disabled=false
 })
 accept.onclick=()=>{checkpoint();p.clips=proposal;t=0;$('box').close();refresh(0)}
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
 <label>Local source subtitles · SRT <input type=file id=localSubs accept=".srt"></label><button disabled id=listenClip>Transcribe source</button><button disabled id=writeSubs>Add caption layers</button>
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
   if(!f||f.size>1000000||!media[m]?.video)throw Error('Select a video scene and an SRT under 1 MB.')
   const parsed=parseSourceSrt(await f.text())
   rows=mapCaptions(parsed,p.clips,m)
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
  rows=mapCaptions(data.segments,p.clips,m)
  report(rows.length+' matching captions\n'+rows.slice(0,5).map(x=>x.text).join('\n'))
  apply.disabled=!rows.length
 })
 action('writeSubs',async()=>{
  if(stamp!==JSON.stringify(p.clips))throw Error('Timeline changed. Scan again.')
  checkpoint()
  ;(p.layers??=[]).push(...rows.map(row=>({...row,id:uid(),kind:'text',m:null,keys:[{...base,Y:82,frame:0}],font:'Arial',color:'#ffffff',ease:'Smooth'})))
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
