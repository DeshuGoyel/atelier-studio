"""blender -b --factory-startup --python-exit-code 1 --python tests/blender_titles.py"""
import bpy
import runpy
from pathlib import Path

bridge=runpy.run_path(str(Path(__file__).resolve().parents[1]/'web'/'atelier_blender.py'))
finish=bridge['title_finish']
assert finish({})[0]=='Warm brass'
assert finish({'titleFinish':'silver'})[0]=='Brushed silver'
brand=finish({'titleFinish':'custom','titleTint':'#0080ff'})
assert abs(brand[1][1]-.21586)<.0001
for bad in ['red','#ffe','#1234567',None]:
    try:
        finish({'titleFinish':'custom','titleTint':bad})
    except ValueError:
        continue
    raise AssertionError('Invalid colour accepted')
editor=bpy.context.scene.sequence_editor_create()
strips=editor.sequences if hasattr(editor,'sequences') else editor.strips
title=bridge['opening_title']
title(strips,'Legacy',360,640,48)
title(strips,'Brand',360,640,48,True,True,49,'Shot',True,True,brand)
legacy=bpy.data.scenes['ATELIER • Opening title']
assert not any(obj.type=="MESH" and obj.is_shadow_catcher for obj in legacy.objects)
assert legacy.cycles.samples==12
shot=bpy.data.scenes['ATELIER • Shot']
assert sum(obj.type=="MESH" and obj.is_shadow_catcher for obj in shot.objects)==1
assert shot.camera.data.dof.use_dof
assert shot.render.film_transparent and shot.cycles.samples==128
assert next(obj for obj in shot.objects if obj.type=='FONT').active_material.name=='Brand enamel'
print('Blender title checks passed')
tracked=bridge['tracked_title']
tracked(strips,dict(text='Motion',start=9,frames=[[50,50,100,0,100],[75,25,120,30,60]]),360,640,12,brand)
strip=strips['Tracked title']
assert strip.channel==4 and strip.frame_final_start==10 and strip.frame_final_duration==2
bpy.context.scene.frame_set(10)
assert strip.transform.offset_x==0
bpy.context.scene.frame_set(11)
assert strip.transform.offset_x==90 and strip.transform.offset_y==160
assert abs(strip.transform.rotation+.523599)<.001 and abs(strip.blend_alpha-.6)<.001
try:
    tracked(strips,dict(text='Invalid',start=0,frames=[[50,101,100,0,100]]),360,640,12,brand)
except ValueError:
    pass
else:
    raise AssertionError('Out of range position accepted')
print('Tracked title checks passed')
foreground=bridge['foreground_mask']
motion=bpy.data.scenes['ATELIER • Tracked title']
points=[[.5,0],[1,0],[1,1],[.5,1]]
frames=[[50,50,100,0,100],[75,25,120,30,60]]
foreground(motion,[points,points],frames,360,640)
mask=next(o for o in motion.objects if o.is_holdout and o.type=='MESH')
assert abs(mask.data.vertices[0].co.y-5)<.001
motion.frame_set(2)
assert mask.data.vertices[0].co.x < -1.9
try:
    foreground(motion,[points,points[:2]],frames,360,640)
except ValueError:
    pass
else:
    raise AssertionError('Invalid contour accepted')
print('Foreground holdout checks passed')
