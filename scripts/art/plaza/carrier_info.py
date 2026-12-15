"""Mint carrier atelier and garden information desk, dimensions in metres."""
import math
import random

import bpy
from kit import box, cyl, ell, material, mesh, rod, tube

C = math.cos
S = math.sin
PI = math.pi
CREAM = '#f6dfb5'
LIGHT = '#fff0cf'
HONEY = '#b27b47'
WOOD = '#976339'
OAK = '#c79058'
BRASS = '#daa750'
INK = '#443f35'
GREEN = '#a6c49c'
GREEN_EDGE = '#6f9277'
SAGE = '#859e64'
MOSS = '#657c4d'
PLASTER = '#f0dcba'
BRICK = ['#c9ae89', '#d7bb96', '#cfb18d', '#e0c3a2']
LINEN = ['#d8a157', '#a0bdb4', '#d98e8b', '#c5abce', '#82a6ba', '#efe0b9']


def rr(w, h, r, steps=8):
    """Counterclockwise radiused perimeter in a local plane."""
    a, b = w / 2, h / 2
    r = min(r, a - .001, b - .001)
    pts = []
    for x, y, start in [(a-r, b-r, 0), (-a+r, b-r, 90),
                        (-a+r, -b+r, 180), (a-r, -b+r, 270)]:
        for n in range(steps + 1):
            phi = math.radians(start + 90 * n / steps)
            pts.append((x + r*C(phi), y + r*S(phi)))
    return pts


def xyz(side, u, d, z):
    return {'f': (u, -d, z), 'r': (d, u, z), 'b': (-u, d, z),
            'l': (-d, -u, z)}[side]


def outline(name, side, center, d, points, thick, col, bevel=.012):
    u, z = center
    coords = [xyz(side, u + a, dep, z + b)
              for dep in (d-thick/2, d+thick/2) for a, b in points]
    n = len(points)
    faces = [tuple(reversed(range(n))), tuple(range(n, 2*n))]
    faces.extend((i, (i+1)%n, n+(i+1)%n, n+i) for i in range(n))
    return mesh(name, coords, faces, col, bevel)


def panel(name, side, u, d, z, w, h, r, thick, col, bevel=.012):
    return outline(name, side, (u,z), d, rr(w,h,r), thick, col, bevel)


def ring(name, side, u, d, z, w, h, r, rim, thick, col):
    outer = rr(w,h,r)
    inner = rr(w-2*rim,h-2*rim,max(.01,r-rim))
    n = len(outer)
    loops = [outer, inner, inner, outer]
    depths = [d+thick/2, d+thick/2, d-thick/2, d-thick/2]
    verts = [xyz(side,u+x,y,z+v) for loop,y in zip(loops,depths) for x,v in loop]
    faces = []
    for loop in range(4):
        a = n*loop
        b = n*((loop+1)%4)
        faces.extend((a+i, a+(i+1)%n, b+(i+1)%n, b+i) for i in range(n))
    return mesh(name,verts,faces,col,min(rim*.17,.018))


def plate(name,x,y,z,w,h,depth,r,col):
    pts = rr(w,h,r)
    verts = [(x+a,y+b,z+dz) for dz in (-depth/2,depth/2) for a,b in pts]
    n=len(pts)
    faces=[tuple(reversed(range(n))),tuple(range(n,2*n))]
    faces += [(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
    return mesh(name,verts,faces,col,min(depth*.22,.03))


def glazing():
    name = 'Atelier • low-reflection window glass'
    prior = bpy.data.materials.get(name)
    if prior is not None:
        return prior
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (.62,.84,.85,.13)
    mat.use_nodes=True
    principled=mat.node_tree.nodes.get('Principled BSDF')
    principled.inputs['Base Color'].default_value=(.69,.85,.83,1)
    principled.inputs['Alpha'].default_value=.13
    principled.inputs['Roughness'].default_value=.19
    if hasattr(mat,'surface_render_method'):
        mat.surface_render_method='DITHERED'
    elif hasattr(mat,'blend_method'):
        mat.blend_method='BLEND'
    return mat


def glass(name,side,u,d,z,w,h,r):
    # One pane avoids doubled transparency and dark overlap at the shop door.
    return mesh(name,[xyz(side,u+x,d,z+y) for x,y in rr(w,h,r)],
                [tuple(range(len(rr(w,h,r))))],glazing())


def paw(side,u,d,z,scale,colour):
    for x,y,w,h,angle in [(0,-.10,.23,.16,0),(-.235,.075,.091,.12,24),
                           (-.09,.23,.096,.13,8),(.09,.23,.096,.13,-8),
                           (.235,.075,.091,.12,-24)]:
        obj=ell('Raised paw enamel',xyz(side,u+x*scale,d,z+y*scale),
                (w*scale,.034*scale,h*scale) if side in ('f','b') else
                (.034*scale,w*scale,h*scale),colour)
        if side in ('f','b'):
            obj.rotation_euler.y=math.radians(angle)


def floor_tiles(width,depth):
    plate('Rounded limestone footing',0,0,.095,width,depth,.19,.24,BRICK[0])
    nx,ny=9,7
    for i in range(nx):
        for j in range(ny):
            x=(i+.5-nx/2)*(width-.14)/nx
            y=(j+.5-ny/2)*(depth-.14)/ny
            box('Travertine paver',(x,y,.20),((width-.14)/nx-.018,
                (depth-.14)/ny-.018,.085),BRICK[(i*3+j*7)%4],.014)


def masonry(side,d,start,end):
    for row in range(2):
        p=start
        i=0
        while p+0.005<end:
            width=min(end-p,.71 if i or not row else .355)
            size=(width-.012,.115,.22) if side in ('b','f') else (.115,width-.012,.22)
            box('Split-face limestone block',xyz(side,p+width/2,d,.355+.239*row),
                size,BRICK[(i+row*3)%4],.023)
            i+=1
            p+=width


def window(name,side,u,d,z,w,h):
    panel(name+' • dark recess',side,u,d,z,w,h,.23,.08,INK)
    panel(name+' • interior',side,u,d+.05,z,w-.14,h-.14,.17,.025,'#ba9264')
    ring(name+' • wood reveal',side,u,d+.12,z,w+.11,h+.11,.27,.10,.20,OAK)
    # Merchandise sits inside the deep projecting timber jamb.
    for row in range(2):
        level=z-h*.31+row*h*.43
        path=[xyz(side,u-w*.42,d+.13,level),xyz(side,u+w*.42,d+.13,level)]
        rod('Shelf brass nosing',*path,.026,BRASS)
        for k in range(3):
            pos=u+(k-1)*w*.25
            for layer in range(2+(k+row)%2):
                panel('Folded parcel',side,pos,d+.10,level+.069+layer*.09,
                    w*.19,.09,.03,.092,LINEN[(layer+k+row)%6],.012)
    glass(name+' • glazing',side,u,d+.226,z,w-.1,h-.1,.18)
    tube('Window centre muntin',[xyz(side,u,d+.232,z-h*.46),
         xyz(side,u,d+.232,z+h*.46)],.026,INK)


def planter(x,y,width,seed):
    rng=random.Random(seed)
    box('Cedar window box',(x,y,.40),(width,.55,.42),OAK,.05)
    for i in range(max(4,int(width/.16))):
        count=max(4,int(width/.16))
        box('Vertical cedar stave',(x+width*((i+.5)/count-.5),y-.275,.4),
            (width/count-.012,.028,.38),[OAK,HONEY][i%2],.008)
    box('Window box rim',(x,y,.61),(width+.07,.60,.095),HONEY,.03)
    ell('Dense evergreen pillow',(x,y,.65),(width*.49,.27,.18),'#67824b')
    # A single mesh of individual folded leaves and cupped flowers per box.
    verts=[]; faces=[]; indices=[]
    def polygon(points,mat):
        i=len(verts)
        verts.extend(points)
        faces.append(tuple(range(i,i+len(points))))
        indices.append(mat)
    for i in range(int(width*33)):
        xx=x+rng.uniform(-.48,.48)*width; yy=y+rng.uniform(-.24,.24)
        zz=.68+rng.uniform(.015,.17)
        a=rng.random()*2*PI; l=rng.uniform(.09,.18)
        dx=C(a); dy=S(a)
        base=(xx,yy,zz)
        tip=(xx+dx*l,yy+dy*l,zz+rng.uniform(-.09,.06))
        ridge=(xx+dx*l*.48,yy+dy*l*.48,zz+.035)
        for sign,mat in [(1,0),(-1,1)]:
            mid=(ridge[0]-.042*dy*sign,ridge[1]+.042*dx*sign,ridge[2]-.024)
            polygon([base,mid,tip,ridge],mat)
    for i in range(int(width*13)):
        xx=x+rng.uniform(-.45,.45)*width; yy=y+rng.uniform(-.18,.18)
        zz=.81+rng.uniform(0,.115); color=2+i%3
        for k in range(5):
            a=2*PI*k/5+i
            pts=[(xx,yy,zz)]
            for off in [-1.16,-.62,0,.62,1.16]:
                dist=.026+.035*C(off)
                pts.append((xx+C(a+off*.48)*dist,yy+S(a+off*.48)*dist,
                            zz+.025*dist/.061-.01*abs(off)))
            polygon(pts,color)
        polygon([(xx+.024*C(k*PI/3),yy+.024*S(k*PI/3),zz+.03) for k in range(6)],5)
    obj=mesh('Garden planting • leaves and primroses',verts,faces,'#59854b')
    for color in ['#7c9d52','#f5dfc6','#db8298','#f7bd8e','#e3b44d']:
        obj.data.materials.append(material(color))
    for face,idx in zip(obj.data.polygons,indices):
        face.material_index=idx


def downlight(x,y,z):
    cyl('Recessed light bezel',(x,y,z),.14,.05,BRASS,24,.012)
    cyl('Opal glass lamp',(x,y,z-.034),.113,.028,'#ffedb5',24,.012)


def knit(x,y,z,s,col):
    # Shaped body, flared sleeve ends, shirt collar and small central placket.
    pts=[(-.19,.29),(-.29,.25),(-.47,.015),(-.33,-.07),(-.22,.05),
         (-.24,-.31),(.24,-.31),(.22,.05),(.33,-.07),(.47,.015),(.29,.25),(.19,.29)]
    outline('Pet knit • shaped body','f',(x,z),-y,[(a*s,b*s) for a,b in pts],.085*s,col)
    for side in [-1,1]:
        outline('Folded knit collar','f',(x,z),-y+.05*s,
                [(0,.17*s),(side*.14*s,.30*s),(side*.21*s,.23*s),
                 (side*.09*s,.11*s)],.028*s,CREAM)
    tube('Button placket',[(x,y-.053*s,z+.15*s),(x,y-.053*s,z-.26*s)],.01*s,HONEY)
    for off in [.08,-.04,-.16]:
        ell('Horn button',(x+.014*s,y-.066*s,z+off*s),(.017*s,.012*s,.017*s),BRASS)
    tube('Brass clothes hanger',[(x-.17*s,y,z+.29*s),(x,y,z+.37*s),
         (x+.16*s,y,z+.29*s)],.014*s,BRASS)
    tube('Hanger hook',[(x,y,z+.36*s),(x,y,z+.415*s),(x+.045*s,y,z+.45*s),
        (x+.067*s,y,z+.43*s)],.012*s,BRASS)


def puppy(x,y,z,scale,coat,fur,pointy=True):
    def v(a,b,c): return (x+a*scale,y+b*scale,z+c*scale)
    def oval(name,center,radii,col):
        return ell(name,v(*center),tuple(n*scale for n in radii),col)
    for k in [-1,1]:
        for j in [-1,1]:
            oval('Porcelain mannequin • leg',(k*.155,j*.17,.22),(.089,.096,.22),fur)
            oval('Sculpted small paw',(k*.155,j*.17-.025,.085),(.096,.125,.078),CREAM)
    oval('Tailored raincoat',(0,.04,.53),(.254,.34,.29),coat)
    oval('Contrasting bib',(0,-.228,.50),(.167,.041,.20),CREAM)
    oval('Porcelain puppy head',(0,-.185,.89),(.273,.248,.255),fur)
    oval('Rounded muzzle',(0,-.395,.835),(.17,.116,.112),CREAM)
    oval('Nose',(0,-.49,.87),(.065,.04,.044),INK)
    for k in [-1,1]:
        oval('Glass eye',(k*.124,-.394,.943),(.036,.029,.04),INK)
        oval('Pin light in eye',(k*.124-.009,-.42,.956),(.010,.007,.010),LIGHT)
        if pointy:
            coords=[v(k*a,b,c) for a,b,c in [(.09,-.23,1.055),(.27,-.23,1.0),
                (.25,-.14,1.31),(.16,-.04,1.045)]]
            faces=[(0,1,2),(2,1,3),(2,3,0),(0,3,1)]
            mesh('Pricked porcelain ear',coords,faces if k>0 else [f[::-1] for f in faces],fur,.025*scale)
            coords=[v(k*a,b,c) for a,b,c in [(.14,-.231,1.065),(.235,-.231,1.04),(.236,-.17,1.236)]]
            mesh('Rosy ear interior',coords,[(0,1,2) if k>0 else (2,1,0)],'#d79b84')
        else:
            oval('Silky floppy ear',(k*.237,-.16,.87),(.107,.117,.23),HONEY)
    tube('Raincoat collar',[v(.215*C(a*PI/14),-.14+.17*S(a*PI/14),.707)
                for a in range(28)],.030*scale,CREAM,True)
    oval('Tail button',(0,.335,.59),(.078,.086,.09),fur)


def carrier_roof():
    # Smoothly lofted luggage shell. The front and rear vent openings have
    # solid return walls and recessed dark interiors, including at oblique views.
    def half(t):
        return 3.19-.58*(1-C(t)),2.27-.51*(1-C(t)),3.57+.97*S(t)
    bevel=.43
    rings=16
    ts=[i*PI/(2*rings) for i in range(rings+1)]
    for corner in range(4):
        vv=[]; ff=[]
        for t in ts:
            w,h,z=half(t)
            for k in range(9):
                a=(corner+k/8)*PI/2
                sx=1 if corner in (0,3) else -1
                sy=1 if corner in (0,1) else -1
                vv.append((sx*(w-bevel)+bevel*C(a),sy*(h-bevel)+bevel*S(a),z))
        for j in range(rings):
            for k in range(8):
                i=9*j+k;ff.append((i,i+1,i+10,i+9))
        mesh('Moulded quarter • rounded case shoulder',vv,ff,GREEN)
    for sign in [-1,1]:
        vv=[];ff=[]
        for t in ts:
            w,h,z=half(t)
            vv.extend([(sign*w,-h+bevel,z),(sign*w,h-bevel,z)])
        for j in range(rings):
            q=2*j; f=(q,q+1,q+3,q+2)
            ff.append(f if sign==1 else tuple(reversed(f)))
        mesh('Side of curved carrier shell',vv,ff,GREEN)
    for sign in [-1,1]:
        def vp(x,t,inset=0):
            w,h,z=half(t)
            return (x,sign*(h-inset),z)
        vv=[];ff=[]
        def quad(*points):
            i=len(vv);vv.extend(points)
            ff.append(tuple(range(i,i+4)) if sign==-1 else tuple(reversed(range(i,i+4))))
        span=1.93
        for a,b in zip(ts,ts[1:]):
            for side in [-1,1]:
                lefta,righta=sorted([side*span,side*(half(a)[0]-bevel)])
                leftb,rightb=sorted([side*span,side*(half(b)[0]-bevel)])
                quad(vp(lefta,a),vp(righta,a),vp(rightb,b),vp(leftb,b))
        for n in range(7):
            xa=-span+2*span*n/7;xb=xa+2*span/7;xc=(xa+xb)/2
            ticks=[0,.12,.225,.25,.29,.34,.39,.5,.62,.75,.88,.94,.99,1.03,1.055,1.08,1.2,1.35,PI/2]
            edge=[]
            for t in ticks:
                frac=max(0,min(1,(t-.225)/.165,(1.08-t)/.20))
                rw=.114*math.sqrt(max(0,1-(1-frac)**2))
                edge.append(rw)
            contour=[]
            for j,(a,b) in enumerate(zip(ticks,ticks[1:])):
                l=edge[j];m=edge[j+1]
                if not l and not m:
                    quad(vp(xa,a),vp(xb,a),vp(xb,b),vp(xa,b))
                    continue
                quad(vp(xa,a),vp(xc-l,a),vp(xc-m,b),vp(xa,b))
                quad(vp(xc+l,a),vp(xb,a),vp(xb,b),vp(xc+m,b))
                quad(vp(xc-l,a),vp(xc-l,a,.09),vp(xc-m,b,.09),vp(xc-m,b))
                quad(vp(xc+l,a,.09),vp(xc+l,a),vp(xc+m,b),vp(xc+m,b,.09))
                # The dark insert falls behind the rim.
                contour.extend([vp(xc-l,a,.092),vp(xc+l,a,.092),
                                vp(xc+m,b,.092),vp(xc-m,b,.092)])
            mesh('Deep carrier vent',contour,[tuple(range(i,i+4)) for i in range(0,len(contour),4)],'#364736')
        mesh('Perforated carrier shell',vv,ff,GREEN)
    w,h,z=half(PI/2)
    plate('Crown of carrier case',0,0,z,2*w,2*h,.035,bevel,GREEN)
    plate('Broad luggage binding',0,0,3.56,6.48,4.64,.235,.49,CREAM)
    # Lift handle, with soft radiused corners and contrasting grip.
    for x in [-1.53,1.53]:
        plate('Handle fixing plate',x,0,4.56,.52,.50,.09,.15,GREEN_EDGE)
        for y in [-.17,.17]:
            cyl('Brass rivet',(x,y,4.615),.042,.023,BRASS,16,.007)
    line=[(-1.53,0,4.57),(-1.53,0,4.74)]
    for j in range(13):
        a=PI-PI*j/24
        line.append((-1.07+.46*C(a),0,4.74+.46*S(a)))
    line.append((1.07,0,5.20))
    for j in range(1,13):
        a=PI/2-PI*j/24
        line.append((1.07+.46*C(a),0,4.74+.46*S(a)))
    line.append((1.53,0,4.57))
    tube('Bent ivory carry handle',line,.154,CREAM)
    rod('Leather padded handle',(-.91,0,5.20),(.91,0,5.20),.185,GREEN_EDGE)
    for x in [-.9,.9]:
        rod('Grip binding',(x-.031,0,5.2),(x+.031,0,5.2),.185,'#89a888')


def carrier():
    floor_tiles(6.38,4.72)
    # Fully enclosed shell with an open front and a working depth showroom.
    box('Back interior wall',(0,2.06,1.89),(6.12,.19,3.33),GREEN,.09)
    box('West shell wall',(-2.99,0,1.89),(.23,4.17,3.33),GREEN,.08)
    box('East shell wall',(2.99,0,1.89),(.23,4.17,3.33),GREEN,.08)
    for side in ('r','l'):
        masonry(side,3.10,-2.10,2.10)
        panel('Lower protective binding',side,0,3.10,.77,4.30,.16,.07,.10,CREAM)
        for j in range(3):
            panel('Side vent welt',side,1.16,3.11,1.56+j*.21,1.01,.123,.06,.05,GREEN_EDGE)
            panel('Slotted side vent',side,1.16,3.144,1.56+j*.21,.91,.075,.036,.023,'#3d5541')
    masonry('b',2.165,-3.01,3.01)
    panel('Rear binding','b',0,2.18,.77,6.05,.16,.07,.10,CREAM)
    window('Rear display','b',0,2.20,2.08,3.22,1.43)
    panel('Side service door reveal','r',-.67,3.13,1.67,1.34,2.86,.27,.14,CREAM)
    panel('Glazed stockroom door','r',-.67,3.21,1.65,1.12,2.70,.20,.07,INK)
    panel('Stockroom glass','r',-.67,3.254,1.99,.86,1.72,.14,.027,'#9fa99b')
    panel('Door kickplate','r',-.67,3.26,.68,.87,.39,.05,.025,GREEN_EDGE)
    tube('Stockroom door pull',[xyz('r',-.28,3.26,1.16),xyz('r',-.28,3.34,1.16),
          xyz('r',-.28,3.34,1.57),xyz('r',-.28,3.26,1.57)],.023,BRASS)
    ring('Deep rounded storefront surround','f',0,2.115,1.94,6.23,3.56,.42,.18,.22,GREEN_EDGE)
    ring('Champagne glazing gasket','f',0,2.225,1.92,5.96,3.32,.30,.060,.057,CREAM)
    for x in [-1.92,1.92]:
        glass('Glazed display bay','f',x,2.15,1.86,2.02,3.09,.12)
        box('Display stage',(x,-1.23,.42),(1.88,1.39,.31),CREAM,.13)
        cyl('Beech display plinth',(x,-1.25,.62),.64,.18,HONEY,40,.05)
    puppy(-1.94,-1.28,.71,1.1,'#dfae53','#c89060',False)
    puppy(1.90,-1.23,.71,1.04,'#7198af','#b5a391',True)
    for x in [-.45,.45]:
        ring('Entry • slender cast bronze frame','f',x,2.22,1.82,.91,3.14,.045,.055,.09,INK)
        glass('Entry glazing','f',x,2.22,1.82,.79,3.02,.035)
        xx=x*.28
        tube('Polished entry pull',[(xx,-2.26,1.27),(xx,-2.36,1.3),
             (xx,-2.36,1.78),(xx,-2.26,1.81)],.032,BRASS)
    box('Limestone threshold',(0,-2.37,.15),(2.04,.57,.22),BRICK[2],.051)
    for x in [-2.0,0,2.0]:
        box('Cabinet back',(x,1.76,1.91),(1.87,.15,2.73),OAK,.05)
        for z in [.64,2.35,2.98]:
            box('Cabinet shelf',(x,1.50,z),(1.87,.56,.085),CREAM,.023)
        rod('Clothes rail',(x-.86,1.30,2.20),(x+.86,1.30,2.20),.025,BRASS)
        for k in range(3):
            knit(x+(k-1)*.59,1.34,1.885,.69,LINEN[(k+int(x)+2)%6])
            for layer in range(2):
                box('Retail folded knit',(x+(k-1)*.55,1.43,2.45+layer*.09),
                    (.40,.38,.09),LINEN[(k+layer+int(x)+3)%6],.038)
    box('Ivory ceiling lining',(0,0,3.52),(6.02,4.16,.12),CREAM,.08)
    for x in [-2.25,-1.1,0,1.1,2.25]:
        downlight(x,-1.69,3.445)
    carrier_roof()
    for x in [-2.48,2.48]:
        for dep,col,rad in [(2.355,HONEY,.248),(2.388,CREAM,.213)]:
            obj=cyl('Round luggage clasp',(x,-dep,3.55),rad,.069,col,40,.025)
            obj.rotation_euler.x=PI/2
        paw('f',x,2.432,3.55,.56,HONEY)
    for x in [-2.06,2.06]:
        planter(x,-2.40,1.66,round(25+x))


def kiosk_roof():
    plate('Olive overhanging cornice',0,-.13,3.54,6.66,4.99,.24,.42,MOSS)
    plate('Enamelled fascia',0,-.14,3.61,6.73,5.02,.20,.45,SAGE)
    plate('Cream soffit',0,-.12,3.414,6.51,4.83,.053,.40,CREAM)
    # Rolled seam roof with arched end faces and a deep rolled cap.
    pts=[(-2.97,3.64)]
    for n in range(19):
        a=PI-n*PI/36
        pts.append((-2.21+.76*C(a),3.67+.87*S(a)))
    pts.append((2.21,4.54))
    for n in range(1,19):
        a=PI/2-n*PI/36
        pts.append((2.21+.76*C(a),3.67+.87*S(a)))
    pts.append((2.97,3.64))
    for j in range(6):
        ya=-2.14+j*4.28/6; yb=ya+4.28/6
        verts=[(x,y,z) for y in (ya,yb) for x,z in pts]; n=len(pts)
        faces=[(k,k+1,n+k+1,n+k) for k in range(n-1)]
        mesh('Standing seam roof panel',verts,faces,[SAGE,'#91a873'][j%2])
        tube('Raised standing seam',[(x,ya,z+.014) for x,z in pts],.029,MOSS)
    for y in [-2.147,2.147]:
        outline('Arched plaster tympanum','f',(0,0),-y,pts,.05,CREAM)
        tube('Rounded olive barge moulding',[(x,y,z+.019) for x,z in pts],.071,SAGE)
    # Double-layer dimensional speech balloon, with a shaped tail.
    for d,w,h,r,col in [(2.26,1.80,.96,.42,CREAM),(2.33,1.62,.79,.35,MOSS)]:
        panel('Information • enamel speech sign','f',0,d,4.50,w,h,r,.13,col,.024)
        outline('Speech balloon tail','f',(0,4.50),d,[(-.55,-.29),(-.53,-.70+(1.80-w)*.5),
                (-.06,-.29)],.11,col,.02)
    for i in [-1,0,1]:
        obj=cyl('Porcelain message dot',(i*.397,-2.415,4.50),.106,.053,CREAM,32,.012)
        obj.rotation_euler.x=PI/2


def sprig(x,y,z,seed):
    rng=random.Random(seed)
    cyl('Glazed herb pot',(x,y,z+.14),.166,.28,CREAM,32,.023)
    cyl('Botanical soil',(x,y,z+.284),.142,.025,'#6a513a',24,.01)
    for k in range(7):
        a=k*2*PI/7
        pts=[(x,y,z+.288),(x+.12*C(a),y+.12*S(a),z+.43),
             (x+.22*C(a),y+.22*S(a),z+.40+rng.random()*.14)]
        if k%2:
            pts.extend([(x+.275*C(a),y+.275*S(a),z+.23),
                       (x+.247*C(a),y+.247*S(a),z-.01)])
        tube('Trailing vine',pts,.013,'#678347')
        for p,q in zip(pts,pts[1:]):
            for t in [.35,.8]:
                pos=tuple(m+(n-m)*t for m,n in zip(p,q))
                leaf=ell('Glossy heart leaf',pos,(.081,.035,.056),'#789450' if k%2 else '#8fa95e')
                leaf.rotation_euler.z=a+.7*t


def kiosk():
    floor_tiles(6.07,4.58)
    box('Rear limewash wall',(0,2.05,1.88),(5.94,.24,3.34),PLASTER,.07)
    box('West limewash wall',(-2.86,0,1.88),(.23,4.16,3.34),PLASTER,.065)
    for y,length in [(-1.48,1.25),(1.58,1.02)]:
        box('East wall return',(2.86,y,1.89),(.23,length,3.33),PLASTER,.041)
    box('East doorway lintel',(2.86,.08,3.19),(.23,2.11,.64),PLASTER,.04)
    for side,d,u1,u2 in [('b',2.19,-2.93,2.93),('l',2.99,-2.05,2.05),
                          ('r',2.99,-2.05,-.87),('r',2.99,1.02,2.05)]:
        masonry(side,d,u1,u2)
        for z,h,col in [(.84,.14,OAK),(1.10,.35,'#c89c6b'),(1.30,.09,HONEY)]:
            panel('Timber dado',side,(u1+u2)/2,d+.005,z,u2-u1,h,.03,.10,col)
    window('Visitor office window','l',.05,3.00,2.16,1.75,1.29)
    for u in [-.45,.46]:
        ring('Ramp entrance • bronze door','r',u,2.91,1.54,.92,2.70,.085,.086,.115,INK)
        panel('Sage door kickplate','r',u,2.91,.52,.81,.54,.02,.095,GREEN_EDGE)
        glass('Ramp entrance glass','r',u,2.91,1.75,.80,2.00,.05)
        a=u*.28
        tube('Door lever',[xyz('r',a,2.96,1.22),xyz('r',a,3.045,1.25),
             xyz('r',a,3.045,1.71),xyz('r',a,2.96,1.74)],.027,BRASS)
    # Ramp rises along the facade and joins a level turning landing at the door.
    xa,xb=2.97,4.07; ya,yb=-2.47,-.86
    verts=[(xa,ya,0),(xb,ya,0),(xb,yb,0),(xa,yb,0),(xa,ya,.035),
           (xb,ya,.035),(xb,yb,.255),(xa,yb,.255)]
    mesh('Accessible brushed stone ramp',verts,[(3,2,1,0),(4,5,6,7),(0,1,5,4),
         (1,2,6,5),(2,3,7,6),(3,0,4,7)],BRICK[1],.014)
    box('Level accessible landing',((xa+xb)/2,.19,.127),(xb-xa,2.10,.255),BRICK[1],.024)
    for j in range(12):
        t=(j+.5)/12
        rod('Ramp grip strip',(3.02,ya+t*(yb-ya),.041+.22*t),
            (4.0,ya+t*(yb-ya),.041+.22*t),.0065,BRICK[0])
    for y in [ya+.16,yb,1.16]:
        h=.05 if y < -1 else .255
        rod('Ramp handrail post',(4.00,y,h),(4.00,y,h+.82),.034,INK)
    tube('Continuous ramp handrail',[(4.00,ya+.11,.87),(4.0,-.83,1.075),(4.0,1.21,1.075)],.040,INK)
    box('Interior cream ceiling',(0,0,3.47),(5.90,4.29,.13),CREAM,.07)
    for x in [-2.50,-.85,.85,2.48]:
        downlight(x,-2.29,3.375)
    # Side posts and the service desk form a genuine walk-up opening.
    for x in [-2.83,2.83]:
        box('Oiled oak corner pillar',(x,-2.02,1.84),(.18,.23,3.32),HONEY,.045)
        rod('Angled canopy support',(x,-2.03,2.96),(x,-2.48,3.44),.076,WOOD)
    box('Service desk plaster front',(-.64,-1.88,.82),(4.35,.74,1.18),PLASTER,.09)
    masonry('f',2.28,-2.76,1.53)
    box('Hardwood writing counter',(-.64,-1.92,1.46),(4.52,1.01,.155),OAK,.068)
    box('Lower accessible counter',(2.12,-1.77,1.03),(1.12,1.02,.126),CREAM,.048)
    box('Lower counter pedestal',(2.57,-1.73,.59),(.18,.89,.86),PLASTER,.045)
    # Interior shelving, service cartons, folders and trailing pot.
    for x in [.86,2.28]:
        box('Open shelving stile',(x,1.50,1.89),(.10,.57,2.68),CREAM,.035)
    box('Service alcove back',(1.57,1.79,1.92),(1.46,.10,2.67),'#cda780',.041)
    for z in [.63,1.42,2.16,3.19]:
        box('Map shelf',(1.57,1.49,z),(1.52,.63,.095),CREAM,.027)
    for j in range(2):
        for k in range(2):
            x=1.20+k*.66; z=.88+j*.79
            box('Sage archive carton',(x,1.39,z),(.53,.42,.39),['#86a79c','#c69871'][k],.025)
            box('Box lid',(x,1.39,z+.20),(.55,.44,.057),CREAM,.016)
            panel('Archive label','f',x,-1.16,z,.21,.078,.01,.014,CREAM,.006)
    sprig(1.67,1.36,2.22,13)
    # Recessed notice board at the back, with pinned cards and route swatches.
    ring('Noticeboard • timber frame','f',-1.18,-1.80,2.27,2.83,1.50,.155,.085,.09,OAK)
    panel('Noticeboard pin backing','f',-1.18,-1.845,2.27,2.74,1.38,.105,.05,'#c4b089')
    for j in range(3):
        xx=-2.00+.77*j
        panel('Island itinerary','f',xx,-1.77,2.28,.57,.81,.012,.011,LIGHT)
        panel('Route colour block','f',xx,-1.746,2.43,.44,.25,.02,.012,LINEN[j])
        for k in range(3):
            panel('Itinerary rule','f',xx,-1.746,2.15-k*.078,.38-k*.041,.019,.006,.009,HONEY,.002)
    # Visitor terminal, with three itinerary rows and a raised paw glyph.
    box('Terminal base',(-.47,-1.82,1.59),(.70,.42,.08),INK,.045)
    box('Terminal riser',(-.47,-1.79,1.82),(.19,.13,.44),INK,.026)
    panel('Service monitor surround','f',-.47,1.83,2.14,1.40,.90,.091,.14,INK)
    panel('Blue-green screen','f',-.47,1.916,2.14,1.26,.763,.058,.018,'#73a4a1')
    paw('f',-.79,1.938,2.11,.66,LIGHT)
    for k in range(3):
        panel('Information row','f',-.16,1.943,2.35-k*.19,.43-.047*k,.046,.022,.012,LIGHT,.002)
    # Individual silk-screened leaflets, tilted back in matching beech pockets.
    for i in range(3):
        xx=-2.42+i*.345
        box('Brochure pocket',(xx,-1.94,1.72),(.32,.18,.33),HONEY,.022)
        panel('Visitor leaflet','f',xx,1.95,1.89,.282,.45,.014,.031,CREAM)
        panel('Printed island silhouette','f',xx,1.977,1.95,.21,.14,.023,.007,LINEN[i],.003)
        for k in range(2):
            panel('Print rule','f',xx,1.978,1.83-k*.048,.19-.037*k,.013,.004,.008,MOSS,.002)
    cyl('Pen beaker',(.92,-1.92,1.67),.087,.25,CREAM,24,.01)
    for i in [-1,0,1]:
        rod('Counter pen',(.92+i*.017,-1.92,1.7),(.92+i*.055,-1.91,1.96+.024*i),.013,INK)
    planter(-1.91,-2.49,1.69,21)
    kiosk_roof()


BUILDERS={'carrier-boutique':carrier,'visitor-kiosk':kiosk}
