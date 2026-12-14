import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import test from 'node:test'
const obj={},env={document:{createElement(){return {}}},crypto,init(){},window:{addEventListener(){}},location:{search:''},$:id=>obj[id]??={},media:[{name:'a.mp4',video:true,el:{duration:12}}],clip:m=>({m}),p:{clips:[{m:0,n:36,offset:12},{m:0,n:24,offset:48}]},begin:i=>i*36,cv:{width:1280,height:720}}
vm.createContext(env)
for(let name of ['motion','production'])vm.runInContext(readFileSync('web/'+name+'.js','utf8'),env)
test('recipe validation and unsupported field',()=>{assert.throws(()=>env.validate('{"bad":"a"}'));assert.equal(env.validate('{"Push":1}').Push,1)})
test('local command parsing',()=>assert.equal(env.interpret('warm film 2 sec').seconds,2))
test('Bezier midpoint',()=>assert.ok(Math.abs(env.curve(.5,[.2,0,.8,1])-.5)<.001))
test('reference cut at second 2',()=>assert.equal(env.profile([{lum:[0],time:0},{lum:[180],time:2}]).style.seconds,2))
test('auto-editor import export roundtrip and gap rejection',()=>{let r=env.autoEditorTimeline();assert.equal(env.importCuts(r)[1].offset,48);r.v[0][1].start=38;assert.throws(()=>env.importCuts(r))})
test('all file paths accounted for',()=>assert.equal(JSON.parse(readFileSync('web/catalog.json')).reduce((a,x)=>a+x.copies,0),821))
test('one minute conserves 1440 frames with mixed assets',()=>{env.media.push({name:'still'});const cuts=env.fitMinute([{m:0,offset:24},{m:1},{m:1}]);assert.equal(cuts[0].n,264);assert.equal(cuts.reduce((s,x)=>s+x.n,0),1440)})
test('reject missing footage rather than padding',()=>assert.throws(()=>env.fitMinute([{m:0,offset:0}])))
test('soundtrack transients align edits across loops without timeline drift',()=>{
 const data=new Float32Array(1000)
 data.fill(.6,100,140)
 const peaks=env.accents(data,1000)
 assert.equal(peaks.length,1)
 const clips=[24,24,24].map(n=>({m:0,n,offset:0}))
 assert.equal(env.alignCuts(clips,peaks,1),2)
 assert.deepEqual(clips.map(c=>c.n),[26,24,22])
})
test('music sync respects source trim and silence',()=>{
 const clips=[{m:0,n:24,offset:264},{m:0,n:24,offset:0}]
 assert.equal(env.alignCuts(clips,[.1],1),0)
 assert.equal(env.accents(new Float32Array(500),1000).length,0)
})
