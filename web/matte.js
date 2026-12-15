'use strict'
// Points in normalized texture coordinates. Interpolation preserves vertex identity.
function matteAt(keys,frame){
 if(!keys?.length)return null
 const i=keys.findIndex(k=>k.frame>=frame)
 if(i<0)return keys[keys.length-1].points
 if(!i||keys[i].frame===frame)return keys[i].points
 const a=keys[i-1],b=keys[i],t=(frame-a.frame)/(b.frame-a.frame)
 return a.points.map(([x,y],j)=>[x+(b.points[j][0]-x)*t,y+(b.points[j][1]-y)*t])
}
function drawMatte(g,points,x,y,w,h){
 g.beginPath()
 for(const [i,[u,v]] of points.entries()){
  if(i)g.lineTo(x+u*w,y+v*h)
  else g.moveTo(x+u*w,y+v*h)
 }
 g.closePath()
}
function mattePanel(layer){
 if(layer.lock||t<layer.start||t>=layer.end)return notice('Move the playhead inside the unlocked layer.')
 const foreground=layer.kind==='text'
 const frame=t-layer.start,m=foreground?cv:media[layer.m],texture=foreground?cv:layer.kind==='video'?overlayPlayer(layer):m.el
 if(!texture)return notice('Wait for the media to load.')
 panel(foreground?'Foreground mask':'Polygon mask','<p>'+(foreground?'Outline the foreground to hide the lettering behind it.':'Drag points on the source.')+' Save at several playhead positions to animate. Existing masks keep the same number of points.</p><canvas id=shapeView width=640 style="width:100%;max-height:48vh;touch-action:none"></canvas><div class=line><button id=shapeMore>Insert point</button><button class=accent id=shapeSave>Save mask key</button><button id=shapeDelete>Remove this key</button></div>')
 const view=$('shapeView'),g=view.getContext('2d'),keys=layer.matte||[]
 const points=structuredClone(matteAt(keys,frame)||[[.15,.15],[.85,.15],[.85,.85],[.15,.85]])
 view.height=Math.max(100,Math.min(1100,Math.round(foreground?640*cv.height/cv.width:640*m.h/m.w)))
 if(foreground)view.style.width='min(100%, '+Math.round(48*cv.width/cv.height)+'vh)'
 const {width:w,height:h}=view
 let selected=0
 function draw(){
  g.clearRect(0,0,w,h);g.drawImage(texture,0,0,w,h)
  drawMatte(g,points,0,0,w,h)
  g.strokeStyle='#82ffdc';g.lineWidth=3;g.stroke();g.fillStyle='#82ffdc33';g.fill()
  points.forEach(([x,y],i)=>{g.beginPath();g.arc(x*w,y*h,8,0,Math.PI*2);g.fillStyle=i===selected?'#ff684c':'white';g.fill()})
  report('Frame '+frame+' · '+points.length+' points · '+keys.length+' saved keys')
  $('shapeMore').disabled=!!keys.length||points.length>=32
 }
 function xy(e){const r=view.getBoundingClientRect();return [clamp((e.clientX-r.left)/r.width,0,1),clamp((e.clientY-r.top)/r.height,0,1)]}
 view.onpointerdown=e=>{
  const [u,v]=xy(e)
  const distances=points.map(([x,y])=>Math.hypot((u-x)*w,(v-y)*h))
  selected=distances.indexOf(Math.min(...distances));view.setPointerCapture(e.pointerId);draw()
 }
 view.onpointermove=e=>{if(view.hasPointerCapture(e.pointerId)){points[selected]=xy(e);draw()}}
 $('shapeMore').onclick=()=>{
  const a=points[selected],b=points[(selected+1)%points.length]
  points.splice(++selected,0,[(a[0]+b[0])/2,(a[1]+b[1])/2]);draw()
 }
 function commit(next){
  checkpoint();layer.matte=next.sort((a,b)=>a.frame-b.frame)
  $('box').close();inspect();update()
 }
 const others=keys.filter(k=>k.frame!==frame)
 $('shapeDelete').disabled=others.length===keys.length
 $('shapeDelete').onclick=()=>commit(others)
 $('shapeSave').onclick=()=>commit([...others,{frame,points}])
 draw()
}

function patchPath(frames,startX,startY){
 if(!frames.length)return []
 let x=clamp(Math.round(startX),2,45),y=clamp(Math.round(startY),2,24)
 const path=[[x,y]]
 for(let f=1;f<frames.length;f++){
  const before=frames[f-1].lum,after=frames[f].lum
  let min=Infinity,nx=x,ny=y
  for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){
   if(x+dx<2||x+dx>45||y+dy<2||y+dy>24)continue
   let cost=(dx*dx+dy*dy)*2
   for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
    const k=(y+j)*48+x+i
    cost+=Math.abs(before[k]-after[k+dy*48+dx])
   }
   if(cost<min){min=cost;nx=x+dx;ny=y+dy}
  }
  if(min<25*38){x=nx;y=ny}
  path.push([x,y])
 }
 return path
}
async function trackPatch(layer){
 const scene=selected(),m=media[scene.m],start=begin(index),span=layer.end-layer.start
 if(layer.lock||!m.video||layer.start<start||layer.end>start+scene.n||span<2)return notice('Place the layer inside one video shot.')
 const old=JSON.stringify([layer,scene]),first=sample(layer,0)
 const zoom=f=>Math.max(cv.width/m.w,cv.height/m.h)*(scene.Zoom+scene.Push*(layer.start-start+f)/scene.n)/100
 const sx=23.5+(first.X/100-.5)*cv.width*48/(m.w*zoom(0))
 const sy=13+(first.Y/100-.5)*cv.height*27/(m.h*zoom(0))
 try{
  notice('Finding local motion…')
  const frames=await videoSamples(m.file,Math.min(120,Math.max(2,Math.ceil(span/3))),span/24,null,(scene.offset+layer.start-start)/24)
  if(focused()!==layer||scene!==selected()||JSON.stringify([layer,scene])!==old)return
  const path=patchPath(frames,sx,sy)
  const keys=path.map(([x,y],i)=>{
   const frame=Math.round(i*(span-1)/(path.length-1))
   const X=50+(sx+x-path[0][0]-23.5)*m.w*zoom(frame)*100/(48*cv.width)
   const Y=50+(sy+y-path[0][1]-13)*m.h*zoom(frame)*100/(27*cv.height)
   return {...sample(layer,frame),frame,X:clamp(X,0,100),Y:clamp(Y,0,100)}
  })
  checkpoint();layer.keys=keys;layer.ease='Linear';inspect();update()
 }catch{notice('Tracking failed. Existing keys retained.')}
}

// Track a polygon by consensus of textured interior patches in preview coordinates.
function foregroundShift(a,b,w,h,points){
 const xs=points.map(p=>p[0]*w),ys=points.map(p=>p[1]*h)
 const left=Math.min(...xs),top=Math.min(...ys),width=Math.max(...xs)-left,height=Math.max(...ys)-top
 function match(src,dst,x,y){
  if(x<3||y<3||x>=w-3||y>=h-3)return null
  let low=255,high=0
  const block=[]
  for(let v=-3;v<=3;v++)for(let u=-3;u<=3;u++){
   const k=(y+v)*w+x+u,value=src[k]
   low=Math.min(low,value);high=Math.max(high,value);block.push(k)
  }
  if(high-low<28)return null
  let best=Infinity,second=Infinity,delta
  for(let dy=-8;dy<=8;dy++)for(let dx=-8;dx<=8;dx++){
   if(x+dx<3||y+dy<3||x+dx>=w-3||y+dy>=h-3)continue
   let error=0
   const offset=dy*w+dx
   for(const k of block)error+=Math.abs(src[k]-dst[k+offset])
   if(error<best){second=best;best=error;delta=[dx,dy]}
   else second=Math.min(second,error)
  }
  return best<49*25&&best<second*.9?delta:null
 }
 const votes=[],seen=new Set()
 for(let i=1;i<=4;i++)for(let j=1;j<=4;j++){
  const x=Math.floor(left+width*i/5),y=Math.floor(top+height*j/5)
  let inside=false
  for(let k=0,l=xs.length-1;k<xs.length;l=k++){
   if((ys[k]>y)!==(ys[l]>y)&&x<(xs[l]-xs[k])*(y-ys[k])/(ys[l]-ys[k])+xs[k])inside=!inside
  }
  if(!inside||seen.has(y*w+x))continue
  seen.add(y*w+x)
  const d=match(a,b,x,y)
  if(!d)continue
  const r=match(b,a,x+d[0],y+d[1])
  if(r&&Math.hypot(r[0]+d[0],r[1]+d[1])<=1)votes.push(d)
 }
 const median=i=>votes.map(v=>v[i]).sort((a,b)=>a-b)[Math.floor(votes.length/2)]
 if(votes.length<3)return null
 const dx=median(0),dy=median(1)
 if(votes.filter(v=>Math.hypot(v[0]-dx,v[1]-dy)<=1.5).length<Math.max(3,votes.length*.6))return null
 const next=points.map(([x,y])=>[x+dx/w,y+dy/h])
 return next.some(([x,y])=>x<0||x>1||y<0||y>1)?null:next
}

function trackedMaskKeys(keys,first,last,generated){
 return [...keys.filter(k=>!k.auto||k.frame<=first||k.frame>last),...generated].sort((a,b)=>a.frame-b.frame)
}
async function followForeground(layer){
 const scene=selected(),m=media[scene.m],start=begin(index),first=t-layer.start
 const seed=layer.matte?.find(k=>k.frame===first)
 if(!seed||layer.lock)return notice('Save a mask key at the playhead first.')
 if(!m.video||!m.file||t<layer.start||t>=layer.end)return notice('Choose an imported video under the text.')
 const next=layer.matte.find(k=>!k.auto&&k.frame>first)
 const last=Math.min(layer.end-layer.start-1,start+scene.n-layer.start-1,next?next.frame-1:Infinity)
 if(first>=last)return notice('No frames before the next key or cut.')
 const snapshot=JSON.stringify([scene,layer,cv.width,cv.height]),at=t
 const live=()=>focused()===layer&&selected()===scene&&at===t&&JSON.stringify([scene,layer,cv.width,cv.height])===snapshot
 const video=document.createElement('video'),url=URL.createObjectURL(m.file),canvas=document.createElement('canvas')
 const scale=192/Math.max(cv.width,cv.height),w=canvas.width=Math.round(cv.width*scale),h=canvas.height=Math.round(cv.height*scale)
 const g=canvas.getContext('2d',{willReadFrequently:true})
 video.muted=true;video.playsInline=true
 async function read(frame){
  const dt=layer.start+frame-start,u=dt/scene.n
  await once(video,'seeked',()=>video.currentTime=(scene.offset+dt+.25)/24)
  const z=Math.max(w/m.w,h/m.h)*(scene.Zoom+scene.Push*u)/100
  const [x,y]=focusPosition(scene.focusPath,u)
  g.fillStyle='black';g.fillRect(0,0,w,h)
  g.drawImage(video,clamp(w/2-x*m.w*z,w-m.w*z,0),clamp(h/2-y*m.h*z,h-m.h*z,0),m.w*z,m.h*z)
  const rgba=g.getImageData(0,0,w,h).data
  return Uint8Array.from({length:w*h},(_,i)=>(rgba[i*4]*3+rgba[i*4+1]*6+rgba[i*4+2])/10)
 }
 try{
  await once(video,'loadeddata',()=>video.src=url)
  let before=await read(first),points=seed.points,frame=first
  const generated=[],step=Math.max(2,Math.ceil((last-first)/180))
  while(frame<last&&live()){
   const target=Math.min(frame+step,last)
   if(generated.length%10===0)notice('Following mask · '+(frame-first)+' / '+(last-first)+' frames')
   const after=await read(target),moved=foregroundShift(before,after,w,h,points)
   if(!moved)break
   frame=target;before=after;points=moved
   generated.push({frame,points,auto:true})
  }
  if(!live())return
  if(!generated.length)return notice('No reliable motion. Choose a more textured area.')
  checkpoint()
  layer.matte=trackedMaskKeys(layer.matte,first,frame,generated)
  inspect();update()
  notice(frame===last?'Mask tracked · '+generated.length+' keys':'Tracking stopped at timeline frame '+(layer.start+frame)+'. Review the mask.')
 }catch{notice('Tracking failed. Check the video source.')}
 finally{video.removeAttribute('src');video.load();URL.revokeObjectURL(url)}
}
