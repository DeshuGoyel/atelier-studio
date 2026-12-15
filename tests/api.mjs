import test from 'node:test'
import assert from 'node:assert/strict'
import app from '../worker/index.js'
const map=new Map(),env={PROJECTS:{put:async (k,b,m)=>map.set(k,{key:k,body:await new Response(b).arrayBuffer(),...m}),get:async k=>map.get(k),list:async({prefix})=>({objects:[...map.values()].filter(x=>x.key.startsWith(prefix))})}}
const host='https://studio.example',id=crypto.randomUUID()
function req(name,user='abc',body,method='PUT',origin=host){
 let headers={'x-studio':'1',origin}
 if(user)headers['oai-authenticated-user-id']=user
 if(body)headers['content-length']=String(body.length)
 return app.fetch(new Request(host+'/api/'+name,{method:body?method:'GET',headers,body}),env)
}
test('authentication required',async()=>assert.equal((await req('projects','')).status,401))
test('foreign origins cannot write',async()=>assert.equal((await req('projects/'+id,'abc','{}','PUT','https://other.example')).status,403))
test('tenant separation for projects and media',async()=>{
 for(let key of ['projects/','media/']){
 assert.equal((await req(key+id,'abc','hello')).status,200)
 assert.equal(await (await req(key+id)).text(),'hello')
 assert.equal((await req(key+id,'else')).status,404)
 }
 assert.equal((await (await req('projects','else')).json()).length,0)
 assert.equal((await (await req('projects')).json()).length,1)
})
test('providers disabled by default',async()=>{for(let path of ['direct','broll','render','billing'])assert.equal((await req(path,'abc','{}','POST')).status,503)})
test('unknown media key rejected',async()=>assert.equal((await req('media/invalid','abc','abc')).status,400))
test('no checkout for another account',async()=>{
 const old=global.fetch
 try{
 global.fetch=async()=>Response.json({client_reference_id:'someone-else',status:'complete',subscription:'x'})
 const r=await app.fetch(new Request(host+'/api/billing',{method:'POST',headers:{'x-studio':'1',origin:host,'oai-authenticated-user-id':'abc'},body:'{"session":"cs_test"}'}),{...env,STRIPE_SECRET:'mock',STRIPE_PRICE:'mock'})
 assert.equal(r.status,400)
 }finally{global.fetch=old}
})
test('invalid JSON and nonobject bodies rejected',async()=>{
 for(const body of ['null','[]','{'])assert.equal((await req('direct','abc',body,'POST')).status,400)
})
test('CSS served as style with script restrictions',async()=>{
 global.assets={'/production.css':'YQ=='}
 try{
 const r=await app.fetch(new Request(host+'/production.css'),env)
 assert.match(r.headers.get('content-type'),/^text\/css/)
 assert.match(r.headers.get('content-security-policy'),/script-src 'self';/)
 }finally{delete global.assets}
})
const postVideo=extra=>app.fetch(new Request(host+'/api/video',{method:'POST',headers:{origin:host,'x-studio':'1','oai-authenticated-user-id':'abc'},body:'{"prompt":"clouds"}'}),{...env,...extra})
test('protected features fail closed without membership',async()=>{
 assert.equal((await postVideo({REQUIRE_SUBSCRIPTION:'1',STRIPE_SECRET:'mock',STRIPE_PRICE:'mock'})).status,403)
})
test('video gateway rejects non-media and permits an MP4 response',async()=>{
 const old=global.fetch,config={VIDEO_URL:'https://video.example',VIDEO_SECRET:'mock'}
 try{
 assert.equal((await postVideo({})).status,503)
 global.fetch=async()=>new Response('html')
 assert.equal((await postVideo(config)).status,502)
 global.fetch=async()=>new Response('mock',{headers:{'content-type':'video/mp4','content-length':'4'}})
 assert.equal(await (await postVideo(config)).text(),'mock')
 }finally{global.fetch=old}
})
test('AI sequence sends only approved shot data',async()=>{
 const old=global.fetch
 let payload
 try{
 global.fetch=async(url,opts)=>{payload=JSON.parse(JSON.parse(opts.body).input);return Response.json({output:[{content:[{type:'output_text',text:'[{"seconds":2}]'}]}]})}
 const send=shots=>app.fetch(new Request(host+'/api/direct',{method:'POST',headers:{origin:host,'x-studio':'1','oai-authenticated-user-id':'abc'},body:JSON.stringify({prompt:'slow',shots})}),{OPENAI_API_KEY:'mock'})
 assert.equal((await send([])).status,400)
 assert.equal((await send([{type:'still',seconds:3,name:'private'}])).status,200)
 assert.deepEqual(payload.shots,[{type:'still',seconds:3}])
 }finally{global.fetch=old}
})
test('ChatGPT draft stays private, excludes filenames, validates edits and expires',async()=>{
 const db=new Map(),services={PROJECTS:{put:async(k,v)=>db.set(k,v),get:async k=>db.has(k)?new Response(db.get(k)):null}}
 async function send(path,body,user='owner'){
  const r=await app.fetch(new Request(host+path,{method:'POST',headers:{origin:host,'x-studio':'1','oai-authenticated-user-id':user},body:JSON.stringify(body)}),services)
  return r.json()
 }
 const {code}=await send('/api/plans',{shots:[{type:'video',seconds:4,name:'private.mp4'}]})
 const call=(name,steps,user)=>send('/mcp',{jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:{code,steps}}},user)
 assert.equal((await call('read_timeline',undefined,'other')).result.isError,true)
 assert.deepEqual(JSON.parse((await call('read_timeline')).result.content[0].text),{shots:[{type:'video',seconds:4}]})
 assert.equal((await call('propose_cut',[{script:'run'}])).result.isError,true)
 const steps=[{seconds:2,look:'Amber'}]
 assert.equal((await call('propose_cut',steps)).result.isError,false)
 assert.deepEqual((await send('/api/plans',{code})).steps,steps)
 const [key]=db.keys()
 db.set(key,JSON.stringify({expires:1}))
 assert.equal((await call('read_timeline')).result.isError,true)
})
test('model selection, credential isolation, invalid route and unsafe recipe rejection',async()=>{
 const config={ANTHROPIC_API_KEY:'secret1',ANTHROPIC_MODELS:'one,two',GEMINI_API_KEY:'secret2',GEMINI_MODELS:'three',OPENROUTER_API_KEY:'secret3',OPENROUTER_MODELS:'org/model:free',LLM_CHAT_URL:'https://example.org/chat/completions',LLM_MODELS:'custom',LLM_API_KEY:'secret4'}
 const headers={origin:host,'x-studio':'1','oai-authenticated-user-id':'abc'}
 const catalog=await (await app.fetch(new Request(host+'/api/me',{headers}),config)).json()
 assert.equal(catalog.planners.length,5)
 assert.ok(!JSON.stringify(catalog).includes('secret'))
 const post=planner=>app.fetch(new Request(host+'/api/direct',{method:'POST',headers,body:JSON.stringify({prompt:'fast',planner})}),config)
 const old=global.fetch
 let calls=[],answer='{"seconds":2}'
 try{
 global.fetch=async(url,o)=>{calls.push([new URL(url).host,o.headers.Authorization,JSON.parse(o.body).model]);return Response.json({choices:[{message:{content:answer}}]})}
 assert.equal((await post('unlisted')).status,400)
 for(const {id} of catalog.planners)assert.equal((await post(id)).status,200)
 assert.deepEqual(calls.map(x=>x[1]),[1,1,2,3,4].map(i=>'Bearer secret'+i))
 assert.deepEqual(calls[3],['openrouter.ai','Bearer secret3','org/model:free'])
 answer='{"command":"run"}'
 assert.equal((await post('anthropic:one')).status,502)
 assert.equal(calls.length,6)
 }finally{global.fetch=old}
})
test('personal keys follow a fixed provider and cannot override endpoint or persist',async()=>{
 const send=(payload,config={})=>app.fetch(new Request(host+'/api/direct',{method:'POST',headers:{origin:host,'x-studio':'1','oai-authenticated-user-id':'abc'},body:JSON.stringify({prompt:'fast',...payload})}),config)
 const old=global.fetch,seen=[]
 try{
 global.fetch=async(url,o)=>{seen.push([url,o.headers.Authorization,o.redirect]);assert.ok(!o.body.includes('test-only-token'));return Response.json({choices:[{message:{content:'{"seconds":2}'}}]})}
 const personal={provider:'gemini',token:'test-only-token',model:'test',url:'https://other.example'}
 assert.equal((await send({personal:{...personal,provider:'custom'}})).status,400)
 const r=await send({personal})
 assert.equal(r.status,200)
 assert.ok(!(await r.text()).includes(personal.token))
 assert.deepEqual(seen,[['https://generativelanguage.googleapis.com/v1beta/openai/chat/completions','Bearer test-only-token','error']])
 assert.equal((await send({})).status,503)
 const local={OLLAMA_MODELS:'sample'}
 assert.equal((await send({planner:'ollama:sample'},local)).status,503)
 assert.equal((await send({planner:'ollama:sample'},{...local,LOCAL_DEV:true})).status,200)
 assert.equal(seen[1][0],'http://127.0.0.1:11434/v1/chat/completions')
 }finally{global.fetch=old}
})
test('versioned recipe validation requires auth and rejects scripts',async()=>{
 const validate=(steps,user='abc')=>req('v1/recipes/validate',user,JSON.stringify({steps}),'POST')
 assert.equal((await validate([{Push:5}],'')).status,401)
 assert.equal((await validate([{command:'run'}])).status,400)
 assert.equal((await validate([{Zoom:112,look:'Amber'}])).status,200)
})
test('render status checks ownership and returns only approved states',async()=>{
 const old=globalThis.fetch,job=crypto.randomUUID()
 const config={...env,RENDER_URL:'https://encoder.example/encode',RENDER_SECRET:'test-only'}
 const key=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('owner'))).toString('hex')+'/jobs/'+job
 map.set(key,{key})
 const check=user=>app.fetch(new Request(host+'/api/render',{method:'POST',headers:{origin:host,'x-studio':'1','oai-authenticated-user-id':user,'content-type':'application/json'},body:JSON.stringify({job,statusOnly:true})}),config)
 let calls=0
 try{
  globalThis.fetch=async url=>{calls++;assert.equal(url,'https://encoder.example/jobs/'+job+'/status');return Response.json({status:'encoding',internal:'private'})}
  assert.equal((await check('visitor')).status,400)
  assert.equal(calls,0)
  assert.deepEqual(await (await check('owner')).json(),{status:'encoding'})
 }finally{globalThis.fetch=old;map.delete(key)}
})
