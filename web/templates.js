'use strict'
// Convert numeric Lottie tracks to per-frame ATELIER values, ignoring expressions.
function templateBezier(t,a,b,c,d){
 const r=1-t
 return r*r*r*a+3*r*r*t*b+3*r*t*t*c+t*t*t*d
}
function templateEase(k,u,i){
 if(!k.o||!k.i)return u
 const channel=v=>Array.isArray(v)?v[i]??v[0]:v
 const [x,y,z,w]=[k.o.x,k.o.y,k.i.x,k.i.y].map(channel)
 if(![x,y,z,w].every(Number.isFinite)||x<0||x>1||z<0||z>1)throw Error('Invalid timing curve.')
 if(x===y&&z===w)return u
 let lo=0,hi=1
 for(let n=0;n<22;n++){
  const t=(lo+hi)/2,value=templateBezier(t,0,x,z,1)
  if(value===u)return templateBezier(t,0,y,w,1)
  if(value<u)lo=t
  else hi=t
 }
 return templateBezier((lo+hi)/2,0,y,w,1)
}
// Approximate distance along the path so easing controls travel, not the curve parameter.
function templatePath(k,a,b){
 const point=t=>[0,1].map(i=>templateBezier(t,a[i],a[i]+k.to[i],b[i]+k.ti[i],b[i]))
 const lengths=[0]
 let prev=point(0)
 for(let i=1;i<=64;i++){
  const p=point(i/64)
  const length=lengths[i-1]+Math.hypot(p[0]-prev[0],p[1]-prev[1])
  if(!Number.isFinite(length))throw Error('Invalid motion path.')
  lengths.push(length);prev=p
 }
 return u=>{
  const target=lengths[64]*Math.max(0,Math.min(1,u))
  let i=1
  while(i<64&&lengths[i]<target)i++
  return point((i-1+(target-lengths[i-1])/(lengths[i]-lengths[i-1]||1))/64)
 }
}
function templatePosition(p,w,h){
 if(!p?.s)return trackReader(p,[w/2,h/2],true)
 const x=trackReader(p.x,w/2),y=trackReader(p.y,h/2)
 const first=v=>Array.isArray(v)?v[0]:v
 return frame=>[first(x(frame)),first(y(frame))]
}
function trackReader(track,fallback,position=false){
 if(!track)return ()=>fallback
 const keys=track.k
 if(!track.a)return ()=>keys
 if(!Array.isArray(keys)||!keys.length||keys.length>1500||keys.some((v,i)=>!Number.isFinite(v.t)||i&&v.t<=keys[i-1].t))throw Error('Invalid animation track.')
 let j=0,pathIndex=-1,path
 return frame=>{
  while(j>0&&keys[j].t>frame)j--
  while(j+1<keys.length&&keys[j+1].t<=frame)j++
  const k=keys[j],next=keys[j+1],a=k.s??keys[j-1]?.e??keys[j-1]?.s,b=k.e??next?.s
  if(!next||k.h===1||b==null||frame<=k.t)return a
  const u=(frame-k.t)/(next.t-k.t)
  if(position&&k.to&&k.ti){
   if(pathIndex!==j){path=templatePath(k,a,b);pathIndex=j}
   return path(templateEase(k,u,0))
  }
  if(!Array.isArray(a))return a+(b-a)*templateEase(k,u,0)
  return a.map((x,i)=>x+(b[i]-x)*templateEase(k,u,i))
 }
}
// Expand translation-only precomps in stacking order. Keep child tracks in local time.
function templateTree(input,assets){
 const result=[]
 let visited=0
 function visit(list,lo,hi,shift,dx,dy,path){
  for(const layer of list){
   if(++visited>500)throw Error('Too many nested layers.')
   const ip=Math.max(lo,(layer.ip??lo-shift)+shift)
   const op=Math.min(hi,(layer.op??hi-shift)+shift)
   if(layer.ty!==0){
    result.push({layer:{...layer,ip,op},shift,dx,dy})
    continue
   }
   const asset=assets.get(layer.refId),ks=layer.ks||{}
   if(path.includes(layer.refId)||path.length>=8)throw Error('Circular or excessive nesting.')
   const p=ks.p?.k??[0,0],a=ks.a?.k??[0,0],s=ks.s?.k??[100,100]
   const st=layer.st??0
   if(!Array.isArray(asset?.layers)||layer.hd||layer.ddd||layer.parent!=null||layer.tt||layer.td||layer.tm||layer.hasMask||layer.ef?.length||
    layer.sr!=null&&layer.sr!==1||ks.p?.s||[ks.p,ks.a,ks.s,ks.r,ks.o].some(v=>v?.a)||
    ![p[0],p[1],a[0],a[1],st,ip,op].every(Number.isFinite)||s[0]!==100||s[1]!==100||(ks.r?.k??0)!==0||(ks.o?.k??100)!==100||ip>=op){
    result.push({layer,shift,dx,dy})
    continue
   }
   visit(asset.layers,ip,op,shift+st,dx+p[0]-a[0],dy+p[1]-a[1],[...path,layer.refId])
  }
 }
 visit(input.layers,input.ip??0,input.op,0,0,0,[])
 return result
}
function decodeTemplate(input){
 if(!Array.isArray(input?.layers)||!input.layers.length||input.layers.length>100)throw Error('Expected 1–100 template layers.')
 if(input.format==='atelier-ae-1')return {layers:input.layers,skipped:Number.isSafeInteger(input.skipped)&&input.skipped>0?input.skipped:0,flatten:Number.isSafeInteger(input.flatten)&&input.flatten>0?input.flatten:0}
 const {fr,w,h,ip=0,op}=input
 if(![fr,w,h,ip,op].every(Number.isFinite)||fr<1||fr>240||w<=0||h<=0||op<=ip||op-ip>fr*120)throw Error('Use AE bridge JSON or a Lottie composition up to two minutes.')
 const assets=new Map((input.assets||[]).map(x=>[x.id,x])),layers=[]
 const scalar=x=>Array.isArray(x)?x[0]:x
 let skipped=0
 for(const {layer:original,shift,dx,dy} of templateTree(input,assets).reverse()){
  const docs=original.ty===5?original.t?.d?.k:null
  const before=layers.length
  const changes=Array.isArray(docs)&&docs.length?docs:[null]
  if(changes.length>100||changes.some((k,i)=>i&&(!Number.isFinite(k?.t)||k.t<=(changes[i-1]?.t??-Infinity))))throw Error('Invalid or excessive title changes.')
  for(const [i,change] of changes.entries()){
  const l={...original,ip:Math.max(original.ip??ip,i?change.t+shift:ip),op:Math.min(original.op??op,changes[i+1]?changes[i+1].t+shift:op)}

  if(![2,5].includes(l.ty)||l.hd||l.ddd||l.parent!=null||l.tt||l.td||!l.ks||l.sr!=null&&l.sr!==1)continue
  const start=Math.max(0,Math.round(((l.ip??ip)-ip)*24/fr)),end=Math.round((Math.min(l.op??op,op)-ip)*24/fr)
  if(!Number.isFinite(start)||!Number.isFinite(end)||start>=end)continue
  const isText=l.ty===5,doc=change?.s,asset=assets.get(l.refId)
  if(isText?typeof doc?.t!=='string'||!Number.isFinite(doc.s):!asset?.p||asset.e||!asset.w||!asset.h||/[\\/:]/.test(asset.p))continue
  if(layers.length>=100)throw Error('Split the composition into at most 100 editable layers.')
  const text=isText?doc.t:asset.p
  const factor=isText?doc.s/(w*.043):1/Math.min(w*.32/asset.w,h*.32/asset.h)
  const fill=doc?.fc||[1,1,1]
  const color='#'+fill.slice(0,3).map(x=>clamp(Math.round(x*255),0,255).toString(16).padStart(2,'0')).join('')
  const pos=templatePosition(l.ks.p,w,h),rot=trackReader(l.ks.r,0),size=trackReader(l.ks.s,[100,100]),opacity=trackReader(l.ks.o,100)
  const keys=[],stride=Math.max(1,Math.ceil((end-start)/1499))
  for(let frame=0;frame<end-start;frame+=stride){
   const time=ip+(start+frame)*fr/24-shift,xy=pos(time)
   keys.push({frame,X:(xy[0]+dx)*100/w,Y:(xy[1]+dy)*100/h,Size:scalar(size(time))*factor,Opacity:scalar(opacity(time)),Rotation:scalar(rot(time))})
  }
  layers.push({kind:isText?'text':'image',start,end,text,color,font:/mono|courier/i.test(doc?.f)?'monospace':/serif|times|georgia/i.test(doc?.f)?'Georgia':'Arial',keys})
  }
  if(layers.length===before)skipped++
 }
 if(!layers.length)throw Error('No supported 2D text or linked image layers found.')
 return {layers,skipped}
}
