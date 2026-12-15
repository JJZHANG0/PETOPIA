"""The paw-print café and the shell-roof grooming salon. Front elevations face -Y."""
import math
import random
from collections import defaultdict

import bpy

from kit import box, cyl, ell, material, mesh, rod, tube

PI = math.pi
TAU = 2 * PI
cos, sin = math.cos, math.sin

CREAM = "#fae7c2"
IVORY = "#ffedcb"
PLASTER = "#f4d7a8"
OAK = "#b77c4c"
HONEY = "#d69a60"
DARK = "#73472e"
BRASS = "#d9a550"
CORAL = "#e78670"
TEAL = "#73bdb2"
GLASS = "#658685"
GLOW = "#ffe19a"
SANDSTONE = ["#d6bba0", "#e0c7aa", "#cfb29a", "#e7d0b6"]


def profile(name, cx, cy, rings, color, steps=64):
    """Turn a cross section (radius, height) around its vertical axis."""
    vs = [(cx+r*cos(i*TAU/steps), cy+r*sin(i*TAU/steps), z)
          for r,z in rings for i in range(steps)]
    fs = [tuple(reversed(range(steps)))]
    for row in range(len(rings)-1):
        for i in range(steps):
            a = row*steps + i
            b = row*steps + (i+1) % steps
            fs.append((a,b,b+steps,a+steps))
    fs.append(tuple(range((len(rings)-1)*steps, len(vs))))
    obj = mesh(name, vs, fs, color)
    for poly in list(obj.data.polygons)[1:-1]:
        poly.use_smooth = True
    return obj


def face_panel(name, coords, y, depth, color, bevel=.014):
    """Extrude a counterclockwise x/z outline from the front towards the back."""
    vs = [(x,y,z) for x,z in coords] + [(x,y+depth,z) for x,z in coords]
    n = len(coords)
    fs = [tuple(range(n)), tuple(reversed(range(n,2*n)))]
    fs += [(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
    return mesh(name,vs,fs,color,bevel)


def arch_coords(x,z,w,h,round_height=None):
    r = w/2
    rise = round_height or r
    spring = z+h-rise
    return [(x-r,z),(x+r,z)] + [
        (x+r*cos(PI*i/32), spring+rise*sin(PI*i/32)) for i in range(33)]


def paw(name, center, size, color, top=False):
    x,y,z = center
    pads = [(0,-.16,.30,.22),(-.32,.12,.118,.16),(-.115,.32,.124,.17),
            (.115,.32,.124,.17),(.32,.12,.118,.16)]
    for idx,(u,v,rx,rz) in enumerate(pads):
        base = (x+u*size, y+v*size, z) if top else (x+u*size,y,z+v*size)
        radii = (rx*size,rz*size,.038*size) if top else (rx*size,.05*size,rz*size)
        pad = ell(f"{name} • {idx+1}",base,radii,color)
        if idx in (1,2,3,4):
            tilt = [.34,.12,-.12,-.34][idx-1]
            if top:
                pad.rotation_euler.z = tilt
            else:
                pad.rotation_euler.y = -tilt


def words(name,body,loc,size,col):
    curve = bpy.data.curves.new(name,"FONT")
    curve.body = body
    curve.align_x = "CENTER"
    curve.align_y = "CENTER"
    curve.space_character = 1.06
    curve.size = size
    curve.extrude = .003
    ob = bpy.data.objects.new(name,curve)
    bpy.context.collection.objects.link(ob)
    ob.location = loc
    ob.rotation_euler.x = PI/2
    curve.materials.append(material(col))
    return ob


def stone_skirt(w,d,wall_y=0):
    widths = [(-d/2+wall_y,0),(d/2+wall_y,0)]
    for j in range(2):
        z = .30+.225*j
        for face,(y,_) in enumerate(widths):
            for i in range(9+j):
                step = w/(9+j)
                x = -w/2+(i+.5)*step
                box("Limestone • stretcher course",(x,y,z),(step-.014,.13,.215),
                    SANDSTONE[(i*3+face+j)%4],.017)
        for side in (-1,1):
            for i in range(7+j):
                step = d/(7+j)
                y = wall_y-d/2+(i+.5)*step
                box("Limestone • return",(side*(w/2-.012),y,z),(.115,step-.014,.215),
                    SANDSTONE[(i+side+j)%4],.016)
    box("Cream sill band",(0,wall_y,.67),(w+.09,d+.09,.14),IVORY,.045)


def door(x,y,z,w,h):
    face_panel("Milled arched door casing",arch_coords(x,z,w,h),y,.16,OAK,.035)
    face_panel("Rebated jamb shadow",arch_coords(x,z+.035,w-.13,h-.11),y-.025,.06,DARK)
    face_panel("Oak entry leaf",arch_coords(x,z+.07,w-.21,h-.18),y-.05,.04,HONEY)
    face_panel("Door • smoked mint glass",arch_coords(x,z+.82,w-.35,h-.99),y-.063,.018,GLASS)
    box("Recessed kick panel",(x,y-.080,z+.44),(w-.36,.033,.54),OAK,.04)
    box("Door stile",(x,y-.092,z+.77),(w-.27,.05,.07),IVORY,.014)
    rod("Brushed brass pull",(x-w*.30,y-.17,z+.82),(x-w*.30,y-.17,z+1.12),.036,BRASS)
    paw("Door etching",(x,y-.089,z+h*.66),w*.55,IVORY)
    box("Entry step",(x,y-.20,z-.055),(w+.22,.59,.115),SANDSTONE[1],.044)


def side_window(x,y,z,w,h):
    """Window case projects from either east or west wall."""
    sign = 1 if x>0 else -1
    box("Side window • timber architrave",(x,y,z),(.19,w,h),OAK,.09)
    box("Side window • inner shadow",(x+sign*.10,y,z),(.05,w-.16,h-.16),DARK,.045)
    box("Side window • enamel glass",(x+sign*.135,y,z),(.035,w-.24,h-.24),GLASS,.045)
    box("Glazing bar",(x+sign*.16,y,z),(.04,.052,h-.23),HONEY,.01)
    box("Transom",(x+sign*.16,y,z+h*.19),(.04,w-.23,.045),HONEY,.008)
    box("Window ledge",(x+sign*.03,y,z-h*.5),(.39,w+.18,.11),HONEY,.023)


def flowerbox(x,y,z,w,seed):
    box("Flower trough • oak",(x,y,z+.17),(w,.37,.34),OAK,.055)
    for dx in (-.39,0,.39):
        box("Flower trough • band",(x+w*dx,y-.187,z+.17),(.034,.018,.29),HONEY,.004)
    box("Trough rim",(x,y,z+.33),(w+.045,.4,.055),HONEY,.015)
    rng = random.Random(seed)
    # A single mesh per flower/foliage colour keeps dense planting easy to move.
    batches = defaultdict(lambda: ([],[]))
    def petal(pos,scale,col):
        verts,faces = batches[col]
        sx,sy,sz = scale
        u,v,t = pos
        start = len(verts)
        verts.append((u,v,t-sz))
        for lat in (-.62,0,.62):
            for j in range(7):
                phi = TAU*j/7
                verts.append((u+sx*cos(lat)*cos(phi),v+sy*cos(lat)*sin(phi),t+sz*sin(lat)))
        verts.append((u,v,t+sz))
        for j in range(7):
            k=(j+1)%7
            faces.append((start,start+1+k,start+1+j))
            for ring in range(2):
                a=start+1+ring*7
                faces.append((a+j,a+k,a+k+7,a+j+7))
            faces.append((start+15+j,start+15+k,start+22))
    for i in range(int(w*13)):
        u = x+rng.uniform(-w*.45,w*.45)
        v = y+rng.uniform(-.145,.145)
        h = z+.41+rng.uniform(0,.09)
        petal((u,v,h-.035),(.13,.10,.087),rng.choice(["#789356","#70915a","#a0ae64"]))
        if i%2: continue
        col = rng.choice(["#f6a8a2","#ffedda","#f1868a"])
        for j in range(5):
            a=TAU*j/5
            petal((u+.047*cos(a),v+.047*sin(a),h+.049),(.050,.043,.037),col)
        petal((u,v,h+.077),(.035,.035,.027),"#eda951")
    for col,(vs,fs) in batches.items():
        ob = mesh("Trough planting",vs,fs,col)
        for p in ob.data.polygons: p.use_smooth = True


def lampshade(x,y,z,r):
    rod("Pendant • braided cord",(x,y,z+.05),(x,y,z+.49),.015,DARK)
    profile("Spun brass shade",x,y,[(r,z),(r*.89,z+.07),(r*.52,z+.15),(.045,z+.18)],BRASS,24)
    ell("Pendant • opal bulb",(x,y,z),(r*.74,r*.74,.055),GLOW)


def awning(x,y,z,w):
    n=9
    for i in range(n):
        a=x-w/2+i*w/n
        b=a+w/n
        ys=[y-.88*sin(PI*j/20) for j in range(11)]
        zs=[z-.53*(1-cos(PI*j/20)) for j in range(11)]
        verts=[(xx,yy,zz) for yy,zz in zip(ys,zs) for xx in (a,b)]
        faces=[(2*j,2*j+2,2*j+3,2*j+1) for j in range(10)]
        col = CORAL if i%2==0 else IVORY
        mesh("Canvas canopy • gore",verts,faces,col)
        outline=[(a,zs[-1]+.01)]
        outline += [(a+(b-a)*j/14,zs[-1]-.105-.115*sin(PI*j/14)) for j in range(15)]
        outline += [(b,zs[-1]+.01)]
        face_panel("Canvas canopy • scalloped hem",outline,ys[-1],.035,col,.009)


def patio_chair(cx,cy,angle):
    def p(x,y,z):
        return cx+x*cos(angle)-y*sin(angle),cy+x*sin(angle)+y*cos(angle),z
    for i in (-1,1):
        for j in (-1,1):
            rod("Bistro chair • tapered leg",p(i*.23,j*.21,.16),p(i*.17,j*.16,.62),.033,OAK)
        rod("Bentwood back stile",p(i*.21,.15,.59),p(i*.21,.22,1.13),.033,OAK)
    cyl("Round bentwood seat",p(0,0,.63),.29,.087,HONEY)
    for h in (.87,1.06):
        tube("Curved chair back",[p(.23*cos(j*PI/12),.13+.12*sin(j*PI/12),h) for j in range(13)],.045,HONEY)


def umbrella(cx,cy):
    base=.16
    profile("Parasol • iron foot",cx,cy,[(.32,base),(.32,.21),(.16,.27),(.07,.33)],DARK,32)
    rod("Parasol mast",(cx,cy,.24),(cx,cy,2.85),.042,HONEY)
    n=10; steps=10
    for i in range(n):
        vs=[]; fs=[]
        for row,(r,z) in enumerate(((.035,2.96),(.55,2.83),(1.08,2.54),(1.09,2.48))):
            for j in range(steps+1):
                t=j/steps
                a=TAU*(i+t)/n
                zz=z-(.145*sin(PI*t) if row==3 else 0)
                vs.append((cx+r*cos(a),cy+r*sin(a),zz))
        for row in range(3):
            for j in range(steps):
                a=row*(steps+1)+j
                fs.append((a,a+steps+1,a+steps+2,a+1))
        mesh("Parasol • fabric panel",vs,fs,IVORY if i%2 else CORAL)
        a=TAU*i/n
        rod("Parasol rib",(cx,cy,2.79),(cx+1.07*cos(a),cy+1.07*sin(a),2.52),.012,OAK)
    ell("Parasol finial",(cx,cy,2.99),(.07,.07,.09),BRASS)


def coffee_bar():
    x=-.74
    box("Serving alcove • rear lining",(x,-1.24,1.95),(2.78,.10,1.70),"#aa734a",.06)
    for xx in (-2.16,.70):
        box("Serving hatch • jamb",(xx,-1.64,1.96),(.13,.88,1.87),OAK,.036)
    box("Serving hatch • oak lintel",(x,-2.04,2.84),(3,.16,.16),DARK,.045)
    box("Quartz bar top",(x,-1.62,1.18),(3.0,1.38,.14),CREAM,.04)
    box("Live edge bar lip",(x,-2.29,1.18),(3.07,.12,.15),HONEY,.05)
    box("Coffee menu • wood rim",(-.25,-1.31,2.26),(.99,.085,.56),HONEY,.026)
    box("Coffee menu • chalk slate",(-.25,-1.36,2.26),(.91,.035,.49),"#354b49",.012)
    words("Coffee menu","BREW  BAR",(-.25,-1.386,2.34),.105,IVORY)
    for j in range(3):
        box("Menu price line",(-.27,-1.389,2.23-j*.061),(.46-.06*j,.012,.012),IVORY,.003)
    box("Espresso machine • plinth",(-1.66,-1.74,1.32),(.67,.44,.11),DARK,.04)
    box("Espresso machine • boiler",(-1.66,-1.56,1.55),(.63,.20,.45),GLASS,.05)
    box("Espresso machine • brass grouphead",(-1.66,-1.72,1.66),(.70,.40,.15),BRASS,.05)
    for xx in (-1.84,-1.52):
        cyl("Espresso spout",(xx,-1.84,1.54),.042,.12,DARK,12)
        cyl("Demitasse",(xx,-1.84,1.42),.067,.115,IVORY,20)
    for j in range(3):
        cyl("Coffee cup stack",(-1.04,-1.89,1.35+j*.066),.093,.123,IVORY,24)
    cyl("Bakery display foot",(-.10,-1.91,1.32),.23,.065,BRASS)
    cyl("Patisserie platter",(-.10,-1.91,1.39),.36,.055,IVORY)
    for i in range(4):
        a=i*TAU/4
        ell("Brioche",(-.10+.18*cos(a),-1.91+.14*sin(a),1.48),(.14,.10,.09),"#d8994e")
    lampshade(-1.67,-1.71,2.58,.14)


def paw_cafe():
    # The open counter occupies a deep recess between two structural wings.
    box("Shop • tiled platform",(.67,-.15,.09),(6.68,4.84,.18),SANDSTONE[1],.10)
    box("Café • plaster walls",(0,.42,1.57),(4.89,3.30,2.80),PLASTER,.14)
    box("Low counter wall",(-.73,-1.54,.65),(3.14,1.06,1.00),PLASTER,.07)
    box("Entry wing",(1.59,-1.52,1.59),(1.72,1.10,2.83),PLASTER,.095)
    box("Corner pier",(-2.32,-1.55,1.59),(.27,1.08,2.84),PLASTER,.065)
    stone_skirt(4.88,4.12)
    box("Honey oak soffit",(0,0,3.04),(5.17,4.42,.22),HONEY,.12)
    box("Dark eaves lip",(0,0,3.17),(5.28,4.51,.19),OAK,.13)
    coffee_bar()
    awning(-.74,-2.05,2.99,3.02)
    door(1.52,-2.105,.18,1.31,2.62)
    for s in (-1,1): side_window(s*2.45,.43,1.86,1.52,1.38)
    # Raised ceramic cup, rolled rim, rose stripe and swirled crema.
    profile("Cup • foot ring",0,.16,[(1.12,3.25),(1.19,3.28),(1.12,3.40)],CREAM)
    cup=[(.98,3.32),(1.16,3.36),(1.34,3.45),(1.50,3.62),(1.63,3.85),
         (1.73,4.12),(1.767,4.318),(1.79,4.43),(1.79,4.56),(1.76,4.62),
         (1.69,4.65),(1.61,4.61),(1.59,4.52)]
    porcelain = profile("Giant porcelain coffee cup",0,.16,cup,IVORY,96)
    porcelain.data.materials.append(material(CORAL))
    # Paint the stripe on the ceramic surface to keep it continuous at every mesh resolution.
    for face in porcelain.data.polygons:
        if 4.318 < face.center.z < 4.43:
            face.material_index=1
    hpts=[(1.63,.16,4.34),(1.85,.16,4.52),(2.10,.16,4.52),(2.28,.16,4.40),
          (2.34,.16,4.19),(2.28,.16,3.98),(2.09,.16,3.80),(1.83,.16,3.70),(1.56,.16,3.70)]
    # Sample a softly curved spline for the ceramic ear.
    cu=bpy.data.curves.new("Porcelain cup handle","CURVE")
    cu.dimensions="3D"; cu.resolution_u=12; cu.bevel_depth=.14; cu.bevel_resolution=4
    spline=cu.splines.new("BEZIER"); spline.bezier_points.add(len(hpts)-1)
    for bp,p in zip(spline.bezier_points,hpts):
        bp.co=p; bp.handle_left_type=bp.handle_right_type="AUTO"
    handle=bpy.data.objects.new("Cup • loop handle",cu)
    bpy.context.collection.objects.link(handle); cu.materials.append(material(IVORY))
    cyl("Latte • coffee surface",(0,.16,4.530),1.611,.035,"#c68645",96,.008)
    for k in range(3):
        pts=[]
        for j in range(65):
            t=j/64
            a=TAU*(.08+.82*t)+k*.48
            r=1.49-k*.105+.034*sin(a*3+.4)
            pts.append((r*cos(a),.16+r*sin(a),4.550))
        tube("Latte • crema swirl",pts,.012 if k%2 else .021,"#e8b572")
    paw("Latte art",(0,.13,4.570),1.99,"#ffedcf",True)
    box("Café • enamel cartouche",(-.73,-2.32,3.30),(2.48,.15,.54),CREAM,.18)
    for dx in (-1.15,1.15):
        for dz in (-.12,.12):
            ell("Biscuit sign • lobed end",(-.73+dx,-2.325,3.30+dz),(.22,.09,.18),CREAM)
    words("Café lettering","PAW  CAFÉ",(-.73,-2.405,3.30),.275,DARK)
    for xx in (-1.73,.28): paw("Café sign paw",(xx,-2.415,3.29),.34,OAK)
    # A separate tea terrace beside the shop, plus a low drinking bowl.
    cx,cy=3.22,-.81
    umbrella(cx,cy)
    cyl("Terrace table • bistro top",(cx,cy,.88),.545,.105,HONEY)
    patio_chair(cx-.16,cy-.79,PI-.3)
    patio_chair(cx+.27,cy+.76,-.31)
    cyl("Tea mug",(cx+.21,cy-.15,.99),.07,.12,IVORY)
    bowl_x,bowl_y=-2.08,-2.37
    profile("Pet drinking bowl",bowl_x,bowl_y,[(.28,.18),(.31,.19),(.25,.38),(.22,.40),(.19,.37),(.17,.29)],IVORY,32)
    cyl("Bowl water",(bowl_x,bowl_y,.355),.191,.015,TEAL,32,.003)
    paw("Bowl paw",(bowl_x,bowl_y-.264,.285),.17,DARK)


def scaled_disc(name,x,y,z,rx,ry,h,col):
    ob=cyl(name,(x,y,z),1,h,col,64,.025)
    ob.scale.x*=rx
    ob.scale.y*=ry
    return ob


def glazed_dome(name,cx,cy,eaves,rx,ry,h,rows):
    """Individually lapped fish-scale tiles follow each elliptical turret."""
    def position(phi,a,out):
        return (cx+(rx+out)*sin(phi)*cos(a),
                cy+(ry+out)*sin(phi)*sin(a),
                eaves+(h+out)*cos(phi))
    scaled_disc(name+" • fascia",cx,cy,eaves,rx+.085,ry+.085,.17,HONEY)
    scaled_disc(name+" • ivory drip edge",cx,cy,eaves+.075,rx+.091,ry+.091,.105,IVORY)
    seg=64
    levels=12
    vs=[position(max(.002,j/levels*PI/2),i*TAU/seg,0) for j in range(levels+1) for i in range(seg)]
    fs=[(j*seg+i,(j+1)*seg+i,(j+1)*seg+(i+1)%seg,j*seg+(i+1)%seg)
        for j in range(levels) for i in range(seg)]
    base=mesh(name+" • deep green roof lining",vs,fs,"#508d87")
    for p in base.data.polygons: p.use_smooth=True
    scales=defaultdict(lambda:([],[]))
    palette=["#67b1a5","#75bdb0","#70b9ad","#79c3b5","#68b2a8","#83c8b9"]
    for row in range(rows):
        dphi=PI/2/rows
        top=row*dphi+.003
        bot=(row+1)*dphi
        count=max(7,round(TAU*max(rx,ry)*sin((top+bot)*.5)/.34))
        for i in range(count):
            col=palette[(i*7+row*11+i//5)%len(palette)]
            vertices,faces=scales[col]
            offset=len(vertices)
            segments=8
            for rr in range(4):
                for j in range(segments+1):
                    t=j/segments
                    a=TAU*(i+row*.50+.012+.976*t)/count
                    # Convex tile tail sits over the following row and catches the eave light.
                    tail=bot-.38*dphi+.37*dphi*sin(PI*t)
                    if row<rows-1: tail+=dphi*.24
                    phi=top if rr==0 else (top+(tail-top)*.52 if rr==1 else tail)
                    height=(.014,.043,.059,.019)[rr]
                    vertices.append(position(phi,a,height))
            for rr in range(3):
                for j in range(segments):
                    a=offset+rr*(segments+1)+j
                    faces.append((a,a+segments+1,a+segments+2,a+1))
    for col,(vertices,faces) in scales.items():
        ob=mesh(name+" • glazed scallop tiles",vertices,faces,col)
        for p in ob.data.polygons: p.use_smooth=True
    scaled_disc(name+" • crown",cx,cy,eaves+h+.038,.22,.22,.095,TEAL)


def salon_workstation():
    x=-.77
    # Light-coloured tongue-and-groove rear lining is visible through the arch.
    box("Treatment bay • birch lining",(x,-1.06,1.86),(3.40,.14,2.28),"#d3ad7e",.04)
    for i in range(11):
        box("Bay • slatted wall joint",(x-1.52+i*.304,-1.136,1.86),(.015,.010,2.15),"#bf956b",.001)
    for x0,z in ((-1.94,1.64),(-1.88,2.18),(.43,2.14)):
        box("Oak apothecary shelf",(x0,-1.28,z),(.77,.30,.075),HONEY,.021)
        for i in range(3):
            xx=x0-.23+.22*i
            color=[IVORY,"#9ebdb4","#e6be8c"][i]
            cyl("Shampoo • bottle",(xx,-1.27,z+.16),.070,.24,color,20,.025)
            cyl("Bottle neck",(xx,-1.27,z+.294),.037,.052,IVORY,16,.012)
            box("Bottle • label",(xx,-1.344,z+.15),(.067,.012,.083),PLASTER,.008)
    # Grooming table with real scissor stand, non-slip mat and restraint arm.
    box("Scissor lift foot",(x,-1.71,.81),(1.45,.55,.09),DARK,.038)
    for yy in (-1.51,-1.90):
        for s in (-1,1):
            rod("Scissor lift • crossed brace",(x+s*.58,yy,.84),(x-s*.47,yy,1.40),.037,BRASS)
        ell("Scissor pivot",(x,yy,1.14),(.07,.044,.07),DARK)
    box("Worktable • maple edge",(x,-1.72,1.42),(1.71,.75,.12),HONEY,.052)
    box("Sage rubber grooming mat",(x,-1.72,1.49),(1.65,.73,.08),TEAL,.042)
    tube("Grooming arm",[(x-.77,-1.48,1.46),(x-.77,-1.48,2.41),
                         (x-.75,-1.48,2.46),(x+.28,-1.48,2.46)],.028,DARK)
    strap=[(x+.24+.066*sin(j*TAU/28),-1.48,2.225+.190*cos(j*TAU/28)) for j in range(28)]
    tube("Grooming loop",strap,.014,OAK,True)
    # Freestanding dryer on a wheeled tripod.
    dx,dy=.51,-1.72
    for i in range(3):
        a=TAU*i/3
        end=(dx+.22*cos(a),dy+.22*sin(a),.81)
        rod("Dryer • tripod",(dx,dy,.91),end,.024,DARK)
        ell("Rubber caster",end,(.054,.044,.05),DARK)
    rod("Dryer • telescopic post",(dx,dy,.83),(dx,dy,1.82),.032,BRASS)
    rod("Blow dryer • nozzle",(dx-.24,dy,1.88),(dx+.11,dy,2.04),.095,CREAM)
    rod("Blow dryer • end cap",(dx+.10,dy,2.04),(dx+.16,dy,2.06),.092,DARK)
    for i in range(3): lampshade(-1.64+i*.86,-1.60,2.61,.145)


def grooming_salon():
    box("Salon • limestone platform",(0,0,.095),(6.65,4.63,.19),SANDSTONE[1],.105)
    box("Salon • rear body",(0,.50,1.66),(6.25,3.11,2.99),PLASTER,.13)
    box("East entrance tower",(2.02,-1.54,1.64),(2.22,1.08,2.98),PLASTER,.095)
    box("West turret • pier",(-2.77,-1.54,1.64),(.72,1.09,2.98),PLASTER,.11)
    box("Shopfront • low wall",(-.76,-1.54,.45),(3.5,1.12,.60),PLASTER,.035)
    stone_skirt(6.22,4.14)
    for s in (-1,1):
        box("Elm corner pilaster",(s*3.03,-1.94,1.90),(.16,.20,2.52),OAK,.034)
        side_window(s*3.12,.26,1.87,1.53,1.44)
    door(2.06,-2.12,.20,1.39,2.68)
    salon_workstation()
    for cx in (-2.41,.87):
        box("Gallery • fluted post",(cx,-1.99,1.74),(.17,.23,1.99),HONEY,.042)
        box("Gallery • post foot",(cx,-1.99,.84),(.25,.31,.21),OAK,.025)
        for dx in (-.049,.049):
            box("Gallery • moulding",(cx+dx,-2.115,1.71),(.023,.026,1.57),IVORY,.007)
    # Three overlapping domes. A lower gabled oriel frames the shop window.
    glazed_dome("West turret",-2.12,.03,2.97,1.18,2.10,.97,5)
    glazed_dome("East turret",2.08,.03,3.02,1.21,2.12,1.09,5)
    glazed_dome("Great shell roof",-.29,.18,3.17,2.14,2.07,1.76,8)
    x=-.76; r=1.77; rise=1.02; spring=2.67
    border=[(x-r,spring-.11),(x+r,spring-.11)]+[(x+r*cos(i*PI/40),spring+rise*sin(i*PI/40)) for i in range(41)]
    # Exposed tympanum rests over a fully open front bay.
    face_panel("Gallery gable",border,-2.15,.58,HONEY,.032)
    for t,rad,col,yy in ((0,.104,IVORY,-2.19),(-.105,.048,DARK,-2.2)):
        arc=[(x+(r+t)*cos(PI*i/48),yy,spring+(rise+t)*sin(PI*i/48)) for i in range(49)]
        tube("Curved oak and cream architrave",arc,rad,col)
    inner= [(x-r+.11,-2.198,2.43+i*.012) for i in range(16)] + [
        (x+(r-.11)*cos(PI-i*PI/40),-2.198,2.61+.49*sin(i*PI/40)) for i in range(41)] + [
        (x+r-.11,-2.198,2.61-i*.012) for i in range(16)]
    tube("Shop window • arched trim",inner,.064,OAK)
    # Emblem and painted shop name.
    for rr,depth,col,yy in ((.42,.13,OAK,-2.16),(.355,.095,BRASS,-2.238),(.295,.055,HONEY,-2.30)):
        ob=cyl("Salon • paw medallion",(x,yy,3.69),rr,depth,col,48,.022)
        ob.rotation_euler.x=PI/2
    paw("Embossed salon paw",(x,-2.344,3.68),.62,IVORY)
    box("Salon • sign board",(x,-2.277,3.12),(1.98,.115,.36),IVORY,.11)
    words("Salon lettering","GROOMING  SALON",(x,-2.346,3.12),.177,DARK)
    flowerbox(-1.92,-2.23,.69,.96,713)
    flowerbox(.42,-2.23,.69,1.05,501)
    # Back facade with double-pane service window and modest timber belt.
    box("Rear window frame",(-.37,2.078,1.9),(1.67,.15,1.13),OAK,.095)
    box("Rear window glass",(-.37,2.16,1.9),(1.45,.05,.94),GLASS,.05)
    box("Rear glazing bar",(-.37,2.193,1.9),(.055,.028,.93),HONEY,.01)
    box("Rear sill",(-.37,2.12,1.33),(1.82,.29,.096),HONEY,.035)


BUILDERS={"paw-cafe":paw_cafe,"grooming-salon":grooming_salon}
