"""Render local relative-depth sequences or put a rendered graphic behind near pixels."""
import argparse
import json
from pathlib import Path
import subprocess
from contextlib import contextmanager
import os
os.environ['OPENBLAS_NUM_THREADS']='1'
import numpy as np
from scipy.ndimage import uniform_filter, zoom
from scipy.spatial import cKDTree


def project(solve, frame):
    w,h,f=solve['width'],solve['height'],solve['focal']
    poses=solve['poses']
    points=np.asarray(solve['points'],dtype=float)
    if points.ndim!=2 or points.shape[1]!=3 or not 4<=len(points)<=180 or not np.isfinite(points).all():
        raise ValueError('Invalid landmark set')
    def camera(index):
        m=np.asarray(poses[index]['matrix'],dtype=float)
        if m.shape!=(4,4) or not np.isfinite(m).all():
            raise ValueError('Invalid camera pose')
        return (points-m[:3,3])@m[:3,:3]
    q=camera(frame//2)
    if frame%2:
        q=(q+camera(frame//2+1))*.5
    z=-q[:,2]
    positive=z>1e-5
    xy=q[positive,:2]/z[positive,None]*[f,-f]+[w/2,h/2]
    valid=(xy[:,0]>=0)&(xy[:,0]<w)&(xy[:,1]>=0)&(xy[:,1]<h)
    if valid.sum()<4:
        raise ValueError('Too few visible depth landmarks')
    return xy[valid],1/z[positive][valid]


def dense(image,xy,inverse):
    # Approximate inverse depth between nearby landmarks, guided by luminance edges.
    h,w=image.shape[:2]
    y,x=np.mgrid[:h,:w]
    dist,idx=cKDTree(xy).query(np.stack([x,y],axis=-1),k=min(6,len(xy)))
    weights=1/(dist**2+.25)
    raw=(inverse[idx]*weights).sum(axis=-1)/weights.sum(axis=-1)
    light=image.mean(axis=-1)/255
    def mean(x):
        return uniform_filter(x,9)
    g,p=mean(light),mean(raw)
    slope=(mean(light*raw)-g*p)/(mean(light*light)-g*g+.002)
    return mean(slope)*light+mean(p-slope*g)


def predict(session,image):
    inp=session.get_inputs()[0]
    _,channels,h,w=inp.shape
    if channels!=3 or not all(isinstance(n,int) and 16<=n<=2048 for n in (w,h)):
        raise ValueError('Use a fixed-size NCHW RGB ONNX model')
    def resize(a,height,width):
        return zoom(a,(height/a.shape[0],width/a.shape[1])+((1,) if a.ndim==3 else ()),order=1)
    rgb=resize(image,h,w)/255
    rgb=(rgb-[.485,.456,.406])/[.229,.224,.225]
    out=np.asarray(session.run(None,{inp.name:rgb.transpose(2,0,1)[None].astype(np.float32)})[0]).squeeze()
    if out.ndim!=2 or not np.isfinite(out).all():
        raise ValueError('Expected a finite inverse-depth plane')
    return resize(out,*image.shape[:2])


@contextmanager
def decoder(path,w,h,n):
    cmd=['ffmpeg','-v','error','-nostdin','-protocol_whitelist','file,pipe','-noautorotate',
         '-i',str(path.resolve()),'-vf',f'fps=24,scale={w}:{h}','-frames:v',str(n),'-f','rawvideo','-pix_fmt','rgb24','-']
    with subprocess.Popen(cmd,stdout=subprocess.PIPE) as proc:
        def read():
            chunk=proc.stdout.read(w*h*3)
            if len(chunk)!=w*h*3:
                raise ValueError('Video shorter than the requested depth range')
            return np.frombuffer(chunk,np.uint8).reshape(h,w,3)
        try:
            yield read
        finally:
            if proc.poll() is None:
                proc.terminate()


def run(args):
    import tempfile,shutil
    from contextlib import ExitStack
    if args.output.suffix.lower()!='.mp4' or args.output.exists() or not 0<=args.threshold<=1:
        raise ValueError('Use a new MP4 destination and threshold from 0 to 1')
    if args.solve:
        data=json.loads(args.solve.read_text())
        w,h=data['width'],data['height']
        n=2*len(data['poses'])-1
        if data['source']!=args.source.name or not 7<=n<=239 or not 160<=w<=640 or not 160<=h<=640:
            raise ValueError('Use the matching camera solve and original source')
        bounds=np.percentile(project(data,0)[1],[2,98])
    else:
        import onnxruntime as ort
        session=ort.InferenceSession(str(args.model),providers=['CPUExecutionProvider'])
        dims=subprocess.check_output(['ffprobe','-v','error','-protocol_whitelist','file,pipe','-select_streams','v:0','-show_entries','stream=width,height','-of','csv=p=0',str(args.source.resolve())],timeout=15)
        w,h=map(int,dims.splitlines()[0].split(b',')[:2])
        scale=min(1,1280/max(w,h))
        w,h=round(w*scale),round(h*scale)
        n=args.frames
        if not 1<=n<=2880 or min(w,h)<16:
            raise ValueError('Expected 1–2880 frames of regular video')
        bounds=None
    with tempfile.TemporaryDirectory(dir=args.output.parent) as temp, ExitStack() as stack:
        background=stack.enter_context(decoder(args.source,w,h,n))
        overlay=stack.enter_context(decoder(args.composite,w,h,n)) if args.composite else None
        output=Path(temp)/'depth.mp4'
        cmd=['ffmpeg','-v','error','-nostdin','-f','rawvideo','-s',f'{w}x{h}','-pix_fmt','rgb24','-r','24','-i','-']
        if overlay:
            cmd+=['-protocol_whitelist','file,pipe','-i',str(args.source.resolve()),'-map','0:v','-map','1:a:0?','-c:a','aac','-t',str(n/24)]
        cmd+=['-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2','-c:v','libx264','-crf','14','-pix_fmt','yuv420p','-movflags','+faststart',str(output)]
        with subprocess.Popen(cmd,stdin=subprocess.PIPE) as enc:
            for i in range(n):
                frame=background()
                depth=dense(frame,*project(data,i)) if args.solve else predict(session,frame)
                if bounds is None:
                    bounds=np.percentile(depth,[2,98])
                lo,hi=bounds
                if not hi-lo>1e-8:
                    raise ValueError('Insufficient depth variation')
                plane=np.clip((depth-lo)/(hi-lo),0,1)[:,:,None]
                if overlay:
                    alpha=np.clip((plane-args.threshold)*20+.5,0,1)
                    pixels=frame*alpha+overlay()*(1-alpha)
                else:
                    pixels=np.repeat(plane*255,3,axis=2)
                enc.stdin.write(pixels.round().astype(np.uint8).tobytes())
        if enc.returncode:
            raise ValueError('Encoding failed')
        with output.open('rb') as src,args.output.open('xb') as dest:
            shutil.copyfileobj(src,dest)
    print(n,'frames at 24 fps, white means near in depth mode')


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('source',type=Path)
    p.add_argument('output',type=Path)
    mode=p.add_mutually_exclusive_group(required=True)
    mode.add_argument('--solve',type=Path)
    mode.add_argument('--model',type=Path)
    p.add_argument('--frames',type=int,default=24)
    p.add_argument('--composite',type=Path,help='Matching finished shot containing the graphic')
    p.add_argument('--threshold',type=float,default=.6)
    run(p.parse_args())
