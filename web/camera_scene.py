"""Build a separate Blender matchmove scene from an ATELIER camera solve."""
import bpy
import json
import math
import sys
from mathutils import Matrix
from pathlib import Path


def build(path,output):
    if output.exists() or output.suffix!='.blend' or path.stat().st_size>2000000:
        raise ValueError('Use a small solve JSON and a new .blend destination')
    data=json.loads(path.read_text())
    source=(path.parent/data['source']).resolve()
    if source.parent!=path.parent or source.name!=data['source'] or source.suffix.lower() not in ('.mp4','.mov','.webm','.mkv') or not source.is_file():
        raise ValueError('Place the original movie beside the solve file')
    poses,points=data['poses'],data['points']
    w,h,f=data['width'],data['height'],data['focal']
    if not (4<=len(poses)<=120 and 15<=len(points)<=180 and 160<=w<=640 and 160<=h<=640 and 1<f<5000):
        raise ValueError('Unsupported camera solve')
    def vector(v,n):
        if len(v)!=n or not all(type(x) in (float,int) and math.isfinite(x) and abs(x)<1000 for x in v):
            raise ValueError('Invalid solve coordinates')
        return v
    scene=bpy.data.scenes.new('ATELIER • Camera solve')
    bpy.context.window.scene=scene
    scene.frame_start=1
    scene.frame_end=len(poses)*2-1
    scene.render.fps=24
    scene.render.resolution_x=w
    scene.render.resolution_y=h
    scene.render.resolution_percentage=100
    cam=bpy.data.cameras.new('Solved lens')
    cam.sensor_fit='HORIZONTAL'
    cam.lens=cam.sensor_width*f/w
    camera=bpy.data.objects.new('Solved camera',cam)
    scene.collection.objects.link(camera)
    scene.camera=camera
    camera.rotation_mode='QUATERNION'
    old=None
    for index,pose in enumerate(poses):
        rows=pose['matrix']
        if len(rows)!=4:
            raise ValueError('Expected 4x4 pose matrix')
        matrix=Matrix([vector(row,4) for row in rows])
        q=matrix.to_quaternion()
        if old is not None and q.dot(old)<0:
            q.negate()
        old=q
        camera.location=matrix.translation
        camera.rotation_quaternion=q
        for prop in ('location','rotation_quaternion'):
            camera.keyframe_insert(data_path=prop,frame=1+index*2)
    mesh=bpy.data.meshes.new('Relative depth landmarks')
    mesh.from_pydata([vector(p,3) for p in points],[],[])
    mesh.update()
    cloud=bpy.data.objects.new('Landmarks • edit mode to inspect',mesh)
    scene.collection.objects.link(cloud)
    cloud.show_in_front=True
    cam.show_background_images=True
    bg=cam.background_images.new()
    bg.source='MOVIE_CLIP'
    bg.clip=bpy.data.movieclips.load(str(source))
    bg.alpha=1
    scene.frame_set(1)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
    bpy.ops.wm.save_as_mainfile(filepath=str(output),relative_remap=True)
    print('Camera solve saved:',len(poses),'poses and',len(points),'landmarks')


if __name__=='__main__':
    src,dst=sys.argv[sys.argv.index('--')+1:]
    build(Path(src).resolve(),Path(dst).resolve())
