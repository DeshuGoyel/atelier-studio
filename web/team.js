'use strict'
let sessionCut=null
const timelineCall=data=>postJSON('v1/timeline',data)
const sourceHashes=new WeakMap()
async function fingerprint(m){
 if(!sourceHashes.has(m)){
  const file=m.file
  const bytes=file?await new Blob([String(file.size),file.slice(0,65536),file.slice(-65536)]).arrayBuffer():new TextEncoder().encode('atelier-demo:'+m.name)
  const hash=await crypto.subtle.digest('SHA-256',bytes)
  sourceHashes.set(m,Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join(''))
 }
 return sourceHashes.get(m)
}
async function sceneSnapshot(){
 if(!p.clips.length||p.clips.length>80)throw Error('Choose a cut with 1–80 shots.')
 const rows=await Promise.all(p.clips.map(async c=>({
  source:await fingerprint(media[c.m]),title:c.title||'',offset:c.offset,n:c.n,Volume:c.Volume,fx:c.fx||'None',
  transition:c.transition||'Cut',motion:c.motion,look:c.look,overlay:c.overlay,Push:c.Push,Zoom:c.Zoom,
  Exposure:c.Exposure,Contrast:c.Contrast,Warmth:c.Warmth,Saturation:c.Saturation
 })))
 if(new Blob([JSON.stringify(rows)]).size>48000)throw Error('Shorten scene titles to fit the room limit.')
 return rows
}
function mergeTimeline(baseRows,local,remote){
 if(remote.length!==local.length||remote.length!==baseRows.length)throw Error('Scene count changed. Create another timeline.')
 const rows=structuredClone(local),conflicts=[],changes=[]
 for(const [i,row] of rows.entries()){
  if(row.source!==remote[i].source||row.source!==baseRows[i].source)throw Error('Source mismatch at scene '+(i+1)+'. Match the shot order first.')
  for(const key of Object.keys(row)){
   const value=remote[i][key]
   if(key==='source'||value===row[key]||value===baseRows[i][key])continue
   const item={i,key,local:row[key],remote:value}
   if(row[key]!==baseRows[i][key])conflicts.push(item)
   else{row[key]=value;changes.push(item)}
  }
 }
 return {rows,changes,conflicts}
}
function materializeCut(rows,clips,vault,overlays){
 const result=rows.map(({source,...fields},i)=>{
  const m=vault[clips[i].m]
  if(m.video?fields.n+fields.offset>Math.floor(m.el.duration*24):fields.n>1440||fields.offset!==0)throw Error('Invalid merged trim at scene '+(i+1)+'. Adjust duration or source in.')
  return {...clips[i],...fields}
 })
 const end=result.reduce((sum,c)=>sum+c.n,0)
 if(overlays.some(l=>l.lock&&l.end>end))throw Error('A locked layer would be shortened.')
 return result
}
function teamStatus(){
 const b=$('team')
 b.textContent=!sessionCut?'Team':sessionCut.offline?'Team · offline':sessionCut.latest>sessionCut.rev?'Team · new edits':'Team · v'+sessionCut.rev
}
async function syncIdleCut(current){
 if(current.readOnly)return
 if(current.project!==p){current.auto=false;return}
 const idle=()=>current.project===p&&sessionCut===current&&current.auto&&!playing&&!rec&&!$('box').open&&!document.hidden&&!document.activeElement?.matches('input,textarea,select,[contenteditable]')
 if(!idle())return
 const baseline=JSON.stringify(p.clips)
 const local=await sceneSnapshot()
 const remote=await timelineCall({op:'read',room:current.room})
 if(!idle()||baseline!==JSON.stringify(p.clips))return
 const merged=mergeTimeline(current.rows,local,remote.rows)
 if(merged.conflicts.length){current.auto=false;notice('Auto sync paused · review conflicts in Team');return}
 const clips=materializeCut(merged.rows,p.clips,media,layers())
 const changed=JSON.stringify(merged.rows)!==JSON.stringify(remote.rows)
 const saved=changed?await timelineCall({op:'save',room:current.room,rev:remote.rev,rows:merged.rows}):remote
 if(!idle()||baseline!==JSON.stringify(p.clips))return
 Object.assign(current,saved,{latest:saved.rev})
 if(merged.changes.length){checkpoint();p.clips=clips;refresh(index);notice('Team edits applied · v'+saved.rev)}
}
function connectCut(info){
 sessionCut={...info,latest:info.rev,project:p}
 const current=sessionCut
 teamStatus()
 async function ping(){
  if(current!==sessionCut)return
  try{
   if(!document.hidden){
    const {rev}=await timelineCall({op:'check',room:current.room})
    current.latest=rev;current.offline=false
    if(current.auto)await syncIdleCut(current)
   }
  }catch{current.offline=true}
  if(current===sessionCut){teamStatus();setTimeout(ping,current.offline?15000:4000)}
 }
 setTimeout(ping,4000)
}
function teamPanel(){
 const linked=sessionCut
 panel('Team timeline','<p class=tip>Use the same source files in the same order. Titles, timing, clip volume, transitions, effects and grades are shared. Layers, music and footage stay local. Editor codes allow edits for 24 hours. Review codes allow reading only. Both require site access.</p><input id=teamCode placeholder="Timeline code" aria-label="Timeline code"><div class=line>'+(linked?'<button id=mergeCut class=accent>Review & sync</button><button id=leaveCut>Leave</button>'+(linked.canClose?'<button id=endCut>Close for everyone</button>':''):'<button id=makeCut>Create from this timeline</button><button id=joinCut>Review shared timeline</button>')+'</div><div id=cutDiff></div>')
 const input=$('teamCode'),area=$('cutDiff')
 const open=()=>area.isConnected&&$('box').open&&sessionCut===linked
 if(!linked){
  action('makeCut',async()=>{
   const rows=await sceneSnapshot()
   if(!open())return
   const state=await timelineCall({op:'create',rows})
   if(!open())return
   connectCut(state)
   teamPanel();report('Share this code privately. Edit locally, then open Team to review and sync.')
  })
  action('joinCut',()=>review(input.value.trim()))
  input.oninput=()=>area.replaceChildren()
 }else{
  const label=document.createElement('label'),toggle=document.createElement('input')
  toggle.type='checkbox';toggle.checked=!!linked.auto
  toggle.onchange=()=>{linked.auto=toggle.checked;linked.project=p}
  label.append(toggle,document.createTextNode(' Auto sync this cut every 4s when idle. Shares local scene edits. Conflicts pause sync.'))
  if(!linked.readOnly)area.before(label)
  if(linked.canClose){
   const show=document.createElement('input'),make=document.createElement('button'),revoke=document.createElement('button')
   show.readOnly=true;show.placeholder='No review code';show.onclick=()=>show.select()
   make.id='makeReview';revoke.id='revokeReview';revoke.textContent='Revoke review code'
   area.before(show,make,revoke)
   const render=()=>{show.value=linked.review||'';make.textContent=linked.review?'Replace review code':'Create review code';revoke.hidden=!linked.review}
   render()
   for(const [id,op] of [['makeReview','invite'],['revokeReview','revoke']])action(id,async()=>{
    if(linked.review&&!confirm('Invalidate the existing review code?'))return
    const result=await timelineCall({op,room:linked.room,rev:linked.rev})
    linked.review=result.review;render();report(result.review?'Share the review code only.':'Review access revoked.')
   })
  }
  if(linked.readOnly)$('mergeCut').textContent='Refresh read-only copy'
  input.value=linked.room;input.readOnly=true;input.onclick=()=>input.select()
  report('Local baseline v'+linked.rev+' · last seen v'+linked.latest+' · expires '+new Date(linked.expires).toLocaleString())
  $('leaveCut').onclick=()=>{sessionCut=null;teamStatus();teamPanel()}
  if(linked.canClose)action('endCut',async()=>{
   if(!confirm('Close this timeline for everyone? Local edits will remain.'))return
   await timelineCall({op:'close',room:linked.room,rev:linked.rev})
   if(sessionCut!==linked)return
   const visible=open();sessionCut=null;teamStatus();if(visible)teamPanel()
  })
  action('mergeCut',()=>review(linked.room))
 }
 async function review(room){
  area.replaceChildren()
  const local=await sceneSnapshot(),remote=await timelineCall({op:'read',room})
  if(!open()||input.value.trim()!==room)return
  const {rows,changes,conflicts}=mergeTimeline(remote.readOnly?local:linked?.rows||local,local,remote.rows)
  const choices=[]
  const details=document.createElement('pre')
  details.className='teamReport'
  details.textContent=changes.map(x=>'Scene '+(x.i+1)+' · '+x.key+' · '+x.local+' → '+x.remote).join('\n')
  if(linked&&!remote.readOnly)for(const [i,r] of local.entries())for(const k in r){
   if(r[k]!==linked.rows[i][k]&&remote.rows[i][k]===linked.rows[i][k])details.textContent+='\nShare scene '+(i+1)+' · '+k+' · '+r[k]
  }
  area.append(details)
  for(const c of conflicts){
   const label=document.createElement('label'),select=document.createElement('select')
   label.textContent='Scene '+(c.i+1)+' · '+c.key+' '
   select.add(new Option('Choose change',''));select.add(new Option('Mine · '+c.local,'local'));select.add(new Option('Shared · '+c.remote,'remote'))
   label.append(select);area.append(label);choices.push([c,select])
  }
  report('Room v'+remote.rev+' · '+changes.length+' incoming changes · '+conflicts.length+' conflicts')
  const b=document.createElement('button')
  b.id='acceptTeam';b.textContent=remote.readOnly?'Apply read-only copy locally':linked?'Apply & share merged edits':'Apply locally & join';b.className='accent';area.append(b)
  action(b.id,async()=>{
   for(const [c,select] of choices){
    if(!select.value)throw Error('Resolve every conflict first.')
    rows[c.i][c.key]=c[select.value]
   }
   if(JSON.stringify(await sceneSnapshot())!==JSON.stringify(local))throw Error('Local changes detected. Review again.')
   const merged=materializeCut(rows,p.clips,media,layers())
   if(!open()||!b.isConnected)return
   const publish=linked&&!remote.readOnly&&JSON.stringify(rows)!==JSON.stringify(remote.rows)
   if(!publish&&(await timelineCall({op:'check',room})).rev!==remote.rev)throw Error('Timeline changed. Review again.')
   const state=publish?await timelineCall({op:'save',room,rev:remote.rev,rows}):remote
   if(!open()||!b.isConnected){notice('Review timeline again to refresh local edits.');return}
   connectCut({...state,auto:linked?.auto})
   if(JSON.stringify(local)!==JSON.stringify(rows)){checkpoint();p.clips=merged;refresh(index)}
   $('box').close();notice('Synced with timeline v'+state.rev)
  })
 }
}
$('team').onclick=teamPanel
