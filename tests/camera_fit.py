import runpy
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation
solve=runpy.run_path(str(Path(__file__).resolve().parents[1]/'web/camera_fit.py'))['solve']
rng=np.random.default_rng(24)
points=rng.uniform([-2,-1,5],[2,1,11],size=(90,3))
paths=[]
for u in np.linspace(0,1,13):
    q=(points-[u,0,0])@Rotation.from_euler('y',u*.04).as_matrix().T
    paths.append(q[:,:2]/q[:,2:]*500+[320,180])
result=solve(np.array(paths),640,360,500)
assert np.allclose(np.array(result['poses'][-1]['matrix'])[:3,3],[1,0,0],atol=.001)
assert np.allclose(result['points'],points,atol=.001)
try:
    solve(np.repeat([paths[0]],13,axis=0),640,360,500)
except ValueError:
    pass
else:
    raise AssertionError('Static view accepted')
print('Camera and relative depth reconstruction passed')
