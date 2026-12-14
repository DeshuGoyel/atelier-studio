const reply=(obj,status=200)=>Response.json(obj,{status,headers:{'cache-control':'private,no-store','x-content-type-options':'nosniff'}})
const invalid=()=>reply({error:'Invalid request'},400)
const disabled=()=>reply({error:'Service not configured'},503)
const validId=s=>/^[a-f0-9-]{36}$/.test(s)
const digest=async t=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t))),x=>x.toString(16).padStart(2,'0')).join('')
async function stripe(env,route,params){
 const res=await fetch('https://api.stripe.com/v1/'+route,{method:params?'POST':'GET',headers:{Authorization:'Bearer '+env.STRIPE_SECRET},body:params?new URLSearchParams(params):undefined})
 if(!res.ok)throw Error('Payment provider failed')
 return res.json()
}
async function handle(req,env){
 const u=new URL(req.url),path=u.pathname,method=req.method
 if(!path.startsWith('/api/')){
  const file=path==='/'?'/index.html':path
  if(!Object.hasOwn(assets,file))return new Response('Not found',{status:404})
  const type={html:'text/html; charset=utf-8',js:'text/javascript',json:'application/json',webp:'image/webp',csv:'text/csv',zip:'application/zip',md:'text/plain; charset=utf-8'}[file.split('.').pop()]||'application/octet-stream'
  return new Response(Uint8Array.from(atob(assets[file]),x=>x.charCodeAt(0)),{headers:{'content-type':type,'x-content-type-options':'nosniff','cache-control':'private,no-cache','referrer-policy':'no-referrer','content-security-policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; worker-src 'self' blob:; media-src 'self' blob:; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'"}})
 }
 const identity=req.headers.get('oai-authenticated-user-id')
 if(!identity)return reply({error:'Sign in to your private site'},401)
 if(method!=='GET'&&(req.headers.get('origin')!==u.origin||req.headers.get('x-studio')!=='1'))return reply({error:'Origin rejected'},403)
 let id=await digest(identity),prefix=id+'/',store=env.PROJECTS
 let paid=!!(env.STRIPE_SECRET&&env.STRIPE_PRICE),ai=!!env.OPENAI_API_KEY,gpu=!!(env.RENDER_URL&&env.RENDER_SECRET)
 if(path==='/api/me')return reply({email:req.headers.get('oai-authenticated-user-email')||'Private workspace',paid,ai,gpu,cloud:!!store})
 if(path==='/api/projects'&&method==='GET'){
  if(!store)return disabled()
  const result=await store.list({prefix:prefix+'projects/',include:['customMetadata'],limit:100})
  return reply(result.objects.map(o=>({id:o.key.split('/').pop(),name:decodeURIComponent(o.customMetadata.name),date:o.uploaded})).sort((a,b)=>new Date(b.date)-new Date(a.date)))
 }
 let [, ,kind,key]=path.split('/')
 if(['projects','media'].includes(kind)&&validId(key)&&path==='/api/'+kind+'/'+key){
  if(!store)return disabled()
  const loc=prefix+kind+'/'+key
  if(method==='GET'){
   const obj=await store.get(loc)
   return obj?new Response(obj.body,{headers:{'content-type':'application/octet-stream','cache-control':'no-store','x-content-type-options':'nosniff'}}):reply({error:'Missing file'},404)
  }
  if(method!=='PUT')return invalid()
  let len=Number(req.headers.get('content-length'))
  if(!len||len<0||len>(kind==='projects'?2:90)*1048576)return reply({error:'File too large or empty'},413)
  const name=encodeURIComponent((u.searchParams.get('name')||'Untitled').slice(0,80))
  await store.put(loc,req.body,{customMetadata:{name}})
  return reply({ok:true})
 }
 if(method!=='POST'||Number(req.headers.get('content-length'))>50000)return invalid()
 const data=await req.json()
 if(path==='/api/billing'){
  if(!paid||!store)return disabled()
  const subKey=prefix+'billing'
  if(data.session){
   if(!/^cs_[a-zA-Z0-9_]+$/.test(data.session))return invalid()
   let session=await stripe(env,'checkout/sessions/'+data.session)
   if(session.client_reference_id!==id||session.status!=='complete'||!session.subscription)return invalid()
   await store.put(subKey,JSON.stringify({customer:session.customer,sub:session.subscription}))
  }
  const entry=await store.get(subKey)
  if(entry){
   const info=JSON.parse(await entry.text()),sub=await stripe(env,'subscriptions/'+info.sub)
   if(data.action==='manage')return reply(await stripe(env,'billing_portal/sessions',{customer:info.customer,return_url:u.origin}))
   if(sub.status!=='canceled'||data.action!=='subscribe')return reply({status:sub.status})
  }
  if(data.action!=='subscribe')return reply({status:'Free'})
  const session=await stripe(env,'checkout/sessions',{mode:'subscription',client_reference_id:id,'line_items[0][price]':env.STRIPE_PRICE,'line_items[0][quantity]':1,success_url:u.origin+'/?session={CHECKOUT_SESSION_ID}',cancel_url:u.origin})
  return reply({url:session.url})
 }
 if(path==='/api/render'){
  if(!gpu||!store)return disabled()
  if(!validId(data.media)||!env.RENDER_URL.startsWith('https://'))return invalid()
  let source=await store.get(prefix+'media/'+data.media)
  if(!source)return invalid()
  let r=await fetch(env.RENDER_URL,{method:'POST',headers:{Authorization:'Bearer '+env.RENDER_SECRET,'Content-Type':'video/webm'},body:source.body,redirect:'error'})
  if(!r.ok)return reply({error:'Render failed'},502)
  return new Response(r.body,{headers:{'content-type':'video/mp4','cache-control':'no-store'}})
 }
 if(!['/api/direct','/api/broll'].includes(path)||!ai)return disabled()
 if(typeof data.prompt!=='string'||!data.prompt.trim()||data.prompt.length>1600)return invalid()
 const img=path.endsWith('broll')
 let body=img?{model:env.IMAGE_MODEL||'gpt-image-1',prompt:data.prompt,size:'1536x1024',n:1}:{model:env.TEXT_MODEL||'gpt-4.1-mini',store:false,instructions:'Translate the editing request to a single raw JSON object. Use only these optional properties: look Original/Amber/Noir/Frost, transition Fade/Slide/Cut/Flash, motion Rise/Fade/Still, overlay Letterbox/None/Vignette, seconds number 0.25 to 60 per shot, Push number 0 to 50, Exposure Contrast Saturation 20 to 180. Do not include markdown.',input:data.prompt}
 const res=await fetch('https://api.openai.com/v1/'+(img?'images/generations':'responses'),{method:'POST',headers:{Authorization:'Bearer '+env.OPENAI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify(body)})
 if(!res.ok)return reply({error:'Model request failed. Check account and model access.'},502)
 const result=await res.json()
 return reply(img?{image:result.data[0].b64_json}:{recipe:result.output.flatMap(x=>x.content||[]).find(y=>y.type==='output_text').text})
}
export default {async fetch(req,env){try{return await handle(req,env)}catch{return reply({error:'Service unavailable or malformed input'},502)}}}
