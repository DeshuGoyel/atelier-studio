"""Local monocular reconstruction for short, constant focal length shots."""
import os
os.environ['OPENBLAS_NUM_THREADS']='1'
import argparse
import json
import subprocess
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter, maximum_filter
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation


def track(movie, seconds):
    # Bounded grayscale decode, using one frame out of every two at 24 fps.
    rate=subprocess.check_output(['ffprobe','-v','error','-protocol_whitelist','file,pipe',
        '-select_streams','v:0','-show_entries','stream=avg_frame_rate','-of','csv=p=0',str(movie)],timeout=15)
    n,d=map(int,rate.strip().split(b'/'))
    if not d or n!=24*d:
        raise ValueError('Use a constant 24 fps source for Blender alignment')
    dims=subprocess.check_output(['ffprobe','-v','error','-protocol_whitelist','file,pipe',
        '-select_streams','v:0','-show_entries','stream=width,height','-of','csv=p=0',str(movie)],timeout=15)
    w,h=map(int,dims.strip().split(b',')[:2])
    if not .25<=w/h<=4:
        raise ValueError('Unsupported aspect ratio')
    factor=640/max(w,h)
    w,h=round(w*factor),round(h*factor)
    raw=subprocess.check_output(['ffmpeg','-v','error','-nostdin','-protocol_whitelist','file,pipe','-noautorotate',
        '-i',str(movie),'-vf',f'fps=24,select=not(mod(n\\,2)),scale={w}:{h}',
        '-fps_mode','passthrough','-frames:v',str(seconds*12),'-pix_fmt','gray','-f','rawvideo','-'],timeout=90)
    images=np.frombuffer(raw,np.uint8).reshape(-1,h,w)
    if len(images)<4:
        raise ValueError('Need at least four sampled frames')
    dy,dx=np.gradient(gaussian_filter(images[0].astype(float),1))
    xx,yy,xy=[gaussian_filter(z,2) for z in (dx*dx,dy*dy,dx*dy)]
    score=xx*yy-xy**2-.05*(xx+yy)**2
    y,x=np.where((score==maximum_filter(score,17))&(score>80))
    idx=np.argsort(-score[y,x])[:180]
    pos=np.column_stack([x[idx],y[idx]])
    paths=[pos]
    previous=images[0]
    for image in images[1:]:
        keep,new=[],[]
        for i,(x,y) in enumerate(pos):
            if not (14<=x<w-14 and 14<=y<h-14):
                continue
            patch=previous[y-4:y+5,x-4:x+5].astype(np.float32)
            windows=np.lib.stride_tricks.sliding_window_view(image[y-14:y+15,x-14:x+15],(9,9))
            cost=np.mean((windows-patch)**2,axis=(2,3))
            j,k=np.unravel_index(cost.argmin(),cost.shape)
            if cost[j,k]>900 or np.partition(cost.ravel(),1)[1]<=cost[j,k]*1.04:
                continue
            keep.append(i)
            new.append((x+k-10,y+j-10))
        if len(keep)<16:
            raise ValueError('Too few continuous features. Shorten the shot or use slower motion.')
        pos=np.array(new)
        paths=[p[keep] for p in paths]+[pos]
        previous=image
    return np.array(paths,dtype=float),w,h


def solve(paths,w,h,focal):
    # Coordinates are x right, y down, z forward. Baseline fixes arbitrary scale.
    rays=(paths-[w/2,h/2])/focal
    a,b=[np.column_stack([p,np.ones(len(p))]) for p in (rays[0],rays[-1])]
    design=(b[:,:,None]*a[:,None,:]).reshape(len(a),9)
    rng=np.random.default_rng(42)
    best=np.zeros(len(a),bool)
    for _ in range(350):
        ids=rng.choice(len(a),8,replace=False)
        F=np.linalg.svd(design[ids])[2][-1].reshape(3,3)
        line=a@F.T
        error=np.abs((line*b).sum(axis=1))/np.maximum(1e-10,np.linalg.norm(line[:,:2],axis=1))
        mask=error*focal<1.5
        if mask.sum()>best.sum():
            best=mask
    if best.sum()<16 or best.mean()<.55:
        raise ValueError('No consistent rigid camera motion')
    a,b,rays=a[best],b[best],rays[:,best]
    E=np.linalg.svd(design[best],full_matrices=False)[2][-1].reshape(3,3)
    u,_,vt=np.linalg.svd(E)
    if np.linalg.det(u@vt)<0:
        u[:,-1]*=-1
    W=np.array([[0,-1,0],[1,0,0],[0,0,1]])
    def triangulate(R,t):
        ar=a@R.T
        lhs=np.stack((ar,-b),axis=-1)
        return np.array([np.linalg.lstsq(m,-t,rcond=None)[0] for m in lhs])
    candidates=[]
    for rot in (u@W@vt,u@W.T@vt):
        for t in (u[:,2],-u[:,2]):
            depths=triangulate(rot,t)
            candidates.append(((depths.min(axis=1)>0).sum(),rot,t))
    _,R,t=max(candidates,key=lambda c:c[0])
    def unpack(z):
        return Rotation.from_rotvec(z[:3]).as_matrix(),z[3:]/max(np.linalg.norm(z[3:]),1e-9)
    def residual(z):
        rot,tr=unpack(z)
        lines=np.cross(tr,a@rot.T)
        return focal*(lines*b).sum(axis=1)/np.maximum(1e-9,np.linalg.norm(lines[:,:2],axis=1))
    R,t=unpack(least_squares(residual,np.r_[Rotation.from_matrix(R).as_rotvec(),t],loss='soft_l1').x)
    depths=triangulate(R,t)
    good=(depths.min(axis=1)>0)&(depths.max(axis=1)<100)
    if good.sum()<15 or good.mean()<.7:
        raise ValueError('Insufficient parallax. Use a translating camera, not a stationary pan.')
    points=a[good]*depths[good,:1]
    if np.std(points[:,2])/np.mean(points[:,2])<.025:
        raise ValueError('Insufficient depth variation')
    poses=[]
    pose=np.zeros(6)
    for obs in rays[:,good]:
        def project(z):
            q=points@Rotation.from_rotvec(z[:3]).as_matrix().T+z[3:]
            return ((q[:,:2]/np.maximum(q[:,2:],1e-6)-obs)*focal).ravel()
        fit=least_squares(project,pose,loss='soft_l1',max_nfev=60)
        pose=fit.x
        err=np.linalg.norm(project(pose).reshape(-1,2),axis=1)
        if np.median(err)>2.5 or np.mean(err<4)<.75:
            raise ValueError('Reprojection check failed. Try a shorter shot or correct the field of view.')
        rot=Rotation.from_rotvec(pose[:3]).as_matrix().T
        matrix=np.eye(4)
        matrix[:3,:3]=rot@np.diag([1,-1,-1])
        matrix[:3,3]=-rot@pose[3:]
        poses.append(dict(matrix=matrix.tolist(),medianPixels=float(np.median(err))))
    return dict(width=w,height=h,focal=focal,poses=poses,points=points.tolist())


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('movie',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('--hfov',required=True,type=float,help='Horizontal field of view in degrees')
    parser.add_argument('--seconds',type=int,default=3)
    args=parser.parse_args()
    if not 10<=args.hfov<=140 or not 1<=args.seconds<=10 or not args.movie.is_file():
        parser.error('Use a local file, 1–10 seconds and a horizontal FOV of 10–140 degrees')
    tracks,w,h=track(args.movie.resolve(),args.seconds)
    result=solve(tracks,w,h,w/(2*np.tan(np.deg2rad(args.hfov)/2)))
    result['source']=args.movie.name
    with args.output.open('x') as out:
        json.dump(result,out,allow_nan=False)
    print(len(result['points']),'points, worst frame median error',max(p['medianPixels'] for p in result['poses']))
