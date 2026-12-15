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
