import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const [source,output]=process.argv.slice(2)
if(!output)throw Error('node scripts/benchmark.mjs source.mp4 new-output.mp4')
const engine={}
vm.createContext(engine)
vm.runInContext(readFileSync(new URL('../web/suite.js',import.meta.url),'utf8'),engine)
const run=(bin,args)=>execFileSync(bin,['-v','error',...args],{maxBuffer:128*1024*1024})
const probe=file=>JSON.parse(run('ffprobe',['-show_entries','stream=codec_type,duration,width,height,nb_frames','-of','json',file])).streams
const start=performance.now(),input=probe(source),length=Math.min(60,Number(input.find(s=>s.codec_type==='video').duration))
const raw=run('ffmpeg',['-t',String(length),'-i',source,'-vf','fps=6,scale=48:27,format=gray','-f','rawvideo','-'])
const frames=Array.from({length:Math.floor(raw.length/1296)},(_,i)=>({time:(i+.5)/6,lum:raw.subarray(i*1296,(i+1)*1296)}))
const total=Math.floor(length*24),cuts=engine.shotRanges(frames,total)
const audio=run('ffmpeg',['-t',String(length),'-i',source,'-ac','1','-ar','16000','-f','f32le','-'])
const ranges=engine.speechRanges([new Float32Array(audio.buffer,audio.byteOffset,audio.length/4)],16000,total,.025)
if(!ranges.length)throw Error('No audio above threshold')
const spans=ranges.map(x=>'between(n,'+x.offset+','+(x.offset+x.n-1)+')').join('+')
const target=ranges.reduce((n,x)=>n+x.n,0)
const analysis=performance.now()
run('ffmpeg',['-n','-t',String(length),'-i',source,'-vf',"fps=24,settb=1/24,select='"+spans+"',setpts=N,eq=contrast=1.035:saturation=1.045,format=yuv420p",'-af',"aresample=48000,apad=pad_dur=1,asetnsamples=n=2000:p=1,aselect='"+spans+"',asettb=1/48000,asetpts=N,volume=0.95,atrim=end_sample="+target*2000+"",'-c:v','libx264','-preset','veryfast','-crf','18','-c:a','aac','-b:a','192k','-movflags','+faststart','-t',String(target/24),output])
const finish=performance.now()
const streams=probe(output)
run('ffmpeg',['-xerror','-i',output,'-f','null','-'])
const drift=Math.abs(streams[0].duration-streams[1].duration)
console.log(JSON.stringify({length,target,shots:cuts.length,kept:ranges.length,analysisMs:Math.round(analysis-start),processingMs:Math.round(finish-start),verifiedMs:Math.round(performance.now()-start),streams,drift}))
if(drift>.045||Number(streams[0].nb_frames)!==target||streams.length!==2)process.exitCode=1
