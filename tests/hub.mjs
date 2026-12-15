import test from 'node:test'
import assert from 'node:assert/strict'
import app from '../worker/index.js'
import {createHash} from 'node:crypto'
const files=new Map()
const PROJECTS={
 async delete(k){files.delete(k)},
 async get(k){return files.get(k)},
 async put(k,v,opts={}){
  const old=files.get(k),cond=opts.onlyIf
  if(cond&&(cond.etagMatches&&old?.etag!==cond.etagMatches||cond.etagDoesNotMatch&&old))return null
  const entry={key:k,etag:crypto.randomUUID(),text:async()=>v,customMetadata:opts.customMetadata,body:v}
  files.set(k,entry);return entry
 },
 async list({prefix}){return {objects:[...files.values()].filter(x=>x.key.startsWith(prefix))}}
}
const post=(path,body,extra={},user='owner')=>app.fetch(new Request('https://app.example/api/'+path,{method:'POST',headers:{origin:'https://app.example','x-studio':'1','oai-authenticated-user-id':user},body:JSON.stringify(body)}),{PROJECTS,...extra})
const steps=[{seconds:2,look:'Noir'}]
test('collaborating editors cannot overwrite a stale revision',async()=>{
 const path='v1/exchange'
 const {room}=await (await post(path,{op:'create',steps})).json()
 assert.ok(room)
 const push={op:'push',room,steps,rev:1}
 const writes=await Promise.all([post(path,push),post(path,push,{},'another')])
 assert.deepEqual(writes.map(x=>x.status).sort(),[200,409])
 assert.equal((await post(path,{op:'push',room,steps,rev:1})).status,409)
 assert.equal((await post(path,{op:'read',room:crypto.randomUUID()})).status,400)
})
test('recipe exchange shares only validated fields',async()=>{
 const path='v1/exchange'
 assert.equal((await post(path,{op:'publish',title:'bad',steps:[{code:'untrusted'}]})).status,400)
 const {key}=await (await post(path,{op:'publish',title:'demo',steps})).json()
 assert.deepEqual(await (await post(path,{op:'load',key},{},'reviewer')).json(),{steps})
})
test('cloud branding isolated by identity',async()=>{
 await post('v1/brand',{action:'save',name:'Test',color:'#ff5500'})
 assert.deepEqual(await (await post('v1/brand',{}, {},'other')).json(),{})
})
test('vision accepts complete shot order and rejects duplicate ids',async()=>{
 const old=global.fetch
 try{
 let shots=[{index:0,seconds:2},{index:1,seconds:1}]
 global.fetch=async()=>Response.json({output:[{content:[{type:'output_text',text:JSON.stringify({shots})}]}]})
 const run=()=>post('vision',{prompt:'test',pictures:Array(2).fill('data:image/jpeg;base64,YQ==')},{OPENAI_API_KEY:'mock'})
 assert.equal((await run()).status,200)
 shots[1].index=0
 assert.equal((await run()).status,400)
 }finally{global.fetch=old}
})
test('single credit cannot fund concurrent requests',async()=>{
 const old=global.fetch,env={STRIPE_SECRET:'test',STRIPE_PRICE:'price',PLAN_CREDITS:'1',OPENAI_API_KEY:'test'}
 const id=createHash('sha256').update('owner').digest('hex')
 await PROJECTS.put(id+'/billing',JSON.stringify({sub:'sub',customer:'abc'}))
 try{
 global.fetch=async url=>url.includes('stripe.com')?Response.json({customer:'abc',items:{data:[{price:{id:'price'},current_period_start:100}]},status:'active'}):Response.json({output:[{content:[{type:'output_text',text:'{"seconds":1}'}]}]})
 const run=()=>post('direct',{prompt:'test'},env)
 const result=await Promise.all([run(),run()])
 assert.deepEqual(result.map(r=>r.status).sort(),[200,402])
 assert.equal((await (await post('v1/credits',{},env)).json()).remaining,0)
 }finally{global.fetch=old}
})
test('queued result requires original owner',async()=>{
 const old=global.fetch,job=crypto.randomUUID(),media=crypto.randomUUID(),env={RENDER_SECRET:'test',RENDER_URL:'https://render.example/encode'}
 const id=createHash('sha256').update('owner').digest('hex')
 await PROJECTS.put(id+'/media/'+media,'test')
 try{
 global.fetch=async url=>url.endsWith('/jobs')?Response.json({job}):new Response(null,{status:202})
 assert.deepEqual(await (await post('render',{media,background:true},env)).json(),{job})
 assert.equal((await post('render',{job},env,'other')).status,400)
 assert.equal((await post('render',{job},env)).status,202)
 }finally{global.fetch=old}
})
test('declarative plugin rules merge in order and disallow code execution',async()=>{
 const body={version:1,shots:['still','video'],rules:[{when:'all',set:{Push:1}},{when:'video',set:{Push:12}}]}
 assert.deepEqual((await (await post('v1/plugins/run',body)).json()).steps,[{Push:1},{Push:12}])
 body.rules[0].command='execute'
 assert.equal((await post('v1/plugins/run',body)).status,400)
 assert.equal((await post('v1/developer/compile',body)).status,401)
})
test('developer compile checks bearer and returns a bounded plan',async()=>{
 const token='test'.repeat(12)
 const request=auth=>{
  const body=JSON.stringify({version:1,shots:['still'],rules:[{when:'all',set:{Push:5}}]})
  return app.fetch(new Request('https://example.org/api/v1/developer/compile',{method:'POST',headers:{'content-length':String(body.length),authorization:'Bearer '+auth},body}),{DEVELOPER_TOKEN:token})
 }
 assert.equal((await request('incorrect')).status,401)
 assert.deepEqual(await (await request(token)).json(),{steps:[{Push:5}]})
})
test('team timeline rejects stale updates, malformed fields and unauthorized closure',async()=>{
 const path='v1/timeline'
 const row={source:'a'.repeat(64),title:'Demo',n:48,offset:0,Volume:100,fx:'None',motion:'Still',transition:'Cut',overlay:'None',look:'Amber',Zoom:100,Push:5,Exposure:100,Contrast:100,Saturation:100,Warmth:0}
 const create=changes=>post(path,{op:'create',rows:[{...row,...changes}]})
 for(const change of [{n:-1},{source:'file.mov'},{url:'private'},{title:'x'.repeat(121)},{look:'unknown'}])assert.equal((await create(change)).status,400)
 const state=await (await create({})).json(),room=state.room
 assert.ok(room)
 const guest=body=>post(path,{room,...body},{},'guest')
 assert.equal((await guest({op:'close',rev:1})).status,403)
 assert.equal((await guest({op:'save',rev:1,rows:[{...row,source:'b'.repeat(64)}]})).status,400)
 const save=title=>guest({op:'save',rev:1,rows:[{...row,title}]})
 const results=await Promise.all([save('one'),save('two')])
 assert.deepEqual(results.map(x=>x.status).sort(),[200,409])
 const latest=await (await guest({op:'read'})).json()
 assert.equal(latest.rev,2);assert.equal(latest.canClose,false);assert.equal(latest.owner,undefined)
 assert.equal((await guest({op:'check'})).status,200)
 assert.equal((await post(path,{op:'close',room,rev:2})).status,200)
 assert.equal((await guest({op:'read'})).status,410)
})

test('checkout retries reuse a key and incorrect plans cannot be linked',async()=>{
 const old=global.fetch,keys=[],env={STRIPE_SECRET:'mock',STRIPE_PRICE:'price_expected'}
 const user='checkout-test',id=createHash('sha256').update(user).digest('hex')
 try{
  global.fetch=async(url,opts)=>{
   if(url.endsWith('/prices/price_expected'))return Response.json({id:'price_expected',active:true,type:'recurring',recurring:{interval:'month'}})
   if(url.endsWith('/checkout/sessions')){
    keys.push(opts.headers['Idempotency-Key'])
    return Response.json({url:'https://example.org/checkout'})
   }
   if(url.includes('checkout/sessions/'))return Response.json({mode:'subscription',created:123,customer:'cus_a',subscription:'sub_a',client_reference_id:id,status:'complete'})
   return Response.json({customer:'cus_a',status:'active',items:{data:[{price:{id:'unexpected'}}]}})
  }
  await Promise.all([1,2].map(()=>post('billing',{action:'subscribe'},env,user)))
  assert.equal(keys.length,2);assert.ok(keys[0]);assert.equal(keys[0],keys[1])
  assert.equal((await post('billing',{session:'cs_test'},env,user)).status,400)
  assert.equal(files.has(id+'/billing'),false)
 }finally{global.fetch=old}
})
test('chronological arc keeps order and retains beat labels',async()=>{
 const old=global.fetch
 try{
  const shots=[{index:1,beat:'Resolution',seconds:3},{index:0,beat:'Hook',seconds:2}]
  global.fetch=async()=>Response.json({output:[{content:[{type:'output_text',text:JSON.stringify({shots})}]}]})
  const res=await post('vision',{arc:'Chronological documentary',prompt:'test',pictures:Array(2).fill('data:image/jpeg;base64,YQ==')},{OPENAI_API_KEY:'mock'})
  assert.equal((await res.json()).shots[0].beat,'Hook')
 }finally{global.fetch=old}
})
test('Higgsfield binds requests to account and restricts media fetch',async()=>{
 const old=global.fetch,config={HF_CREDENTIALS:'test:key'}
 try{
  global.fetch=async(url,opts)=>{
   assert.equal(opts.headers.Authorization,'Key test:key')
   if(opts.method==='POST'){
    assert.equal(JSON.parse(opts.body).duration,5)
    return Response.json({request_id:'abc'})
   }
   return Response.json({status:'completed',video:{url:'https://cdn.example/movie.mp4'}})
  }
  for(const model of ['kling','seedance']){
   const {job}=await (await post('higgsfield',{op:'submit',prompt:'sunset',ratio:'16:9',sound:false,model},config)).json()
   assert.ok(job)
   assert.equal((await post('higgsfield',{op:'check',job},config,'other')).status,404)
   assert.equal((await post('higgsfield',{op:'import',job},config)).status,403)
   assert.equal((await (await post('higgsfield',{op:'check',job},{...config,HF_MEDIA_HOSTS:'cdn.example'})).json()).canImport,true)
  }
 }finally{global.fetch=old}
})
test('speech routes validate configuration and minimize response data',async()=>{
 const old=global.fetch
 try{
  assert.equal((await post('narrate',{text:'a'})).status,503)
  const config={ELEVENLABS_API_KEY:'test',ELEVENLABS_VOICE_ID:'voice'}
  assert.equal((await post('narrate',{text:' '},config)).status,400)
  global.fetch=async(url,o)=>{
   if(url.includes('elevenlabs')){
    assert.equal(o.headers['xi-api-key'],'test')
    return new Response('audio',{headers:{'Content-Type':'audio/mpeg'}})
   }
   assert.equal(o.body.get('model'),'whisper-1')
   return Response.json({segments:[{start:1,end:2,text:'Hello',tokens:[4]}]})
  }
  assert.equal(await (await post('narrate',{text:'Hello'},config)).text(),'audio')
  const r=await app.fetch(new Request('https://app.example/api/transcribe',{method:'POST',headers:{origin:'https://app.example','x-studio':'1','oai-authenticated-user-id':'owner','content-type':'video/mp4'},body:'sample'}),{OPENAI_API_KEY:'test'})
  assert.deepEqual(await r.json(),{segments:[{start:1,end:2,text:'Hello'}]})
 }finally{global.fetch=old}
})
test('Veo jobs use the saved provider, fixed queue origin and separate media trust',async()=>{
 const old=global.fetch,env={FAL_KEY:'fal-only',HF_MEDIA_HOSTS:'cdn.example'}
 const input={op:'submit',model:'veo',prompt:'City',sound:false,ratio:'9:16'}
 let malicious=true
 try{
  global.fetch=async(url,o)=>{
   assert.ok(url.startsWith('https://queue.fal.run/fal-ai/veo3.1/'))
   assert.equal(o.headers.Authorization,'Key fal-only')
   if(o.method==='POST'){
    assert.equal(JSON.parse(o.body).duration,'8s')
    return Response.json({request_id:'abc',response_url:malicious?'https://untrusted.example/abc':'https://queue.fal.run/fal-ai/veo3.1/requests/abc'})
   }
   if(url.endsWith('/cancel')){assert.equal(o.method,'PUT');return Response.json({})}
   return Response.json(url.endsWith('/status')?{status:'COMPLETED'}:{video:{url:'https://cdn.example/video.mp4'}})
  }
  assert.equal((await post('higgsfield',input,env)).status,502)
  malicious=false
  const {job}=await (await post('higgsfield',input,env)).json()
  assert.ok(job)
  const data=await (await post('higgsfield',{op:'check',job,model:'kling'},env)).json()
  assert.equal(data.status,'completed');assert.equal(data.canImport,false)
  assert.equal((await post('higgsfield',{op:'cancel',job},env)).status,200)
  assert.equal((await post('higgsfield',{op:'check',job},env,'elsewhere')).status,404)
 }finally{global.fetch=old}
})
test('developer cuts create a continuous timeline and reject out-of-range sources',async()=>{
 const token='X'.repeat(32)
 const shot={src:'clip.mp4',offset:12,dur:48,frames:60,sound:true}
 const send=(last,key=token)=>{
  const body=JSON.stringify({resolution:[720,1280],shots:[shot,last]})
  return app.fetch(new Request('https://example.org/api/v1/developer/cuts',{method:'POST',headers:{'content-length':String(body.length),authorization:'Bearer '+key},body}),{DEVELOPER_TOKEN:token})
 }
 assert.equal((await send(shot,'wrong')).status,401)
 for(const bad of [{src:'../file.mp4'},{offset:13},{dur:-1},{sound:1}])assert.equal((await send({...shot,...bad})).status,400)
 const edl=await (await send({...shot,sound:false})).json()
 assert.equal(edl.v[0][1].start,48);assert.equal(edl.a[0].length,1)
})
test('story planners enforce budget, valid beat and source order',async()=>{
 const old=global.fetch
 try{
  let picks=[{index:0,beat:'Hook'},{index:1,beat:'Proof',broll:'Show the courtyard'}]
  global.fetch=async()=>Response.json({choices:[{message:{content:JSON.stringify(picks)}}]})
  const run=(budget=48)=>post('story',{planner:'router:editor',budget,brief:'story',units:[{text:'x',n:24},{text:'y',n:24}]},{OPENROUTER_API_KEY:'test',OPENROUTER_MODELS:'editor'})
  assert.deepEqual((await (await run()).json()).picks,picks)
  assert.equal((await run(24)).status,502)
  picks.reverse();assert.equal((await run()).status,502)
  picks=[{index:0,beat:'Hook',broll:'x'.repeat(301)}];assert.equal((await run()).status,502)
  picks=[{index:0,beat:'invalid'}];assert.equal((await run()).status,502)
 }finally{global.fetch=old}
})
test('community rule plugins compile for the receiving cut and only owners unpublish',async()=>{
 const path='v1/exchange'
 const publish=rules=>post(path,{op:'shareRules',title:'Style',rules})
 assert.equal((await publish([{when:'all',set:{script:'x'}}])).status,400)
 const {key}=await (await publish([{when:'all',set:{Push:4}},{when:'still',set:{Push:9}}])).json()
 const get=(op,user)=>post(path,{op,key,shots:['still','video']},{},user)
 assert.deepEqual((await (await get('load','other')).json()).steps,[{Push:9},{Push:4}])
 assert.equal((await get('unpublish','other')).status,403)
 assert.equal((await get('unpublish','owner')).status,200)
 assert.equal((await get('load','other')).status,400)
})
test('deployment branding overrides per-user writes',async()=>{
 const env={STUDIO_BRAND:'Agency',STUDIO_ACCENT:'#456789'}
 assert.equal((await post('v1/brand',{action:'save',name:'Mine'},env)).status,403)
 assert.equal((await (await post('v1/brand',{},env)).json()).name,'Agency')
})
test('Runway and Luma jobs stay bound to stored model and owner',async()=>{
 const old=global.fetch,env={RUNWAY_API_KEY:'r',REPLICATE_API_TOKEN:'l'}
 try{
  for(const model of ['runway','luma']){
   const runway=model==='runway'
   global.fetch=async(url,opts)=>{
    assert.equal(new URL(url).host,runway?'api.dev.runwayml.com':'api.replicate.com')
    assert.equal(opts.headers.Authorization,runway?'Bearer r':'Bearer l')
    if(opts.body){
     const body=JSON.parse(opts.body)
     assert.equal(runway?body.ratio:body.input.aspect_ratio,runway?'720:1280':'9:16')
     return Response.json({id:'task'})
    }
    const link='https://media.example/test.mp4'
    return Response.json({status:runway?'SUCCEEDED':'succeeded',output:runway?[link]:link})
   }
   const submit={op:'submit',ratio:'9:16',prompt:'sun',sound:false,model}
   assert.equal((await post('higgsfield',{...submit,sound:true},env)).status,400)
   const {job}=await (await post('higgsfield',submit,env)).json()
   const check={op:'check',job,model:'veo'}
   assert.equal((await post('higgsfield',check,env,'other')).status,404)
   assert.equal((await (await post('higgsfield',check,env)).json()).status,'completed')
   assert.equal((await post('higgsfield',{op:'import',job},env)).status,403)
   assert.equal((await post('higgsfield',{op:'cancel',job},env)).status,200)
  }
 }finally{global.fetch=old}
})
test('review codes cannot publish, leak editor code, reissue or survive revocation',async()=>{
 const row={source:'a'.repeat(64),title:'Demo',n:48,offset:0,Volume:100,fx:'None',motion:'Still',transition:'Cut',overlay:'None',look:'Amber',Zoom:100,Push:5,Exposure:100,Contrast:100,Saturation:100,Warmth:0}
 const path='v1/timeline'
 const {room}=await (await post(path,{op:'create',rows:[row]})).json()
 const run=(op,token=room,rev=1,user='owner')=>post(path,{op,room:token,rev,rows:[row]}, {},user)
 assert.equal((await run('invite',room,1,'guest')).status,403)
 const {review}=await (await run('invite')).json()
 assert.ok(review&&review!==room)
 const viewer=await (await run('read',review,1,'guest')).json()
 assert.equal(viewer.readOnly,true);assert.equal(viewer.room,review);assert.equal(viewer.canClose,false)
 for(const op of ['save','invite','revoke','close'])assert.equal((await run(op,review)).status,403)
 assert.equal((await run('save')).status,200)
 assert.equal((await (await run('read',review)).json()).rev,2)
 const newer=await (await run('invite',room,2)).json()
 assert.equal((await run('read',review)).status,410)
 assert.equal((await run('revoke',room,2)).status,200)
 assert.equal((await run('read',newer.review)).status,410)
})
test('managed host membership and object namespace isolate shared catalog and rooms',async()=>{
 const env={PROJECTS,STUDIO_WORKSPACES:JSON.stringify({'studio.example':{id:'red',name:'Red',members:['a','b']},'tenant.example':{id:'blue',name:'Blue',members:['a']}})}
 const request=(host,user,data)=>app.fetch(new Request('https://'+host+'/api/v1/exchange',{method:'POST',headers:{origin:'https://'+host,'x-studio':'1','oai-authenticated-user-id':user},body:JSON.stringify(data)}),env)
 const red='studio.example',blue='tenant.example'
 const {key}=await (await request(red,'a',{op:'publish',title:'Private',steps})).json()
 assert.ok(key)
 assert.equal((await request(blue,'b',{op:'catalog'})).status,403)
 assert.equal((await request('third.example','a',{op:'catalog'})).status,403)
 assert.equal((await request(blue,'a',{op:'load',key})).status,400)
 assert.equal((await request(red,'b',{op:'load',key})).status,200)
 assert.deepEqual(await (await request(blue,'a',{op:'catalog'})).json(),[])
 const {room}=await (await request(red,'a',{op:'create',steps})).json()
 assert.equal((await request(blue,'a',{op:'read',room})).status,400)
})
test('vision ranking pairs source images with transcript indices and rejects bad mappings',async()=>{
 const old=global.fetch
 try{
  const data={planner:'vision',brief:'site visit',units:[{n:24,text:'Intro'}],budget:48,indices:[0],pictures:['data:image/jpeg;base64,YQ==']}
  const run=d=>post('story',d,{OPENAI_API_KEY:'mock'})
  global.fetch=async(url,o)=>{
   const parts=JSON.parse(o.body).input[0].content
   assert.equal(parts[1].text,'Unit 0')
   assert.equal(parts[2].type,'input_image')
   return Response.json({output:[{content:[{type:'output_text',text:'[{"index":0,"beat":"Hook"}]'}]}]})
  }
  assert.equal((await run(data)).status,200)
  assert.equal((await run({...data,indices:[1]})).status,400)
  assert.equal((await run({...data,pictures:['invalid']})).status,400)
 }finally{global.fetch=old}
})
test('service checks distinguish GPU and CPU and never create a payment',async()=>{
 const old=global.fetch
 try{
  global.fetch=async(url,opts)=>{
   assert.equal(opts.method||'GET','GET')
   if(url==='https://render.example/ready')return Response.json({encoder:'libx264',jobs:0})
   assert.equal(url,'https://api.stripe.com/v1/prices/price_demo')
   return Response.json({id:'price_demo',active:true,recurring:{interval:'month'},type:'recurring',livemode:false})
  }
  const r=await (await post('v1/preflight',{},{RENDER_URL:'https://render.example/encode',RENDER_SECRET:'test',STRIPE_PRICE:'price_demo',STRIPE_SECRET:'test'})).json()
  assert.match(r.encoder,/CPU/);assert.match(r.billing,/Test recurring/)
 }finally{global.fetch=old}
})
test('director vision accepts scene metadata and rejects invalid tone or long prompts',async()=>{
 const old=global.fetch
 try{
  const shot={index:0,seconds:2,scene:'Courtyard',tone:'gentle',broll:'Trees at sunset'}
  global.fetch=async()=>Response.json({output:[{content:[{type:'output_text',text:JSON.stringify({shots:[shot]})}]}]})
  const run=()=>post('vision',{arc:'Chronological documentary',prompt:'tour',pictures:['data:image/jpeg;base64,YQ==']},{OPENAI_API_KEY:'mock'})
  assert.deepEqual((await (await run()).json()).shots[0],shot)
  shot.tone='bad';assert.equal((await run()).status,400)
  shot.tone='neutral';shot.broll='a'.repeat(301);assert.equal((await run()).status,400)
 }finally{global.fetch=old}
})
test('inactive recurring prices do not open checkout',async()=>{
 const old=global.fetch,requests=[]
 try{
  global.fetch=async url=>{requests.push(url);return Response.json({id:'price_demo',active:false,type:'recurring',recurring:{interval:'month'}})}
  const response=await post('billing',{action:'subscribe'},{STRIPE_SECRET:'mock',STRIPE_PRICE:'price_demo'},'inactive-price')
  assert.equal(response.status,409)
  assert.deepEqual(requests,['https://api.stripe.com/v1/prices/price_demo'])
 }finally{global.fetch=old}
})
test('malformed render endpoints are rejected before dispatch',async()=>{
 const old=global.fetch
 let calls=0
 try{
  global.fetch=async()=>{calls++;throw Error()}
  const media=crypto.randomUUID(),id=createHash('sha256').update('owner').digest('hex')
  await PROJECTS.put(id+'/media/'+media,'video')
  for(const url of ['https://render.example/wrong','https://render.example/encode?x=1','https://user@render.example/encode'])
   assert.equal((await post('render',{media},{RENDER_URL:url,RENDER_SECRET:'test'})).status,400)
  assert.equal(calls,0)
 }finally{global.fetch=old}
})
test('live recurring prices require explicit activation before checkout',async()=>{
 const old=global.fetch
 let calls=0
 try{
  global.fetch=async()=>{calls++;return Response.json({livemode:true,id:'price_live',type:'recurring',active:true,recurring:{interval:'month'}})}
  const result=await post('billing',{action:'subscribe'},{STRIPE_SECRET:'mock',STRIPE_PRICE:'price_live'},'blocked-checkout')
  assert.equal(result.status,403);assert.equal(calls,1)
 }finally{global.fetch=old}
})
test('B-roll vision maps suggestions by index and rejects incomplete or malformed output',async()=>{
 const old=global.fetch
 let clips=[{index:1,tags:'roof छत'},{index:0,tags:'garden',unused:'ignored'}]
 const run=()=>post('vision',{tagCovers:true,prompt:'',pictures:Array(2).fill('data:image/jpeg;base64,YQ==')},{OPENAI_API_KEY:'mock'})
 try{
  global.fetch=async(url,opts)=>{
   const body=JSON.parse(opts.body)
   assert.equal(body.store,false)
   assert.match(body.instructions,/visible objects/)
   return Response.json({output:[{content:[{type:'output_text',text:JSON.stringify({clips})}]}]})
  }
  assert.deepEqual(await (await run()).json(),{tags:['garden','roof छत']})
  clips[0].index=0
  assert.equal((await run()).status,400)
  clips.pop()
  assert.equal((await run()).status,400)
  global.fetch=async()=>Response.json({output:[]})
  assert.equal((await run()).status,502)
 }finally{global.fetch=old}
})
test('video history scopes jobs to owner and excludes prompts and provider identifiers',async()=>{
 const saved=global.fetch
 let calls=0
 try{
  global.fetch=async()=>{calls++;return Response.json({request_id:'private_request'})}
  const binding='2:'+('a'.repeat(64)),input={op:'submit',model:'kling',prompt:'test shot',ratio:'16:9',sound:false,binding}
  const send=(body,user='videoOwner')=>post('higgsfield',body,{HF_CREDENTIALS:'mock'},user)
  assert.equal((await send({...input,binding:'bad'})).status,400)
  const submitted=await send(input)
  assert.equal(submitted.status,200)
  const {job}=await submitted.json()
  const page=await (await send({op:'list'})).json()
  assert.equal(page.jobs.length,1)
  const row=page.jobs[0]
  assert.deepEqual(row,{job,model:'kling',binding,created:row.created})
  assert.ok(row.created>0)
  assert.deepEqual((await (await send({op:'list'},'otherOwner')).json()).jobs,[])
  assert.equal(calls,1)
 }finally{global.fetch=saved}
})

test('Billing allows standard checkout links and rejects unexpected destinations',async()=>{
 const old=global.fetch,env={STRIPE_SECRET:'mock',STRIPE_PRICE:'price_expected'}
 try{
  for(const url of ['https://checkout.stripe.com/c/pay/test#token','https://example.org/checkout','http://checkout.stripe.com/test','https://user@checkout.stripe.com/test',null]){
   global.fetch=async path=>Response.json(path.endsWith('/prices/price_expected')?{id:'price_expected',active:true,type:'recurring',recurring:{interval:'month'}}:{url})
   const response=await post('billing',{action:'subscribe'},env,'redirect-test')
   assert.equal(response.status,url?.endsWith('#token')?200:502)
  }
 }finally{global.fetch=old}
})

test('One-frame vision outline validates coordinates and depth before preview',async()=>{
 const old=global.fetch,env={OPENAI_API_KEY:'mock'}
 const input={outline:true,pictures:['data:image/jpeg;base64,YQ=='],prompt:'car'}
 const points=[[0,0],[.5,0],[1,0],[1,.5],[1,1],[.5,1],[0,1],[0,.5]]
 try{
  global.fetch=async()=>Response.json({output:[{content:[{type:'output_text',text:JSON.stringify({points,depth:'near'})}]}]})
  assert.deepEqual(await (await post('vision',input,env)).json(),{points,depth:'near'})
  points[0][0]=-1
  assert.equal((await post('vision',input,env)).status,422)
  assert.equal((await post('vision',{...input,pictures:input.pictures.concat(input.pictures)},env)).status,400)
 }finally{global.fetch=old}
})

test('Service preflight reports incomplete dependencies without sending generation requests',async()=>{
 const old=global.fetch
 let calls=0
 try{
  global.fetch=async()=>{calls++;throw Error('Unexpected network request')}
  const r=await (await post('v1/preflight',{},{HF_CREDENTIALS:'private-key',PLAN_CREDITS:'6'})).json()
  assert.match(r.video,/live generation untested/)
  assert.doesNotMatch(JSON.stringify(r),/private-key/)
  assert.match(r.credits,/not verified/)
  assert.equal(calls,0)
 }finally{global.fetch=old}
})
