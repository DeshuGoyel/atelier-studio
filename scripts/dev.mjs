import {createServer} from 'node:http'
import app from '../dist/server/index.js'
const data=new Map(),env={LOCAL_DEV:true,OLLAMA_MODELS:process.env.OLLAMA_MODELS,PROJECTS:{async list({prefix}){return {objects:[...data.values()].filter(x=>x.key.startsWith(prefix))}},async put(key,body,meta){data.set(key,{key,body:await new Response(body).arrayBuffer(),...meta,uploaded:new Date()})},async get(k){return data.get(k)}}}
createServer(async(req,res)=>{
 if(!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host)&&process.env.OLLAMA_MODELS){res.writeHead(403);res.end();return}
 const origin='http://'+req.headers.host
 const headers=new Headers(req.headers);headers.set('oai-authenticated-user-id','local')
 const r=await app.fetch(new Request(origin+req.url,{method:req.method,headers,body:['GET','HEAD'].includes(req.method)?undefined:req,duplex:'half'}),env)
 res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))
}).listen(process.argv.includes('--port')?Number(process.argv[process.argv.indexOf('--port')+1]):4173,'127.0.0.1')
