'use strict'
let focusId=null
const layers=()=>p.layers||[],focused=()=>layers().find(l=>l.id===focusId)
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const base={X:50,Y:72,Size:100,Opacity:100,Rotation:0}
const limits={X:[0,100],Y:[0,100],Size:[5,300],Opacity:[0,100],Rotation:[-180,180]}
function sample(l,f){
 let prev=l.keys[0]
 for(let k of l.keys){
  if(k.frame===f||k.frame===prev.frame&&f<=k.frame)return k
  if(k.frame>f){
   let a=(f-prev.frame)/(k.frame-prev.frame)
   if(l.ease==='Smooth')a=a*a*(3-2*a)
   if(l.ease==='Hold')a=0
   if(l.ease==='Bézier')a=curve(a,l.curve||[.16,1,.3,1])
   return Object.fromEntries(Object.keys(base).map(x=>[x,prev[x]+(k[x]-prev[x])*a]))
  }
  prev=k
 }
 return prev
}
function entrance(c,dt,w,h){
 if(!c.transition||c.transition==='Cut')return
 const r=1-Math.min(1,dt/Math.min(c.n,12))
 ctx.save()
 if(c.transition==='Slide'){ctx.drawImage(cv,w*r,0);ctx.fillStyle='#000';ctx.fillRect(0,0,w*r,h)}
 else{ctx.fillStyle=c.transition==='Flash'?'white':'black';ctx.globalAlpha=r;ctx.fillRect(0,0,w,h)}
 ctx.restore()
}
function drawLayers(){pauseLayers()
 for(const l of layers()){
  if(l.mute||t<l.start||t>=l.end)continue
  let a=sample(l,t-l.start),w=cv.width,h=cv.height
  if(l.kind==='adjust'){
   ctx.save();ctx.globalAlpha=a.Opacity/100
   ctx.filter='brightness('+(l.brightness??100)+'%) saturate('+(l.saturation??100)+'%) contrast('+(l.contrast??100)+'%)'
   ctx.drawImage(cv,0,0);ctx.restore();continue
  }
  ctx.save()
  if(l.kind==='text'&&l.matte?.length){
   drawMatte(ctx,matteAt(l.matte,t-l.start),0,0,w,h)
   ctx.rect(0,0,w,h)
   ctx.clip('evenodd')
  }
  ctx.translate(w*a.X/100,h*a.Y/100);ctx.rotate(a.Rotation*Math.PI/180);ctx.globalAlpha=a.Opacity/100;ctx.scale(a.Size/100,a.Size/100)
  let texture=l.kind==='video'?overlayPlayer(l):media[l.m]?.el
  if(l.kind==='video'&&!texture){ctx.restore();continue}
  if(l.kind!=='text'){
   const m=media[l.m],scale=Math.min(w*.32/m.w,h*.32/m.h)
   if(l.green)texture=maskedMedia(l,texture,m.w*scale*a.Size/100,m.h*scale*a.Size/100)
   if(l.matte?.length){
    const w=m.w*scale,h=m.h*scale
    drawMatte(ctx,matteAt(l.matte,t-l.start),-w/2,-h/2,w,h);ctx.clip()
   }
   if(l.oval){ctx.beginPath();ctx.ellipse(0,0,m.w*scale/2,m.h*scale/2,0,0,Math.PI*2);ctx.clip()}
  }
  if(l.spin)projectPlane(l,a,w,h,texture)
  else if(l.kind!=='text'){
   const m=media[l.m],z=l.cover?Math.max(w/m.w,h/m.h):Math.min(w*.32/m.w,h*.32/m.h)
   ctx.drawImage(texture,-m.w*z/2,-m.h*z/2,m.w*z,m.h*z)
  }else{
   ctx.fillStyle=l.color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold '+Math.round(w*.043)+'px '+l.font;ctx.shadowColor='#0009';ctx.shadowBlur=12;if(p.kinetic&&l.speech)kineticLine(ctx,l.text,t-l.start,l.end-l.start,w,'#ffd858',l.timing);else ctx.fillText(l.text,0,0,w*.93)
  }
  ctx.restore()
 }
}
function drawLanes(strip){
 for(const l of [...layers()].reverse()){
  let tag=document.createElement('button');tag.className='track plain';tag.style.cssText='height:32px;width:115px;overflow:hidden;white-space:nowrap'
  tag.textContent=(l.lock?'◆ ':l.mute?'○ ':'')+(l.kind==='adjust'?'Grade ':l.kind==='image'?'Image ':l.kind==='video'?'Video ':'Text ')+(layers().indexOf(l)+1)
  tag.onclick=()=>choose(l);$('names').append(tag)
  let row=document.createElement('div');row.className='track layerbar';row.style.height='32px';strip.append(row)
  let el=document.createElement('button');row.append(el);el.className='item'+(l.id===focusId?' sel':'')
  function place(a,b){el.style.left=100*a/duration()+'%';el.style.width=100*(Math.min(b,duration())-a)/duration()+'%'}
  if(l.start>=duration()){el.hidden=true;tag.textContent='Offscreen'}
  place(l.start,l.end)
  el.append(document.createElement('i'),document.createTextNode(l.text))
  el.firstChild.className='edge';el.firstChild.dataset.edge='start'
  for(let k of l.keys){if(k.frame>=l.end-l.start)continue;let mark=document.createElement('span');mark.className='key';mark.style.left=k.frame/(l.end-l.start)*100+'%';mark.textContent='◆';el.append(mark)}
  let handle=document.createElement('i');handle.className='edge';handle.dataset.edge='end';el.append(handle)
  el.title=l.text+' · '+l.start+'–'+l.end+' frames';el.style.opacity=l.mute?.45:1
  el.onkeydown=e=>{if(e.key==='Enter')choose(l)}
  el.onpointerdown=e=>{
   e.preventDefault();stop();el.setPointerCapture(e.pointerId)
   let x=e.clientX,a=l.start,b=l.end,edge=e.target.dataset.edge,w=row.clientWidth
   el.onpointermove=ev=>{
    if(l.lock)return
    let d=Math.round((ev.clientX-x)*duration()/w)
    if(edge==='start')a=clamp(l.start+d,0,b-1)
    else if(edge==='end')b=clamp(l.end+d,a+1,duration())
    else{let len=Math.min(duration(),l.end-l.start);a=clamp(l.start+d,0,duration()-len);b=a+len}
    place(a,b);$('length').textContent=a+' – '+b+' f'
   }
   function cancel(){el.onpointermove=el.onpointerup=el.onpointercancel=null;document.removeEventListener('keydown',esc,true)}
   function esc(k){if(k.key==='Escape'){cancel();tracks();paint()}}
   document.addEventListener('keydown',esc,true)
   el.onpointercancel=()=>{cancel();tracks();paint()}
   el.onpointerup=()=>{
    cancel()
    if(a!==l.start||b!==l.end){checkpoint();l.start=a;l.end=b;save();choose(l)}
    else choose(l,clamp(Math.floor((x-row.getBoundingClientRect().left)*duration()/w),l.start,l.end-1))
   }
  }
 }
}
function choose(l,f=l.start){focusId=l.id;seek(f,true);$('inspect').parentElement.scrollTop=0}
function addLayer(kind,m,text){
 checkpoint();let l={id:crypto.randomUUID(),kind,m,text,start:t,end:Math.min(t+120,duration()),keys:[{...base,frame:0}],font:'Arial',color:'#ffffff',ease:'Smooth'}
 ;(p.layers??=[]).push(l);save();choose(l)
}
$('motionBtn').onclick=()=>{
 popup('<h3>New motion layer</h3><p>Layers can span multiple scenes. Drag a bar to move it or its edges to trim.</p><input id=words value="New title" maxlength=150 style="width:100%"><p><button class=accent id=makeText>Add text</button></p><button id=makeGrade>Add adjustment layer</button><hr><select id=logos></select><p><button id=makeImage>Add image or video</button></p><small>Overlay videos loop silently. Select previously imported footage or an image.</small>')
 media.forEach((m,i)=>{if(!m.audio)$('logos').add(new Option(m.name,i))})
 $('makeGrade').onclick=()=>{$('box').close();addLayer('adjust',null,'Adjustment')}
 $('makeText').onclick=()=>{let s=$('words').value.trim();if(s){$('box').close();addLayer('text',null,s)}}
 $('makeImage').onclick=()=>{let m=+$('logos').value;$('box').close();addLayer(media[m].video?'video':'image',m,media[m].name)}
}
function layerInspector(){
 let l=focused(),f=t-l.start,within=f>=0&&t<l.end,cur=sample(l,f),panel=$('inspect')
 $('scene').textContent='Layer'
 panel.innerHTML='<div class=row><button id=exit>Scene</button><button id=lock></button><button id=mute></button></div><hr><div id=props></div>'
 $('exit').onclick=()=>seek(t)
 function change(fn){checkpoint();fn();inspect();update()}
 for(let k of ['lock','mute']){$(k).textContent=k==='lock'?(l.lock?'Unlock':'Lock'):(l.mute?'Show':'Hide');$(k).onclick=()=>change(()=>l[k]=!l[k])}
 $('mute').disabled=l.lock
 let area=$('props')
 if(l.lock){area.textContent='Locked. Unlock to change this layer.';return}
 if(l.kind==="text"){
  area.innerHTML='<input id=lt maxlength=150 style="width:100%"><label class=row><input type=color id=lc><select id=font><option>Arial</option><option>Georgia</option><option>monospace</option></select></label>'
  for(let [id,k] of [['lt','text'],['lc','color'],['font','font']]){let input=$(id);input.value=l[k];input.onfocus=checkpoint;input.oninput=()=>{l[k]=input.value;update()}}
 }
 function append(html){area.insertAdjacentHTML('beforeend',html)}
 if(l.kind==='adjust'){
  for(const k of ['brightness','saturation','contrast']){
   append('<label>'+k+'<input type=range min=0 max=200 id="adjust'+k+'"></label>')
   const slider=$('adjust'+k);slider.value=l[k]??100;slider.onchange=()=>change(()=>l[k]=+slider.value)
  }
 }
 if(l.kind==='text'){
  append('<button id=hideText>Animate foreground mask</button><small>Hide text inside a screen-space polygon. Save keys as the subject moves.</small>')
  $('hideText').onclick=()=>mattePanel(l)
  if(l.matte?.length){
   append('<button id=followMask>Track mask forward</button><small>From a saved key to the next manual key or cut. Moving the playhead cancels tracking.</small>')
   $('followMask').onclick=async e=>{
    const button=e.currentTarget
    button.disabled=true
    try{await followForeground(l)}finally{button.disabled=false}
   }
  }
 }
 if(l.kind==='image'||l.kind==='video'){
  append('<button id=shapeTool>Animate polygon mask</button><label><input type=checkbox id=oval> Oval mask</label><label>Green screen · 0 off<input type=range id=green min=0 max=200></label>')
  $('shapeTool').onclick=()=>mattePanel(l)
  $('oval').checked=!!l.oval;$('oval').onchange=()=>change(()=>l.oval=!l.oval)
  $('green').value=l.green||0;$('green').onchange=()=>change(()=>l.green=+$('green').value)
 }
 append('<button id=pointTrack>Track from layer centre</button><button id=tracking>Track highlights</button><small>Replaces motion keys with the brightest area of the underlying video.</small>')
 $('pointTrack').hidden=l.kind==='adjust';$('pointTrack').onclick=()=>trackPatch(l)
 $('tracking').hidden=l.kind==='adjust';$('tracking').nextElementSibling.hidden=l.kind==='adjust'
 $('tracking').onclick=()=>trackLight(l)
 append('<strong>Timing · frames</strong><label class=row>Start <input id=ls type=number> End <input id=le type=number></label><h4>Motion · '+(within?'frame '+f:'outside layer')+'</h4><div class=row><button id=key>◆ Set key</button><button id=delkey>Remove key</button></div><div class=row id=marks></div><select id=ease><option>Smooth</option><option>Linear</option><option>Hold</option><option>Bézier</option></select>')
 if(l.kind==='video'){
  append('<label>Source in · frames <input id=sourceIn type=number min=0></label><small>Looping · audio muted</small>')
  append('<label>Speed ramp · start ×<input id=rateIn type=number min=.25 max=4 step=.25></label><label>End ×<input id=rateOut type=number min=.25 max=4 step=.25></label>')
  for(const field of ['rateIn','rateOut']){
   $(field).value=l[field]??1
   $(field).onchange=()=>change(()=>l[field]=clamp(+$(field).value,.25,4))
  }
  $('sourceIn').value=l.sourceIn||0;$('sourceIn').onchange=()=>change(()=>l.sourceIn=clamp(Math.round(+$('sourceIn').value),0,Math.floor(media[l.m].el.duration*24)-1))
 }
 $('ls').value=l.start;$('le').value=l.end
 $('ls').onchange=$('le').onchange=()=>{checkpoint();l.start=clamp(Math.round(+$('ls').value),0,duration()-1);l.end=clamp(Math.round(+$('le').value),l.start+1,duration());save();choose(l)}
 $('ease').value=l.ease;$('ease').onchange=()=>change(()=>l.ease=$('ease').value)
 function put(){let k=l.keys.find(x=>x.frame===f);if(!k){k={...cur,frame:f};l.keys.push(k);l.keys.sort((a,b)=>a.frame-b.frame)}return k}
 $('key').disabled=!within;$('key').onclick=()=>change(put)
 $('delkey').disabled=!within||l.keys.length===1||!l.keys.some(k=>k.frame===f)
 $('delkey').onclick=()=>change(()=>l.keys=l.keys.filter(k=>k.frame!==f))
 if(l.ease==='Bézier'){
  let inp=document.createElement('input');inp.style.width='100%';inp.value=(l.curve||[.16,1,.3,1]).join(', ');inp.setAttribute('aria-label','Curve coordinates');append('<small>x1, y1, x2, y2 · 0 to 1</small>');area.append(inp);curveEditor(area,l,inp)
  inp.onchange=()=>{let v=inp.value.split(',').map(Number);if(v.length!==4||v.some(x=>!Number.isFinite(x)||x<0||x>1)){notice('Use four numbers from 0 to 1');layerInspector()}else change(()=>l.curve=v)}
 }
 for(let k of l.keys){let b=document.createElement('button');b.textContent='◆ '+k.frame;b.disabled=l.start+k.frame>=Math.min(l.end,duration());if(k.frame===f)b.className='accent';b.onclick=()=>choose(l,l.start+k.frame);$('marks').append(b)}
 for(let [k,[min,max]] of Object.entries(limits)){
  if(l.kind==='adjust'&&k!=='Opacity')continue
  let label=document.createElement('label');label.innerHTML=k+'<output>'+Math.round(cur[k])+'</output><input aria-label="'+k+'" type=range min='+min+' max='+max+' value='+Math.round(cur[k])+'>';area.append(label)
  let s=label.lastChild;s.disabled=!within;s.onpointerdown=checkpoint;s.onkeydown=checkpoint
  s.oninput=()=>{put()[k]=+s.value;label.firstElementChild.value=s.value;update()};s.onchange=layerInspector
 }
 append('<small>Sliders add keys automatically. Frames are relative to the layer start.</small><hr><button id=spin>Toggle Y spin</button><button id=top>Bring to front</button> <button id=drop>Delete layer</button>')
 $('spin').hidden=l.kind==='adjust'
 $('spin').onclick=()=>change(()=>l.spin=!l.spin);$('top').onclick=()=>change(()=>{p.layers=p.layers.filter(x=>x!==l);p.layers.push(l)})
 $('drop').onclick=()=>change(()=>{p.layers=p.layers.filter(x=>x!==l);focusId=null})
}
const recipes=[
 {name:'Quiet cinema',look:'Amber',transition:'Fade',overlay:'Letterbox',motion:'Rise',Push:9,seconds:4},
 {name:'Fast social cut',look:'Original',transition:'Slide',overlay:'None',motion:'Rise',Push:16,seconds:1.5},
 {name:'Monochrome portrait',look:'Noir',transition:'Fade',overlay:'Vignette',motion:'Fade',Push:4,seconds:3},
 {name:'Cold expedition',look:'Frost',transition:'Cut',overlay:'None',motion:'Still',Push:10,seconds:2.5}
]
const values={look:['Original','Noir','Frost','Amber'],overlay:['Letterbox','None','Vignette'],motion:['Still','Rise','Fade'],transition:['Cut','Slide','Fade','Flash']}
const ranges={Exposure:[20,180],Contrast:[0,200],Saturation:[0,200],Warmth:[0,100],Zoom:[100,250],Push:[0,50],seconds:[.25,60]}
function validate(input){
 if(input.length>30000)throw Error('Recipe exceeds 30 KB character limit.')
 let code=input.match(/```json\s+([\s\S]*?)```/i)
 let obj
 try{obj=JSON.parse(code?code[1]:input)}catch{throw Error('Provide JSON or one fenced json block in Markdown. Free-form instructions are unsupported.')}
 if(!obj||typeof obj!=='object'||Array.isArray(obj))throw Error('Expected one recipe object.')
 for(let [k,v] of Object.entries(obj)){
  if(k==='name'&&typeof v==='string'&&v.length<100)continue
  if(Object.hasOwn(values,k)&&values[k].includes(v))continue
  if(Object.hasOwn(ranges,k)&&Number.isFinite(v)&&v>=ranges[k][0]&&v<=ranges[k][1])continue
  throw Error('Unsupported field or value: '+k)
 }
 if(!Object.keys(obj).some(k=>k!=='name'))throw Error('Add at least one edit.')
 return obj
}
function plan(recipe,all,timing){
 let clips=structuredClone(p.clips)
 clips.forEach((c,i)=>{
  if(!all&&index!==i)return
  for(let [k,v] of Object.entries(recipe)){
   if(k==='seconds'&&timing)c.n=Math.min(Math.round(24*v),media[c.m].video?Math.floor(media[c.m].el.duration*24)-c.offset:1440)
   else if(k!=='seconds'&&k!=='name')c[k]=v
  }
 })
 let frames=clips.reduce((n,c)=>n+c.n,0)
 if(layers().some(l=>l.lock&&l.end>frames&&frames<duration()))throw Error('A locked layer would be truncated. Keep timing or unlock it.')
 return {clips,frames}
}
$('director').onclick=()=>{
 if(focusId)seek(t)
 popup('<h3>Director & skills</h3><small>Local recipe engine · uses your timeline in order. No external model or code execution.</small><label>Style<select id=preset></select></label><div class=row><button id=capture>Capture scene style</button><button id=read>Import skill</button></div><input hidden type=file id=recipeFile accept=".md,.json"><label>Recipe · JSON or Markdown with a JSON block<textarea rows=6 id=recipe spellcheck=false></textarea></label><div class=row><select id=scope><option>All scenes</option><option>Current scene</option></select></div><label><input type=checkbox id=retime> Use recipe timing · independent layers stay fixed</label><div class=row><button id=check>Review changes</button><button id=write>Save JSON</button></div><p id=review></p><button class=accent id=accept disabled>Apply edits</button>')
 let candidate=null
 function invalidate(){candidate=null;$('accept').disabled=true;$('review').textContent=''}
 function fill(obj){$('recipe').value=JSON.stringify(obj,null,2);invalidate()}
 recipes.forEach((r,i)=>$('preset').add(new Option(r.name,i)));fill(recipes[0])
 $('preset').onchange=()=>fill(recipes[+$('preset').value])
 $('capture').onclick=()=>{
  let data={name:'Saved scene look'}
  for(let k of [...Object.keys(values),...Object.keys(ranges)])data[k]=k==='seconds'?selected().n/24:selected()[k]
  fill(data)
 }
 $('read').onclick=()=>$('recipeFile').click()
 $('recipeFile').onchange=async e=>{let file=e.target.files[0];if(!file)return;invalidate();if(file.size>30000){$('review').textContent='File exceeds 30 KB';return}let raw=await file.text();if($('recipe')){$('recipe').value=raw;$('check').click()}}
 for(let id of ['scope','recipe','retime'])$(id).oninput=invalidate
 $('check').onclick=()=>{
  invalidate()
  try{
   let recipe=validate($('recipe').value)
   candidate=plan(recipe,!$('scope').selectedIndex,$('retime').checked)
   let diff=candidate.clips.filter((c,i)=>JSON.stringify(c)!==JSON.stringify(p.clips[i])).length
   $('review').textContent=diff+' scenes changed · '+(duration()/24).toFixed(2)+'s to '+(candidate.frames/24).toFixed(2)+'s. '+Object.entries(recipe).filter(([k])=>k!=='name'&&(k!=='seconds'||$('retime').checked)).map(([k,v])=>k+' = '+v).join(' · ')+(layers().some(l=>l.end>candidate.frames)?' · Some layers extend past the new end.':'')
   $('accept').disabled=!diff
  }catch(e){$('review').textContent=e.message}
 }
 $('accept').onclick=()=>{if(!candidate)return;checkpoint();p.clips=candidate.clips;$('box').close();refresh(index);notice('Recipe applied · Undo to revert')}
 $('write').onclick=()=>{try{let r=validate($('recipe').value);download(new Blob([JSON.stringify(r,null,2)],{type:'application/json'}),'atelier-skill.json')}catch(e){$('review').textContent=e.message}}
}
window.addEventListener("DOMContentLoaded",init)
