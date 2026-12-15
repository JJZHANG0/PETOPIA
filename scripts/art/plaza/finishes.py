"""Physical finishes for the close-up models. Grain and weave use object-scale UVs."""
import math
import re
import struct
import tempfile
import zlib
from pathlib import Path

import bpy
import numpy as np

# Roughness, metalness, tile width in metres and normal-map strength.
SURFACES = {
    'Oiled timber': (.38, 0, .72, .44),
    'Honed stone': (.76, 0, .52, .34),
    'Woven canvas': (.88, 0, .19, .46),
    'Satin brass': (.32, .72, 0, 0),
    'Glazed ceramic': (.22, .04, 0, 0),
    'Enamelled metal': (.38, .29, 0, 0),
}
PATTERNS = [(re.compile(words, re.I), name) for words,name in [
    (r'brass|bronze|gilded|patinated copper|copper roof|copper hip', 'Satin brass'),
    (r'porcelain|glazed herb pot|cup • loop handle|cup • foot ring|demitasse|coffee cup stack|tea mug|pet drinking bowl|coffee surface|opaline|enamel glass|smoked .*glass', 'Glazed ceramic'),
    (r'canvas|valance|fabric panel|tailored jacket|pleated skirt|folded linen|felt brim|knit|grosgrain|waistband', 'Woven canvas'),
    (r'limestone|ashlar|travertine|plaster|limewash|sandstone|threshold tile|dressed stone|honed flags|voussoir|paving • course', 'Honed stone'),
    (r'oiled|timber|maple|bentwood|walnut|oak\b|cedar|birch|beech|elm\b|ash .*slat|wood rim|principal rafter|baluster|pergola|wooden|hardwood|back stile|roof seam', 'Oiled timber'),
    (r'enamel|carrier shell|carrier case|case shoulder|luggage binding|standing seam roof', 'Enamelled metal')
]]


def height_field(name):
    n=128
    yy,xx=np.mgrid[0:n,0:n]/n
    rng=np.random.default_rng(175)
    phase=math.tau
    if name=='Oiled timber':
        wave=yy+ .021*np.sin(phase*xx)+.010*np.cos(phase*(xx+yy*2))
        return (.58*np.sin(phase*wave*13)+.25*np.cos(phase*wave*27)+
                .14*np.sin(phase*(wave*39+xx*2))+.10*np.cos(phase*(wave*5+xx)))
    if name=='Woven canvas':
        warp=np.cos(phase*xx*16)
        weft=np.cos(phase*yy*16)
        over=.5+.5*np.cos(phase*xx*8)*np.cos(phase*yy*8)
        return (.48+.23*over)*warp+(.71-.23*over)*weft
    grains=rng.normal(0,.55,(n,n))
    return grains*.32 + sum(np.roll(grains,k,axis=i) for i in (0,1) for k in (-1,1))*.21


def normal_image(name):
    title=name+' • surface normal'
    prior=bpy.data.images.get(title)
    if prior:
        return prior
    h=height_field(name)
    dx=np.roll(h,1,1)-np.roll(h,-1,1)
    dy=np.roll(h,-1,0)-np.roll(h,1,0)
    vectors=np.stack((dx,dy,np.ones(h.shape)*1.8),axis=2)
    vectors/=np.linalg.norm(vectors,axis=2,keepdims=True)
    rgb=np.rint((vectors*.5+.5)*255).astype('uint8')
    def chunk(kind,data):
        return struct.pack('>I',len(data))+kind+data+struct.pack('>I',zlib.crc32(kind+data)&0xffffffff)
    png=(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',128,128,8,2,0,0,0))+
         chunk(b'IDAT',zlib.compress(b''.join(b'\0'+row.tobytes() for row in rgb),9))+chunk(b'IEND',b''))
    with tempfile.TemporaryDirectory() as folder:
        path=Path(folder)/(name+'.png')
        path.write_bytes(png)
        image=bpy.data.images.load(str(path))
        image.name=title
        image.colorspace_settings.name='Non-Color'
        image.pack()
        image.filepath='//'+path.name
    return image


def physical_mat(paint,name):
    key=name+' '+paint.name
    prior=bpy.data.materials.get(key)
    if prior:
        return prior
    rough,metal,scale,strength=SURFACES[name]
    mat=paint.copy()
    mat.name=key
    mat['paint_srgb']=paint.name
    mat['finish']=name
    bs=mat.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Roughness'].default_value=rough
    bs.inputs['Metallic'].default_value=metal
    if scale:
        tex=mat.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image=normal_image(name)
        norm=mat.node_tree.nodes.new('ShaderNodeNormalMap')
        norm.inputs['Strength'].default_value=strength
        mat.node_tree.links.new(tex.outputs['Color'],norm.inputs['Color'])
        mat.node_tree.links.new(norm.outputs['Normal'],bs.inputs['Normal'])
    return mat


def project_grain(obj,tile):
    data=obj.data
    uv=data.uv_layers.new(name='Artisan grain')
    coords=np.asarray([tuple(v.co[i]*obj.scale[i] for i in range(3)) for v in data.vertices])
    spans=np.ptp(coords,axis=0)
    for p in data.polygons:
        dominant=max(range(3),key=lambda i:abs(p.normal[i]))
        u,v=sorted((i for i in range(3) if i!=dominant),key=lambda i:-spans[i])
        for index in p.loop_indices:
            co=coords[data.loops[index].vertex_index]
            uv.data[index].uv=(co[u]/tile,co[v]/tile)


def apply_finishes():
    for obj in list(bpy.context.scene.objects):
        if obj.type not in ('MESH','CURVE'):
            continue
        name=next((name for pat,name in PATTERNS if pat.search(obj.name)),None)
        if not name:
            continue
        slots=list(obj.data.materials)
        if not slots or any(not m or not re.fullmatch(r'#[a-fA-F0-9]{6}',m.name) for m in slots):
            continue
        # Preserve finishes explicitly set by the sculptor for this material.
        if any(abs(m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value-.54)>.001 for m in slots):
            continue
        if obj.data.users>1:
            obj.data=obj.data.copy()
        tile=SURFACES[name][2]
        if tile and obj.type=='MESH':
            project_grain(obj,tile)
        for i,m in enumerate(slots):
            obj.data.materials[i]=physical_mat(m,name)
