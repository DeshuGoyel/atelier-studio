"""Create social MP4s with measured two-pass audio normalization and output QC."""
import argparse,json,subprocess,time,math
from pathlib import Path
def run(*args):
    return subprocess.run(args,text=True,capture_output=True,check=True,timeout=600)
def probe(path):
    return json.loads(run('ffprobe','-v','error','-of','json','-show_streams',str(path)).stdout)['streams']
def audio_stats(path):
    log=run('ffmpeg','-nostdin','-i',str(path),'-vn','-af','loudnorm=I=-16:LRA=11:TP=-1.5:print_format=json','-f','null','-').stderr
    return json.loads(log[log.rindex('{'):log.rindex('}')+1])
def video(streams):
    return next(x for x in streams if x['codec_type']=='video')
def master(src,out):
    started=time.monotonic()
    streams=probe(src)
    duration=float(video(streams)['duration'])
    has_audio=any(x['codec_type']=='audio' for x in streams)
    measured=audio_stats(src) if has_audio else None
    af=[]
    if measured and all(math.isfinite(float(v)) for k,v in measured.items() if k.startswith('input_') or k=='target_offset'):
        params=':'.join('measured_'+('I' if k=='i' else k)+'='+measured['input_'+k] for k in ('i','lra','tp','thresh'))
        af=['-af','loudnorm=I=-16:LRA=11:TP=-1.5:'+params+':offset='+measured['target_offset']+':linear=true,aresample=48000']
    out.mkdir(parents=True,exist_ok=False)
    report={'input':src.name,'loudness_before':measured,'normalized':bool(af),'formats':[]}
    for name,w,h in [('reel',1080,1920),('feed',1080,1080),('wide',1920,1080)]:
        dest=out/(name+'.mp4')
        vf=f'[0:v:0]fps=24,split=2[bg][fg];[bg]scale=240:240:force_original_aspect_ratio=increase,crop=240:240,boxblur=14,eq=brightness=-0.16,scale={w}:{h},setsar=1[back];[fg]scale={w}:{h}:force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1[front];[back][front]overlay=(W-w)/2:(H-h)/2:shortest=1,format=yuv420p[v]'
        run('ffmpeg','-nostdin','-n','-v','error','-i',str(src),'-filter_complex_threads','3','-filter_complex',vf,'-map','[v]','-map','0:a:0?',*af,'-c:a','aac','-b:a','192k','-c:v','libx264','-threads','5','-crf','18','-preset','veryfast','-movflags','+faststart',str(dest))
        stats=probe(dest)
        v=video(stats)
        a=next((x for x in stats if x['codec_type']=='audio'),None)
        if (v['width'],v['height'])!=(w,h) or abs(float(v['duration'])-duration)>.06 or has_audio and (not a or abs(float(a['duration'])-duration)>.1):
            raise ValueError('Duration or dimensions mismatch in '+name)
        info=audio_stats(dest) if has_audio else {}
        report['formats'].append(dict(name=name,width=w,height=h,frames=int(v['nb_frames']),seconds=float(v['duration']),lufs=info.get('input_i'),true_peak=info.get('input_tp')))
    report['elapsed']=round(time.monotonic()-started,2)
    (out/'quality.json').write_text(json.dumps(report,indent=2))
    print(json.dumps(report))
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('source',type=Path)
    parser.add_argument('new_folder',type=Path)
    args=parser.parse_args()
    master(args.source.resolve(),args.new_folder.resolve())
