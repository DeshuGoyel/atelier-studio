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
