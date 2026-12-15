function muxLocal(chunks,w,h,ms,hasSound){
 const bytes=(...v)=>Uint8Array.from(v)
 function join(...parts){
  const a=new Uint8Array(parts.reduce((s,x)=>s+x.length,0))
  let i=0
  for(const x of parts){a.set(x,i);i+=x.length}
  return a
 }
 const num=n=>n>255?join(num(Math.floor(n/256)),bytes(n)):bytes(n)
 const real=n=>{const b=new Uint8Array(8);new DataView(b.buffer).setFloat64(0,n);return b}
 function el(id,...parts){
  const a=join(...parts),n=a.length
  if(n>=268435455)throw Error('File too large for local muxer')
  return join(num(id),bytes(16+(n>>>24),n>>>16,n>>>8,n),a)
 }
 const val=(id,n)=>el(id,num(n)),txt=(id,x)=>el(id,new TextEncoder().encode(x))
 const head=el(0x1a45dfa3,val(0x4286,1),val(0x42f7,1),val(0x42f2,4),val(0x42f3,8),txt(0x4282,'webm'),val(0x4287,4),val(0x4285,2))
 const info=el(0x1549a966,val(0x2ad7b1,1000000),el(0x4489,real(ms)),txt(0x4d80,'ATELIER'),txt(0x5741,'ATELIER'))
 const tracks=[el(174,val(215,1),val(0x73c5,1),val(131,1),txt(134,'V_VP8'),val(0x23e383,41666667),el(224,val(176,w),val(186,h)))]
 if(hasSound)tracks.push(el(174,val(215,2),val(0x73c5,2),val(131,2),txt(134,'A_OPUS'),el(0x63a2,bytes(79,112,117,115,72,101,97,100,1,2,56,1,128,187,0,0,0,0,0)),val(0x56aa,6500000),val(0x56bb,80000000),el(225,el(181,real(48000)),val(159,2))))
 const parts=[info,el(0x1654ae6b,...tracks)]
 let baseTime=0,blocks=[]
 for(const x of chunks.sort((a,b)=>a.time-b.time||a.track-b.track)){
  if(x.track===1&&x.key&&blocks.length&&x.time>baseTime){
   parts.push(el(0x1f43b675,val(231,baseTime),...blocks));blocks=[];baseTime=x.time
  }
  const d=x.time-baseTime
  blocks.push(el(163,bytes(128+x.track,d>>8,d,x.key?128:0),x.data))
 }
 parts.push(el(0x1f43b675,val(231,baseTime),...blocks))
 return new Blob([head,bytes(24,83,128,103,1,255,255,255,255,255,255,255),...parts],{type:'video/webm'})
}
function exactLimit(project,frames){
 if(!Number.isSafeInteger(frames)||frames<1||frames>1440)return 'Use a timeline of 1–1440 frames.'
 if(project.compress||project.foley&&project.cueMode!=='cinema')return 'Use real-time export for compression or soft sound cues.'
 return ''
}
async function waitForOverlays(){
 await Promise.all(layers().filter(l=>!l.mute&&l.kind==='video'&&t>=l.start&&t<l.end).map(async l=>{
  let v=overlayPlayer(l)
  if(!v){
   v=players.get(l.id)
   await once(v,'loadeddata',()=>{})
   v=overlayPlayer(l)
  }
  if(v.seeking)await once(v,'seeked',()=>{})
 }))
}
async function exactLocal(factor=1,started=null){
 const reason=exactLimit(p,duration())
 if(reason)return notice(reason)
 const original=[cv.width,cv.height]

 const began=performance.now(),frames=duration(),w=cv.width*factor,h=cv.height*factor
 if(!window.VideoEncoder||!window.AudioEncoder)return notice('Use a recent desktop Chrome or Edge with WebCodecs.')
 if(w*h>2073600||w%2||h%2)return notice('Choose Draft or HD up to 1920 × 1080.')
 popup('<h3>Frame-by-frame export</h3><progress id=exactProgress></progress><p id=report></p>')
 const progress=$('exactProgress'),live=()=>progress.isConnected&&$('box').open
 progress.max=frames
 const chunks=[],prev=t
 let restored=false
 function restore(){if(restored)return;restored=true;[cv.width,cv.height]=original;seek(prev)}
 let error,ve,ae
 const output=track=>chunk=>{
  const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data)
  chunks.push({track,data,key:chunk.type==='key',time:Math.max(0,Math.round(chunk.timestamp/1000))})
 }
 try{
  cv.width=w;cv.height=h
  audio??=new AudioContext();bus??=audio.createMediaStreamDestination()
  const pcm=new Float32Array(frames*4000)
  let cursor=0,hasSound=false
  const decoder=new OfflineAudioContext(2,1,48000)
  let lastSource,decoded
  async function readSound(m){
   if(!m.file||m.file.size>100000000||m.el.duration>300)throw Error('Use real-time export for large sources.')
   if(lastSource!==m){
    decoded=await decoder.decodeAudioData(await m.file.arrayBuffer())
    lastSource=m
   }
   return decoded
  }
  for(const c of p.clips){
   const m=media[c.m]
   if(m.video&&c.Volume>0){
    report('Decoding audio · mute silent clips if no audio track exists')
    const buf=await readSound(m)
    if(!live())return
    for(let channel=0;channel<2;channel++){
     const a=buf.getChannelData(Math.min(channel,buf.numberOfChannels-1))
     for(let i=0;i<c.n*2000;i++)pcm[(cursor+i)*2+channel]=(a[c.offset*2000+i]||0)*c.Volume/100
    }
    hasSound=true
   }
   if(p.foley){
    const cue=cinemaCue(c,48000)
    for(let i=0;i<cue.length;i++){
     pcm[(cursor+i)*2]+=cue[i];pcm[(cursor+i)*2+1]+=cue[i]
    }
    hasSound=true
   }
   cursor+=c.n*2000
  }
  if(p.music>=0&&p.gain>0){
   const song=await readSound(media[p.music])
   if(!live())return
   for(let ch=0;ch<2;ch++){
    const a=song.getChannelData(Math.min(ch,song.numberOfChannels-1))
    for(let f=0;f<frames;f++){
     const gain=musicLevel(p,f)
     for(let i=f*2000;i<(f+1)*2000;i++)pcm[2*i+ch]+=a[i%a.length]*gain
    }
   }
   hasSound=true
  }
  if(hasSound){
   let peak=1
   for(const value of pcm)peak=Math.max(peak,Math.abs(value))
   if(peak>1)for(let i=0;i<pcm.length;i++)pcm[i]*=.98/peak
   ae=new AudioEncoder({output:output(2),error:e=>error=e})
   ae.configure({codec:'opus',sampleRate:48000,numberOfChannels:2,bitrate:128000})
   for(let i=0;i<pcm.length/2;i+=960){
    const a=new AudioData({format:'f32',sampleRate:48000,numberOfChannels:2,numberOfFrames:Math.min(960,pcm.length/2-i),timestamp:Math.round(i*1e6/48000),data:pcm.subarray(i*2,i*2+1920)})
    ae.encode(a);a.close()
   }
   await ae.flush()
  }
  ve=new VideoEncoder({output:output(1),error:e=>error=e})
  ve.configure({codec:'vp8',width:w,height:h,bitrate:Math.round(4500000*factor*factor),framerate:24,latencyMode:'quality'})
  for(let f=0;f<frames;f++){
   if(!live())return
   if(error)throw error
   t=f;index=locate(f)
   const c=selected(),m=media[c.m]
   if(m.video){
    const pos=(c.offset+f-begin(index)+.25)/24
    const repaint=m.el.onseeked
    m.el.onseeked=null
    try{await once(m.el,'seeked',()=>m.el.currentTime=pos)}
    finally{m.el.onseeked=repaint}
   }
   if(!live())return
   await waitForOverlays()
   if(!live())return
   paint()
   const frame=new VideoFrame(cv,{timestamp:Math.round(f*1e6/24),duration:41667})
   ve.encode(frame,{keyFrame:f%48===0});frame.close()
   if(ve.encodeQueueSize>8)await ve.flush()
   progress.value=f+1
   if(f%6===0)report('Encoding frame '+(f+1)+' / '+frames)
  }
  await ve.flush()
  if(!live())return
  if(chunks.filter(c=>c.track===1).length!==frames||hasSound&&!chunks.some(c=>c.track===2))throw Error('Incomplete encoder output')
  const blob=muxLocal(chunks,w,h,frames*1000/24,hasSound)
  const timelineWarnings=auditFilm(p,media)
  const metrics=recordingMetrics(latestDirectorRun,p.clips,(performance.now()-began)/1000,blob.size,w,h,timelineWarnings.length,true)
  Object.assign(metrics,{timelineWarnings,audioExpected:hasSound,encodedFrames:frames,mode:'WebCodecs'})
  if(started!==null){
   metrics.automaticSeconds=(performance.now()-started)/1000
   metrics.withinMinute=metrics.automaticSeconds<=60
   metrics.verifiedWithinMinute=null
  }
  restore()
  $('box').close()
  popup('<h3>Frame-by-frame export ready</h3><p>'+frames+' frames · '+w+' × '+h+'</p><video controls style="width:100%"></video><button id=download class=accent>Download WebM</button> <button id=gpu>Cloud MP4</button><small id=gpuResult></small>')
  const video=$('box').querySelector('video')
  video.src=URL.createObjectURL(blob)
  $('download').onclick=()=>download(blob,'ATELIER-Exact.webm')
  $('gpu').onclick=()=>gpuExport(blob)
  if(started!==null){
   const note=document.createElement('p')
   note.textContent='Automatic cut and render · '+metrics.automaticSeconds.toFixed(2)+'s · excludes import and playback checks. Review before sharing.'
   $('box').append(note)
  }
  showMetrics(metrics,blob,video)
 }catch(e){if(live())report(e.message+' · Try standard export.')}
 finally{for(const x of [ve,ae])if(x&&x.state!=='closed')x.close();restore()}
}
