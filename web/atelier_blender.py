"""Import an ATELIER primary cut list into a fresh Blender session."""
import bpy, json, sys, re
from pathlib import Path

def title_finish(data):
    finish=data.get('titleFinish','brass')
    if finish=='brass':
        return ('Warm brass',(.95,.57,.16,1),.55,.28)
    if finish=='silver':
        return ('Brushed silver',(.72,.77,.86,1),.78,.38)
    tint=data.get('titleTint')
    if finish!='custom' or not isinstance(tint,str) or not re.fullmatch(r'#[0-9a-fA-F]{6}',tint):
        raise ValueError('Invalid lettering finish or brand colour')
    def linear(channel):
        x=int(channel,16)/255
        return x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4
    return ('Brand enamel',tuple(linear(tint[i:i+2]) for i in (1,3,5))+(1,),.12,.32)

def opening_title(editor, text, width, height, total, orbit=False, depth=False, start=1, label='Opening title', focus=False, shadow=False, finish=None, motion=None):
    if not isinstance(text,str) or not text.strip() or len(text)>50:
        raise ValueError('Use 1–50 characters for the opening title')
    from mathutils import Vector
    title=bpy.data.scenes.new('ATELIER • '+label)
    title.render.engine='CYCLES'
    title.cycles.samples=12
    title.cycles.use_denoising=False
    title.render.film_transparent=True
    title.render.resolution_x=width
    title.render.resolution_y=height
    title.render.resolution_percentage=100
    title.render.fps=24
    title.frame_start=1
    title.frame_end=total if motion else min(72,total)
    title.view_settings.view_transform='Standard'
    def add(name,data,location):
        obj=bpy.data.objects.new(name,data)
        title.collection.objects.link(obj)
        obj.location=location
        return obj
    cam=add('Portrait camera',bpy.data.cameras.new('Title camera'),(0,0,8))
    title.camera=cam
    cam.data.type='ORTHO'
    cam.data.ortho_scale=10
    font=bpy.data.curves.new('Title type',type='FONT')
    font.body=text.strip()
    font.align_x='CENTER'
    font.align_y='CENTER'
    font.space_character=1.16
    font.extrude=.065
    font.bevel_depth=.012
    font.bevel_resolution=3
    obj=add('Editable lettering',font,(0,0,0))
    name,rgba,metal,rough=finish or title_finish({})
    gold=bpy.data.materials.new(name)
    gold.diffuse_color=rgba
    gold.metallic=metal
    gold.roughness=rough
    font.materials.append(gold)
    for i,(pos,energy) in enumerate([((-3,4,5),580),((4,-1,3),270),((0,0,6),240)]):
        lamp=add('Softbox '+str(i),bpy.data.lights.new('Area','AREA'),pos)
        lamp.data.energy=energy
        lamp.data.shape='DISK'
        lamp.data.size=1.6 if shadow else 5
        lamp.rotation_euler=(Vector((0,0,0))-lamp.location).to_track_quat('-Z','Y').to_euler()
    title.view_layers[0].update()
    fit=min(1.4,7.3*min(1,width/height)/max(.1,obj.dimensions.x),2.5*min(1,height/width)/max(.1,obj.dimensions.y))
    if motion:
        obj.scale=(fit,)*3
    for frame,angle,y,scale in [] if motion else [(1,-.95,-.4,.72),(17,.08,.05,1.04),(26,0,0,1),(72,-.08,0,1.05)]:
        obj.rotation_euler[1]=angle
        obj.location.y=y
        obj.scale=(fit*scale,)*3
        for field in ('rotation_euler','location','scale'):
            obj.keyframe_insert(data_path=field,frame=1+round((frame-1)*(title.frame_end-1)/71))
    if depth:
        # The backing sits in camera space behind the animated type.
        mesh=bpy.data.meshes.new('Backing geometry')
        x=4.25*min(1,width/height)
        y=.53*min(1,height/width)
        mesh.from_pydata([(-x,-y,0),(x,-y,0),(x,y,0),(-x,y,0)],[],[(0,1,2,3)])
        mesh.update()
        plate=add('Midnight backing',mesh,(0,0,-.32))
        ink=bpy.data.materials.new('Midnight blue')
        ink.diffuse_color=(.008,.018,.04,1)
        ink.roughness=.85
        mesh.materials.append(ink)
        depth_mod=plate.modifiers.new('Depth','SOLIDIFY')
        depth_mod.thickness=.07
        edge=plate.modifiers.new('Soft edge','BEVEL')
        edge.width=.025
        edge.segments=3
        for f,size in [(1,.01),(max(2,title.frame_end//5),1),(max(3,title.frame_end-9),1),(title.frame_end,.01)]:
            plate.scale.x=1 if motion else size
            plate.keyframe_insert(data_path='scale',frame=f)
        title.render.use_motion_blur=True
        title.render.motion_blur_shutter=.28
    if orbit:
        from math import sin,cos
        cam.data.type='PERSP'
        cam.data.lens=45
        cam.data.sensor_width=36
        for f,u in [(1,0),(max(2,title.frame_end//2),.5),(title.frame_end,1)]:
            angle=(u-.5)*.48
            distance=14.5-1.2*u
            cam.location=(distance*sin(angle),-1.85*min(1,height/width),distance*cos(angle))
            cam.rotation_euler=(0,angle,0)
            for field in ('location','rotation_euler'):
                cam.keyframe_insert(data_path=field,frame=f)
        for side in (-1,1):
            path=bpy.data.curves.new('Brass rule','CURVE')
            path.dimensions='3D'
            path.bevel_depth=.014
            spline=path.splines.new('POLY')
            spline.points.add(1)
            extent=3.3*min(1,width/height)
            for point,x in zip(spline.points,(-extent,extent)):
                point.co=(x,0,0,1)
            rule=add('Depth accent',path,(0,side*.63*min(1,height/width),-.45))
            path.materials.append(gold)
            for f,size in [(1,.01),(max(2,title.frame_end//3),1),(title.frame_end,.65)]:
                rule.scale.x=size
                rule.keyframe_insert(data_path='scale',frame=f)
    if focus:
        # Start behind the type and settle on its face as the camera approaches.
        dof=cam.data.dof
        dof.use_dof=True
        dof.aperture_fstop=1.4
        dof.aperture_blades=7
        rim=add('Travelling edge light',bpy.data.lights.new('Edge light','AREA'),(-4,2,1))
        rim.data.color=(.48,.73,1)
        rim.data.size=1.25
        for u,delta,power in [(0,6,0),(.28,0,180),(.66,0,90),(1,0,0)]:
            frame=1+round(u*(title.frame_end-1))
            title.frame_set(frame)
            dof.focus_distance=max(.1,(cam.location-obj.location).dot(cam.rotation_euler.to_matrix() @ Vector((0,0,1)))+delta)
            dof.keyframe_insert(data_path='focus_distance',frame=frame)
            rim.location.x=8*u-4
            rim.rotation_euler=(-rim.location).to_track_quat('-Z','Y').to_euler()
            for field in ('location','rotation_euler'):
                rim.keyframe_insert(data_path=field,frame=frame)
            rim.data.energy=power
            rim.data.keyframe_insert(data_path='energy',frame=frame)
        title.frame_set(1)
    if shadow:
        # A parallel receiver stays behind the backing and the orbit accents.
        receiver=bpy.data.meshes.new('Shadow surface')
        receiver.from_pydata([(-16,-16,0),(16,-16,0),(16,16,0),(-16,16,0)],[],[(0,1,2,3)])
        receiver.update()
        plane=add('Footage shadow catcher',receiver,(0,0,-.7))
        plane.is_shadow_catcher=True
        title.cycles.samples=128
    strip=editor.new_scene(label,title,4 if motion else 3,start)
    strip.frame_final_duration=title.frame_end
    strip.blend_type='ALPHA_OVER'
    if motion:
        from math import radians
        for frame,(x,y,size,rotation,opacity) in enumerate(motion,start):
            transform=strip.transform
            transform.offset_x=width*(x/100-.5)
            transform.offset_y=height*(.5-y/100)
            transform.scale_x=transform.scale_y=size/100
            transform.rotation=-radians(rotation)
            for field in ('offset_x','offset_y','scale_x','scale_y','rotation'):
                transform.keyframe_insert(data_path=field,frame=frame)
            strip.blend_alpha=opacity/100
            strip.keyframe_insert(data_path='blend_alpha',frame=frame)
    elif title.frame_end>14:
        for frame,value in [(1,0),(6,1),(title.frame_end-6,1),(title.frame_end,0)]:
            strip.blend_alpha=value
            strip.keyframe_insert(data_path='blend_alpha',frame=start+frame-1)

    return title

def foreground_mask(scene,polygons,frames,w,h):
    from math import radians,sin,cos
    if not isinstance(polygons,list) or len(polygons)!=len(frames):
        raise ValueError('Expected one foreground polygon per frame')
    mesh=bpy.data.meshes.new('Foreground contour')
    count=0
    for frame,(polygon,(x,y,size,rotation,_)) in enumerate(zip(polygons,frames),1):
        if not isinstance(polygon,list) or not 3<=len(polygon)<=32 or (count and len(polygon)!=count):
            raise ValueError('Inconsistent foreground vertices')
        count=len(polygon)
        if frame==1:
            mesh.from_pydata([(0,0,0)]*count,[],[tuple(range(count))])
            obj=bpy.data.objects.new('Foreground holdout',mesh)
            scene.collection.objects.link(obj)
            obj.is_holdout=True
            obj.visible_shadow=False
            obj.visible_diffuse=False
            obj.visible_glossy=False
            obj.location.z=2
        # Undo the strip transform before mapping pixels into the orthographic camera.
        angle=radians(rotation)
        factor=scene.camera.data.ortho_scale/max(w,h)*100/size
        for vertex,point in zip(mesh.vertices,polygon):
            if not isinstance(point,list) or len(point)!=2 or not all(type(v) in (float,int) and 0<=v<=1 for v in point):
                raise ValueError('Invalid foreground coordinates')
            dx,dy=(point[0]-x/100)*w,(y/100-point[1])*h
            vertex.co=((dx*cos(angle)-dy*sin(angle))*factor,(dx*sin(angle)+dy*cos(angle))*factor,0)
            vertex.keyframe_insert(data_path='co',frame=frame)
    mesh.update()
    scene.render.use_motion_blur=False
    scene.frame_set(1)

def tracked_title(strips,item,w,h,total,finish,depth=False):
    first=item.get('start')
    frames=item.get('frames')
    if type(first) is not int or first<0 or not isinstance(frames,list) or not 1<=len(frames)<=2880 or first+len(frames)>total:
        raise ValueError('Invalid tracked title range')
    bounds=((0,100),(0,100),(5,300),(-180,180),(0,100))
    for row in frames:
        if not isinstance(row,list) or len(row)!=5 or any(type(v) not in (float,int) or not lo<=v<=hi for v,(lo,hi) in zip(row,bounds)):
            raise ValueError('Invalid tracked title transform')
    scene=opening_title(strips,item['text'],w,h,len(frames),start=first+1,label='Tracked title',finish=finish,motion=frames,depth=depth)
    if 'occlusion' in item:
        foreground_mask(scene,item['occlusion'],frames,w,h)

def build(manifest, output):
    root = manifest.parent.resolve()
    data = json.loads(manifest.read_text(encoding='utf8'))
    if output.exists() or output.suffix != '.blend':
        raise ValueError('Choose a new .blend output')
    if data['version'] != '3' or data['timebase'] != '24/1' or len(data['v']) != 1 or not 1 <= len(data['v'][0]) <= 1000:
        raise ValueError('Expected a single ATELIER 24 fps track')
    w,h = data['resolution']
    if not all(type(x) is int and 16 <= x <= 8192 for x in (w,h)):
        raise ValueError('Invalid frame size')
    scene = bpy.context.scene
    if scene.sequence_editor and len(scene.sequence_editor.sequences_all if hasattr(scene.sequence_editor,"sequences_all") else scene.sequence_editor.strips_all):
        raise ValueError('Start with factory settings')
    scene.name = 'ATELIER'
    scene.render.fps, scene.render.fps_base = 24, 1
    scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = w,h,100
    scene.view_settings.view_transform = 'Standard'
    scene.render.image_settings.file_format = 'FFMPEG'
    scene.render.ffmpeg.format = 'MPEG4'
    scene.render.ffmpeg.codec = 'H264'
    scene.render.ffmpeg.audio_codec = 'AAC'
    scene.render.filepath = '//atelier-render'
    editor = scene.sequence_editor_create()
    strips = editor.sequences if hasattr(editor,'sequences') else editor.strips
    cursor = 0
    for i,row in enumerate(data['v'][0]):
        name = row['src']
        path = (root/name).resolve()
        if path.parent != root or name != path.name or not path.is_file() or path.suffix.lower() not in {'.mov','.mp4','.mkv','.webm','.png','.jpg','.jpeg','.webp'}:
            raise ValueError('Missing or unsupported local media: '+name)
        n,offset = row['dur'],row['offset']
        if not all(type(x) is int for x in (n,offset,row['start'])) or row['start'] != cursor or n < 1 or offset < 0 or cursor+n > 864000:
            raise ValueError('Bad trim or discontinuous cut list')
        start = cursor+1
        def trim(strip):
            if strip.frame_duration < n+offset:
                raise ValueError('Source too short: '+name)
            strip.frame_offset_start = offset
            strip.frame_final_duration = n
            if strip.frame_final_start != start or strip.frame_final_end != start+n:
                raise ValueError('Timing mismatch')
        if path.suffix.lower() in {'.png','.jpg','.jpeg','.webp'}:
            movie = strips.new_image(name,str(path),2,start)
            movie.frame_final_duration = n
        else:
            movie = strips.new_movie(name,str(path),2,start-offset)
            if abs(movie.fps-24) > .001:
                raise ValueError('Convert video to constant 24 fps first')
            trim(movie)
        scene.timeline_markers.new('Shot %02d'%(i+1),frame=start)
        cursor += n
    # Cutaways may split picture strips while narration remains continuous.
    tracks=data.get('a') or [[]]
    if len(tracks)!=1 or len(tracks[0])>1000:
        raise ValueError('Expected one primary audio track')
    allowed={row['src'] for row in data['v'][0]}
    previous=0
    for row in tracks[0]:
        name=row['src']
        n,offset,at=row['dur'],row['offset'],row['start']
        if name not in allowed or not all(type(x) is int for x in (n,offset,at)) or n<1 or at<previous or offset<0 or at+n>cursor:
            raise ValueError('Invalid primary audio range')
        previous=at+n
        path=(root/name).resolve()
        if path.suffix.lower() in {'.png','.jpg','.jpeg','.webp'}:
            continue
        sound=strips.new_sound(name,str(path),1,at+1-offset)
        if sound.frame_duration>offset:
            sound.frame_offset_start=offset
            sound.frame_final_duration=min(n,sound.frame_duration-offset)
            sound.volume=min(1,max(0,float(row.get('volume',1))))
        else:
            strips.remove(sound)
    scene.frame_start,scene.frame_end = 1,cursor
    focus=data.get('rackFocus') is True
    style=dict(focus=focus,shadow=data.get('titleShadow') is True,finish=title_finish(data))
    if data.get('openingTitle'):
        opening_title(strips,data['openingTitle'],w,h,cursor,focus or data.get('cameraMove')=='orbit',data.get('titleDepth') is True,**style)
    title_end=min(72,cursor) if data.get('openingTitle') else 0
    captions=data.get('shotTitles',[])
    if not isinstance(captions,list) or len(captions)>32:
        raise ValueError('Use up to 32 shot titles')
    for item in captions:
        index=item['shot']
        if type(index) is not int or not 0<=index<len(data['v'][0]):
            raise ValueError('Invalid shot number')
        row=data['v'][0][index]
        first=row['start']
        if first<title_end or row['dur']<12:
            raise ValueError('Titles must be ordered, non-overlapping and at least 12 frames long')
        title_end=first+min(row['dur'],72)
        opening_title(strips,item['text'],w,h,row['dur'],focus or data.get('cameraMove')=='orbit',data.get('titleDepth') is True,first+1,'Shot %02d title'%(index+1),**style)
    if "motionTitle" in data:
        tracked_title(strips,data["motionTitle"],w,h,cursor,style["finish"],data.get("titleDepth") is True)
    scene.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=str(output),relative_remap=True)
    print('ATELIER frames:',cursor)

if __name__=='__main__':
    src,dst = sys.argv[sys.argv.index('--')+1:]
    build(Path(src).resolve(),Path(dst).resolve())
