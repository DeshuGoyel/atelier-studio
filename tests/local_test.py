"""Offline checks of the local media bridge, without running third-party models."""
import pathlib, tempfile, runpy, argparse
api=runpy.run_path(str(pathlib.Path(__file__).resolve().parents[1]/'web/atelier_local.py'))
graph=api['generate_graph']('model.safetensors','Light',32)
assert graph['2']['inputs']['text']=='Light' and graph['7']['inputs']['images']==['6',0]
try:
    api['generate_graph']('../outside.safetensors','text',42)
    raise AssertionError('invalid filename accepted')
except ValueError:
    pass
with tempfile.TemporaryDirectory() as folder:
    root=pathlib.Path(folder)
    asset=root/'my asset.aep'
    asset.touch()
    args=argparse.Namespace(project=asset,output=root/'render.mov',comp='My Project',aerender='aerender')
    assert api['ae_command'](args)==['aerender','-project',str(asset.resolve()),'-comp','My Project','-output',str(args.output.resolve())]
print('Local graph and Adobe command checks passed')
import subprocess
with tempfile.TemporaryDirectory() as folder:
    src=pathlib.Path(folder)/'comp.mov'
    dest=src.with_suffix('.mp4')
    subprocess.run(['ffmpeg','-v','error','-f','lavfi','-i','testsrc2=size=256x144:rate=30:duration=2','-c:v','mpeg4',str(src)],check=True)
    api['browser_export'](src,dest)
    assert subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=nb_frames','-of','csv=p=0',str(dest)]).strip()==b'48'
    try:
        api['browser_export'](src,dest)
        raise AssertionError('Existing export overwritten')
    except ValueError:pass
print('Adobe intermediate MOV to 24 fps MP4 passed')
