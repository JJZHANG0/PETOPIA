"""Metre-scale modelling primitives. All supplied colours are display sRGB."""
import math
import bpy
from mathutils import Vector


def material(color):
    if isinstance(color, bpy.types.Material):
        return color
    name = str(color)
    existing = bpy.data.materials.get(name)
    if existing:
        return existing
    rgb = tuple(int(name.lstrip('#')[i:i+2], 16) / 255 for i in (0, 2, 4))
    rgba = tuple(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in rgb) + (1,)
    m = bpy.data.materials.new(name)
    m.diffuse_color = rgba
    m.use_nodes = True
    bs = m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = rgba
    bs.inputs['Roughness'].default_value = .54
    return m


def mesh(name, verts, faces, color, bevel=0):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    data.materials.append(material(color))
    if bevel > 0:
        mod = obj.modifiers.new('Soft edges', 'BEVEL')
        mod.width = bevel
        mod.segments = 3
        mod = obj.modifiers.new('Face normals', 'WEIGHTED_NORMAL')
        mod.keep_sharp = True
    return obj


def box(name, loc, size, color, bevel=.04):
    x, y, z = (a / 2 for a in size)
    verts = [(a,b,c) for c in (-z,z) for a,b in ((-x,-y),(x,-y),(x,y),(-x,y))]
    obj = mesh(name, verts, [(3,2,1,0),(4,5,6,7)] +
               [(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)], color, bevel)
    obj.location = loc
    return obj


def cyl(name, loc, radius, depth, color, vertices=32, bevel=.025):
    verts = [(radius*math.cos(i*math.tau/vertices),radius*math.sin(i*math.tau/vertices),z)
             for z in (-depth/2,depth/2) for i in range(vertices)]
    faces = [(i,(i+1)%vertices,vertices+(i+1)%vertices,vertices+i) for i in range(vertices)]
    obj = mesh(name,verts,faces+[tuple(reversed(range(vertices))),tuple(range(vertices,2*vertices))],color,bevel)
    for p in list(obj.data.polygons)[:vertices]:
        p.use_smooth = True
    obj.location = loc
    return obj


def ell(name,loc,radii,color):
    mat = material(color)
    key = 'Ovoid • '+mat.name
    data = bpy.data.meshes.get(key)
    if data is None:
        n, rows = 16, 10
        verts = [(math.sin(j*math.pi/rows)*math.cos(i*math.tau/n),
                  math.sin(j*math.pi/rows)*math.sin(i*math.tau/n),
                  -math.cos(j*math.pi/rows)) for j in range(1,rows) for i in range(n)]
        hi = len(verts)
        verts.extend([(0,0,-1),(0,0,1)])
        faces = [(hi,(i+1)%n,i) for i in range(n)]
        faces += [(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(rows-2) for i in range(n)]
        faces += [((rows-2)*n+i,(rows-2)*n+(i+1)%n,hi+1) for i in range(n)]
        obj = mesh(name,verts,faces,mat)
        obj.data.name = key
        for p in obj.data.polygons:
            p.use_smooth = True
    else:
        obj = bpy.data.objects.new(name,data)
        bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.scale = radii
    return obj


def rod(name,a,b,radius,color):
    delta = Vector(b)-Vector(a)
    obj = cyl(name,(Vector(a)+Vector(b))/2,radius,delta.length,color,16,min(radius*.18,.02))
    obj.rotation_euler = delta.to_track_quat('Z','Y').to_euler()
    return obj


def tube(name,points,radius,color,cyclic=False):
    pts = list(points)
    c = bpy.data.curves.new(name,'CURVE')
    c.dimensions = '3D'
    c.bevel_depth = radius
    c.bevel_resolution = 2
    c.use_fill_caps = True
    s = c.splines.new('POLY')
    s.points.add(len(pts)-1)
    for p, coords in zip(s.points,pts):
        p.co = (*coords,1)
    s.use_cyclic_u = cyclic
    obj = bpy.data.objects.new(name,c)
    bpy.context.collection.objects.link(obj)
    c.materials.append(material(color))
    return obj
