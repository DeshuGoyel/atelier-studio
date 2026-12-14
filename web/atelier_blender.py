"""Import an ATELIER primary cut list into a fresh Blender session."""
import bpy, json, sys
from pathlib import Path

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
            if row in data.get('a',[[]])[0]:
                sound = strips.new_sound(name,str(path),1,start-offset)
                if sound.frame_duration > offset:
                    sound.frame_offset_start = offset
                    sound.frame_final_duration = min(n,sound.frame_duration-offset)
                    sound.volume = min(1,max(0,float(row.get('volume',1))))
                else:
                    strips.remove(sound)
        scene.timeline_markers.new('Shot %02d'%(i+1),frame=start)
        cursor += n
    scene.frame_start,scene.frame_end = 1,cursor
    scene.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=str(output),relative_remap=True)
    print('ATELIER frames:',cursor)

if __name__=='__main__':
    src,dst = sys.argv[sys.argv.index('--')+1:]
    build(Path(src).resolve(),Path(dst).resolve())
