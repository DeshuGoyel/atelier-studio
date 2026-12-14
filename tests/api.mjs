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
