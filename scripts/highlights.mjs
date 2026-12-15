import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import vm from 'node:vm'
import {resolve,dirname,basename} from 'node:path'
const [input,out,seconds='15']=process.argv.slice(2)
if(!input||!out)throw Error('node scripts/highlights.mjs source.mp4 new-output.mp4 [seconds]')
const started=performance.now(),ctx={clamp:(v,a,b)=>Math.max(a,Math.min(b,v))}
vm.runInNewContext(readFileSync(new URL('../web/analysis.js',import.meta.url),'utf8'),ctx)
function option(name){
 const i=process.argv.indexOf(name)
 if(i<0)return ''
 if(!process.argv[i+1]||process.argv[i+1].startsWith('--'))throw Error('Missing option '+name)
 return process.argv[i+1]
}
const reference=option('--reference'),brief=option('--brief'),blend=process.argv.includes('--blend')
const settings=ctx.interpret(brief)
if(blend&&dirname(resolve(out))!==dirname(resolve(input)))throw Error('Keep the output beside the source for portable Blender projects.')
vm.runInNewContext(readFileSync(new URL('../web/director.js',import.meta.url),'utf8'),ctx)
const probe=f=>JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',resolve(f)])).streams
const streams=probe(input),duration=Number(streams.find(s=>s.codec_type==='video').duration),audio=streams.some(s=>s.codec_type==='audio')
const fps=Math.min(3,240/duration)
const raw=execFileSync('ffmpeg',['-v','error','-i',resolve(input),'-vf','fps='+fps+',scale=48:27','-pix_fmt','gray','-f','rawvideo','-'],{maxBuffer:2000000})
const samples=[]
for(let k=0;k<raw.length;k+=1296){
 const a=raw.subarray(k,k+1296),mean=a.reduce((t,x)=>t+x,0)/a.length
 samples.push({time:(samples.length+.5)/fps,score:Math.sqrt(a.reduce((t,x)=>t+(x-mean)**2,0)/a.length)+a.reduce((t,x,i)=>t+(i%48?Math.abs(x-a[i-1]):0),0)/a.length-.55*Math.abs(mean-120)})
}
let match
if(reference){
 const refLength=Math.min(30,Number(probe(reference).find(s=>s.codec_type==='video').duration))
 if(!Number.isFinite(refLength)||refLength<.5)throw Error('Reference must be at least half a second.')
 const hz=Math.min(8,96/refLength)
 const pixels=execFileSync('ffmpeg',['-v','error','-t',String(refLength),'-i',resolve(reference),'-vf','fps='+hz+',scale=48:27','-pix_fmt','rgb24','-f','rawvideo','-'],{maxBuffer:1000000})
 const frames=[]
 for(let k=0;k<pixels.length;k+=3888){
  const lum=[]
  let light=0,sat=0,warm=0
  for(let i=k;i<k+3888;i+=3){
   const r=pixels[i],g=pixels[i+1],b=pixels[i+2],l=.21*r+.72*g+.07*b
   lum.push(l);light+=l;warm+=r-b;sat+=Math.max(r,g,b)-Math.min(r,g,b)
  }
  light/=1296
  frames.push({time:(frames.length+.5)/hz,lum,light,sat:sat/1296,warm:warm/1296,contrast:Math.sqrt(lum.reduce((s,x)=>s+(x-light)**2,0)/1296)})
 }
 if(!frames.length)throw Error('No reference frames.')
 match=ctx.profile(frames)
}
const pace=Math.max(12,Math.round((match?.style.seconds||settings.seconds||2)*24))
let rows=ctx.selectHighlights(samples,Math.floor(duration*24),Number(seconds)*24,pace)
let edges
if(process.argv.includes('--quiet')){
 if(!audio||duration>600)throw Error('Quiet mode needs audio and a source up to ten minutes.')
 const bytes=execFileSync('ffmpeg',['-v','error','-i',resolve(input),'-ac','1','-ar','16000','-f','f32le','-'],{maxBuffer:40000000})
 const pcm=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4)
 const edgeStats=list=>{
  const cuts=list.flatMap(r=>[r.offset,r.offset+r.n]).filter(f=>f>0&&f<Math.floor(duration*24))
  return {boundaries:cuts.length,meanDbfs:cuts.length?cuts.reduce((s,f)=>s+ctx.boundaryLevel(pcm,f),0)/cuts.length:null}
 }
 const before=edgeStats(rows)
 rows=ctx.protectDialogue(rows,Math.floor(duration*24),pcm)
 edges={before,after:edgeStats(rows)}
}
const filters=[],labels=[]
for(const [i,r] of rows.entries()){
 const trim='trim=start='+r.offset/24+':duration='+r.n/24
 const grade=match?.steps.length?match.steps[i%match.steps.length]:match?.style||{}
 const filtersV=[]
 if(match||settings.Exposure){
  const brightness=((settings.Exposure??grade.Exposure??100)-100)/600
  filtersV.push('eq=brightness='+brightness+':saturation='+(1+((grade.Saturation??100)-100)/400)+':contrast='+(1+((grade.Contrast??100)-100)/400))
 }
 if(settings.look==='Noir')filtersV.push('hue=s=0')
 else if(settings.look||grade.Warmth){
  const amount=settings.look==='Frost'?-.05:settings.look==='Amber'?.05:grade.Warmth/2000
  filtersV.push('colorbalance=rm='+amount+':bm='+(-amount))
 }
 filters.push('[0:v]'+trim+',setpts=PTS-STARTPTS'+filtersV.map(x=>','+x).join('')+'[v'+i+']')
 if(audio)filters.push('[0:a]a'+trim+',asetpts=PTS-STARTPTS,afade=t=in:d=0.015,afade=t=out:st='+(r.n/24-.015)+':d=0.015'+'[a'+i+']')
 labels.push('[v'+i+']'+(audio?'[a'+i+']':''))
}
filters.push(labels.join('')+'concat=n='+rows.length+':v=1:a='+Number(audio)+'[v]'+(audio?'[a]':''))
const uhd=process.argv.includes('--4k')
const stream=streams.find(s=>s.codec_type==='video')
const rotation=stream.side_data_list?.find(x=>x.rotation)?.rotation||0
const portrait=(stream.width<stream.height)!==(Math.abs(rotation)%180===90)
const [width,height]=portrait?[2160,3840]:[3840,2160]
if(uhd)filters.push('[v]scale='+width+':'+height+':force_original_aspect_ratio=decrease:force_divisible_by=2:flags=lanczos,pad='+width+':'+height+':(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p[uhd]')
execFileSync('ffmpeg',['-n','-v','error','-i',resolve(input),'-filter_complex_threads','3','-filter_complex',filters.join(';'),'-map',uhd?'[uhd]':'[v]',...audio?['-map','[a]']:[],'-r','24','-c:v','libx264','-preset','veryfast','-crf','18','-threads','6','-c:a','aac','-b:a','192k','-movflags','+faststart',resolve(out)])
const result=probe(out)
const encoded=result.find(s=>s.codec_type==='video')
if(uhd&&(encoded.width!==width||encoded.height!==height||Number(encoded.nb_frames)!==Number(seconds)*24))throw Error('UHD dimensions or frame count mismatch')
const track=rows.map(({start,offset,n})=>({src:basename(input),stream:0,start,offset,dur:n}))
const edits={version:'3',timebase:'24/1',resolution:[stream.width,stream.height],v:[track],a:[audio?track:[]]}
writeFileSync(out+'.cuts.json',JSON.stringify(edits,null,2),{flag:'wx'})
if(blend){
 const importer=new URL('../web/atelier_blender.py',import.meta.url)
 execFileSync('blender',['-b','--factory-startup','-t','2','--python-exit-code','1','--python',decodeURIComponent(importer.pathname),'--',resolve(out+'.cuts.json'),resolve(out+'.blend')],{stdio:'inherit'})
}
const elapsed=(performance.now()-started)/1000
if(Math.abs(Number(result.find(s=>s.codec_type==='video').duration)-Number(seconds))>.09||audio&&!result.some(s=>s.codec_type==='audio'))throw Error('Output verification failed')
const report={outputResolution:[encoded.width,encoded.height],sourceResolution:[stream.width,stream.height],brief,reference:reference?basename(reference):undefined,match,pace,blend,duration,seconds:Number(seconds),elapsed,shots:rows.length,audio,edges,rows}
writeFileSync(out+'.json',JSON.stringify(report,null,2),{flag:'wx'})
console.log(report)
