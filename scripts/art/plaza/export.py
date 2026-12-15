"""blender -b -P scripts/art/plaza/export.py -- [asset ids | assembly]"""
import json
import math
import os
import subprocess
import tempfile
import re
import sys
from pathlib import Path

import bpy
from mathutils import Vector, Matrix

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
SOURCE = ROOT / 'art/models/central-plaza'
PUBLIC = ROOT / 'public/assets/central-plaza'
GATE = 'petopia-triple-arch'
LAYOUT = ROOT / 'src/world/plaza-layout.json'
sys.path.insert(0,str(HERE))
sys.dont_write_bytecode=True
import boutiques, cafe_salon, carrier_info, courtyard, promenade, waterworks
from finishes import apply_finishes

BUILDERS = {}
for mod in (boutiques,cafe_salon,carrier_info,courtyard,promenade,waterworks):
    BUILDERS.update(mod.BUILDERS)


def empty():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.context.scene.unit_settings.system='METRIC'


def frame(target, distance):
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active
                space.region_3d.view_rotation=Vector((-4.5,10,-5.3)).to_track_quat('-Z','Y')
                space.region_3d.view_location=target
                space.region_3d.view_distance=distance
                space.shading.color_type='MATERIAL'
                space.shading.show_cavity=True
                space.shading.cavity_type='WORLD'
                space.overlay.show_floor=False
                space.overlay.show_axis_x=False
                space.overlay.show_axis_y=False


def save_source(name):
    group=bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(group)
    for obj in list(bpy.context.scene.objects):
        for prior in list(obj.users_collection):
            prior.objects.unlink(obj)
        group.objects.link(obj)
    group.asset_mark()
    bpy.context.view_layer.update()
    corners=[obj.matrix_world @ Vector(v) for obj in group.objects for v in obj.bound_box]
    low=Vector(tuple(min(v[i] for v in corners) for i in range(3)))
    high=Vector(tuple(max(v[i] for v in corners) for i in range(3)))
    frame((low+high)/2,max(high-low)*1.55)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE/(name+'.blend')),compress=True)


def batch_paint():
    """Encode constant paint colours as vertex colours, retaining physical finishes."""
    import numpy as np
    finishes={}
    for data in {o.data for o in bpy.context.selected_objects if o.type=='MESH'}:
        if not data.materials:
            continue
        # Glass and specialist shaders remain as authored. Ordinary painted parts
        # can share a draw call when only their colour differs.
        simple=[]
        for mat in data.materials:
            bs=mat.node_tree.nodes.get('Principled BSDF') if mat and mat.use_nodes else None
            simple.append(bool(bs and re.fullmatch(r'#[0-9a-fA-F]{6}',mat.get('paint_srgb',mat.name))
                            and not bs.inputs['Base Color'].is_linked
                            and bs.inputs['Alpha'].default_value==1))
        if not all(simple):
            continue
        layer=data.color_attributes.new(name='Paint',type='BYTE_COLOR',domain='CORNER')
        polygons=np.empty(len(data.polygons),dtype=np.int32)
        counts=np.empty(len(data.polygons),dtype=np.int32)
        data.polygons.foreach_get('material_index',polygons)
        data.polygons.foreach_get('loop_total',counts)
        palette=[]
        for i,mat in enumerate(list(data.materials)):
            bs=mat.node_tree.nodes.get('Principled BSDF')
            rgb=mat.get('paint_srgb',mat.name)
            palette.append([int(rgb[j:j+2],16)/255 for j in (1,3,5)]+[1])
            key=tuple(round(bs.inputs[k].default_value,4) for k in ('Roughness','Metallic'))
            key=(*key,mat.get('finish','Paint'))
            if key not in finishes:
                finish=mat.copy()
                finish.name='%s • %.2f rough • %.2f metal'%(key[2],key[0],key[1])
                node=finish.node_tree.nodes.get('Principled BSDF')
                node.inputs['Roughness'].default_value,node.inputs['Metallic'].default_value=key[:2]
                vc=finish.node_tree.nodes.new('ShaderNodeVertexColor')
                vc.layer_name='Paint'
                finish.node_tree.links.new(vc.outputs['Color'],node.inputs['Base Color'])
                finishes[key]=finish
            data.materials[i]=finishes[key]
        colors=np.repeat(np.asarray(palette,dtype=np.float32)[polygons],counts,axis=0)
        layer.data.foreach_set('color_srgb',colors.ravel())


def export(name):
    empty()
    bpy.context.scene.name=name
    if name==GATE:
        bpy.ops.import_scene.gltf(filepath=str(SOURCE.parent/(GATE+'.glb')))
    else:
        BUILDERS[name]()
        apply_finishes()
    save_source(name)
    if name==GATE:
        return
    # The saved source keeps every component, modifier and text object editable.
    bpy.ops.object.select_all(action='SELECT')
    bpy.context.view_layer.objects.active=bpy.context.selected_objects[0]
    bpy.ops.object.convert(target='MESH')
    batch_paint()
    bpy.ops.object.join()
    obj=bpy.context.view_layer.objects.active
    # Bake the joined object's transform so asset coordinates stay metre-based.
    obj.data.transform(obj.matrix_world)
    obj.matrix_world=Matrix.Identity(4)
    obj.name=name
    # Optimise only the game copy. Quantisation comes last so each part of the
    # linked Blender source retains the geometry originally drawn by its builder.
    options=dict(export_format='GLB',export_animations=False,export_cameras=False,export_lights=False)
    with tempfile.TemporaryDirectory(dir=PUBLIC) as tmp:
        raw, reduced, final = (Path(tmp)/(s+'.glb') for s in ('raw','reduced','final'))
        bpy.ops.export_scene.gltf(filepath=str(raw),**options)
        subprocess.run([os.environ.get('GLTFPACK','gltfpack'),'-si','0.30','-se','0.002',
                        '-sp','-noq','-i',str(raw),'-o',str(reduced)],check=True)
        empty()
        bpy.ops.import_scene.gltf(filepath=str(reduced))
        bpy.ops.export_scene.gltf(filepath=str(final),export_draco_mesh_compression_enable=True,
            export_draco_mesh_compression_level=7,export_draco_position_quantization=16,**options)
        with final.open('rb') as f:
            f.seek(12)
            length=int.from_bytes(f.read(4),'little')
            f.read(4)
            document=json.loads(f.read(length))
        assert 'KHR_draco_mesh_compression' in document.get('extensionsRequired',[])
        assert document['meshes'] and all('POSITION' in prim['attributes']
                                          for m in document['meshes'] for prim in m['primitives'])
        final.replace(PUBLIC/(name+'.glb'))


def assembly():
    empty()
    scene=bpy.context.scene
    scene.name='中央广场'
    library={}
    for item in json.loads(LAYOUT.read_text()):
        name=item['asset']
        if name not in library:
            with bpy.data.libraries.load(str(SOURCE/(name+'.blend')),link=True) as (_,dst):
                dst.collections=[name]
            library[name]=dst.collections[0]
        instance=bpy.data.objects.new(item.get('island',name),None)
        scene.collection.objects.link(instance)
        instance.instance_type='COLLECTION'
        instance.instance_collection=library[name]
        instance.empty_display_size=.28
        instance.location=(item['x'],-item['z'],0)
        instance.rotation_euler.z=math.radians(item['angle'])
    frame((0,0,0),104)
    path=SOURCE/'central-plaza.blend'
    # Blender resolves linked libraries relative to the saved assembly folder.
    for lib in bpy.data.libraries:
        lib.filepath='//'+Path(lib.filepath).name
    bpy.ops.wm.save_as_mainfile(filepath=str(path),relative_remap=False,compress=True)
    bpy.ops.wm.open_mainfile(filepath=str(path))
    assert all(o.instance_collection and len(o.instance_collection.objects) for o in bpy.context.scene.objects)


if __name__=='__main__':
    SOURCE.mkdir(parents=True,exist_ok=True)
    PUBLIC.mkdir(parents=True,exist_ok=True)
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    for asset in args or [*BUILDERS,GATE,'assembly']:
        print('Building',asset,flush=True)
        assembly() if asset=='assembly' else export(asset)
