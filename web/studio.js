'use strict'
const vaultScope=document.documentElement.dataset.vault||''
const vaultName=vaultScope?'atelier-'+vaultScope:'atelier'
const studioStorage=(()=>{
 try{
  const backing=window.localStorage
  if(!vaultScope)return backing
  const prefix=vaultName+':'
  const methods={getItem:key=>backing.getItem(prefix+key),setItem:(key,value)=>backing.setItem(prefix+key,value)}
  return new Proxy(methods,{get:(o,k)=>Object.hasOwn(o,k)?o[k]:o.getItem(k),set:(o,k,v)=>{o.setItem(k,v);return true}})
 }catch{return undefined}
})()
const $=id=>document.getElementById(id),cv=$('view'),ctx=cv.getContext('2d'),icons={
folder:'M2 5h8l2 3h10v12H2z M2 11h20',monitor:'M2 4h20v14H2z M8 21h8 M12 18v3',adjust:'M3 6h5m4 0h9M3 18h10m4 0h4 M8 3h4v6H8z M13 15h4v6h-4z',full:'M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6',back:'M5 5v14M19 5 8 12l11 7z',next:'M19 5v14M5 5l11 7-11 7z',play:'M7 4v16l13-8z',pause:'M8 5v14M16 5v14',undo:'M9 5 3 11l6 6M3 11h11q7 0 7 8',redo:'M15 5l6 6-6 6M21 11H10q-7 0-7 8',remove:'M3 6h18M9 3h6M6 6l1 15h10l1-15M10 10v7m4-7v7',cut:'M4 4a3 3 0 1 0 .1 0 M4 15a3 3 0 1 0 .1 0 M7 8l14 12M7 16 21 4',type:'M4 7V4h16v3M12 4v16m-4 0h8',layers:'M2 8l10-5 10 5-10 5zM2 13l10 5 10-5M2 17l10 5 10-5',audio:'M3 10v4m4-8v12m5-16v20m5-15v10m4-7v4',film:'M2 4h20v16H2z M7 4v16M17 4v16M2 9h5m10 0h5M2 15h5m10 0h5',out:'M12 15V2m-5 5 5-5 5 5M4 14v7h16v-7'}
const icon=k=>'<svg width="17" height="17" viewBox="0 0 24 24" fill="'+(k==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.7"><path d="'+icons[k]+'"/></svg>'
document.querySelectorAll('[data-i]').forEach(e=>e.innerHTML=icon(e.dataset.i))
for(const k of ['full','back','next','play','undo','redo','remove'])$(k).innerHTML=icon(k)
$('cut').innerHTML=icon('cut')+' Split';$('exportBtn').innerHTML=icon('out')+' Export'
const media=[],historyList=[],future=[],defaults={Exposure:100,Contrast:100,Saturation:100,Warmth:0,Zoom:100,Push:6,Volume:100}
const clip=(m,title='')=>({m,title,offset:0,n:media[m].video?Math.min(144,Math.floor(media[m].el.duration*24)):96,look:'Original',overlay:'None',motion:'Still',...defaults})
const demo=()=>({version:1,title:'Northern Passage',ratio:'16:9',music:-1,gain:60,clips:[0,1,2,3,4,5].map((m,i)=>clip(m,i?'':'N O R T H'))})
let p,t=36,index=0,playing=false,start,flow=false,db,audio,bus,rec,timer,active,loading=true
const selected=()=>p.clips[index],begin=i=>p.clips.slice(0,i).reduce((a,c)=>a+c.n,0),duration=()=>begin(p.clips.length),fmt=f=>[Math.floor(f/86400),Math.floor(f/1440)%60,Math.floor(f/24)%60,f%24].map(v=>String(v).padStart(2,'0')).join(':')
function notice(s){$('toast').hidden=false;$('toast').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,4000)}
function save(){try{p.version=2;studioStorage.atelier=JSON.stringify(p);$('saved').textContent=db?'Saved locally':'Session media'}catch{$('saved').textContent='Unsaved'}}
function checkpoint(){stop();historyList.push(JSON.stringify(p));if(historyList.length>80)historyList.shift();future.length=0;buttons()}
function restore(a,b){if(!a.length)return;stop();b.push(JSON.stringify(p));p=JSON.parse(a.pop());refresh(Math.min(index,p.clips.length-1))}
function buttons(){$('undo').disabled=!historyList.length;$('redo').disabled=!future.length;$('left').disabled=!index;$('right').disabled=index===p.clips.length-1;$('remove').disabled=p.clips.length===1;for(let k of ['cut','copy','remove','left','right'])if(focused())$(k).disabled=true;else if(['cut','copy'].includes(k))$(k).disabled=false}
function refresh(i=index){$('project').value=p.title;$('ratio').value=p.ratio;[cv.width,cv.height]=({'16:9':[1280,720],'9:16':[720,1280],'1:1':[960,960],'2.39:1':[1280,536]})[p.ratio];seek(begin(i));save()}
function seek(f,keep=false){if(!keep)focusId=null;stop();t=Math.max(0,Math.min(duration()-1,Math.floor(f)));index=locate(t);inspect();tracks();paint()}
function locate(f){let a=0;return p.clips.findIndex(c=>(a+=c.n)>f)}
function paint(){
const c=selected(),m=media[c.m],e=m.el,dt=t-begin(index),u=dt/c.n,w=cv.width,h=cv.height
if(m.video){
let pos=(c.offset+dt)/24
if(!e.seeking&&Math.abs(e.currentTime-pos)>(playing?.18:.015))e.currentTime=pos
if(playing&&e.paused)e.play().catch(()=>{})
e.volume=c.Volume/100
}
ctx.fillStyle='black';ctx.fillRect(0,0,w,h)
const scale=Math.max(w/m.w,h/m.h)*(c.Zoom+c.Push*u)/100
ctx.save();ctx.filter='brightness('+c.Exposure+'%) contrast('+c.Contrast+'%) saturate('+c.Saturation+'%) sepia('+c.Warmth+'%) '+({Original:'','Noir':'grayscale(1) contrast(1.2)',Amber:'sepia(.45) contrast(1.15)',Frost:'hue-rotate(17deg) saturate(.7)'}[c.look])
const [focusX,focusY]=focusPosition(c.focusPath,u)
ctx.drawImage(e,clamp(w/2-focusX*m.w*scale,w-m.w*scale,0),clamp(h/2-focusY*m.h*scale,h-m.h*scale,0),m.w*scale,m.h*scale);ctx.restore()
if(c.overlay==='Vignette'){let g=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,Math.max(w,h)*.62);g.addColorStop(.35,'transparent');g.addColorStop(1,'#000c');ctx.fillStyle=g;ctx.fillRect(0,0,w,h)}
if(c.overlay==='Letterbox'){ctx.fillRect(0,0,w,h*.09);ctx.fillRect(0,h*.91,w,h*.09)}
ctx.save();ctx.fillStyle='white';ctx.textAlign='center';ctx.font='500 '+w*.066+'px Arial';ctx.shadowBlur=14;ctx.shadowColor='#0007';let a=c.motion==='Still'?1:Math.min(1,dt/12,(c.n-dt)/10);ctx.globalAlpha=a;ctx.fillText(c.title,w/2,h*.47+(c.motion==='Rise'?40*(1-a):0),w*.91);ctx.restore()
finishFX(c,dt,w,h);entrance(c,dt,w,h);drawLayers();$('clock').textContent=fmt(t);$('total').textContent=fmt(duration());$('needle').style.left=t/duration()*100+'%'
}
function stop(){playing=false;pauseLayers(true);for(const tone of ringing)tone.stop();media.forEach(m=>{if(m.video||m.audio)m.el.pause()});$('play').innerHTML=icon('play');if(rec?.state==='recording')rec.stop()}
function play(){if(focusId){focusId=null;inspect();tracks()}
if(playing)return stop()
if(t>=duration()-1)seek(0)
if(!audio&&window.AudioContext){audio=new AudioContext();bus=audio.createMediaStreamDestination()}
audio?.resume()
for(const m of media)if((m.audio||m.video)&&audio){
 if(!m.node)m.node=audio.createMediaElementSource(m.el)
 m.node.disconnect();m.compressor?.disconnect()
 let output=m.node
 if(p.compress&&m.video){
  const comp=m.compressor??=audio.createDynamicsCompressor()
  comp.threshold.value=-20;comp.ratio.value=3;comp.knee.value=8;comp.attack.value=.006;comp.release.value=.22
  output.connect(comp);output=comp
 }
 output.connect(audio.destination);output.connect(bus)
}
if(p.music>=0){let e=media[p.music].el;e.loop=true;e.currentTime=t/24%e.duration;e.volume=musicLevel(p,t);e.play().catch(()=>{})}
if(p.foley&&t===begin(index))chime();playing=true;$('play').innerHTML=icon('pause');start=performance.now()-t/24*1000;let marker=start
function tick(){if(!playing||start!==marker)return
let f=Math.floor((performance.now()-start)*.024);t=Math.min(duration()-1,f);let i=locate(t)
if(i!==index){let old=media[selected().m];if(old.video)old.el.pause();index=i;inspect();highlight();if(p.foley)chime()}
if(p.music>=0&&p.duck)media[p.music].el.volume=musicLevel(p,t)
paint();if(f>=duration()){stop();return}requestAnimationFrame(tick)}
tick()
}
function highlight(){document.querySelectorAll('.block').forEach(el=>el.classList.toggle('chosen',+el.dataset.index===index&&el.dataset.primary==='true'));buttons()}
function tracks(){
$('mode').textContent=flow?'Storyboard':'Timeline';$('prec').className=flow?'':'on';$('flow').className=flow?'on':''
$('length').textContent=p.clips.length+' scenes · '+(duration()/24).toFixed(2)+'s'
let strip=$('strip');strip.innerHTML='<div id=ticks></div>';$('names').innerHTML='<div style="height:26px;width:115px"></div>'
for(let i=0;i<=8;i++)$('ticks').innerHTML+='<span>'+Math.round(duration()*i/192*10)/10+'s</span>'
function scrub(e){let r=strip.getBoundingClientRect();seek((e.clientX-r.left)/r.width*duration(),true)}
$('ticks').onpointerdown=e=>{scrub(e);document.onpointermove=scrub;document.onpointerup=()=>document.onpointermove=null}
drawLanes(strip);let rows=flow?[3,1]:[0,1,2,3,4]
for(let r of rows){
let line=document.createElement('div');line.className='track';line.style.height=(r===3?(flow?128:60):32)+'px'
$('names').insertAdjacentHTML('beforeend','<div class=track style="height:'+line.style.height+'">'+icon(['adjust','type','layers','film','audio'][r])+['Color & FX','Titles','Overlay','Footage','Audio'][r]+'</div>');strip.append(line)
p.clips.forEach((c,i)=>{let el=document.createElement('button'),m=media[c.m];el.className='block';el.dataset.primary=r===3;el.dataset.index=i;el.style.width=c.n/duration()*100+'%';el.style.background=['#423357','#294864','#36383f','#111','#1c4841'][r];el.textContent=[c.look,c.title||'+ Title',c.overlay==='None'?'+ Overlay':c.overlay,m.name,p.music>=0?media[p.music].name:m.video?'Clip audio':'+ Audio'][r]
if(r===3){let canvas=document.createElement('canvas');canvas.width=480;canvas.height=150;let q=canvas.getContext('2d');for(let j=0;j<3;j++)q.drawImage(m.thumb,j*160,0,160,150);el.replaceChildren(canvas)}
el.onclick=e=>{let rect=el.getBoundingClientRect();seek(begin(i)+(e.clientX-rect.left)/rect.width*c.n);if(r===1)$('caption').focus();if(r===4)sound();if(r===0||r===2)$(r?'overlay':'look').focus()}
line.append(el)})}
strip.insertAdjacentHTML('beforeend','<div id=needle></div>');highlight()
}
function inspect(){if(focused())return layerInspector();
let c=selected(),m=media[c.m];$('scene').textContent='Scene '+(index+1);let panel=$('inspect');panel.innerHTML='<h4>Scene title</h4><input id=caption style="width:100%" placeholder="Add title" maxlength=120><div id=options></div>'
$('caption').value=c.title;$('caption').onfocus=checkpoint;$('caption').oninput=e=>{c.title=e.target.value;update()}
function choice(k,name,vals){let a=document.createElement('label');a.className='row';a.innerHTML='<span class=grow>'+name+'</span><select id="'+k+'">'+vals.map(v=>'<option>'+v+'</option>').join('')+'</select>';let s=a.lastChild;s.value=c[k]||vals[0];s.onchange=()=>{checkpoint();c[k]=s.value;update()};panel.append(a)}
choice('transition','Entrance',['Cut','Fade','Flash','Slide']);choice('motion','Text motion',['Still','Fade','Rise']);choice('overlay','Overlay',['None','Letterbox','Vignette'])
panel.insertAdjacentHTML('beforeend','<hr><div class=row><strong class=grow>Color grade</strong><button id=reset class=plain>Reset</button></div>')
choice('look','Preset',['Original','Amber','Frost','Noir'])
$('reset').onclick=()=>{checkpoint();Object.assign(c,{look:'Original',Exposure:100,Contrast:100,Saturation:100,Warmth:0});inspect();update()}
function slider(k,min,max,name=k){let l=document.createElement('label');l.innerHTML=name+'<output></output><input aria-label="'+name+'" type=range min='+min+' max='+max+' value='+c[k]+'>';let s=l.lastChild,o=l.firstElementChild;let write=()=>o.value=['n','offset'].includes(k)?(c[k]/24).toFixed(2)+' s':c[k]+'%';write()
s.onpointerdown=checkpoint;s.onkeydown=checkpoint;s.oninput=()=>{stop();c[k]=+s.value;write();if(k==='n'||k==='offset')t=begin(index);update()};if(k==='n'||k==='offset')s.onchange=inspect;panel.append(l)}
slider('Exposure',20,180);slider('Contrast',0,200);slider('Saturation',0,200);slider('Warmth',0,100)
let apply=document.createElement('button');apply.textContent='Apply grade to all';apply.onclick=()=>applyGrade(['look','Exposure','Contrast','Saturation','Warmth']);panel.append(apply)
let ref=document.createElement('button');ref.textContent='Match image';ref.style.marginTop='8px';ref.onclick=()=>match(c);panel.append(ref)
panel.insertAdjacentHTML('beforeend','<hr><strong>Timing & camera</strong>')
let frames=m.video?Math.floor(m.el.duration*24):1440
slider('n',1,frames-c.offset,'Duration');if(m.video){slider('offset',0,frames-c.n,'Source in');slider('Volume',0,100)}
slider('Zoom',100,250);slider('Push',0,50,'End zoom added')
}
function applyGrade(keys){
checkpoint()
let source=selected()
for(let other of p.clips)for(let k of keys)other[k]=source[k]
update();notice('Grade applied to all scenes')
}
function update(){tracks();paint();save()}
function popup(content){stop();$('box').className='';$('box').innerHTML='<button class=plain style="float:right" id=close>✕</button>'+content;$('close').onclick=()=>$('box').close();$('box').showModal()}
function sound(){
popup('<h3>Soundtrack</h3><select id=track style="width:100%"><option value="-1">No music</option></select><label>Music volume<input id=gain type=range value="'+p.gain+'"></label><label><input type=checkbox id=duckMusic> Lower music under timed speech captions</label><label><input type=checkbox id=sceneSounds> Automatic cut sounds</label><select id=cueMode><option value=soft>Soft chime</option><option value=cinema>Cinematic · hits and sweeps</option></select><p>Music loops over the full timeline. Original clip audio is mixed in.</p><button id=loadAudio>Import audio</button> <button class=accent id=apply>Apply</button>')
media.forEach((m,i)=>{if(m.audio)$('track').add(new Option(m.name,i))});$('track').value=p.music;$('duckMusic').checked=!!p.duck;$('sceneSounds').checked=!!p.foley;$('cueMode').value=p.cueMode||'soft'
$('loadAudio').onclick=()=>{$('box').close();$('files').accept='audio/*';$('files').click()}
$('apply').onclick=()=>{checkpoint();p.music=+$('track').value;p.gain=+$('gain').value;p.duck=$('duckMusic').checked;p.foley=$('sceneSounds').checked;p.cueMode=$('cueMode').value;$('box').close();update()}}
function append(i){checkpoint();if(media[i].audio){p.music=i;update();notice('Soundtrack added')}else{p.clips.push(clip(i));refresh(p.clips.length-1)}}
function register(m){
let i=media.push(m)-1,b=document.createElement('button');b.className='asset';b.title=m.name+' · Add to timeline'
let thumb=document.createElement('canvas');thumb.width=320;thumb.height=194
if(!m.audio){m.w=m.el.videoWidth||m.el.width;m.h=m.el.videoHeight||m.el.height
let z=Math.max(320/m.w,194/m.h);thumb.getContext('2d').drawImage(m.el,(320-m.w*z)/2,(194-m.h*z)/2,m.w*z,m.h*z);m.thumb=thumb;b.append(thumb)}else b.innerHTML='<div class=sound>♫</div>'
let label=document.createElement('span');label.textContent=m.name;b.append(label);b.onclick=()=>append(i);b.dataset.kind=m.audio?'audio':m.video?'video':'image';b.dataset.label=m.name.toLowerCase();$('assets').append(b);queueMediaFilter()
}
async function load(file){
let video=file.type.startsWith('video'),audio=file.type.startsWith('audio'),el=video||audio?document.createElement(video?'video':'audio'):new Image()
el.playsInline=true;el.preload='auto'
await new Promise((yes,no)=>{el[video||audio?'onloadeddata':'onload']=yes;el.onerror=no;el.src=URL.createObjectURL(file)})
if((video||audio)&&(!isFinite(el.duration)||el.duration<1/24))throw Error()
if(video)el.onseeked=()=>{if(!playing&&media[selected().m].el===el)paint()}
register({name:file.name,el,video,audio,file})}
async function ingest(files){
stop();for(let f of files){try{await load(f);if(db){let tx=db.transaction('files','readwrite');tx.objectStore('files').put(f,media.length-1);tx.onabort=()=>{db=null;notice('Storage full. Media available for this session only.')}}append(media.length-1)}catch{notice('Cannot decode '+f.name)}}$('files').value=''}
function download(blob,name){let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
function exportMovie(){
popup('<h3>Export draft</h3><p>WebM · 24 fps target</p><p>Real-time recording takes about '+Math.ceil(duration()/24)+' seconds. Keep this tab visible. Playback speed and quality depend on your device.</p><label>Output<select id=resolution><option value=1>Draft</option><option value=1.5>HD · 1.5×</option><option value=3>Ultra HD · 3×</option></select></label><small id=dims></small><p></p><button id=render class=accent>Start export</button><p>For precise timing, encode each frame separately. Up to 60 seconds and 1080p. Mute video sources without an audio track. Compression and soft cues require real-time recording.</p><button id=exactExport>Frame-by-frame WebM</button>')
const issues=auditFilm(p,media),summary=document.createElement('p')
summary.textContent=issues.length?'Review before exporting · '+issues.slice(0,5).join(' / '):'Media and timing checks passed'
$('box').prepend(summary)
const orig=[cv.width,cv.height];let factor=1
function sizes(){factor=+$('resolution').value;$('dims').textContent=orig.map(v=>v*factor).join(' × ')+' · local WebM · high resolutions may drop frames'}
$('resolution').onchange=sizes;sizes()
$('exactExport').onclick=()=>{$('box').close();exactLocal(factor)}
$('render').onclick=async()=>{
const recordStart=performance.now()
if(!window.MediaRecorder||!cv.captureStream||!MediaRecorder.isTypeSupported('video/webm'))return noticeDialog('WebM recording unavailable. Try desktop Chrome.')
$('render').disabled=true;cv.width=orig[0]*factor;cv.height=orig[1]*factor;seek(0)
try{
if(!audio){audio=new AudioContext();bus=audio.createMediaStreamDestination()}await audio.resume()
let first=media[selected().m].el;if(first.seeking)await new Promise(r=>first.addEventListener('seeked',r,{once:true}))
let stream=cv.captureStream(24);if(p.foley||p.music>=0||p.clips.some(c=>media[c.m].video))stream.addTrack(bus.stream.getAudioTracks()[0]);let parts=[]
rec=new MediaRecorder(stream,{mimeType:'video/webm',videoBitsPerSecond:6000000*factor*factor})
let cancel=false,failed=false
rec.onerror=()=>{failed=true;stop()}
rec.ondataavailable=e=>parts.push(e.data)
rec.onstop=()=>{
const metrics=recordingMetrics(latestDirectorRun,p.clips,(performance.now()-recordStart)/1000,parts.reduce((s,b)=>s+b.size,0),cv.width,cv.height,issues.length,!failed&&t>=duration()-1)
metrics.audioExpected=!!(p.foley||p.music>=0||p.clips.some(c=>media[c.m].video&&c.Volume>0))
;[cv.width,cv.height]=orig;paint();clearInterval(progress);stream.getVideoTracks()[0].stop();rec=null;$('box').close();$('box').oncancel=null;if(cancel)return;if(failed||!metrics.bytes||!metrics.playbackReachedEnd){notice('Recording incomplete. Keep the tab visible and retry at a lower resolution.');return}let blob=new Blob(parts,{type:'video/webm'});popup('<h3>Draft recorded</h3><small>'+Math.round(blob.size/1024)+' KB</small><video preload=auto controls style="width:100%"></video><button id=download class=accent>Download WebM</button> <button id=gpu>Cloud MP4</button><small id=gpuResult></small>');$('box').querySelector('video').src=URL.createObjectURL(blob);$('gpu').onclick=()=>gpuExport(blob);$('download').onclick=()=>download(blob,p.title+'.webm');showMetrics(metrics,blob,$('box').querySelector('video'))}
$('box').innerHTML='<h3>Recording draft</h3><progress max="'+duration()+'"></progress> <button id=cancel>Cancel</button>'
$('cancel').onclick=$('box').oncancel=()=>{cancel=true;stop()}
let progress=setInterval(()=>$('box').querySelector('progress').value=t,100)
rec.start(500);play()
}catch(e){[cv.width,cv.height]=orig;paint();noticeDialog('Recording failed. Use Chrome and check media compatibility.')}}
}
function noticeDialog(s){$('box').close();notice(s)}
$('menu').onclick=()=>{
popup('<h3>Project</h3><p>One autosaved timeline in this browser. JSON contains edit decisions and media names only. Retain original files.</p><button id=json>Download JSON</button> <button id=demo>Restore demo</button><p><button id=new>Start with imported files</button></p><small>Restore or replace the timeline with Undo available until reload. Imported assets remain on this device.</small>')
$('json').onclick=()=>download(new Blob([JSON.stringify({...p,assets:media.map(m=>m.name)},null,2)],{type:'application/json'}),p.title+'.json')
$('demo').onclick=()=>{checkpoint();p=demo();refresh(0);$('box').close()}
$('new').onclick=()=>{let input=document.createElement('input');input.type='file';input.accept='image/*,video/*';input.multiple=true;input.onchange=async()=>{let from=media.length;for(let f of input.files){try{await load(f);db?.transaction('files','readwrite').objectStore('files').put(f,media.length-1)}catch{notice('Import failed: '+f.name)}}if(media.length>from){checkpoint();p={...demo(),title:'Untitled film',clips:media.slice(from).map((_,i)=>clip(i+from))};refresh(0)}$('box').close()};input.click()}}
$('upload').onclick=$('add').onclick=()=>{$('files').accept='image/*,video/*,audio/*';$('files').click()}
$('files').onchange=e=>ingest([...e.target.files])
document.ondragover=e=>e.preventDefault();document.ondrop=e=>{e.preventDefault();if(!$('box').open)ingest([...e.dataTransfer.files])}
$('music').onclick=sound;$('exportBtn').onclick=exportMovie
$('play').onclick=play;$('back').onclick=()=>seek(begin(Math.max(0,index-1)));$('next').onclick=()=>seek(begin(Math.min(index+1,p.clips.length-1)))
$('flow').onclick=$('prec').onclick=e=>{flow=e.currentTarget===$('flow');tracks();paint()}
$('full').onclick=()=>cv.requestFullscreen?.()
$('ratio').onchange=()=>{checkpoint();p.ratio=$('ratio').value;refresh()}
$('project').onchange=()=>{checkpoint();p.title=$('project').value.trim()||'Untitled';$('project').value=p.title;save()}
$('undo').onclick=()=>restore(historyList,future);$('redo').onclick=()=>restore(future,historyList)
$('cut').onclick=()=>{let a=t-begin(index),c=selected();if(!a)return notice('Choose a frame within a scene first');checkpoint();let copy={...c,n:c.n-a,offset:media[c.m].video?c.offset+a:0};copy.Push=c.Push*copy.n/c.n;copy.Zoom+=c.Push-copy.Push;c.Push-=copy.Push;c.n=a;p.clips.splice(index+1,0,copy);refresh(index+1)}
$('copy').onclick=()=>{checkpoint();p.clips.splice(index+1,0,{...selected()});refresh(index+1)}
$('remove').onclick=()=>{checkpoint();p.clips.splice(index,1);refresh(Math.min(index,p.clips.length-1))}
$('left').onclick=$('right').onclick=e=>{checkpoint();let i=index+(e.currentTarget.id==='left'?-1:1);p.clips.splice(i,0,...p.clips.splice(index,1));refresh(i)}
document.onkeydown=e=>{if(loading||$('box').open||/INPUT|SELECT/.test(e.target.tagName))return
if(e.key===' '){e.preventDefault();play()}else if(e.key==='ArrowLeft')seek(t-1,true);else if(e.key==='ArrowRight')seek(t+1,true);else if(e.key==='c')$('cut').click();else if(e.key==='z'&&(e.ctrlKey||e.metaKey)){e.preventDefault();$(e.shiftKey?'redo':'undo').click()}}
async function matchImage(file,c){
let im=new Image(),url=URL.createObjectURL(file)
try{
im.src=url;await im.decode()
let can=document.createElement('canvas');can.width=can.height=64
let q=can.getContext('2d',{willReadFrequently:true})
function stats(el){
q.drawImage(el,0,0,64,64)
let data=q.getImageData(0,0,64,64).data,y=0,v=0,s=0
for(let i=0;i<data.length;i+=4){
let r=data[i],g=data[i+1],b=data[i+2],l=.213*r+.715*g+.072*b
y+=l;v+=l*l;s+=Math.max(r,g,b)-Math.min(r,g,b)
}
return [y/4096,Math.sqrt(Math.max(0,v/4096-(y/4096)**2)),s/4096]
}
if(c!==selected())return
let a=stats(im),b=stats(media[c.m].el)
checkpoint()
;['Exposure','Contrast','Saturation'].forEach((k,i)=>c[k]=Math.round(Math.max(40,Math.min(160,100*(a[i]+5)/(b[i]+5)))))
c.look='Original';c.Warmth=0;inspect();update();notice('Matched brightness, contrast and color intensity. Undo to revert.')
} catch{notice('Cannot read reference image')} finally{URL.revokeObjectURL(url)}
}
function match(c){stop();let f=document.createElement('input');f.type='file';f.accept='image/*';f.onchange=()=>matchImage(f.files[0],c);f.click()}
async function init(){
document.body.inert=true
let img=new Image();img.src='film.webp';await img.decode()
;['Highlands','River delta','Explorer','Atlantic','Golden falls','Blue hour'].forEach((name,i)=>{let el=document.createElement('canvas');el.width=760;el.height=328;el.getContext('2d').drawImage(img,i%2*768+4,Math.floor(i/2)*341+6,760,328,0,0,760,328);register({name,el})})
p=demo()
try{db=await new Promise((yes,no)=>{let r=indexedDB.open(vaultName,1);r.onupgradeneeded=()=>r.result.createObjectStore('files');r.onsuccess=()=>yes(r.result);r.onerror=no})
let files=await new Promise((yes,no)=>{let r=db.transaction('files').objectStore('files').getAll();r.onsuccess=()=>yes(r.result);r.onerror=no})
for(let file of files)await load(file)
if(studioStorage.atelier){let prev=JSON.parse(studioStorage.atelier);if(prev.clips.every(c=>media[c.m])&&prev.music<media.length&&(prev.layers||[]).every(l=>l.kind==='text'||l.kind==='adjust'||media[l.m])){if(prev.version===1&&!studioStorage.atelierBackup)studioStorage.atelierBackup=studioStorage.atelier;p=prev}else{studioStorage.atelierBackup=studioStorage.atelier;notice('Missing media. Project JSON backed up locally.')}}}
catch{db=null;notice('Local media unavailable. Session only.')}
$('project').value=p.title;$('ratio').value=p.ratio;refresh(0);seek(Math.min(36,selected().n-1));document.body.inert=false;loading=false
}
