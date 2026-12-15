"""Exercise depth projection, guided interpolation and the ONNX adapter contract."""
import runpy
from pathlib import Path
import numpy as np
from types import SimpleNamespace
api=runpy.run_path(str(Path(__file__).resolve().parents[1]/'web/depth_maps.py'))
scene=dict(width=100,height=100,focal=50,points=[[-1,-1,2],[-1,1,2],[2,-2,4],[2,2,4]],
           poses=[dict(matrix=np.diag([1,-1,-1,1]).tolist())]*2)
xy,inverse=api['project'](scene,1)
assert np.allclose(inverse,[.5,.5,.25,.25])
frame=np.zeros((100,100,3),np.uint8)
frame[:,50:]=255
plane=api['dense'](frame,xy,inverse)
assert np.isfinite(plane).all() and plane[25,25]>.48 and plane[25,75]<.27
class Session:
    def get_inputs(self):
        return [SimpleNamespace(shape=[1,3,32,32],name='image')]
    def run(self,outputs,feed):
        a=feed['image']
        assert a.shape==(1,3,32,32) and a.dtype==np.float32
        return [a[:,0]]
p=api['predict'](Session(),frame)
assert p.shape==(100,100) and p[0,0]<p[0,-1]
print('Depth projection, interpolation and mock model contract passed')
