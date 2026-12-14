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
 if(path==='/mcp')return await studioRPC(req,env)
 if(!path.startsWith('/api/')){
  const file=path==='/'?'/index.html':path
  if(!Object.hasOwn(assets,file))return new Response('Not found',{status:404})
  const type={css:'text/css; charset=utf-8',html:'text/html; charset=utf-8',js:'text/javascript',json:'application/json',webp:'image/webp',csv:'text/csv',zip:'application/zip',md:'text/plain; charset=utf-8'}[file.split('.').pop()]||'application/octet-stream'
  return new Response(Uint8Array.from(atob(assets[file]),x=>x.charCodeAt(0)),{headers:{'content-type':type,'x-content-type-options':'nosniff','cache-control':'private,no-cache','referrer-policy':'no-referrer','content-security-policy':"default-src 'self'; script-src 'self'; worker-src 'self' blob:; media-src 'self' blob:; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'"}})
 }
 const identity=req.headers.get('oai-authenticated-user-id')
 if(!identity)return reply({error:'Sign in to your private site'},401)
 if(method!=='GET'&&(req.headers.get('origin')!==u.origin||req.headers.get('x-studio')!=='1'))return reply({error:'Origin rejected'},403)
 let id=await digest(identity),prefix=id+'/',store=env.PROJECTS
 let paid=!!(env.STRIPE_SECRET&&env.STRIPE_PRICE),ai=planners(env).length>0,gpu=!!(env.RENDER_URL&&env.RENDER_SECRET)
 if(path==='/api/me')return reply({planners:planners(env).map(({id,label})=>({id,label})),video:!!(env.VIDEO_URL&&env.VIDEO_SECRET),email:req.headers.get('oai-authenticated-user-email')||'Private workspace',paid,ai,gpu,cloud:!!store})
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
 let data
 try{
  const reader=req.body?.getReader()
  if(!reader)return invalid()
  const chunks=[]
  let size=0
  while(true){
   const {done,value}=await reader.read()
   if(done)break
   size+=value.byteLength
   if(size>50000){await reader.cancel();return reply({error:'Brief too large'},413)}
   chunks.push(value)
  }
  data=JSON.parse(await new Blob(chunks).text())
  if(!data||typeof data!=='object'||Array.isArray(data))return invalid()
 }catch{return invalid()}
 if(path==='/api/v1/recipes/validate'){
  const {steps}=data
  if(!Array.isArray(steps)||!steps.length||steps.length>100||!steps.every(validStep))return invalid()
  return reply({version:1,scenes:steps.length,steps})
 }
 if(path==='/api/plans'){
  if(!store)return disabled()
  if(data.code){
   if(typeof data.code!=='string'||!/^[a-f0-9]{12}$/.test(data.code))return invalid()
   const obj=await store.get(prefix+'plans/'+data.code)
   if(!obj)return invalid()
   const plan=JSON.parse(await obj.text())
   if(plan.expires<=Date.now())return reply({error:'Start a fresh ChatGPT session.'},410)
   return reply({steps:plan.steps||null})
  }
  if(!Array.isArray(data.shots)||!data.shots.length||data.shots.length>100||data.shots.some(x=>!x||!['video','still'].includes(x.type)||!Number.isFinite(x.seconds)||x.seconds<=0||x.seconds>36000))return invalid()
  const code=crypto.randomUUID().replaceAll('-','').slice(0,12)
  await store.put(prefix+'plans/'+code,JSON.stringify({expires:Date.now()+3600000,shots:data.shots.map(({type,seconds})=>({type,seconds}))}))
  return reply({code})
 }
 if(['/api/render','/api/video','/api/direct','/api/broll'].includes(path)&&env.REQUIRE_SUBSCRIPTION==='1'){
  if(!paid||!store)return disabled()
  const record=await store.get(prefix+'billing')
  const denied=()=>reply({error:'Active subscription required'},403)
  if(!record)return denied()
  const {customer,sub}=JSON.parse(await record.text())
  const subscription=await stripe(env,'subscriptions/'+sub)
  if(!customer||subscription.customer!==customer||!['active','trialing'].includes(subscription.status)||!subscription.items?.data?.some(x=>x.price?.id===env.STRIPE_PRICE))return denied()
 }
 if(path==='/api/video'){
  if(!env.VIDEO_URL?.startsWith('https://')||!env.VIDEO_SECRET)return disabled()
  if(typeof data.prompt!=='string'||!data.prompt.trim()||data.prompt.length>1200)return invalid()
  const video=await fetch(env.VIDEO_URL,{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+env.VIDEO_SECRET,'Content-Type':'application/json'},body:JSON.stringify({prompt:data.prompt,seconds:4}),signal:AbortSignal.timeout(90000)})
  const size=Number(video.headers.get('content-length'))
  if(!video.ok||video.headers.get('content-type')?.split(';')[0]!=='video/mp4'||!(size>0&&size<=50000000))return reply({error:'Expected MP4 up to 50 MB'},502)
  return new Response(video.body,{headers:{'content-type':'video/mp4','cache-control':'no-store','x-content-type-options':'nosniff'}})
 }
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
 if(path==='/api/direct'&&Object.hasOwn(data,'personal')){
  const {provider,model,token}=data.personal||{}
  const aliases={openai:'OPENAI',anthropic:'ANTHROPIC',gemini:'GEMINI',router:'OPENROUTER'}
  if(!Object.hasOwn(aliases,provider)||typeof model!=='string'||!/^[a-zA-Z0-9_.:/@+-]{1,160}$/.test(model)||typeof token!=='string'||!/^[!-~]{8,512}$/.test(token))return invalid()
  const base=aliases[provider]
  env={[base+'_API_KEY']:token,[base+'_MODELS']:model}
  data.planner=provider+':'+model
  ai=true
 }
 if(!['/api/direct','/api/broll'].includes(path)||(path==='/api/broll'?!env.OPENAI_API_KEY:!ai))return disabled()
 if(typeof data.prompt!=='string'||!data.prompt.trim()||data.prompt.length>1600)return invalid()
 const img=path.endsWith('broll')
 let body=img?{model:env.IMAGE_MODEL||'gpt-image-1',prompt:data.prompt,size:'1536x1024',n:1}:{model:env.TEXT_MODEL||'gpt-5.4-mini',store:false,instructions:'Translate the editing request to a single raw JSON object. Use only these optional properties: look Original/Amber/Noir/Frost, transition Fade/Slide/Cut/Flash, motion Rise/Fade/Still, overlay Letterbox/None/Vignette, seconds number 0.25 to 60 per shot, Push number 0 to 50, Exposure Contrast Saturation 20 to 180. Do not include markdown.',input:data.prompt}
 if(!img&&data.shots!==undefined){
  if(!Array.isArray(data.shots)||!data.shots.length||data.shots.length>100||data.shots.some(x=>!x||!['video','still'].includes(x.type)||!Number.isFinite(x.seconds)||x.seconds<=0||x.seconds>36000))return invalid()
  body.instructions=body.instructions.replace('a single raw JSON object','a raw JSON array of exactly '+data.shots.length+' edit objects in order, one per input shot. Vary pace, framing and grade to support the brief')
  body.input=JSON.stringify({brief:data.prompt,shots:data.shots.map(({type,seconds})=>({type,seconds}))})
 }
 if(!img)return await runPlanner(env,data,body)
 const res=await fetch('https://api.openai.com/v1/images/generations',{method:'POST',headers:{Authorization:'Bearer '+env.OPENAI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify(body)})
 if(!res.ok)return reply({error:'Model request failed. Check account and model access.'},502)
 const result=await res.json()
 return reply({image:result.data[0].b64_json})
}
export default {async fetch(req,env){try{return await handle(req,env)}catch{return reply({error:'Service unavailable or malformed input'},502)}}}
const editFields=Object.fromEntries([
 ...Object.entries({look:['Original','Noir','Frost','Amber'],overlay:['Letterbox','None','Vignette'],motion:['Still','Rise','Fade'],transition:['Cut','Slide','Fade','Flash']}).map(([k,v])=>[k,{type:'string',enum:v}]),
 ...Object.entries({seconds:[.25,60],Push:[0,50],Exposure:[20,180],Contrast:[0,200],Saturation:[0,200],Warmth:[0,100],Zoom:[100,250]}).map(([k,[minimum,maximum]])=>[k,{type:'number',minimum,maximum}])
])
const schema=(properties)=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false})
const codeSchema={type:'string',pattern:'^[0-9a-f]{12}$'}
const studioTools=[
 {name:'read_timeline',description:'Read ATELIER scene types and durations for a code from Auto edit > ChatGPT. No footage or filenames.',annotations:{readOnlyHint:true},inputSchema:schema({code:codeSchema})},
 {name:'propose_cut',description:'Save a reviewable ATELIER draft for a timeline code. Send one edit per shot in order. Never changes the film. Replaces the previous draft for this code.',inputSchema:schema({code:codeSchema,steps:{type:'array',minItems:1,maxItems:100,items:{type:'object',properties:editFields,additionalProperties:false,minProperties:1}}})}
]
function validStep(step){
 return step&&typeof step==='object'&&!Array.isArray(step)&&Object.keys(step).length>0&&Object.entries(step).every(([k,v])=>{
  if(!Object.hasOwn(editFields,k))return false
  const s=editFields[k]
  return s.enum?s.enum.includes(v):Number.isFinite(v)&&v>=s.minimum&&v<=s.maximum
 })
}
async function studioRPC(req,env){
 if(req.method!=='POST')return new Response(null,{status:405})
 if(Number(req.headers.get('content-length'))>50000)return invalid()
 const {id,method,params}=await req.json()
 const send=result=>reply({jsonrpc:'2.0',id,result})
 if(method==='server/discover')return send({supportedVersions:['2026-07-28'],capabilities:{tools:{}}})
 if(method==='tools/list')return send({tools:studioTools})
 if(method!=='tools/call')return reply({jsonrpc:'2.0',id,error:{code:-32601,message:'Method not found'}})
 const answer=(value,isError=false)=>send({isError,content:[{type:'text',text:JSON.stringify(value)}]})
 const user=req.headers.get('oai-authenticated-user-id'),{code,steps}=params?.arguments||{}
 if(!user||!env.PROJECTS||typeof code!=='string'||!/^[a-f0-9]{12}$/.test(code))return answer('Sign in and supply an editor code.',true)
 const key=await digest(user)+'/plans/'+code
 const obj=await env.PROJECTS.get(key)
 if(!obj)return answer('No timeline for this account and code.',true)
 const plan=JSON.parse(await obj.text())
 if(plan.expires<=Date.now())return answer('Code expired. Create a new code.',true)
 if(params.name==='read_timeline')return answer({shots:plan.shots})
 if(params.name!=='propose_cut'||!Array.isArray(steps)||steps.length!==plan.shots.length||!steps.every(validStep))return answer('Supply one valid edit per scene.',true)
 await env.PROJECTS.put(key,JSON.stringify({...plan,steps}))
 return answer('Draft saved. Choose Load draft in ATELIER and review before applying.')
}

// Only operator-configured routes and exact model IDs may receive a brief.
function planners(env){
 const options=[]
 function add(key,label,url,models,secret){
  if(!secret||(!url?.startsWith('https://')&&key!=='ollama'))return
  for(const model of (models||'').split(',').map(x=>x.trim()).filter(Boolean)){
   if(!/^[a-zA-Z0-9_.:/@+-]{1,160}$/.test(model))continue
   const id=key+':'+model
   if(!options.some(x=>x.id===id))options.push({id,label:label+' · '+model,url,model,secret,key})
  }
 }
 add('openai','OpenAI','https://api.openai.com/v1/responses',env.OPENAI_MODELS||env.TEXT_MODEL||'gpt-5.4-mini',env.OPENAI_API_KEY)
 add('anthropic','Claude','https://api.anthropic.com/v1/chat/completions',env.ANTHROPIC_MODELS,env.ANTHROPIC_API_KEY)
 add('gemini','Gemini','https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',env.GEMINI_MODELS,env.GEMINI_API_KEY)
 add('router','OpenRouter','https://openrouter.ai/api/v1/chat/completions',env.OPENROUTER_MODELS,env.OPENROUTER_API_KEY)
 add('custom','Custom',env.LLM_CHAT_URL,env.LLM_MODELS,env.LLM_API_KEY)
 if(env.LOCAL_DEV===true)add('ollama','Ollama','http://127.0.0.1:11434/v1/chat/completions',env.OLLAMA_MODELS,'ollama')
 return options
}
async function runPlanner(env,data,body){
 const list=planners(env)
 if(!list.length)return disabled()
 const route=data.planner===undefined?list[0]:list.find(x=>x.id===data.planner)
 if(!route)return invalid()
 const {model,url,secret,key}=route
 const payload=key==='openai'?{...body,model}:{model,messages:[{role:'system',content:body.instructions},{role:'user',content:body.input}],max_tokens:4096}
 const r=await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(60000),headers:{Authorization:'Bearer '+secret,'Content-Type':'application/json'},body:JSON.stringify(payload)})
 if(!r.ok)return reply({error:'Planner request failed. Check model access and quota.'},502)
 const result=await r.json()
 const raw=key==='openai'?result.output?.flatMap(x=>x.content||[]).find(y=>y.type==='output_text')?.text:result.choices?.[0]?.message?.content
 try{
  const edits=JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''))
  if(data.shots?(!Array.isArray(edits)||edits.length!==data.shots.length||!edits.every(validStep)):!validStep(edits))throw Error()
  return reply({recipe:JSON.stringify(edits),planner:route.id})
 }catch{return reply({error:'Invalid edit plan. Try another model or a shorter brief.'},502)}
}
