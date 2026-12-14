"""Run as an authenticated single-job container behind a size-limited HTTPS ingress."""
import os,subprocess,tempfile,secrets,asyncio,pathlib
from fastapi import FastAPI,Request,HTTPException,Response
app=FastAPI(docs_url=None,redoc_url=None,openapi_url=None)
lock=asyncio.Lock()
def encode(src,dest):
    codec=os.environ.get('ENCODER','h264_nvenc')
    if codec not in ('h264_nvenc','libx264'):raise ValueError('invalid codec')
    subprocess.run(['ffmpeg','-nostdin','-v','error','-protocol_whitelist','file,pipe','-f','webm','-i',str(src),'-map','0:v:0','-map','0:a?','-vf','fps=24,format=yuv420p','-c:v',codec,'-b:v','24M','-c:a','aac','-ar','48000','-movflags','+faststart','-fs','180M',str(dest)],check=True,timeout=240)
    def length(path):
        return float(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','packet=pts_time','-of','csv=p=0',str(path)],timeout=30).splitlines()[-1])
    if dest.stat().st_size>=179*1024*1024 or abs(length(src)-length(dest))>.2:raise ValueError('incomplete output')
@app.post('/encode')
async def render(request:Request):
    secret=os.getenv('RENDER_SECRET')
    if not secret or not secrets.compare_digest(request.headers.get('authorization',''),'Bearer '+secret):raise HTTPException(401)
    if lock.locked():raise HTTPException(429)
    async with lock:
        with tempfile.TemporaryDirectory() as d:
            a,b=pathlib.Path(d)/'in.webm',pathlib.Path(d)/'out.mp4'
            with a.open('wb') as f:
                async for chunk in request.stream():
                    if f.tell()+len(chunk)>90*1048576:raise HTTPException(413)
                    f.write(chunk)
            try:await asyncio.to_thread(encode,a,b)
            except Exception:raise HTTPException(422,'Encoding failed')
            return Response(b.read_bytes(),media_type='video/mp4')
