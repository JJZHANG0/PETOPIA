"""Independent high-street boutiques. Frontage is on -Y, dimensions in metres."""
from math import sin, cos, pi, tau
from random import Random

from kit import box, cyl, ell, mesh, rod, tube

CREAM = '#F6DEB2'
MILK = '#FFF1D2'
WOOD = '#A36C44'
EDGE = '#774830'
MAPLE = '#C98F56'
BRASS = '#EAB768'
DARK = '#594038'
VERD = '#398E86'
PINK = '#DC877D'
BLUE = '#668698'
FRONT = -2.2


def extrusion(name, poly, start, end, color, bevel=0):
    """Extrude a counterclockwise X/Z profile from front to back."""
    n = len(poly)
    points = [(x, y, z) for y in (start, end) for x, z in poly]
    faces = [tuple(range(n)), tuple(reversed(range(n, 2*n)))]
    faces += [(i, i+n, (i+1) % n+n, (i+1) % n) for i in range(n)]
    return mesh(name, points, faces, color, bevel)


def oval(x, z, rx, rz, count=40):
    return [(x + rx*cos(tau*i/count), z + rz*sin(tau*i/count)) for i in range(count)]


def round_rect(x, z, w, h, r):
    points = []
    for dx, dz, a in [(w/2-r,h/2-r,0),(-w/2+r,h/2-r,pi/2),
                      (-w/2+r,-h/2+r,pi),(w/2-r,-h/2+r,3*pi/2)]:
        for j in range(9):
            t = a + j*pi/16
            points.append((x+dx+r*cos(t), z+dz+r*sin(t)))
    return points


def arch(x, bottom, w, h):
    r = w/2
    spring = bottom + h-r
    return [(x-r,bottom),(x+r,bottom)] + [
        (x+r*cos(pi*j/32), spring+r*sin(pi*j/32)) for j in range(33)
    ]


def contour(name, outline, y, radius, color):
    return tube(name, [(x,y,z) for x,z in outline], radius, color, True)


def profile_wall(name, w, z0, z1, holes):
    # Strip tessellation gives each display a real opening and a deep reveal.
    sides = [s for hole in holes for s in zip(hole, hole[1:]+hole[:1])]
    breaks = sorted(set([round(x,6) for hole in holes for x,z in hole] + [-w/2,w/2]))
    verts, faces = [], []

    def quad(a,b,c,d):
        i = len(verts)
        verts.extend((a,b,c,d))
        faces.append((i,i+1,i+2,i+3))

    def height(seg, x):
        (x0,h0),(x1,h1) = seg
        return h0 + (h1-h0)*(x-x0)/(x1-x0)

    for l,r in zip(breaks, breaks[1:]):
        if r-l < 1e-5:
            continue
        mid = (l+r)/2
        hits = [s for s in sides if min(s[0][0],s[1][0])<mid<max(s[0][0],s[1][0])]
        hits.sort(key=lambda s:height(s,mid))
        limits = [((l,z0),(r,z0))] + hits + [((l,z1),(r,z1))]
        for low,high in zip(limits[::2],limits[1::2]):
            for y in (FRONT,FRONT+.22):
                v = [(l,y,height(low,l)), (r,y,height(low,r)),
                     (r,y,height(high,r)), (l,y,height(high,l))]
                quad(*(v if y==FRONT else reversed(v)))
    for hole in holes:
        for (x,z),(xx,zz) in zip(hole,hole[1:]+hole[:1]):
            quad((x,FRONT,z),(xx,FRONT,zz),(xx,FRONT+.22,zz),(x,FRONT+.22,z))
    return mesh(name, verts, faces, CREAM)


def roof_slab(name, z, width, depth, thickness, radius, color):
    p = round_rect(0,0,width,depth,radius)
    n = len(p)
    vs = [(x,y,h) for h in (z,z+thickness) for x,y in p]
    fs = [tuple(reversed(range(n))),tuple(range(n,2*n))]
    fs += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    mesh(name,vs,fs,color,.018)


def awning(tailor):
    count, width = 11, 6.35
    colors = (VERD, MILK) if tailor else ('#E9A648','#F2B34D')
    for i in range(count):
        left = -width/2+i*width/count
        w = width/count
        verts, faces = [], []
        for j in range(13):
            a = pi*j/24
            for x in (left,left+w):
                verts.append((x, FRONT-.02-.71*sin(a), 3.92+.70*cos(a)))
        for j in range(12):
            faces.append((2*j,2*j+2,2*j+3,2*j+1))
        mesh("Quarter-barrel canvas panel",verts,faces,colors[i%2])
        lip = [(left+w/2+w/2*cos(pi+j*pi/22),3.92+.19*sin(pi+j*pi/22))
               for j in range(23)]
        lip += [(left+w,3.94),(left,3.94)]
        extrusion('Scalloped valance',lip,FRONT-.747,FRONT-.715,colors[i%2],.009)
        tube('Valance piping',[(x,FRONT-.751,z) for x,z in lip[:-2]],.011,
             '#9AC8AA' if tailor and i%2==0 else '#F8D895')
    for x in (-2.96,2.96):
        rod('Awning stay',(x,FRONT-.60,3.91),(x,FRONT+.02,3.47),.038,BRASS)


def brick_courses():
    rng = Random(82)
    tones = ['#D6B695','#DEC19F','#E6CCAB','#CFAD8D','#DABDA2']
    for row in range(2):
        for face, length, fixed in [('front',6.2,-2.204),('rear',6.2,2.204),
                                     ('east',4.42,3.105),('west',4.42,-3.105)]:
            i, s = 0, -length/2
            while s<length/2-.01:
                w = min(length/2-s, .37 if i==0 and row else rng.uniform(.52,.74))
                # Front door threshold interrupts both masonry courses.
                portions = [(s,s+w)]
                if face=='front':
                    portions = [(s,min(s+w,1.52)), (max(s,2.72),s+w)]
                for a,b in portions:
                    if b-a<.025:
                        continue
                    z = .165+row*.265
                    if face in ('front','rear'):
                        pos, dim = ((a+b)/2,fixed,z),(b-a-.012,.16,.251)
                    else:
                        pos, dim = (fixed,(a+b)/2,z),(.16,b-a-.012,.251)
                    box('Hand-set plinth ashlar',pos,dim,rng.choice(tones),.018)
                s += w
                i += 1


def leaf_patch(rng, cx, cy, z):
    """Build flower-head clusters and lanceolate leaves in a few editable meshes."""
    groups = {}

    def patch(color, v, f):
        vs, fs = groups.setdefault(color, ([],[]))
        n = len(vs)
        vs.extend(v)
        fs.extend([tuple(n+i for i in face) for face in f])

    for i in range(32):
        x,y = cx+rng.uniform(-.55,.55),cy+rng.uniform(-.14,.14)
        a = rng.uniform(0,tau)
        for j in range(4):
            t = a+j*pi/2
            L = rng.uniform(.11,.20)
            dx,dy = L*cos(t),L*sin(t)
            px,py = -sin(t)*.046,cos(t)*.046
            patch(rng.choice(['#689052','#88A657','#4F794B']),
                  [(x,y,z),(x+dx*.52+px,y+dy*.52+py,z+.09),
                   (x+dx,y+dy,z+.035),(x+dx*.52-px,y+dy*.52-py,z+.09),
                   (x+dx*.5,y+dy*.5,z+.12)],[(4,1,0),(4,2,1),(4,3,2),(4,0,3)])
        if i%2:
            continue
        color = rng.choice(['#FFDABD','#F6EEE1','#DC8799'])
        h = z+rng.uniform(.095,.19)
        for j in range(5):
            t = j*tau/5
            dx,dy = cos(t),sin(t)
            ox,oy = x+.041*dx,y+.041*dy
            pts=[(ox+.045*cos(t+k*tau/8)*dx-.026*sin(t+k*tau/8)*dy,
                  oy+.045*cos(t+k*tau/8)*dy+.026*sin(t+k*tau/8)*dx,
                  h+.019+.009*cos(t+k*tau/8)) for k in range(8)]
            patch(color,[(ox,oy,h)]+pts,[(0,k+1,(k+1)%8+1) for k in range(8)])
        patch('#DFA745',[(x,y,h+.023)]+[(x+.028*cos(j*tau/8),y+.028*sin(j*tau/8),h+.015) for j in range(8)],
              [(0,j+1,(j+1)%8+1) for j in range(8)])
    for color,(v,f) in groups.items():
        mesh('Window-box planting',v,f,color)


def planter(x,y,seed):
    box('Oiled cedar flower box',(x,y,.245),(1.28,.49,.47),WOOD,.036)
    for i in range(8):
        box('Flower-box stave',(x-.545+.155*i,y-.25,.244),(.147,.035,.365),
            [MAPLE,'#BD8252','#C58A59'][i%3],.012)
    for z in (.086,.421):
        box('Flower-box rail',(x,y-.266,z),(1.30,.045,.058),WOOD,.008)
    box('Potting soil',(x,y,.464),(1.20,.39,.045),DARK,.015)
    leaf_patch(Random(seed),x,y,.47)


def bag(x,y,z,s,color):
    form = round_rect(x,z+.205*s,.58*s,.40*s,.069*s)
    extrusion('Leather satchel',form,y-.10*s,y+.12*s,color,.015*s)
    flap = [(x-.27*s,z+.34*s),(x-.21*s,z+.20*s),(x,z+.15*s),
            (x+.21*s,z+.20*s),(x+.27*s,z+.34*s)]
    extrusion('Envelope flap',flap,y-.124*s,y-.097*s,color,.012*s)
    tube('Rolled leather handle',[(x+.153*s*cos(t*pi/16),y,z+.37*s+.19*s*sin(t*pi/16)) for t in range(17)],
         .023*s,MAPLE)
    box('Brass satchel clasp',(x,y-.142*s,z+.215*s),(.075*s,.032*s,.075*s),BRASS,.011*s)


def hat(x,y,z,s,color):
    ell('Felt brim',(x,y,z+.037*s),(.34*s,.22*s,.045*s),color)
    ell('Blocked crown',(x,y,z+.131*s),(.222*s,.162*s,.156*s),color)
    ell('Grosgrain ribbon',(x,y,z+.092*s),(.225*s,.167*s,.040*s),DARK)
    for sign in (-1,1):
        bow=ell('Ribbon bow',(x+sign*.059*s,y-.17*s,z+.108*s),(.06*s,.026*s,.036*s),PINK)
        bow.rotation_euler.y = sign*.3


def shirt(x,y,z,s,color):
    points = [(-.31,.36),(-.23,.47),(-.12,.49),(-.08,.43),(.08,.43),(.12,.49),
              (.23,.47),(.31,.36),(.23,.28),(.18,.31),(.20,.015),(-.20,.015),
              (-.18,.31),(-.23,.28)]
    extrusion('Tailored jacket',[(x+px*s,z+pz*s) for px,pz in reversed(points)],
              y-.092*s,y+.06*s,color,.015*s)
    rod('Button placket',(x,y-.111*s,z+.035*s),(x,y-.111*s,z+.40*s),.012*s,MILK)
    for k in range(3):
        ell('Shell button',(x+.023*s,y-.124*s,z+(.13+.085*k)*s),(.016*s,.009*s,.016*s),BRASS)
    for sign in (-1,1):
        p=[(x,z+.425*s),(x+.107*s*sign,z+.49*s),(x+.138*s*sign,z+.409*s),(x+.061*s*sign,z+.361*s)]
        extrusion('Turn-down collar',p,y-.117*s,y-.098*s,MILK,.006*s)
    tube('Brass hanger',[(x-.106*s,y,z+.46*s),(x,y,z+.506*s),(x+.106*s,y,z+.46*s)],.012*s,BRASS)


def skirt(x,y,z,s,col):
    n, verts = 48,[]
    for level,w,d in [(0,.26,.14),(.045,.255,.138),(.36,.17,.10),(.41,.16,.09)]:
        for j in range(n):
            a=tau*j/n
            fold=1+.074*cos(12*a)
            verts.append((x+s*w*fold*cos(a),y+s*d*fold*sin(a),z+s*level))
    faces=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(3) for j in range(n)]
    faces += [tuple(reversed(range(n))),tuple(range(3*n,4*n))]
    mesh('Knife-pleated skirt',verts,faces,col)
    box('Woven waistband',(x,y,z+.39*s),(.33*s,.19*s,.054*s),MAPLE,.024*s)


def pad_outline():
    # Wide, softly triangular main pad resting on the display sill.
    p=[(-1.05,.79)]
    for end,c1,c2 in [
        ((.47,.85),(-.70,.79),(.28,.77)),
        ((.59,1.51),(.71,.88),(.72,1.12)),
        ((-1.04,2.62),(.43,2.15),(-.34,2.66)),
        ((-2.63,1.50),(-1.82,2.64),(-2.47,2.12)),
        ((-2.45,.84),(-2.76,1.09),(-2.74,.88)),
        ((-1.05,.79),(-2.09,.78),(-1.46,.79))]:
        start=p[-1]
        for j in range(1,10):
            t=j/9
            p.append(tuple((1-t)**3*start[k]+3*t*(1-t)**2*c1[k]+3*t*t*(1-t)*c2[k]+t**3*end[k] for k in range(2)))
    return p[:-1]


def shopfront(tailor):
    pad=pad_outline()
    toes=[(-2.48,2.84,.385),(-1.58,3.27,.405),(-.60,3.28,.405),(.34,2.86,.39)]
    entry=arch(2.07,.16,1.19,3.55)
    holes=[pad]+[oval(x,z,r,r*1.05) for x,z,r in toes]+[entry]
    profile_wall('Lime plaster with five recessed display niches',6.2,0,4.72,holes)
    for idx,poly in enumerate(holes):
        if idx==len(holes)-1:
            continue
        extrusion('Shadow at back of niche',poly,FRONT+.29,FRONT+.33,EDGE)
        contour('Maple cabinet edging',poly,FRONT-.007,.066,WOOD)
        contour('Honey-coloured inlay',poly,FRONT-.060,.022,MAPLE)
    box('Illuminated display shelf',(-1.03,FRONT+.073,1.54),(3.18,.31,.075),MAPLE,.023)
    for i,(x,z,r) in enumerate(toes):
        if tailor:
            (shirt if i in (0,2) else skirt)(x,FRONT+.035,z-.23,.91,[MILK,PINK,BLUE,'#E9AE81'][i])
        else:
            hat(x,FRONT+.018,z-.18,1.05,[MILK,WOOD,'#F4BC96',PINK][i])
    for i,x in enumerate((-2.03,-1.05,-.08)):
        if tailor:
            shirt(x,FRONT+.003,1.582,1.10,[MILK,PINK,BLUE][i])
            skirt(x,FRONT+.002,.852,1.22,[PINK,MILK,BLUE][i])
        else:
            bag(x,FRONT+.025,1.582,1.02,[MILK,PINK,'#D89A54'][i])
            hat(x,FRONT,.88,1.15,[MILK,BLUE,'#EDC285'][i])
    extrusion('Maple arched entrance',entry,FRONT+.075,FRONT+.27,WOOD)
    contour('Rebated door jamb',entry,FRONT-.018,.085,EDGE)
    pane=arch(2.07,1.01,.90,2.53)
    extrusion('Smoked bottle-green door glass',pane,FRONT+.038,FRONT+.07,'#49605A')
    contour('Glazing bead',pane,FRONT+.023,.029,MAPLE)
    box('Lower fielded door panel',(2.07,FRONT+.045,.592),(.84,.044,.52),EDGE,.035)
    box('Raised door panel',(2.07,FRONT+.017,.592),(.75,.030,.43),WOOD,.033)
    for xx in (1.74,2.4):
        box('Shop glass sidelight',(xx,FRONT+.016,2.0),(.025,.024,1.90),MAPLE,.005)
    box('Transom',(2.07,FRONT+.013,2.96),(.91,.045,.042),MAPLE,.008)
    tube('Curved brass door pull',[(1.73,FRONT+.03,1.12),(1.73,FRONT-.075,1.15),
         (1.73,FRONT-.08,1.49),(1.73,FRONT+.03,1.52)],.026,BRASS)
    box('Limestone doorstep',(2.07,FRONT-.19,.075),(1.47,.64,.15),'#DEC7AC',.035)
    for i in range(3):
        box('Honed threshold tile',(1.57+i*.50,FRONT-.21,.152),(.487,.56,.026),CREAM,.008)


def signage(tailor):
    if tailor:
        panel=arch(0,4.64,2.73,1.49)
        extrusion('Carved fanlight fascia',panel,-2.30,-2.06,CREAM,.033)
        contour('Bentwood fanlight border',panel,-2.32,.075,WOOD)
        for x in (-.49,.49):
            rod('Beech spool flange',(x-.06,-2.46,5.13),(x+.06,-2.46,5.13),.35,MAPLE)
        rod('Coral thread core',(-.475,-2.46,5.13),(.475,-2.46,5.13),.261,'#CF675A')
        points=[]
        for j in range(301):
            a=tau*19*j/300
            points.append((-.448+.896*j/300,-2.46-.265*cos(a),5.13+.265*sin(a)))
        tube('Wound embroidery thread',points,.019,'#E98C79')
        points=[(-.38,-2.47,4.93),(-.49,-2.47,4.85),(-.39,-2.47,4.8),(-.09,-2.47,4.82)]
        points += [(.42+.47*cos(pi+i*tau/50),-2.47,4.91+.102*sin(2*(pi+i*tau/50))) for i in range(51)]
        tube('Loop of loose thread',points,.024,PINK)
    else:
        panel=arch(0,4.65,1.62,1.04)
        extrusion('Carved oak sign',panel,-2.30,-2.04,WOOD,.040)
        contour('Gilded sign rim',panel,-2.322,.035,BRASS)
        ell('Paw pad emblem',(0,-2.354,4.99),(.228,.066,.171),MILK)
        for x,z,t in [(-.27,5.15,-.40),(-.098,5.29,-.14),(.098,5.29,.14),(.27,5.15,.40)]:
            toe=ell('Paw toe emblem',(x,-2.358,z),(.082,.058,.116),MILK)
            toe.rotation_euler.y=t


def side_store_window(tailor):
    """Assemble the display in elevation, then rotate it onto the east wall."""
    import bpy
    from mathutils import Matrix

    before = set(bpy.data.objects)
    opening = round_rect(0,2.38,2.26,2.16,.23)
    profile_wall('Recessed side-window wall',4.40,0,4.71,[opening])
    extrusion('Shop window cabinet',opening,FRONT+.39,FRONT+.44,EDGE)
    contour('Oiled walnut surround',opening,FRONT-.018,.08,WOOD)
    contour('Side-window brass fillet',opening,FRONT-.062,.023,BRASS)
    for z in (1.39,2.09,2.80):
        box('Side display shelf',(0,FRONT+.092,z),(2.16,.30,.060),MAPLE,.014)
    for i,x in enumerate((-.54,.54)):
        if tailor:
            for k in range(2):
                box('Folded linen',(x,FRONT+.10,2.90+k*.105),(.71,.31,.102),
                    [MILK,'#E8BB9F'][i],.04)
            shirt(x,FRONT+.015,2.122,1.07,[PINK,BLUE][i])
            skirt(x,FRONT+.015,1.42,1.22,[PINK,MILK][i])
        else:
            hat(x,FRONT+.028,2.832,1.25,[MILK,PINK][i])
            bag(x,FRONT+.038,2.121,1.11,[PINK,'#DBAA76'][i])
            bag(x,FRONT+.039,1.422,1.02,[BLUE,CREAM][i])
    bpy.context.view_layer.update()
    placement = Matrix.Translation((.90,0,0)) @ Matrix.Rotation(pi/2,4,'Z')
    for obj in set(bpy.data.objects)-before:
        obj.matrix_world = placement @ obj.matrix_world


def build(tailor):
    shopfront(tailor)
    side_store_window(tailor)
    box('West rendered wall',(-3.0,0,2.35),(.20,4.40,4.70),CREAM,.06)
    box('Rear rendered wall',(0,2.104,2.35),(6.2,.2,4.70),CREAM,.06)
    box('Shop floor',(0,0,.085),(6.18,4.38,.17),'#DFCAAA',.035)
    brick_courses()
    for y in (-2.216,2.216):
        if y<0:
            for x,w in [(-.79,4.65),(2.91,.38)]:
                box('Foundation cap',(x,y,.589),(w,.19,.11),CREAM,.018)
        else:
            box('Foundation cap',(0,y,.589),(6.22,.19,.11),CREAM,.018)
    for x in (-3.11,3.11):
        box('Side foundation cap',(x,0,.589),(.18,4.46,.11),CREAM,.018)
    roof_slab('Timber cornice shadow line',4.51,6.40,4.60,.11,.31,EDGE)
    roof_slab('Steam-bent cornice',4.61,6.46,4.66,.22,.35,WOOD)
    roof_slab('Maple upper bead',4.79,6.43,4.63,.085,.35,MAPLE)
    roof_slab('Inset warm roof membrane',4.857,6.18,4.38,.048,.31,'#E3BE96')
    # Low standing seams introduce scale into the broad bird's-eye roof view.
    for x in (-2.1,-1.05,0,1.05,2.1):
        box('Roof seam',(x,.08,4.908),(.018,4.05,.012),'#D7B28B',.005)
    awning(tailor)
    signage(tailor)
    planter(-2.15,-2.45,62 if tailor else 36)
    for x in (-3.005,3.005):
        box('Corner return post',(x,1.99,2.55),(.14,.14,3.73),MAPLE,.025)


def tailor_shop():
    build(True)


def accessory_shop():
    build(False)


BUILDERS = {'tailor-shop': tailor_shop, 'accessory-shop': accessory_shop}
