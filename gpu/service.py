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

# Single-process spool. Mount a private writable volume for completed jobs.
import uuid,time,shutil
from fastapi.responses import FileResponse
spool=pathlib.Path(os.getenv('JOB_DIR','/tmp/atelier-jobs'))
tasks=set()
def authorized(request):
    secret=os.getenv('RENDER_SECRET')
    if not secret or not secrets.compare_digest(request.headers.get('authorization',''),'Bearer '+secret):
        raise HTTPException(401)
async def process_job(folder):
    async with lock:
        try:
            await asyncio.to_thread(encode,folder/'input.webm',folder/'work.mp4')
            (folder/'work.mp4').rename(folder/'done.mp4')
        except Exception:
            (folder/'failed').touch()
        finally:
            (folder/'input.webm').unlink(missing_ok=True)
@app.post('/jobs',status_code=202)
async def enqueue(request:Request):
    authorized(request)
    spool.mkdir(mode=0o700,parents=True,exist_ok=True)
    for item in spool.iterdir():
        if item.is_dir() and time.time()-item.stat().st_mtime>86400:shutil.rmtree(item,ignore_errors=True)
    if len(list(spool.iterdir()))>=32:raise HTTPException(429)
    job=str(uuid.uuid4())
    folder=spool/job
    folder.mkdir(mode=0o700)
    try:
        with (folder/'input.webm').open('wb') as f:
            async for chunk in request.stream():
                if f.tell()+len(chunk)>90*1048576:raise HTTPException(413)
                f.write(chunk)
            if not f.tell():raise HTTPException(400)
        task=asyncio.create_task(process_job(folder))
        tasks.add(task)
        task.add_done_callback(tasks.discard)
        return {'job':job}
    except BaseException:
        shutil.rmtree(folder,ignore_errors=True)
        raise
@app.get('/jobs/{job}')
async def fetch_job(job:uuid.UUID,request:Request):
    authorized(request)
    folder=spool/str(job)
    if not folder.is_dir():raise HTTPException(404)
    if (folder/'failed').exists():raise HTTPException(422)
    if not (folder/'done.mp4').exists():return Response(status_code=202)
    return FileResponse(folder/'done.mp4',media_type='video/mp4',headers={'Cache-Control':'no-store'})
