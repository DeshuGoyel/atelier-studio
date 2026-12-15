'use strict'
// Allocate frames by equal shares. Redistribute the unused share of short clips.
function reelBudgets(capacities,target){
 if(capacities.length<2||capacities.length>24||capacities.some(n=>!Number.isSafeInteger(n)||n<12))throw Error('Choose 2–24 videos of at least half a second each.')
 if(!Number.isInteger(target)||target<capacities.length*12||target>2880)throw Error('Allow at least half a second per video and at most 120 seconds total.')
 if(capacities.reduce((a,b)=>a+b,0)<target)throw Error('Not enough footage. Choose a shorter reel or add videos.')
 const allocations=capacities.map(()=>0)
 let left=target
 while(left)for(let i=0;i<capacities.length&&left;i++){
  if(allocations[i]<capacities[i]){allocations[i]++;left--}
 }
 return allocations
}
function reelPlan(sources,target,pace,interleave){
 if(!Number.isInteger(pace)||pace<12||new Set(sources.map(x=>x.m)).size!==sources.length)throw Error('Use distinct videos and a valid pace.')
 const budgets=reelBudgets(sources.map(x=>x.frames),target),slots=[]
 sources.forEach(({m,frames,samples},i)=>{
  if(!samples.length||samples.some(s=>!Number.isFinite(s.score)||!Number.isFinite(s.time)))throw Error('No usable video samples.')
  const length=budgets[i],count=Math.min(samples.length,Math.max(1,Math.round(length/pace)))
  for(let j=0;j<count;j++){
   const part=k=>Math.floor(length*k/count)
   const n=part(j+1)-part(j)
   const unused=frames-length
   const lo=part(j)+Math.floor(unused*j/count),hi=part(j)+Math.floor(unused*(j+1)/count)
   slots.push({m,n,lo,hi,j,samples})
  }
 })
 if(interleave)slots.sort((a,b)=>a.j-b.j)
 let previous,start=0
 const rows=[]
 for(const {m,n,lo,hi,samples} of slots){
  let offset=lo,best=-Infinity,chosen
  for(const s of samples){
   const frame=Math.round(s.time*24)
   if(frame<lo||frame>=hi+n)continue
   const a=Math.min(hi,Math.max(lo,frame-Math.floor(n/2)))
   const section=samples.filter(f=>f.time*24>=a&&f.time*24<a+n)
   const quality=section.length?section.reduce((sum,f)=>sum+f.score,0)/section.length:s.score
   const delta=previous?.length&&previous.length===s.lum?.length?s.lum.reduce((sum,x,k)=>sum+Math.abs(x-previous[k]),0)/previous.length:40
   const score=quality-Math.max(0,20-delta)
   if(score>best){best=score;offset=a;chosen=s.lum}
  }
  previous=chosen
  const last=rows.at(-1)
  if(last&&last.m===m&&last.offset+last.n===offset)last.n+=n
  else rows.push({m,n,offset,start})
  start+=n
 }
 return rows
}
if(typeof document!=='undefined'){
 $('montage').onclick=()=>assemblyPanel(false)
 $('smartDirector').onclick=()=>assemblyPanel(true)
}
function assemblyPanel(direct){
 let extra={}

 panel(direct?'AI Director · v5':'Director · Multi-clip reel',`${direct?'<p>Choose main footage below. Mark B-roll separately. Edit its local tags to match dialogue or scene descriptions. Unmatched clips use even spacing. Local mode scores motion and image quality, then assigns story roles by position. Vision can interpret selected shots with your approval.</p><div class=line><select aria-label="Story arc" id=arcMode><option value=story>Documentary</option><option value=tour>Property tour</option><option value=demo>Product demo</option></select><label><input type=checkbox id=arcSound checked> Cinematic cues and music ducking under speech captions</label></div><label><input type=checkbox id=quietDirector checked> Prefer quieter edit points · local audio analysis for files up to 80 MB and ten minutes</label>':''}<p class=tip>Select videos in the vault and arrange their order. Each gets equal time where possible. Short sources give unused time to longer ones. Visual scoring favours detail, exposure and variety. Review dialogue at cuts.</p>
 <div id=assemblyList></div>
 ${direct?'<button id=describeCovers disabled>Suggest B-roll tags · OpenAI vision</button><small id=coverHelp>Optional · requires configured vision. Review suggested tags before building the cut.</small>':''}
 <div class=line><label>Seconds <input id=assemblyTime type=number min=1 max=120 value=15></label><select id=assemblyPace aria-label="Shot length"><option value=48>Fast · 2s</option><option value=96>Story · 4s</option><option value=144>Slow · 6s</option></select>
 <select id=assemblyOrder aria-label="Order"><option value=mix>Alternate sources</option><option value=group>Group by source</option></select></div>
 ${direct?'<label>First cut <select id=cutPick><option>Recommended</option><option>Balanced</option><option>Punchy</option><option>Slow build</option><option>Reference rhythm</option></select></label><p class=tip>Local ranking considers detail, pacing, repetition and subtitle boundaries. Only the chosen cut goes to your selected model.</p><label>Mood & effects <select id=directorMood><option value=clean>Clean · no VFX</option><option value=warm>Warm · dust</option><option value=energy>Energetic · prism</option><option value=drama>Dramatic · film</option></select></label><label><input type=checkbox id=matchTrack> Choose from imported audio by dynamics and duration · replaces music at 18% volume</label><label>Optional source SRT · one main video · match words from brief <input type=file accept=".srt" id=arcSubs></label><label><input type=checkbox checked id=arcFix> Review and refine trims for exposure, detail and complete cues</label>':''}
 ${direct?'<label><input type=checkbox id=autoSpeech disabled> Transcribe one main video with Whisper · paid, requires confirmation</label><label><input type=checkbox id=directorSubs> Add editable speech captions from SRT or Whisper</label><label><input type=checkbox id=nextCoverage> Open Generate B-roll after applying for review</label><label>Opening motion title <input id=motionIntro maxlength=70 placeholder="Optional title"></label><label><input type=checkbox id=onsetSync> Align cuts to strong attacks in matched or project music · subtitles take priority</label><label><input type=checkbox id=learnDirector> Remember applied settings on this device</label><button id=useTaste>Use frequent settings</button><button id=forgetTaste>Clear history</button>':''}
 <input id=assemblyBrief placeholder="Warm, cinematic, no bars" maxlength=500>
 <label>Reference pace & colour · Reference rhythm requires one main video and ignores music sync <input type=file id=assemblyRef accept="video/*"></label>
 <select id=assemblyModel aria-label="Styling"><option value=local>Local styling</option><option value=smart>Auto · vision if available</option></select>
 <label><input type=checkbox id=assemblySilent> Mute original clips and keep project music</label>
 <p class=tip>Applying replaces the main track. Existing layers stay fixed. Undo restores the previous cut.</p>
 <div class=line><button id=assemblyScan class=accent>Build reel</button><button id=assemblyStop disabled>Stop scan</button><button id=assemblyApply disabled>Apply to timeline</button></div>
 ${direct?'<label><input type=checkbox id=spareRoll> Fill gaps with unused main footage · local, muted cutaways. Review for relevance.</label><label><input type=checkbox id=fitExisting> Trim unlocked layers to the cut and remove layers starting beyond it · Undo available</label><label><input type=checkbox id=autoRender> Build, apply and render WebM automatically · up to 60s at preview resolution</label><p class=tip>Skips trim review. The cut stays editable even if rendering fails. Undo restores the previous timeline. For silent footage select Mute original clips.</p>':''}
 <div id=assemblyReview></div>`)
 const box=$('box'),list=$('assemblyList'),apply=$('assemblyApply'),review=$('assemblyReview'),stop=$('assemblyStop'),model=$('assemblyModel')
 let rev=0,draft,vision=false,metrics
 let history=[]
 if(direct){
  try{const saved=JSON.parse(studioStorage.directorTaste||'[]');if(Array.isArray(saved))history=saved.filter(x=>x&&typeof x==='object').slice(-12)}catch{}
  $('useTaste').disabled=!history.length
  $('useTaste').onclick=()=>{
   clear()
   for(const [key,value] of Object.entries(favoriteSettings(history)))if([...$(key).options].some(o=>o.value===value))$(key).value=value
   report('Applied frequent settings from '+history.length+' cuts.')
  }
  $('forgetTaste').onclick=()=>{studioStorage.directorTaste='[]';history=[];$('useTaste').disabled=true;report('History cleared.')}
 }
 let player=null
 const pause=()=>{if(player){player.pause();player.removeAttribute('src');player.load();player=null}}
 box.addEventListener('close',pause,{once:true})
 const clear=()=>{pause();rev++;apply.disabled=true;draft=null;review.replaceChildren();report('')}
 for(const el of box.querySelectorAll('input,select'))el.oninput=clear
 for(const [m,item] of media.entries()){
  if(!item.video||!item.file)continue
  const row=document.createElement('div'),label=document.createElement('label'),check=document.createElement('input')
  row.className='assemblyRow'
  check.type='checkbox';check.value=m;check.checked=list.children.length<6;check.onchange=clear
  label.append(check,item.name+' · '+item.el.duration.toFixed(1)+'s')
  if(direct){
   const role=document.createElement('select')
   role.append(new Option('Main','main'),new Option('B-roll','cover'))
   role.setAttribute('aria-label','Role for '+item.name)
   role.onchange=()=>{check.checked=true;clear()}
   const tag=document.createElement('input')
   tag.type='text';tag.maxLength=120;tag.placeholder='Describe this B-roll'
   tag.value=item.name.replace(/\.[^.]+$/,'').slice(0,120)
   tag.setAttribute('aria-label','B-roll tags for '+item.name)
   tag.hidden=true;tag.oninput=clear
   role.addEventListener('change',()=>{tag.hidden=role.value!=='cover'})
   label.append(role,tag)
  }
  row.append(label)
  for(const up of [true,false]){
   const btn=document.createElement('button')
   btn.textContent=up?'↑':'↓';btn.title=(up?'Move up · ':'Move down · ')+item.name
   btn.onclick=()=>{const other=up?row.previousElementSibling:row.nextElementSibling;if(other){clear();if(up)list.insertBefore(row,other);else list.insertBefore(other,row)}}
   row.append(btn)
  }
  list.append(row)
 }
 if(direct){$('assemblyScan').textContent='Direct first cut';$('assemblyOrder').value='group';$('assemblyBrief').placeholder='Describe the story and visual style'}
 if(list.children.length<(direct?1:2)){report(direct?'Import a video first.':'Import at least two videos into the media vault.');$('assemblyScan').disabled=true;return}
 if(direct)action('describeCovers',async()=>{
  const rows=Array.from(list.querySelectorAll('input:checked')).filter(x=>x.parentElement.querySelector('select')?.value==='cover')
  if(!rows.length||rows.length>12)throw Error('Mark 1–12 selected videos as B-roll first.')
  const fields=rows.map(x=>x.parentElement.querySelector('input[type=text]'))
  if(!confirm('Send three sampled frames per selected B-roll clip ('+rows.length+' clips) to OpenAI for paid visual tagging? This clears the current draft. Filenames, tags and audio stay local.'))return
  clear()
  const token=rev,active=()=>token===rev&&list.isConnected&&box.open
  const pictures=[]
  for(const row of rows){
   const m=media[+row.value]
   report('Sampling B-roll '+(pictures.length+1)+' / '+rows.length)
   pictures.push(await storyStrip(m,{offset:0,n:Math.floor(m.el.duration*24)}))
   if(!active())return
  }
  report('Identifying visible subjects and actions…')
  const result=await postJSON('vision',{pictures,prompt:'',tagCovers:true})
  if(!active())return
  const updated=mergeCoverTags(fields.map(f=>f.value),result.tags)
  fields.forEach((field,i)=>{field.value=updated[i]})
  report('Suggested tags added. Review each B-roll field before directing the cut.')
 })
 account().then(a=>{
  if(!model.isConnected)return
  vision=!!a.vision
  if(direct){$('autoSpeech').disabled=!a.whisper;$('describeCovers').disabled=!vision}
  if(vision)model.add(new Option('OpenAI vision · up to 12 shots','frames'))
  for(const x of a.planners||[])model.add(new Option(x.label,x.id))
 }).catch(()=>{})
 stop.onclick=()=>{clear();stop.disabled=true;report('Stopped. Your timeline is unchanged.')}
 if(direct){
  const preset=document.createElement('button')
  preset.textContent='Prepare 90s → 60s local benchmark'
  $('assemblyScan').before(preset)
  preset.onclick=()=>{
   const main=Array.from(list.querySelectorAll('input:checked')).filter(x=>x.parentElement.querySelector('select').value==='main').map(x=>media[+x.value])
   const reason=benchmarkInputs(main)
   if(reason)return report(reason)
   const limit=directorExportLimit(p,1440,false,window)
   if(limit)return report(limit)
   clear()
   $('assemblyTime').value=60
   model.selectedIndex=0
   $('assemblyOrder').value='group'
   for(const key of ['assemblySilent','autoSpeech','nextCoverage'])$(key).checked=false
   for(const key of ['autoRender','arcFix','quietDirector'])$(key).checked=true
   report('Ready · local editing, original audio and automatic WebM export. Direct first cut replaces the timeline. After export, verify playback before downloading the benchmark.')
  }
 }
 action('assemblyScan',async()=>{
  clear()
  const id=rev,live=()=>id===rev&&apply.isConnected&&box.open
  const selectedFiles=Array.from(list.querySelectorAll('input:checked'),x=>({cover:x.parentElement.querySelector('select')?.value==='cover',tag:x.parentElement.querySelector('input[type=text]')?.value||'',m:+x.value,frames:Math.floor(media[+x.value].el.duration*24)}))
  const items=selectedFiles.filter(x=>!x.cover),assets=selectedFiles.filter(x=>x.cover)
  if(direct&&(!items.length||assets.some(a=>a.frames<12)))throw Error('Select main footage and use B-roll at least 0.5 seconds long.')
  const mode=direct&&$('arcMode').value,sound=direct&&$('arcSound').checked
  const mood=direct&&$('directorMood').value,subs=direct&&$('arcSubs').files[0]
  if(subs&&(items.length!==1||subs.size>1000000))throw Error('Use one main source and an SRT under 1 MB.')
  const total=Number($('assemblyTime').value)*24,pace=Number($('assemblyPace').value),mix=$('assemblyOrder').value==='mix',silent=$('assemblySilent').checked
  const auto=direct&&$('autoRender').checked
  if(auto){
   const reason=directorExportLimit(p,total,$('nextCoverage').checked,window)
   if(reason)throw Error(reason)
  }
  const brief=$('assemblyBrief').value.trim(),ref=$('assemblyRef').files[0]
  if(direct&&items.length===1){
   if(!Number.isInteger(total)||total<24||total>Math.min(2880,items[0].frames))throw Error('Choose 1–120 seconds within your main source duration.')
  }else reelBudgets(items.map(x=>x.frames),total)
  if(layers().some(l=>l.lock&&l.end>total))throw Error('A locked layer extends beyond this cut.')
  stop.disabled=false
  try{
   const began=performance.now()
   const progress=msg=>{if(!live())throw Error('Scan stopped.');report(msg)}
   let cues=subs?parseSourceSrt(await subs.text()):[],words
   if(direct&&$('autoSpeech').checked){
    const file=media[items[0].m].file
    if(subs||items.length!==1||file.size>24000000||!['video/mp4','video/webm'].includes(file.type))throw Error('Choose one MP4 or WebM up to 24 MB without an SRT.')
    if(!confirm('Send the entire main file, including unused footage, to OpenAI for paid transcription?'))throw Error('Transcription cancelled.')
    progress('Transcribing main source…')
    const response=await fetch('/api/transcribe',{method:'POST',headers:{'x-studio':'1'},body:file})
    const result=await response.json()
    if(!response.ok)throw Error(result.error||'Transcription failed.')
    cues=result.segments
    words=result.words
   }
   if(direct&&live()&&$('directorSubs').checked&&!cues.length)throw Error('Attach an SRT or enable transcription for speech captions.')
   if(!live())return
   const track=direct&&$('matchTrack').checked?await directorMusic(mood,total/24,progress):null
   if(!live())return
   let reference
   if(ref)reference=profile(await videoSamples(ref,96,30,(i,n)=>progress('Reference · '+i+' / '+n)))
   for(const [i,x] of items.entries()){
    if(!live())return
    const src=media[x.m]
    x.samples=await videoSamples(src.file,Math.min(90,Math.max(3,Math.ceil(src.el.duration*3))),src.el.duration,(j,n)=>progress('Video '+(i+1)+' / '+items.length+' · sample '+j+' / '+n))
   }
   if(!live())return
   for(const [i,a] of assets.entries()){
    if(!live())return
    const source=media[a.m]
    a.samples=await videoSamples(source.file,Math.min(24,Math.max(3,Math.ceil(source.el.duration*2))),source.el.duration,(j,n)=>progress('B-roll '+(i+1)+' / '+assets.length+' · '+j+' / '+n))
   }
   if(!live())return
   const targetPace=reference?.style.seconds?Math.round(reference.style.seconds*24):pace
   const options=direct?cutOptions(items,total,targetPace,mix,cues,brief,$('arcFix').checked):[{rows:reelPlan(items,total,targetPace,mix)}]
   if(direct){
    const rhythm=items.length===1&&reference?.steps?.length>=2
    if(!rhythm&&$('cutPick').value==='Reference rhythm')throw Error('Use one main source and a reference with at least two detected cuts.')
    if(rhythm){
     const rows=referenceRows(items[0],total,reference.steps)
     options.push(improveCut({name:'Reference rhythm',rows,refined:{changes:0}},items,targetPace,cues,brief))
    }
   }
   let analyzed=0
   if(direct&&!cues.length&&!silent&&$('quietDirector').checked){
    for(const source of items){
     const file=media[source.m].file
     if(file.size>80000000||source.frames>14400)continue
     progress('Checking audio · '+media[source.m].name)
     let decoded
     try{decoded=await new OfflineAudioContext(1,1,16000).decodeAudioData(await file.arrayBuffer())}catch{continue}
     if(!live())return
     for(const option of options)quietInPoints(option.rows,source,decoded.getChannelData(0))
     analyzed++
    }
   }
   if(!live())return
   let syncNote=''
   if(direct&&$('onsetSync').checked){
    const music=media[track?.m??p.music]
    syncNote=cues.length?'SRT protected · sync skipped':'No usable music attacks'
    if(!cues.length&&music?.audio&&music.file?.size<=40000000&&music.el.duration<=600){
     let peaks=track?.peaks
     if(!peaks)try{
      const buffer=await new OfflineAudioContext(1,1,16000).decodeAudioData(await music.file.arrayBuffer())
      peaks=onsetFrames(buffer.getChannelData(0),total)
     }catch{}
     if(!live())return
     if(peaks?.length){
      for(const option of options)if(option.name!=='Reference rhythm')option.synced=alignOnsets(option.rows,items,peaks)
      syncNote='Music attacks detected · '+peaks.length
     }
    }
   }
   if(direct)rankCuts(options,items,targetPace,cues,brief)
   const chosen=direct&&options.find(x=>x.names.includes($('cutPick').value))||options[0]
   const {rows,refined}=chosen
   const clips=rows.map(({m,n,offset})=>({...clip(m),n,offset,Volume:silent?0:100,Push:0}))
   const moved=direct&&cues.length&&$('arcFix').checked?dialogueReview(clips,cues,items[0].frames,true).moved:0
   const route=reelRoute(model.value,clips.length,vision)
   if(route!=='local'&&clips.length>100)throw Error('Use a slower pace or local styling for more than 100 shots.')
   stop.disabled=true
   const steps=await styleReel(clips,route,direct&&route!=='local'?mood+' '+mode+' story with a strong opening and payoff. '+brief.slice(0,440):brief,live)
   if(!live())return
   draft=finishReel(direct?directArc(clips,mode):clips,steps,reference,'None')
   if(direct){
    draft=moodEffects(draft,mood).map(c=>sceneDirection(c,mood))
    const summary=document.createElement('p')
    summary.textContent='Selected · '+chosen.name+' | Local comparison · '+options.map(x=>x.names.join('/')+' '+x.score+' pts / '+x.rows.length+' shots / '+x.audit.similar+' similar pairs').join(' · ')+(options.length<3?' · Identical drafts combined.':'')
    review.append(summary)
    for(const option of options){
     const details=document.createElement('details'),title=document.createElement('summary')
     title.textContent=option.name+' · source trims'
     details.append(title)
     for(const c of option.rows){
      const line=document.createElement('div')
      line.textContent=media[c.m].name+' · '+(c.offset/24).toFixed(2)+'–'+((c.offset+c.n)/24).toFixed(2)+'s'
      details.append(line)
     }
     review.append(details)
    }
    const retained=$('fitExisting').checked?fitDirectorLayers(layers(),total):layers()
    extra={layers:[...retained,...directorTitle($('motionIntro').value,total)],foley:sound,duck:sound,cueMode:'cinema'}
    if(track)Object.assign(extra,{music:track.m,gain:18})
    const note=document.createElement('p')
    note.textContent=analyzed+' audio sources analyzed · '+assets.length+' B-roll clips analyzed · '+(sound?'Cinema sound on':'Sound cues off')+' · Check dialogue and story roles before export.'
    note.textContent+=' '+refined.changes+' trims refined · '+(track?'Music · '+track.name:'Music unchanged')+(cues.length?' · Subtitle boundaries take priority over audio analysis.':'')
    note.textContent+=' · '+(chosen.passes||0)+' correction passes'+(syncNote?' · '+syncNote+' · '+(chosen.synced||0)+' cuts moved':'')
    if(moved)note.textContent+=' · Dialogue protection shifted '+moved+' shots'
    review.append(note)
   }
   report(items.length+' sources · '+rows.length+' shots · '+total/24+'s · '+route+' · '+((performance.now()-began)/1000).toFixed(1)+'s elapsed')
   const preview=document.createElement('video')
   preview.playsInline=true;preview.hidden=true;preview.muted=silent;player=preview
   const heading=document.createElement('small')
   heading.textContent='Review original trims before applying. Sliders move the source in-point without changing shot length.'
   review.append(heading,preview)
   const audit=document.createElement('p')
   if(direct)review.append(audit)
   const originalLayers=direct?extra.layers:[]
   const coverage=document.createElement('p')
   if(direct&&(assets.length||$('spareRoll').checked))review.append(coverage)
   let checks
   const controls=[]
   function update(){
    if(direct){
     const covers=directorOverlays(draft,assets,originalLayers,cues,brief)
     const assigned=covers.length
     if($('spareRoll').checked)covers.push(...spareCutaways(draft,items,[...covers,...originalLayers],cues).map(spareLayer))
     extra.layers=[...covers,...originalLayers]
     coverage.textContent=assigned+' of '+assets.length+' B-roll placed · '+(covers.length-assigned)+' local cutaways · '+covers.map(l=>media[l.m].name+' at '+(l.start/24).toFixed(1)+'s · '+l.text+' · source '+(l.sourceIn/24).toFixed(1)+'s').join(' / ')
     if($('directorSubs').checked){
      apply.disabled=true
      try{
       const captions=directorCaptions(draft,items[0].m,cues,words)
       extra.layers=[...extra.layers,...captions]
       apply.disabled=false
      }catch(e){report(e.message);return}
     }
     const q=reviewTrims(draft,items,cues,brief,false)
     checks=directorPreflight({...p,...extra,clips:draft},media,cues,q.dark)
     apply.disabled=checks.blocked
     audit.textContent=(checks.issues.length?checks.issues.join(' · '):'Timeline checks passed')+
      (cues.length?' · '+q.hits+' matched terms in full shot cues':' · Dialogue timing unchecked')+
      (checks.blocked?' · Fix media and scan again.':checks.issues.length?' · Adjust trims or apply manually.':'')
    }
    for(const [i,c] of draft.entries()){
     const {slider,label}=controls[i]
     const {lo,hi}=trimLimits(draft,i,Math.floor(media[c.m].el.duration*24))
     slider.min=lo;slider.max=hi;slider.value=c.offset;slider.disabled=lo===hi
     label.textContent=(i+1)+' · '+(direct?c.beat+' · '+(c.scene?c.scene+' · ':'')+(c.cue?c.cue+' · ':'')+c.fx+' · '+c.transition+' · ':'')+media[c.m].name+' · '+(c.offset/24).toFixed(2)+'–'+((c.offset+c.n)/24).toFixed(2)+'s · '+c.look
    }
   }
   for(const [i,c] of draft.entries()){
    const entry=document.createElement('div'),label=document.createElement('label'),slider=document.createElement('input'),play=document.createElement('button')
    entry.className='assemblyRow'
    slider.type='range';slider.step=1;slider.id='trimShot'+i;label.htmlFor=slider.id
    slider.oninput=()=>{preview.pause();c.offset=Number(slider.value);update()}
    play.textContent='Play trim'
    play.onclick=async()=>{
     preview.pause();preview.hidden=false
     preview.src=media[c.m].el.src
     preview.currentTime=c.offset/24
     preview.ontimeupdate=()=>{if(preview.currentTime>=(c.offset+c.n)/24)preview.pause()}
     preview.scrollIntoView({block:'nearest'})
     try{await preview.play()}catch(e){if(e.name!=='AbortError')report('Preview unavailable')}
    }
    controls.push({slider,label})
    entry.append(label,slider,play);review.append(entry)
   }
   apply.disabled=false
   update()
   metrics=directorMetrics(items,draft,route,(performance.now()-began)/1000)
   const summary=document.createElement('p')
   summary.textContent='Benchmark · '+metrics.sourceSeconds.toFixed(1)+'s main footage → '+metrics.selectedSeconds.toFixed(1)+'s cut · '+metrics.planningSeconds.toFixed(2)+'s planning. Export after applying to measure recording time. Import and review excluded.'
   review.append(summary)
   if(auto&&live()&&checks?.issues.length){
    report('Automatic export paused · Review '+checks.issues.length+' issues below.')
   }else if(auto&&live()&&!apply.disabled){
    applyCut()
    await exactLocal(1,began)
   }
  }catch(e){if(live())throw e}finally{stop.disabled=true}
 })
 apply.onclick=applyCut
 function applyCut(){if(draft){pause()
  const remember=direct&&$('learnDirector').checked
  const settings=remember&&Object.fromEntries(['directorMood','assemblyPace','arcMode','cutPick'].map(k=>[k,$(k).value]))
  const coverage=direct&&$('nextCoverage').checked
  switchFilm(draft,extra)
  latestDirectorRun=metrics
  if(coverage)$('videoQuick').click()
  if(remember)try{studioStorage.directorTaste=JSON.stringify([...history,settings].slice(-12))}catch{notice('Cut applied. Settings could not be saved.')}}}
}

function fitDirectorLayers(existing,total){
 if(existing.some(l=>l.lock&&l.end>total))throw Error('A locked layer extends beyond this cut.')
 return existing.filter(l=>l.start<total).map(l=>{
  if(l.end<=total)return l
  const last=total-l.start-1
  const keys=l.keys.filter(k=>k.frame<=last)
  if(l.keys.length&&keys.length<l.keys.length&&keys.at(-1)?.frame!==last)
   keys.push({...sample(l,last),frame:last})
  return {...l,end:total,keys}
 })
}

function directorExportLimit(project,total,coverage,platform){
 if(coverage)return 'Choose automatic export or B-roll review, one at a time.'
 if(!platform.VideoEncoder||!platform.AudioEncoder)return 'Automatic export requires WebCodecs. Turn it off to build an editable cut.'
 return exactLimit({...project,foley:false},total)
}

function trimLimits(draft,index,frames){
 const c=draft[index]
 const before=draft.slice(0,index).reverse().find(x=>x.m===c.m)
 const after=draft.slice(index+1).find(x=>x.m===c.m)
 return {lo:before?before.offset+before.n:0,hi:(after?.offset??frames)-c.n}
}

// Preserve source chronology while favouring motion at the opening and calm endings.
function referenceRows(source,total,steps){
 if(!Number.isSafeInteger(total)||total<24||total>2880||total>source.frames||!steps.length||steps.some(s=>!Number.isFinite(s.seconds)||s.seconds<=0))throw Error('Invalid reference timing.')
 const rows=[],spare=source.frames-total
 let start=0
 while(start<total){
  const length=Math.max(12,Math.round(steps[rows.length%steps.length].seconds*24))
  const n=total-start-length<12?total-start:length
  const lo=start+Math.floor(spare*start/total)
  const hi=start+Math.floor(spare*(start+n)/total)
  let offset=lo,best=-Infinity
  for(const s of source.samples){
   const frame=Math.round(s.time*24)
   if(frame<lo||frame>=hi+n||s.score<=best)continue
   offset=Math.max(lo,Math.min(hi,frame-Math.floor(n/2)))
   best=s.score
  }
  rows.push({start,n,offset,m:source.m})
  start+=n
 }
 return rows
}

function directedRows(items,total,pace,mix){
 const ranked=items.map(item=>({...item,samples:item.samples.map((s,i,a)=>{
  const prev=a[i-1]?.lum
  const motion=prev?.length?prev.reduce((n,v,k)=>n+Math.abs(v-s.lum[k]),0)/prev.length:0
  const weight=i<a.length/3?1:i>=a.length*2/3?-.55:.25
  return {...s,score:s.score+weight*Math.min(26,motion)-Math.max(0,motion-65)}
 })}))
 if(items.length===1){
  const {samples,frames,m}=ranked[0]
  return selectHighlights(samples,frames,total,pace).map(row=>({...row,m}))
 }
 return reelPlan(ranked,total,pace,mix)
}
function directArc(clips,mode){
 const arc=mode==='tour'?['Reveal','Location','Walkthrough','Detail','Hero view']:mode==='demo'?['Hook','Problem','Solution','Proof','Close']:['Hook','Context','Tension','Proof','Payoff']
 return clips.map((c,i)=>{
  const phase=Math.round(i*4/Math.max(1,clips.length-1))
  const transition=!i||c.n<24?'Cut':i===clips.length-1?'Fade':phase===2&&mode==='demo'?'Slide':'Cut'
  return {...c,beat:c.beat||arc[phase],transition,Push:[8,3,6,4,2][phase]}
 })
}
function mergeCoverTags(local,tags){
 if(!Array.isArray(tags)||tags.length!==local.length)throw Error('Incomplete visual tags.')
 return local.map((text,i)=>{
  if(typeof tags[i]!=='string'||!tags[i].trim())throw Error('Missing visual tags.')
  const known=new Set(text.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u))
  let value=text.trim()
  for(const token of tags[i].match(/[\p{L}\p{M}\p{N}]+/gu)||[]){
   if(known.has(token.toLowerCase())||value.length+token.length+1>120)continue
   value=(value+' '+token).trim()
   known.add(token.toLowerCase())
  }
  return value
 })
}
function assignCoverage(slots,clips,assets,cues,brief){
 const pairs=[],chosen=[],taken=new Set(),used=new Set()
 const share=(a,b)=>[...a].filter(w=>b.has(w)).length
 const wanted=briefWords(brief)
 const tags=assets.map(a=>briefWords(a.tag||''))
 for(const slot of slots){
  const c=clips[slot.i]
  const speech=briefWords(cues.filter(q=>q.start*24<c.offset+c.n&&q.end*24>c.offset).map(q=>q.text).join(' '))
  const scene=briefWords([c.scene,c.broll,c.title,c.beat].filter(Boolean).join(' '))
  tags.forEach((words,i)=>{
   const dialogue=share(words,speech),visual=share(words,scene)
   const score=dialogue*8+visual*5+share(words,wanted)
   if(score)pairs.push({slot,i,score,reason:dialogue?'dialogue':visual?'shot description':'brief'})
  })
 }
 function add(slot,i,reason){
  taken.add(slot);used.add(i);chosen.push({slot,asset:assets[i],reason})
 }
 for(const p of pairs.sort((a,b)=>b.score-a.score)){
  if(!taken.has(p.slot)&&!used.has(p.i))add(p.slot,p.i,p.reason)
 }
 const free=slots.filter(s=>!taken.has(s)),rest=assets.map((_,i)=>i).filter(i=>!used.has(i))
 const count=Math.min(free.length,rest.length)
 for(let j=0;j<count;j++)add(free[Math.floor((j+.5)*free.length/count)],rest[j],'spacing')
 return chosen.sort((a,b)=>a.slot.start-b.slot.start)
}
function coverStart(asset,span){
 let best=-Infinity,start=0
 for(const sample of asset.samples||[]){
  const offset=Math.max(0,Math.min(asset.frames-span,Math.round(sample.time*24-span/2)))
  const nearby=asset.samples.filter(x=>x.time*24>=offset&&x.time*24<offset+span)
  if(!nearby.length)continue
  const score=nearby.reduce((sum,x)=>sum+x.score-(x.light<22||x.light>235?80:0),0)/nearby.length
  if(score>best){best=score;start=offset}
 }
 return start
}
function directorOverlays(clips,assets,existing,cues=[],brief=''){
 const slots=[]
 let start=0
 for(const [i,c] of clips.entries()){
  const end=start+c.n
  if(c.n>=24&&(clips.length<=2||i>0&&i<clips.length-1)&&!existing.some(l=>l.cover&&!l.mute&&l.start<end&&l.end>start)){
   slots.push({start:start+Math.floor(c.n*.22),n:Math.min(72,Math.floor(c.n*.56)),i})
  }
  start=end
 }
 return assignCoverage(slots,clips,assets,cues,brief).map(({slot,asset,reason})=>{
  const span=Math.min(slot.n,asset.frames),key={...base,X:50,Y:50,Size:100}
  return {id:uid(),kind:'video',cover:true,m:asset.m,sourceIn:coverStart(asset,span),text:'Director · '+clips[slot.i].beat+' · '+reason,start:slot.start,end:slot.start+span,ease:'Smooth',
   keys:[{...key,frame:0,Opacity:0},{...key,frame:4},{...key,frame:span-5,Size:105},{...key,frame:span-1,Size:105,Opacity:0}]}
 })
}
function quietInPoints(rows,source,pcm){
 for(const [i,c] of rows.entries()){
  if(c.m!==source.m)continue
  const {lo,hi}=trimLimits(rows,i,source.frames)
  let best=Infinity,pick=c.offset
  for(let a=Math.max(lo,c.offset-12);a<=Math.min(hi,c.offset+12);a++){
   const db=boundaryLevel(pcm,a)+boundaryLevel(pcm,a+c.n)+Math.abs(a-c.offset)*.8
   if(db<best){best=db;pick=a}
  }
  c.offset=pick
 }
}

function briefWords(text){
 return new Set((text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu)||[]).filter(w=>w.length>=3&&!['the','and','with','show','this','from','video'].includes(w)))
}
function reviewTrims(rows,items,cues,brief,repair){
 const wanted=briefWords(brief)
 const spans=cues.map(c=>({a:Math.round(c.start*24),b:Math.round(c.end*24),hits:[...briefWords(c.text)].filter(w=>wanted.has(w)).length}))
 let changes=0,partial=0,dark=0,hits=0
 for(const [i,c] of rows.entries()){
  const src=items.find(x=>x.m===c.m)
  const {lo,hi}=trimLimits(rows,i,src.frames)
  const clampStart=f=>Math.max(lo,Math.min(hi,Math.round(f)))
  const candidates=new Set([c.offset])
  if(repair){
   for(const s of src.samples)candidates.add(clampStart(s.time*24-c.n/2))
   for(const s of spans)if(s.hits&&s.b>=lo&&s.a<=hi+c.n){candidates.add(clampStart(s.a));candidates.add(clampStart(s.b-c.n))}
  }
  let best
  for(const a of candidates){
   const b=a+c.n
   const frames=src.samples.filter(s=>s.time*24>=a&&s.time*24<b)
   const clipped=frames.length&&frames.filter(s=>s.light<22||s.light>235).length>frames.length/2
   const quality=frames.length?frames.reduce((n,s)=>n+s.score,0)/frames.length:-50
   let splits=0,matches=0
   for(const s of spans){
    if(s.b<=a||s.a>=b)continue
    if(s.a<a||s.b>b)splits++
    else matches+=s.hits
   }
   const score=quality+60*Math.min(matches,3)-45*splits-(clipped?65:0)-Math.abs(c.offset-a)*.04
   if(!best||score>best.score)best={a,score,splits,matches,clipped}
  }
  if(repair&&best.a!==c.offset){c.offset=best.a;changes++}
  hits+=best.matches;partial+=best.splits;dark+=Number(best.clipped)
 }
 return {changes,hits,partial,dark}
}
function moodEffects(clips,mood){
 if(mood==='clean')return clips
 return clips.map((c,i)=>{
  const peak=i===Math.floor(clips.length*.65),end=i===clips.length-1
  if(mood==='energy')return {...c,fx:peak&&c.n>=24?'Prism':'None',Push:peak?13:7,transition:i&&peak?'Slide':c.transition}
  if(mood==='warm')return {...c,fx:!i||end?'Dust':'None',Push:end?2:5,transition:end&&i?'Fade':c.transition}
  return {...c,fx:peak||end?'Film':'None',Push:peak?9:3,transition:end&&i?'Fade':c.transition}
 })
}
function trackFit(samples,mood,seconds){
 let sum=0,change=0,prev=0,n=0
 for(let i=0;i<Math.min(samples.length,16000*60);i+=800){
  let power=0
  for(let j=i;j<Math.min(i+800,samples.length);j++)power+=samples[j]**2
  const rms=Math.sqrt(power/800)
  sum+=rms;change+=Math.abs(rms-prev);prev=rms;n++
 }
 if(!n||sum/n<.001)return -Infinity
 const target={energy:.65,warm:.13,drama:.36,clean:.24}[mood]
 return 1-Math.abs(change/sum-target)-Math.max(0,1-samples.length/(16000*seconds))
}
async function directorMusic(mood,seconds,progress){
 let best=null
 for(const [m,item] of media.entries()){
  if(!item.audio||!item.file||item.file.size>40000000||item.el.duration>600)continue
  progress('Matching music · '+item.name)
  try{
   const buffer=await new OfflineAudioContext(1,1,16000).decodeAudioData(await item.file.arrayBuffer())
   const score=trackFit(buffer.getChannelData(0),mood,seconds)
   if(Number.isFinite(score)&&(!best||score>best.score))best={score,m,name:item.name,peaks:onsetFrames(buffer.getChannelData(0),seconds*24)}
  }catch{continue}
 }
 return best
}

function cutOptions(items,total,pace,mix,cues,brief,repair){
 const options=[]
 for(const [name,factor] of [['Balanced',1],['Punchy',.6],['Slow build',1.6]]){
  const rows=directedRows(items,total,Math.max(12,Math.round(pace*factor)),mix)
  const option={name,rows,refined:{changes:0}}
  options.push(repair?improveCut(option,items,pace,cues,brief):option)
 }
 return options
}
function rankCuts(options,items,pace,cues,brief){
 const unique=new Map()
 for(const option of options){
  const {rows}=option
  const signature=JSON.stringify(rows)
  if(unique.has(signature)){unique.get(signature).names.push(option.name);continue}
  option.names=[option.name]
  unique.set(signature,option)
  const q=reviewTrims(rows,items,cues,brief,false)
  let last,similar=0,quality=0,duration=0
  for(const c of rows){
   const src=items.find(x=>x.m===c.m)
   const mid=(c.offset+c.n/2)/24
   const sample=src.samples.reduce((a,b)=>Math.abs(a.time-mid)<=Math.abs(b.time-mid)?a:b)
   quality+=Math.max(0,Math.min(1,(sample.score+15)/90))*c.n
   duration+=c.n
   if(last?.length&&sample.lum?.length===last.length&&last.reduce((n,x,k)=>n+Math.abs(x-sample.lum[k]),0)/last.length<10)similar++
   last=sample.lum
  }
  const fit=Math.min(1,Math.abs(duration/rows.length-pace)/pace)
  option.audit={...q,similar}
  option.score=Math.round(40*quality/duration+25*(1-fit)+20*(1-similar/Math.max(1,rows.length-1))+15*(1-q.dark/rows.length)+Math.min(10,q.hits*2)-Math.min(30,q.partial*5))
 }
 options.splice(0,options.length,...unique.values())
 return options.sort((a,b)=>b.score-a.score)
}
function sceneDirection(clip,mood){
 const tone=clip.tone||({warm:'gentle',energy:'driving',drama:'tense'}[mood])
 if(!tone)return clip
 const cue={gentle:'swell',driving:'hit',tense:'rise',neutral:'natural'}[tone]
 return {...clip,tone,cue}
}

function improveCut(option,items,pace,cues,brief){
 rankCuts([option],items,pace,cues,brief)
 option.initialScore=option.score
 option.passes=0
 for(let round=0;round<3;round++){
  const rows=option.rows.map(c=>({...c}))
  const result=reviewTrims(rows,items,cues,brief,true)
  if(!result.changes)break
  const next=rankCuts([{name:option.name,rows}],items,pace,cues,brief)[0]
  if(next.score<=option.score||next.audit.partial>option.audit.partial||next.audit.dark>option.audit.dark)break
  Object.assign(option,next)
  option.refined.changes+=result.changes
  option.passes++
 }
 return option
}

function onsetFrames(pcm,total){
 const levels=[],peaks=[]
 for(let f=0;f<total;f++){
  const a=Math.floor(f*16000/24),b=Math.min(pcm.length,Math.floor((f+1)*16000/24))
  if(b<=a)break
  let power=0
  for(let i=a;i<b;i++)power+=pcm[i]**2
  levels.push(Math.sqrt(power/(b-a)))
 }
 for(let f=3;f<levels.length;f++){
  const prior=(levels[f-1]+levels[f-2]+levels[f-3])/3
  if(levels[f]>.025+prior*1.55&&f-(peaks.at(-1)??-10)>=5)peaks.push(f)
 }
 return peaks
}
function alignOnsets(rows,items,beats){
 let moved=0
 for(let i=1;i<rows.length;i++){
  const left=rows[i-1],right=rows[i],edge=right.start
  const delta=beats.map(f=>f-edge).filter(d=>Math.abs(d)<=5).sort((a,b)=>Math.abs(a)-Math.abs(b))[0]
  if(!delta||left.n+delta<12||right.n-delta<12||right.offset+delta<0)continue
  if(left.offset+left.n+delta>items.find(x=>x.m===left.m).frames)continue
  if(left.m!==right.m){
   if(delta>trimLimits(rows,i-1,items.find(x=>x.m===left.m).frames).hi-left.offset)continue
   if(right.offset+delta<trimLimits(rows,i,items.find(x=>x.m===right.m).frames).lo)continue
  }
  left.n+=delta;right.n-=delta;right.start+=delta;right.offset+=delta;moved++
 }
 return moved
}
function directorTitle(text,total){
 if(!text.trim())return []
 const end=Math.min(total,72),fade=Math.min(10,Math.floor(end/4))
 const key={...base,Y:68,Size:100}
 return [{kind:'text',text:text.trim(),id:uid(),start:0,end,m:null,font:'Arial',color:'#ffffff',ease:'Smooth',
  keys:[{...key,frame:0,Y:75,Size:86,Opacity:0},{...key,frame:fade,Size:104},{...key,frame:fade+3},{...key,frame:end-fade-1},{...key,frame:end-1,Y:64,Opacity:0}]}]
}
function favoriteSettings(history){
 const settings={}
 for(const key of ['directorMood','assemblyPace','arcMode','cutPick']){
  const counts=new Map()
  for(const entry of history.slice(-12).reverse())counts.set(entry[key],(counts.get(entry[key])||0)+1)
  if(counts.size)settings[key]=[...counts].sort((a,b)=>b[1]-a[1])[0][0]
 }
 return settings
}

function directorCaptions(clips,m,cues,words){
 const rows=words?.length?wordCaptions(words,clips,m):mapCaptions(cues,clips,m)
 if(!rows.length)throw Error('No speech matches the current trims. Adjust the source positions or disable captions.')
 return rows.map(row=>({...row,speech:true,id:uid(),kind:'text',m:null,keys:[{...base,Y:82,frame:0}],font:'Arial',color:'#ffffff',ease:'Smooth'}))
}

// Run data is session-only and contains no filenames, prompts or captions.
let latestDirectorRun=null
function cutSignature(clips){return JSON.stringify(clips.map(c=>[c.m,c.offset,c.n]))}
function benchmarkInputs(main){
 if(!main.length||main.length>24)return 'Select 1–24 main videos.'
 const ids=new Set()
 let frames=0
 for(const {el,file} of main){
  const id=JSON.stringify([file.name,file.size,file.lastModified])
  if(ids.has(id))return 'Repeated main file. Select each source once.'
  ids.add(id)
  if(!Number.isFinite(el.duration)||el.duration<.5)return 'Each main source needs at least half a second.'
  frames+=Math.floor(el.duration*24)
 }
 return frames<2160?'Add '+(Math.ceil((2160-frames)/24*10)/10)+'s more main footage for the 90s benchmark. B-roll is excluded.':''
}
function minuteReview(r){
 const reasons=[]
 if(!(r.sourceSeconds>=90))reasons.push('Need 90s of matching main footage')
 if(r.outputTargetSeconds!==60||r.targetFps!==24)reasons.push('Expected a 60s cut at 24 fps')
 if(!Number.isFinite(r.automaticSeconds)||r.automaticSeconds<=0)reasons.push('Automatic run time unavailable')
 else if(r.automaticSeconds>60)reasons.push('Processing exceeded 60s')
 if(r.issueCount!==0)reasons.push('Timeline warnings')
 if(!r.playbackReachedEnd||!r.bytes||r.encodedFrames!==1440)reasons.push('Incomplete encode')
 if(!r.playback)reasons.push('Verify playback and audio')
 else{
  if(r.playback.frames!==1440||r.playback.dropped!==0||r.playback.warnings.length)reasons.push('Playback checks failed')
  if(!r.audioExpected||r.playback.audioState!=='decoded')reasons.push('Audible audio unconfirmed')
 }
 return {technicalPass:!reasons.length,reasons,sourceProvenance:'Unverified',editorialQuality:'Requires human review'}
}
function directorMetrics(items,clips,route,seconds){
 return {sourceCount:items.length,sourceSeconds:items.reduce((a,c)=>a+c.frames,0)/24,
  selectedSeconds:clips.reduce((a,c)=>a+c.n,0)/24,shotCount:clips.length,
  planningSeconds:seconds,route,signature:cutSignature(clips)}
}
function recordingMetrics(run,clips,elapsed,bytes,width,height,issues,finished){
 const matched=run?.signature===cutSignature(clips)
 const planned=matched?run.planningSeconds:null
 const combined=matched?planned+elapsed:null
 return {scope:'Browser WebM · excludes import, review and download. Timing excludes optional playback verification. Playback frame counts include dropped frames.',
  sourceCount:matched?run.sourceCount:null,sourceSeconds:matched?run.sourceSeconds:null,route:matched?run.route:null,
  planningSeconds:planned,recordingSeconds:elapsed,combinedSeconds:combined,
  outputTargetSeconds:clips.reduce((a,c)=>a+c.n,0)/24,shots:clips.length,
  targetFps:24,width,height,bytes,issueCount:issues,playbackReachedEnd:finished,
  withinMinute:matched&&finished&&bytes>0?combined<=60:null}
}
function showMetrics(report,blob,video){
 const note=document.createElement('p'),button=document.createElement('button')
 const status=document.createElement('p')
 function refreshBenchmark(){
  report.minuteBenchmark=minuteReview(report)
  const b=report.minuteBenchmark
  status.textContent='90s → 60s benchmark · '+(b.technicalPass?'Technical checks passed. Review footage origin and edit quality.':b.reasons.join(' · '))
 }
 refreshBenchmark()
 note.textContent=(report.planningSeconds==null?'No matching Director plan':('Planning '+report.planningSeconds.toFixed(2)+'s'))+' · Recording '+report.recordingSeconds.toFixed(2)+'s'+(report.combinedSeconds==null?'':' · Combined '+report.combinedSeconds.toFixed(2)+'s')+' · '+report.issueCount+' timeline warnings'+(report.playbackReachedEnd&&report.bytes?'':' · Recording incomplete')
 button.textContent='Download benchmark JSON'
 button.onclick=()=>download(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}),'ATELIER-browser-benchmark.json')
 $('box').append(note,button)
 if(report.outputTargetSeconds===60)$('box').append(status)
 if(report.timelineWarnings?.length){
  const warnings=document.createElement('p')
  warnings.textContent=report.timelineWarnings.join(' / ')
  $('box').append(warnings)
 }
 if(video&&blob?.size&&video.play){
  const verify=document.createElement('button')
  verify.textContent='Verify playback and audio · real time'
  verify.onclick=async()=>{await verifyRecording(blob,report,video,verify);refreshBenchmark()}
  $('box').append(verify)
  const dialog=$('box')
  function release(){
   if(dialog.open&&video.isConnected)return
   dialog.removeEventListener('close',release)
   video.pause();URL.revokeObjectURL(video.src);video.removeAttribute('src');video.load()
  }
  dialog.addEventListener('close',release)
 }
}

function checkPlayback(report,seconds,frames,dropped,audioState){
 const expected=Math.round(report.outputTargetSeconds*report.targetFps)
 const warnings=[]
 if(!Number.isFinite(seconds)||Math.abs(seconds-report.outputTargetSeconds)>.25)warnings.push('Duration mismatch')
 if(!Number.isFinite(frames)||frames<=0)warnings.push('Frame count unavailable')
 else if(frames<expected*.95)warnings.push('Frame count below 95% of target')
 if(dropped>0)warnings.push('Playback dropped frames')
 if(report.audioExpected&&audioState!=='decoded')warnings.push('Expected audio '+audioState)
 if(!report.playbackReachedEnd||!report.bytes)warnings.push('Incomplete recording')
 return {seconds,frames,dropped,audioState,expectedFrames:expected,warnings}
}

async function verifyRecording(blob,report,video,button){
 const live=()=>button.isConnected&&$('box').open
 button.disabled=true
 video.pause()
 const previous=video.muted,rate=video.playbackRate
 let audioState='not requested',timer,ended,failed
 try{
  if(report.audioExpected){
   button.textContent='Checking audio…'
   audioState='unverified'
   if(blob.size<=64000000){
    try{
     const sample=await audio.decodeAudioData(await blob.arrayBuffer())
     let peak=0
     for(let c=0;c<sample.numberOfChannels;c++){
      const pcm=sample.getChannelData(c)
      for(let i=0;i<pcm.length;i++)peak=Math.max(peak,Math.abs(pcm[i]))
     }
     audioState=peak>.0001?'decoded':'silent'
    }catch{audioState='unverified'}
   }
  }
  if(!live())return
  button.textContent='Checking playback…'
  video.muted=true;video.playbackRate=1;video.controls=false
  URL.revokeObjectURL(video.src)
  video.src=URL.createObjectURL(blob)
  await new Promise((resolve,reject)=>{
   ended=resolve;failed=()=>reject(Error('Playback interrupted'))
   video.addEventListener('ended',ended,{once:true})
   video.addEventListener('error',failed,{once:true})
   $('box').addEventListener('close',failed,{once:true})
   timer=setTimeout(failed,(report.outputTargetSeconds+20)*1000)
   video.play().catch(reject)
  })
  if(!live())return
  const q=video.getVideoPlaybackQuality?.()
  const check=checkPlayback(report,video.currentTime,q?.totalVideoFrames??null,q?.droppedVideoFrames??null,audioState)
  report.playback=check
  report.verifiedWithinMinute=report.outputTargetSeconds===60&&report.withinMinute===true&&report.issueCount===0&&check.warnings.length===0&&check.frames===check.expectedFrames&&check.dropped===0
  button.textContent=check.seconds.toFixed(2)+'s · '+(check.frames??'Unknown')+' playback frames · Audio '+audioState+' · '+(check.warnings.join(' / ')||'Checks passed')
 }catch{if(live())button.textContent='Playback check failed · retry'}
 finally{
  clearTimeout(timer)
  if(ended)video.removeEventListener('ended',ended)
  if(failed){video.removeEventListener('error',failed);$('box').removeEventListener('close',failed)}
  video.pause();video.controls=true;video.playbackRate=rate;video.muted=previous
  if(live())button.disabled=false
 }
}

// Choose disjoint unused source ranges. All intervals are half-open at 24 fps.
function spareCutaways(clips,sources,layers=[],cues=[]){
 const result=[]
 const used=new Map(sources.map(s=>[s.m,clips.filter(c=>c.m===s.m).map(c=>[c.offset,c.offset+c.n])]))
 const unavailable=new Set(layers.filter(l=>!l.mute&&l.kind==='video').map(l=>l.m))
 let cursor=0,until=0
 for(const [i,c] of clips.entries()){
  const first=cursor
  cursor+=c.n
  if(result.length>=12||c.n<36||first<until||layers.some(l=>l.cover&&!l.mute&&l.start<cursor&&l.end>first))continue
  if(clips.length>2&&(i===0||i===clips.length-1))continue
  const source=sources.find(s=>s.m===c.m)
  if(!source||unavailable.has(c.m))continue
  const blocked=used.get(c.m)
  const duration=Math.min(60,Math.floor(c.n*.5))
  const speech=cues.filter(q=>q.start*24<c.offset+c.n&&q.end*24>c.offset).map(q=>q.text).join(' ')
  const terms=briefWords([speech,c.scene,c.broll,c.title].filter(Boolean).join(' '))
  let best
  for(const s of source.samples){
   if(!Number.isFinite(s.score)||s.light<25||s.light>230)continue
   const center=Math.floor(s.time*24)
   const gapStart=blocked.reduce((n,[a,b])=>b<=center?Math.max(n,b):n,0)
   const gapEnd=blocked.reduce((n,[a,b])=>a>center?Math.min(a,n):n,source.frames)
   const n=Math.min(duration,gapEnd-gapStart)
   if(n<18||center<0||center>=source.frames)continue
   const offset=Math.max(gapStart,Math.min(gapEnd-n,center-Math.floor(n/2)))
   if(blocked.some(([a,b])=>a<offset+n&&b>offset))continue
   const related=cues.some(q=>q.start*24<offset+n&&q.end*24>offset&&[...briefWords(q.text)].some(w=>terms.has(w)))
   const score=s.score+n*.35+(related?35:0)-Math.min(20,Math.abs(center-c.offset)/120)
   if(!best||score>best.score)best={m:c.m,offset,n,score,related}
  }
  if(!best)continue
  const start=first+Math.floor((c.n-best.n)/2)
  blocked.push([best.offset,best.offset+best.n])
  result.push({...best,start,shot:i})
  until=start+best.n+24
 }
 return result
}
function spareLayer(c){
 const key={...base,X:50,Y:50,Size:100}
 return {id:uid(),kind:'video',cover:true,m:c.m,sourceIn:c.offset,start:c.start,end:c.start+c.n,
  text:'Unused footage · '+(c.related?'dialogue match':'visual quality'),ease:'Smooth',
  keys:[{...key,frame:0,Opacity:0},{...key,frame:4},{...key,frame:c.n-5},{...key,frame:c.n-1,Opacity:0}]}
}

// Adjacent timeline shots may play one continuous stretch of speech.
function dialogueReview(clips,cues,frames,repair=false){
 const spans=cues.map(c=>[Math.round(c.start*24),Math.round(c.end*24)])
 const issues=[]
 let moved=0
 for(let i=0,j;i<clips.length;i=j){
  j=i+1
  while(j<clips.length&&clips[j].m===clips[i].m&&clips[j-1].offset+clips[j-1].n===clips[j].offset)j++
  const start=clips[i].offset,end=clips[j-1].offset+clips[j-1].n
  const inside=f=>spans.some(([a,b])=>a<f&&f<b)
  if(!inside(start)&&!inside(end))continue
  if(repair){
   const lo=trimLimits(clips,i,frames).lo-start
   const hi=trimLimits(clips,j-1,frames).hi-clips[j-1].offset
   let shift=0
   for(let distance=1;distance<=12&&!shift;distance++){
    for(const d of [-distance,distance]){
     if(d<lo||d>hi||inside(start+d)||inside(end+d))continue
     if(spans.some(([a,b])=>a>=start&&b<=end&&(a<start+d||b>end+d)))continue
     shift=d;break
    }
   }
   if(shift){
    for(let k=i;k<j;k++)clips[k].offset+=shift
    moved+=j-i
    continue
   }
  }
  if(inside(start))issues.push('Shot '+(i+1)+' starts mid-cue')
  if(inside(end))issues.push('Shot '+j+' ends mid-cue')
 }
 return {issues,moved}
}
function directorPreflight(project,vault,cues,dark){
 const issues=auditFilm(project,vault)
 const blocked=issues.some(x=>/missing source|missing layer media|source range exceeded|Soundtrack missing/.test(x))
 if(cues.length)issues.push(...dialogueReview(project.clips,cues).issues)
 if(dark)issues.push(dark+' exposure warnings')
 return {blocked,issues}
}
