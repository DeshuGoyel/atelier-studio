'use strict'
// Convert numeric Lottie tracks to per-frame ATELIER values, ignoring expressions.
function trackReader(track,fallback){
 if(!track)return ()=>fallback
 const keys=track.k
 if(!track.a)return ()=>keys
 if(!Array.isArray(keys)||!keys.length||keys.length>1500||keys.some((v,i)=>!Number.isFinite(v.t)||i&&v.t<=keys[i-1].t))throw Error('Invalid animation track.')
 let j=0
 return frame=>{
  while(j+1<keys.length&&keys[j+1].t<=frame)j++
  const k=keys[j],next=keys[j+1],a=k.s??keys[j-1]?.e??keys[j-1]?.s,b=k.e??next?.s
  if(!next||k.h===1||!b||frame<=k.t)return a
  const u=(frame-k.t)/(next.t-k.t)
  return a.map((x,i)=>x+(b[i]-x)*u)
 }
}
function decodeTemplate(input){
 if(!Array.isArray(input?.layers)||!input.layers.length||input.layers.length>100)throw Error('Expected 1–100 template layers.')
 if(input.format==='atelier-ae-1')return {layers:input.layers,skipped:Number.isSafeInteger(input.skipped)&&input.skipped>0?input.skipped:0,flatten:Number.isSafeInteger(input.flatten)&&input.flatten>0?input.flatten:0}
 const {fr,w,h,ip=0,op}=input
 if(![fr,w,h,ip,op].every(Number.isFinite)||fr<1||fr>240||w<=0||h<=0||op<=ip||op-ip>fr*120)throw Error('Use AE bridge JSON or a Lottie composition up to two minutes.')
 const assets=new Map((input.assets||[]).map(x=>[x.id,x])),layers=[]
 const scalar=x=>Array.isArray(x)?x[0]:x
 let skipped=0
 for(const original of [...input.layers].reverse()){
  const docs=original.ty===5?original.t?.d?.k:null
  const before=layers.length
  const changes=Array.isArray(docs)&&docs.length?docs:[null]
  if(changes.length>100||changes.some((k,i)=>i&&(!Number.isFinite(k?.t)||k.t<=(changes[i-1]?.t??-Infinity))))throw Error('Invalid or excessive title changes.')
  for(const [i,change] of changes.entries()){
  const l={...original,ip:Math.max(original.ip??ip,i?change.t:ip),op:Math.min(original.op??op,changes[i+1]?.t??op)}

  if(![2,5].includes(l.ty)||l.hd||l.ddd||l.parent!=null||l.tt||l.td||l.ks?.p?.s||!l.ks||l.sr!=null&&l.sr!==1)continue
  const start=Math.max(0,Math.round(((l.ip??ip)-ip)*24/fr)),end=Math.round((Math.min(l.op??op,op)-ip)*24/fr)
  if(!Number.isFinite(start)||!Number.isFinite(end)||start>=end)continue
  const isText=l.ty===5,doc=change?.s,asset=assets.get(l.refId)
  if(isText?typeof doc?.t!=='string'||!Number.isFinite(doc.s):!asset?.p||asset.e||!asset.w||!asset.h||/[\\/:]/.test(asset.p))continue
  if(layers.length>=100)throw Error('Split the composition into at most 100 editable layers.')
  const text=isText?doc.t:asset.p
  const factor=isText?doc.s/(w*.043):1/Math.min(w*.32/asset.w,h*.32/asset.h)
  const fill=doc?.fc||[1,1,1]
  const color='#'+fill.slice(0,3).map(x=>clamp(Math.round(x*255),0,255).toString(16).padStart(2,'0')).join('')
  const pos=trackReader(l.ks.p,[w/2,h/2]),rot=trackReader(l.ks.r,0),size=trackReader(l.ks.s,[100,100]),opacity=trackReader(l.ks.o,100)
  const keys=[],stride=Math.max(1,Math.ceil((end-start)/1499))
  for(let frame=0;frame<end-start;frame+=stride){
   const time=ip+(start+frame)*fr/24,xy=pos(time)
   keys.push({frame,X:xy[0]*100/w,Y:xy[1]*100/h,Size:scalar(size(time))*factor,Opacity:scalar(opacity(time)),Rotation:scalar(rot(time))})
  }
  layers.push({kind:isText?'text':'image',start,end,text,color,font:/mono|courier/i.test(doc?.f)?'monospace':/serif|times|georgia/i.test(doc?.f)?'Georgia':'Arial',keys})
  }
  if(layers.length===before)skipped++
 }
 if(!layers.length)throw Error('No supported 2D text or linked image layers found.')
 return {layers,skipped}
}
