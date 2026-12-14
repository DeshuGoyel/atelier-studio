'use strict'
function profile(frames){
 let cuts=[],last=0,moving=0
 for(let i=1;i<frames.length;i++){
  const a=frames[i],b=frames[i-1]
  const error=a.lum.reduce((n,v,j)=>n+Math.abs(v-b.lum[j]),0)/a.lum.length
  if(error<=42&&a.lum.length===1296){
   const {dx,dy}=estimateMotion(b.lum,a.lum)
   if(dx||dy)moving++
  }
  if(error>42&&a.time-last>.45){cuts.push(a.time-last);last=a.time}
 }
 const mean=k=>frames.reduce((n,f)=>n+f[k],0)/frames.length
 const bounded=(v,a,b)=>clamp(Math.round(v),a,b)
 let style={Exposure:bounded(mean('light')/1.12,65,140),Contrast:bounded(mean('contrast')*2.1,70,145),Saturation:bounded(mean('sat')*2,35,160),Warmth:bounded(mean('warm')*.72,0,65)}
 if(cuts.length)style.seconds=clamp(+[...cuts].sort((a,b)=>a-b)[Math.floor(cuts.length/2)].toFixed(2),.5,10)
 const steps=[]
 let start=0
 for(const span of cuts.slice(0,100)){
  const end=start+span,part=frames.filter(x=>x.time>=start&&x.time<end)
  if(part.length){
   const avg=k=>part.reduce((s,x)=>s+x[k],0)/part.length
   steps.push({seconds:clamp(span,.5,10),Exposure:bounded(avg('light')/1.12,65,140),Contrast:bounded(avg('contrast')*2.1,70,145),Saturation:bounded(avg('sat')*2,35,160),Warmth:bounded(avg('warm')*.72,0,65)})
  }
  start=end
 }
 return {style,cuts:cuts.length,steps,moving}
}
function interpret(raw){
 let q=raw.toLowerCase(),o={}
 if(/cinema|filmy|film look/.test(q))Object.assign(o,{transition:'Fade',look:'Amber',overlay:'Letterbox',Push:7})
 if(/fast|quick|rapid|tez|jaldi/.test(q))Object.assign(o,{seconds:1.5,transition:'Slide',Push:14})
 if(/slow|calm|dheere|quiet/.test(q))Object.assign(o,{seconds:4,transition:'Fade',Push:4})
 if(/black and white|monochrome|noir|b&w/.test(q))o.look='Noir'
 if(/warm|golden/.test(q))o.look='Amber'
 if(/cool|cold|frost/.test(q))o.look='Frost'
 if(/vignette/.test(q))o.overlay='Vignette'
 if(/letterbox|wide bars/.test(q))o.overlay='Letterbox'
 if(/no bars|remove bars/.test(q))o.overlay='None'
 if(/bright|roshni/.test(q))o.Exposure=118
 if(/dark|moody/.test(q))o.Exposure=80
 if(/fade/.test(q))o.transition='Fade'
 if(/no zoom|static/.test(q))o.Push=0
 let seconds=q.match(/(\d+(?:\.\d+)?)\s*(?:s\b|sec)/)
 if(seconds)o.seconds=clamp(+seconds[1],.25,60)
 return o
}
function estimateMotion(a,b){
 let best=Infinity,dx=0,dy=0,baseline=0
 for(let x=-3;x<=3;x++)for(let y=-2;y<=2;y++){
  let error=0
  for(let j=3;j<24;j+=2)for(let i=4;i<44;i+=2)error+=Math.abs(a[j*48+i]-b[(j+y)*48+i+x])
  if(x===0&&y===0)baseline=error
  if(error<best){best=error;dx=x;dy=y}
 }
 return baseline>0&&best<baseline*.72?{dx,dy}:{dx:0,dy:0}
}
