import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import vm from 'node:vm'
import {resolve} from 'node:path'
const [input,out,seconds='15']=process.argv.slice(2)
if(!input||!out)throw Error('node scripts/highlights.mjs source.mp4 new-output.mp4 [seconds]')
const started=performance.now(),ctx={}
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
let rows=ctx.selectHighlights(samples,Math.floor(duration*24),Number(seconds)*24,48)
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
 filters.push('[0:v]'+trim+',setpts=PTS-STARTPTS[v'+i+']')
 if(audio)filters.push('[0:a]a'+trim+',asetpts=PTS-STARTPTS,afade=t=in:d=0.015,afade=t=out:st='+(r.n/24-.015)+':d=0.015'+'[a'+i+']')
 labels.push('[v'+i+']'+(audio?'[a'+i+']':''))
}
filters.push(labels.join('')+'concat=n='+rows.length+':v=1:a='+Number(audio)+'[v]'+(audio?'[a]':''))
execFileSync('ffmpeg',['-n','-v','error','-i',resolve(input),'-filter_complex',filters.join(';'),'-map','[v]',...audio?['-map','[a]']:[],'-r','24','-c:v','libx264','-preset','veryfast','-crf','18','-c:a','aac',resolve(out)])
const elapsed=(performance.now()-started)/1000,result=probe(out)
if(Math.abs(Number(result.find(s=>s.codec_type==='video').duration)-Number(seconds))>.09||audio&&!result.some(s=>s.codec_type==='audio'))throw Error('Output verification failed')
const report={duration,seconds:Number(seconds),elapsed,shots:rows.length,audio,edges,rows}
writeFileSync(out+'.json',JSON.stringify(report,null,2),{flag:'wx'})
console.log(report)
