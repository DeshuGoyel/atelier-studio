import {execFileSync,spawnSync} from 'node:child_process'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {basename,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import vm from 'node:vm'
import {createHash} from 'node:crypto'
import {createReadStream} from 'node:fs'

const [file,seconds,...flags]=process.argv.slice(2)
const args=flags.filter(x=>!x.startsWith('--srt=')&&!x.startsWith('--brief='))
const srt=flags.find(x=>x.startsWith('--srt='))?.slice(6)
const brief=flags.find(x=>x.startsWith('--brief='))?.slice(8)||''
if(flags.length-args.length!==Number(!!srt)+Number(!!brief)||brief.length>500)throw Error('Use each option once with a nonempty value, brief up to 500 characters.')
const inputs=args.filter(x=>!x.startsWith('--')).map(x=>resolve(x))
const director=args.includes('--director')
const benchmark=args.includes('--benchmark')
if((brief&&!srt)||(srt&&(!director||inputs.length!==1)))throw Error('Use --srt=source.srt with --director and one video for transcript editing.')
const target=Number(seconds)*24
const blend=args.includes('--blend'),mix=!args.includes('--group'),mute=args.includes('--mute')
if(!file?.endsWith('.mp4')||inputs.length<(director?1:2)||inputs.length>24||!Number.isInteger(target)||target<24||target>2880||args.some(x=>x.startsWith('--')&&!['--benchmark','--director','--blend','--group','--mute','--slow','--landscape','--uhd','--cutaways'].includes(x)))throw Error('node scripts/montage.mjs out.mp4 seconds clip1.mp4 [clip2.mp4] [--director] [--benchmark] [--group] [--slow] [--landscape] [--uhd] [--cutaways] [--mute] [--blend]')
const output=resolve(file),manifest=output+'.cuts.json'
for(const f of [output,manifest,output+'.report.json',...srt?[output+'.srt']:[],...blend?[output+'.blend']:[]])if(existsSync(f))throw Error('Choose a new output filename')
if(new Set(inputs.map(x=>basename(x).toLowerCase())).size!==inputs.length)throw Error('Use unique source names')
if(blend&&inputs.some(f=>resolve(manifest,'..',basename(f))!==f))throw Error('Keep footage beside the output for Blender.')
const started=performance.now(),ctx={}
vm.runInNewContext(readFileSync(new URL('../web/montage.js',import.meta.url),'utf8'),ctx)
const run=(bin,args)=>execFileSync(bin,['-v','error',...args],{timeout:240000,maxBuffer:8000000})
const probe=f=>JSON.parse(run('ffprobe',['-show_streams','-of','json',f])).streams
const sources=inputs.map((input,m)=>{
 const streams=probe(input),video=streams.find(s=>s.codec_type==='video')
 const duration=Number(video?.duration??run('ffprobe',['-show_entries','format=duration','-of','csv=p=0',input]).toString().trim()),frames=Math.floor(duration*24+1e-5)
 if(!Number.isFinite(duration)||duration<=0)throw Error('Cannot read the video duration of '+basename(input))
 if(blend&&video.avg_frame_rate!=='24/1')throw Error('Blender mode requires 24 fps media')
 return {m,frames,duration,audio:streams.some(s=>s.codec_type==='audio')}
})
const fingerprints=[]
if(benchmark){
 if(!director||target!==1440||mute||!sources.some(s=>s.audio))throw Error('Benchmark requires --director, 60 seconds and source audio.')
 if(sources.reduce((n,s)=>n+s.frames,0)<2160)throw Error('Benchmark needs at least 90 seconds of main footage.')
 for(const input of inputs){
  const hash=createHash('sha256')
  for await(const chunk of createReadStream(input))hash.update(chunk)
  const id=hash.digest('hex')
  if(fingerprints.includes(id))throw Error('Duplicate benchmark footage detected.')
  fingerprints.push(id)
 }
}
if(inputs.length>1)ctx.reelBudgets(sources.map(x=>x.frames),target)
if(director)vm.runInNewContext(readFileSync(new URL('../web/director.js',import.meta.url),'utf8'),ctx)
const cues=srt?ctx.parseSourceSrt(readFileSync(srt,'utf8')):[]
if(srt&&!cues.some(c=>c.start<sources[0].duration))throw Error('No subtitles within the source.')
for(const src of sources){
 const count=Math.min(90,Math.max(3,Math.ceil(src.duration*3)))
 const raw=run('ffmpeg',['-i',inputs[src.m],'-vf','fps='+count+'/'+src.duration+',scale=48:27','-pix_fmt','gray','-f','rawvideo','-'])
 src.samples=[]
 for(let k=0;k+1296<=raw.length;k+=1296){
  const lum=raw.subarray(k,k+1296),mean=lum.reduce((a,b)=>a+b,0)/1296
  const contrast=Math.sqrt(lum.reduce((a,b)=>a+(b-mean)**2,0)/1296)
  const edges=lum.reduce((a,b,i)=>a+(i%48?Math.abs(b-lum[i-1]):0),0)/1296
  src.samples.push({lum,light:mean,time:(src.samples.length+.5)*src.duration/count,score:contrast+edges-.55*Math.abs(mean-120)})
 }
}
const pace=args.includes('--slow')?96:48
const variants=director?ctx.cutOptions(sources,target,pace,mix,cues,brief,true):[]
let audioSources=0
if(director&&!mute&&!srt){
 for(const src of sources){
  if(!src.audio||src.duration>600)continue
  const pcm=execFileSync('ffmpeg',['-v','error','-i',inputs[src.m],'-map','0:a:0','-ac','1','-ar','16000','-t','600','-f','f32le','-'],{timeout:90000,maxBuffer:40000000})
  const samples=new Float32Array(pcm.buffer,pcm.byteOffset,pcm.length/4)
  for(const option of variants)ctx.quietInPoints(option.rows,src,samples)
  audioSources++
 }
}
if(director)ctx.rankCuts(variants,sources,pace,cues,brief)
const rows=director?variants[0].rows:ctx.reelPlan(sources,target,pace,mix)
const dialogue=srt?ctx.dialogueReview(rows,cues,sources[0].frames,true):null
const cutaways=args.includes('--cutaways')?ctx.spareCutaways(rows,sources,[],cues):[]
const captions=srt?ctx.mapCaptions(cues,rows,0):[]
const stamp=f=>new Date(Math.round(f*1000/24)).toISOString().slice(11,23).replace('.',',')
const uhd=args.includes('--uhd')
const [w,h]=(args.includes('--landscape')?[1280,720]:[720,1280]).map(n=>uhd?n*3:n)
const filters=[],labels=[],video=[],sound=[]
const audio=!mute&&sources.some(s=>s.audio)
for(const [i,{m,start,offset,n}] of rows.entries()){
 const row={src:basename(inputs[m]),start,offset,dur:n,stream:0}
 const cover=cutaways.find(x=>x.shot===i)
 const parts=cover?[{...row,dur:cover.start-start},{...row,start:cover.start,offset:cover.offset,dur:cover.n},{...row,start:cover.start+cover.n,offset:offset+cover.start+cover.n-start,dur:start+n-cover.start-cover.n}]:[row]
 const span=n/24
 for(const [j,part] of parts.entries()){
  video.push(part)
  filters.push('['+m+':v:0]fps=24,trim=start_frame='+part.offset+':end_frame='+(part.offset+part.dur)+',setpts=PTS-STARTPTS,scale='+w+':'+h+':force_original_aspect_ratio=decrease:force_divisible_by=2,pad='+w+':'+h+':(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p[part'+i+'_'+j+']')
 }
 filters.push(parts.map((_,j)=>'[part'+i+'_'+j+']').join('')+'concat=n='+parts.length+':v=1:a=0[v'+i+']')
 if(audio){
  let a='anullsrc=r=48000:cl=stereo'
  if(sources[m].audio){
   sound.push(row)
   a='['+m+':a:0]aresample=48000,aformat=channel_layouts=stereo,atrim=start_sample='+offset*2000+',asetpts=PTS-STARTPTS,apad'
  }
  filters.push(a+',atrim=end_sample='+n*2000+',afade=t=in:d=0.012,afade=t=out:st='+(span-.012)+':d=0.012[a'+i+']')
 }
 labels.push('[v'+i+']'+(audio?'[a'+i+']':''))
}
filters.push(labels.join('')+'concat=n='+rows.length+':v=1:a='+Number(audio)+'[v]'+(audio?'[a]':''))
if(director&&audio)filters.push('[a]loudnorm=I=-16:TP=-2:LRA=11,aresample=48000[master]')
run('ffmpeg',['-n',...inputs.flatMap(f=>['-i',f]),'-filter_complex_threads','3','-filter_complex',filters.join(';'),'-map','[v]',...audio?['-map',director?'[master]':'[a]','-c:a','aac','-b:a','192k']:[],'-r','24','-fps_mode','cfr','-c:v','libx264','-preset','veryfast','-crf','18','-threads','5','-movflags','+faststart',output])
const result=probe(output),v=result.find(s=>s.codec_type==='video'),a=result.find(s=>s.codec_type==='audio')
if(v.width!==w||v.height!==h||Number(v.nb_frames)!==target||v.avg_frame_rate!=='24/1'||Math.abs(Number(v.duration)-target/24)>.001||audio&&(!a||Math.abs(Number(a.duration)-target/24)>.05))throw Error('Output verification failed')
writeFileSync(manifest,JSON.stringify({version:'3',timebase:'24/1',resolution:[w,h],v:[video],a:[sound]},null,2),{flag:'wx'})
if(blend)execFileSync('blender',['-b','--factory-startup','-t','2','--python-exit-code','1','--python',fileURLToPath(new URL('../web/atelier_blender.py',import.meta.url)),'--',manifest,output+'.blend'])
const quality={}
if(director){
 const check=spawnSync('ffmpeg',['-hide_banner','-nostats','-i',output,'-vf','blackdetect=d=0.4:pix_th=0.06,freezedetect=n=-55dB:d=1.5',...audio?['-af','ebur128=peak=true:framelog=verbose']:[],'-f','null','-'],{stdio:['ignore','ignore','pipe'],timeout:240000,encoding:'utf8'})
 if(check.status!==0)throw Error('Quality scan failed')
 quality.blackIntervals=(check.stderr.match(/black_start:/g)||[]).length
 quality.freezeIntervals=(check.stderr.match(/freeze_start:/g)||[]).length
 if(audio){
  quality.lufs=check.stderr.match(/I:\s+(-?[\d.]+) LUFS/)?.[1]??null
  quality.peakDb=check.stderr.match(/Peak:\s+(-?[\d.]+) dBFS/)?.[1]??null
 }
}

if(captions.length)writeFileSync(output+'.srt',captions.map((c,i)=>[i+1,stamp(c.start)+' --> '+stamp(c.end),c.text].join('\n')).join('\n\n')+'\n',{flag:'wx'})
const elapsed=(performance.now()-started)/1000
const report={cutaways,width:w,height:h,inputSeconds:sources.reduce((n,s)=>n+s.duration,0),captionCount:captions.length,sourceCues:cues.length,elapsed,minuteTimingMet:director&&target===1440&&elapsed<=60,audioSources,quality,variants:variants.map(({name,score,initialScore,passes,audit})=>({name,score,initialScore,passes,audit})),seconds:target/24,frames:target,sourceCount:inputs.length,shots:rows.length,mix,blend,audio}
if(dialogue)report.dialogue=dialogue
if(benchmark){
 const reasons=[]
 if(elapsed>60)reasons.push('Processing exceeded 60s')
 if(quality.blackIntervals||quality.freezeIntervals)reasons.push('Black or frozen intervals detected')
 if(quality.lufs==null||!Number.isFinite(Number(quality.lufs))||Number(quality.lufs)<-60||quality.peakDb==null||!Number.isFinite(Number(quality.peakDb))||Number(quality.peakDb)>=0)reasons.push('Audio missing, too quiet or clipping')
 if(dialogue?.issues.length)reasons.push('Unresolved cue boundaries')
 report.minuteBenchmark={technicalPass:!reasons.length,reasons,sourceSHA256:fingerprints,sourceProvenance:'Unverified',editorialQuality:'Requires human review',scope:'Local MP4 including input hashes, planning, encoding and quality scan. Excludes import and manual review.'}
}
writeFileSync(output+'.report.json',JSON.stringify(report,null,2),{flag:'wx'})
console.log(report)
