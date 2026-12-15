"""Local CPU integration test. Requires fastapi, httpx, FFmpeg and FFprobe."""
import os,tempfile,pathlib,asyncio,subprocess,httpx,sys
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/'gpu'))
async def check():
    with tempfile.TemporaryDirectory() as tmp:
        os.environ.update(ENCODER='libx264',JOB_DIR=tmp,RENDER_SECRET='local-test')
        from service import app,tasks,restore_queue
        data=subprocess.check_output(['ffmpeg','-loglevel','error','-f','lavfi','-i','testsrc2=s=320x180:r=24:d=2','-c:v','libvpx','-f','webm','-'])
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),base_url='http://localhost') as client:
            assert (await client.post('/jobs',content=data)).status_code==401
            client.headers['authorization']='Bearer local-test'
            res=await client.post('/jobs',content=data)
            assert res.status_code==202
            await asyncio.gather(*tasks)
            status_path='/jobs/'+res.json()['job']+'/status'
            assert (await client.get(status_path)).json()=={'status':'ready'}
            assert (await client.get(status_path,headers={'authorization':'Bearer wrong'})).status_code==401
            result=await client.get('/jobs/'+res.json()['job'])
            assert result.status_code==200 and result.content[4:8]==b'ftyp',result.status_code
            assert (await client.get('/ready')).status_code==200
            import uuid
            folder=pathlib.Path(tmp)/str(uuid.uuid4())
            folder.mkdir()
            (folder/'input.webm').write_bytes(data)
            (folder/'work.mp4').write_bytes(b'incomplete')
            assert (await client.get('/jobs/'+folder.name+'/status')).json()['status']=='queued'
            await restore_queue()
            await asyncio.gather(*tasks)
            assert (await client.get('/jobs/'+folder.name)).status_code==200
            from service import purge_expired
            os.utime(folder/'done.mp4',(1,1))
            assert (await client.get('/jobs/'+folder.name)).status_code==404
            purge_expired()
            assert not folder.exists()
            assert (await client.get('/jobs/'+res.json()['job'])).status_code==200
            print('Authenticated CPU queue and restart tests passed')
asyncio.run(check())
