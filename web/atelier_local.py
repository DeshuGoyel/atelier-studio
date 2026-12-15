"""Local ATELIER media bridges. No service listens for incoming connections."""
import argparse, io, json, re, subprocess, time, urllib.parse, urllib.request
from pathlib import Path

def generate_graph(checkpoint, text, seed):
    if not re.fullmatch(r'[A-Za-z0-9_. -]+\.safetensors',checkpoint) or not text.strip():
        raise ValueError('Choose an installed SD 1.5 safetensors filename and a prompt')
    def node(kind,**inputs):
        return dict(class_type=kind,inputs=inputs)
    return {
        '1':node('CheckpointLoaderSimple',ckpt_name=checkpoint),
        '2':node('CLIPTextEncode',clip=['1',1],text=text),
        '3':node('CLIPTextEncode',clip=['1',1],text='blur, watermark, illegible text'),
        '4':node('EmptyLatentImage',width=512,height=896,batch_size=1),
        '5':node('KSampler',model=['1',0],positive=['2',0],negative=['3',0],latent_image=['4',0],seed=seed,steps=22,cfg=7,sampler_name='euler',scheduler='normal',denoise=1),
        '6':node('VAEDecode',samples=['5',0],vae=['1',2]),
        '7':node('SaveImage',filename_prefix='Atelier',images=['6',0])
    }

class LocalOnly(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):
        return None

def comfy(args):
    client=urllib.request.build_opener(urllib.request.ProxyHandler({}),LocalOnly())
    def call(route,body=None):
        data=json.dumps(body).encode() if body else None
        req=urllib.request.Request('http://127.0.0.1:8188/'+route,data,{'Content-Type':'application/json'})
        with client.open(req,timeout=20) as response:
            return response.read(25000000)
    graph=generate_graph(args.checkpoint,args.prompt,args.seed)
    job=json.loads(call('prompt',dict(prompt=graph)))['prompt_id']
    if not re.fullmatch('[a-zA-Z0-9_-]+',job):
        raise ValueError('Unexpected job id')
    for _ in range(300):
        state=json.loads(call('history/'+job)).get(job)
        if state:
            image=state['outputs']['7']['images'][0]
            query=urllib.parse.urlencode({k:image[k] for k in ['filename','subfolder','type']})
            return call('view?'+query)
        time.sleep(1)
    raise TimeoutError('Check local ComfyUI job '+job)

def cutout(args):
    import numpy as np
    import torch
    from PIL import Image, ImageOps
    from sam2.build_sam import build_sam2
    from sam2.sam2_image_predictor import SAM2ImagePredictor
    if not (0 <= args.x <= 1 and 0 <= args.y <= 1):
        raise ValueError('Choose coordinates from zero to one')
    source=ImageOps.exif_transpose(Image.open(args.image)).convert('RGB')
    source.thumbnail((4096,4096))
    predictor=SAM2ImagePredictor(build_sam2('configs/sam2.1/sam2.1_hiera_t.yaml',args.checkpoint,device='cuda' if torch.cuda.is_available() else 'cpu'))
    with torch.inference_mode():
        predictor.set_image(np.array(source))
        xy=np.array([[args.x*(source.width-1),args.y*(source.height-1)]],dtype=np.float32)
        masks,scores,_=predictor.predict(point_coords=xy,point_labels=np.array([1]),multimask_output=True)
    source.putalpha(Image.fromarray((masks[scores.argmax()]>0).astype('uint8')*255))
    buf=io.BytesIO()
    source.save(buf,format='PNG')
    return buf.getvalue()

def ae_command(args):
    src=Path(args.project).resolve()
    if src.suffix.lower() not in ['.aep','.aepx'] or not src.is_file() or not args.comp.strip():
        raise ValueError('Select an existing trusted AE project and composition')
    if args.output.suffix.lower()!='.mov':
        raise ValueError('Choose a new MOV file')
    return [args.aerender,'-project',str(src),'-comp',args.comp,'-output',str(args.output.resolve())]

def browser_export(source,output):
    if output.suffix.lower()!='.mp4' or output.exists():
        raise ValueError('Choose a new MP4 file')
    import tempfile
    with tempfile.TemporaryDirectory(dir=output.parent) as folder:
        movie=Path(folder)/'preview.mp4'
        subprocess.run(['ffmpeg','-v','error','-nostdin','-i',str(source.resolve()),'-map','0:v:0','-map','0:a:0?','-vf','fps=24,pad=ceil(iw/2)*2:ceil(ih/2)*2','-c:v','libx264','-pix_fmt','yuv420p','-crf','17','-c:a','aac','-movflags','+faststart',str(movie)],check=True)
        def duration(file):
            return float(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=duration','-of','csv=p=0',str(file.resolve())]))
        if duration(movie)<=0 or abs(duration(movie)-duration(source))>.1:
            raise ValueError('Rendered duration mismatch')
        import shutil
        with movie.open('rb') as reader,output.open('xb') as dest:
            shutil.copyfileobj(reader,dest)

def render_ae(args):
    if args.output.suffix.lower()=='.mp4':
        import tempfile
        with tempfile.TemporaryDirectory(dir=args.output.parent) as folder:
            job=argparse.Namespace(**vars(args))
            job.output=Path(folder)/'comp.mov'
            render_ae(job)
            browser_export(job.output,args.output)
        return
    subprocess.run(ae_command(args),check=True)
    if not args.output.is_file() or not args.output.stat().st_size:
        raise ValueError('Set a QuickTime MOV output module in After Effects.')

def main():
    parser=argparse.ArgumentParser()
    subs=parser.add_subparsers(dest='mode',required=True)
    for mode,fields in [('comfy',['checkpoint','prompt']),('sam2',['checkpoint','image']),('ae',['project','comp'])]:
        p=subs.add_parser(mode)
        for field in fields:
            p.add_argument(field)
        p.add_argument('output',type=Path)
        if mode=='ae':
            p.add_argument('--aerender',default='aerender')
        elif mode=='sam2':
            for key in ['--x','--y']:
                p.add_argument(key,type=float,default=.5)
        else:
            p.add_argument('--seed',type=int,default=42)
    args=parser.parse_args()
    if args.output.exists():
        raise FileExistsError('Choose a new output path')
    if args.mode=='ae':
        render_ae(args)
    else:
        if args.output.suffix.lower()!='.png':
            raise ValueError('Provide a PNG output name')
        data=(comfy if args.mode=='comfy' else cutout)(args)
        if not data.startswith(b'\x89PNG\r\n\x1a\n') or not data.endswith(b'IEND\xaeB\x60\x82'):
            raise ValueError('Invalid or truncated PNG')
        with args.output.open('xb') as handle:
            handle.write(data)
    print('Import into ATELIER:',args.output)

if __name__=='__main__':
    main()
