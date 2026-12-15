"""Run as an authenticated single-job container behind a size-limited HTTPS ingress."""
import os,subprocess,tempfile,secrets,asyncio,pathlib,shutil,uuid,time,json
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
            (folder/'work.mp4').unlink(missing_ok=True)
            (folder/'running').touch()
            await asyncio.to_thread(encode,folder/'input.webm',folder/'work.mp4')
            (folder/'work.mp4').rename(folder/'done.mp4')
        except Exception:
            (folder/'failed').touch()
        finally:
            (folder/'running').unlink(missing_ok=True)
            if (folder/'failed').exists() or (folder/'done.mp4').exists():
                (folder/'input.webm').unlink(missing_ok=True)
                (folder/'work.mp4').unlink(missing_ok=True)
@app.post('/jobs',status_code=202)
async def enqueue(request:Request):
    authorized(request)
    spool.mkdir(mode=0o700,parents=True,exist_ok=True)
    purge_expired()
    if len(list(spool.iterdir()))>=32:raise HTTPException(429)
    job=str(uuid.uuid4())
    folder=spool/job
    folder.mkdir(mode=0o700)
    try:
        with (folder/'upload.part').open('wb') as f:
            async for chunk in request.stream():
                if f.tell()+len(chunk)>90*1048576:raise HTTPException(413)
                f.write(chunk)
            if not f.tell():raise HTTPException(400)
        (folder/'upload.part').rename(folder/'input.webm')
        schedule(folder)
        return {'job':job}
    except BaseException:
        shutil.rmtree(folder,ignore_errors=True)
        raise
@app.get('/jobs/{job}/status')
async def job_status(job:uuid.UUID,request:Request):
    authorized(request)
    folder=spool/str(job)
    if not job_directory(folder) or expired(folder):raise HTTPException(404)
    state='queued'
    for marker,status in [('done.mp4','ready'),('failed','failed'),('running','encoding')]:
        if (folder/marker).exists():
            state=status
            break
    return Response(json.dumps({'status':state}),media_type='application/json',headers={'Cache-Control':'no-store'})

@app.get('/jobs/{job}')
async def fetch_job(job:uuid.UUID,request:Request):
    authorized(request)
    folder=spool/str(job)
    if not job_directory(folder) or expired(folder):raise HTTPException(404)
    if (folder/'failed').exists():raise HTTPException(422)
    if not (folder/'done.mp4').exists():return Response(status_code=202)
    return FileResponse(folder/'done.mp4',media_type='video/mp4',headers={'Cache-Control':'no-store'})

def job_directory(folder):
    try:
        return not folder.is_symlink() and folder.is_dir() and str(uuid.UUID(folder.name))==folder.name
    except ValueError:
        return False

def expired(folder):
    for name in ('done.mp4','failed'):
        marker=folder/name
        if marker.is_file() and time.time()-marker.stat().st_mtime>=86400:
            return True
    return False

def purge_expired():
    for item in spool.iterdir():
        if job_directory(item) and expired(item):
            shutil.rmtree(item,ignore_errors=True)

async def reap():
    while True:
        await asyncio.sleep(600)
        purge_expired()

@app.on_event("startup")
async def start_cleanup():
    spool.mkdir(mode=0o700,parents=True,exist_ok=True)
    purge_expired()
    app.state.reaper=asyncio.create_task(reap())

@app.on_event("shutdown")
async def stop_cleanup():
    app.state.reaper.cancel()
    await asyncio.gather(app.state.reaper,return_exceptions=True)

def schedule(folder):
    task=asyncio.create_task(process_job(folder))
    tasks.add(task)
    task.add_done_callback(tasks.discard)

@app.on_event("startup")
async def restore_queue():
    spool.mkdir(mode=0o700,parents=True,exist_ok=True)
    for folder in spool.iterdir():
        if not job_directory(folder):continue
        if (folder/'done.mp4').exists() or (folder/'failed').exists():
            (folder/'input.webm').unlink(missing_ok=True)
        elif (folder/'input.webm').is_file():
            (folder/'running').unlink(missing_ok=True)
            schedule(folder)
        elif (folder/'upload.part').exists():
            (folder/'upload.part').unlink()
            (folder/'failed').touch()

@app.get('/ready')
async def ready(request:Request):
    authorized(request)
    codec=os.getenv('ENCODER','h264_nvenc')
    if codec not in ('libx264','h264_nvenc'):raise HTTPException(503)
    try:
        await asyncio.to_thread(subprocess.run,[
            'ffmpeg','-nostdin','-loglevel','error','-f','lavfi','-i','color=size=256x256',
            '-frames:v','1','-c:v',codec,'-f','null','-'
        ],check=True,timeout=10)
    except (OSError,subprocess.SubprocessError):
        raise HTTPException(503,'Encoder unavailable')
    return {'encoder':codec,'jobs':len(tasks)}
