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
if(typeof document!=='undefined')$('montage').onclick=()=>{
 panel('Director · Multi-clip reel',`<p class=tip>Select videos in the vault and arrange their order. Each gets equal time where possible. Short sources give unused time to longer ones. Visual scoring favours detail, exposure and variety. Review dialogue at cuts.</p>
 <div id=assemblyList></div>
 <div class=line><label>Seconds <input id=assemblyTime type=number min=1 max=120 value=15></label><select id=assemblyPace aria-label="Shot length"><option value=48>Fast · 2s</option><option value=96>Story · 4s</option><option value=144>Slow · 6s</option></select>
 <select id=assemblyOrder aria-label="Order"><option value=mix>Alternate sources</option><option value=group>Group by source</option></select></div>
 <input id=assemblyBrief placeholder="Warm, cinematic, no bars" maxlength=500>
 <label>Reference pace & colour · optional <input type=file id=assemblyRef accept="video/*"></label>
 <select id=assemblyModel aria-label="Styling"><option value=local>Local styling</option><option value=smart>Auto · vision if available</option></select>
 <label><input type=checkbox id=assemblySilent> Mute original clips and keep project music</label>
 <p class=tip>Applying replaces the main track. Existing layers stay fixed. Undo restores the previous cut.</p>
 <div class=line><button id=assemblyScan class=accent>Build reel</button><button id=assemblyStop disabled>Stop scan</button><button id=assemblyApply disabled>Apply to timeline</button></div>
 <div id=assemblyReview></div>`)
 const box=$('box'),list=$('assemblyList'),apply=$('assemblyApply'),review=$('assemblyReview'),stop=$('assemblyStop'),model=$('assemblyModel')
 let rev=0,draft,vision=false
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
  row.append(label)
  for(const up of [true,false]){
   const btn=document.createElement('button')
   btn.textContent=up?'↑':'↓';btn.title=(up?'Move up · ':'Move down · ')+item.name
   btn.onclick=()=>{const other=up?row.previousElementSibling:row.nextElementSibling;if(other){clear();if(up)list.insertBefore(row,other);else list.insertBefore(other,row)}}
   row.append(btn)
  }
  list.append(row)
 }
 if(list.children.length<2){report('Import at least two videos into the media vault.');$('assemblyScan').disabled=true;return}
 account().then(a=>{
  if(!model.isConnected)return
  vision=!!a.vision
  if(vision)model.add(new Option('OpenAI vision · up to 12 shots','frames'))
  for(const x of a.planners||[])model.add(new Option(x.label,x.id))
 }).catch(()=>{})
 stop.onclick=()=>{clear();stop.disabled=true;report('Stopped. Your timeline is unchanged.')}
 action('assemblyScan',async()=>{
  clear()
  const id=rev,live=()=>id===rev&&apply.isConnected&&box.open
  const items=Array.from(list.querySelectorAll('input:checked'),x=>({m:+x.value,frames:Math.floor(media[+x.value].el.duration*24)}))
  const total=Number($('assemblyTime').value)*24,pace=Number($('assemblyPace').value),mix=$('assemblyOrder').value==='mix',silent=$('assemblySilent').checked
  const brief=$('assemblyBrief').value.trim(),ref=$('assemblyRef').files[0]
  reelBudgets(items.map(x=>x.frames),total)
  if(layers().some(l=>l.lock&&l.end>total))throw Error('A locked layer extends beyond this cut.')
  stop.disabled=false
  try{
   const began=performance.now()
   const progress=msg=>{if(!live())throw Error('Scan stopped.');report(msg)}
   let reference
   if(ref)reference=profile(await videoSamples(ref,96,30,(i,n)=>progress('Reference · '+i+' / '+n)))
   for(const [i,x] of items.entries()){
    if(!live())return
    const src=media[x.m]
    x.samples=await videoSamples(src.file,Math.min(90,Math.max(3,Math.ceil(src.el.duration*3))),src.el.duration,(j,n)=>progress('Video '+(i+1)+' / '+items.length+' · sample '+j+' / '+n))
   }
   if(!live())return
   const rows=reelPlan(items,total,reference?.style.seconds?Math.round(reference.style.seconds*24):pace,mix)
   const clips=rows.map(({m,n,offset})=>({...clip(m),n,offset,Volume:silent?0:100,Push:0}))
   const route=reelRoute(model.value,clips.length,vision)
   if(route!=='local'&&clips.length>100)throw Error('Use a slower pace or local styling for more than 100 shots.')
   stop.disabled=true
   const steps=await styleReel(clips,route,brief,live)
   if(!live())return
   draft=finishReel(clips,steps,reference,'None')
   report(items.length+' sources · '+rows.length+' shots · '+total/24+'s · '+route+' · '+((performance.now()-began)/1000).toFixed(1)+'s elapsed')
   const preview=document.createElement('video')
   preview.playsInline=true;preview.hidden=true;preview.muted=silent;player=preview
   const heading=document.createElement('small')
   heading.textContent='Review original trims before applying. Sliders move the source in-point without changing shot length.'
   review.append(heading,preview)
   const controls=[]
   function update(){
    for(const [i,c] of draft.entries()){
     const {slider,label}=controls[i]
     const {lo,hi}=trimLimits(draft,i,Math.floor(media[c.m].el.duration*24))
     slider.min=lo;slider.max=hi;slider.value=c.offset;slider.disabled=lo===hi
     label.textContent=(i+1)+' · '+media[c.m].name+' · '+(c.offset/24).toFixed(2)+'–'+((c.offset+c.n)/24).toFixed(2)+'s · '+c.look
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
   update()
   apply.disabled=false
  }catch(e){if(live())throw e}finally{stop.disabled=true}
 })
 apply.onclick=()=>{if(draft){pause();switchFilm(draft)}}
}

function trimLimits(draft,index,frames){
 const c=draft[index]
 const before=draft.slice(0,index).reverse().find(x=>x.m===c.m)
 const after=draft.slice(index+1).find(x=>x.m===c.m)
 return {lo:before?before.offset+before.n:0,hi:(after?.offset??frames)-c.n}
}
