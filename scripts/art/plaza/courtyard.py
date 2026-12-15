"""The island's mosaic court, garden furniture, planting and destination signs."""
from math import sin, cos, tau, pi
import random
import bpy
from kit import box, cyl, ell, rod, tube, mesh
from mathutils import Vector

CREAM = '#F5E3C0'
RIM = '#C6A379'
BRASS = '#CE9C57'
TEAL = '#316965'


def annular(name, r0, r1, a, b, z, depth, color, steps=12):
    verts = []
    for i in range(steps+1):
        angle = a + (b-a)*i/steps
        verts += [(r*cos(angle),r*sin(angle),h) for r,h in
                  ((r0,z-depth),(r1,z-depth),(r1,z),(r0,z))]
    faces = [(3,2,1,0),tuple(4*steps+i for i in range(4))]
    for i in range(steps):
        faces += [(4*i+j,4*i+4+j,4*i+4+(j+1)%4,4*i+(j+1)%4) for j in range(4)]
    return mesh(name,verts,faces,color)


def court():
    cyl('Travertine island drum',(0,0,-1.72),38,3.37,'#C9B290',160,.12)
    cyl('Shadow reveal below promenade',(0,0,-.41),38.13,.12,RIM,160,.035)
    cyl('Waterline stringcourse',(0,0,-2.48),38.18,.26,CREAM,160,.05)
    # Staggered arc paving with gently mottled stone colours, concentric inlaid bands.
    stones = ['#EAD7B6','#E9D4B0','#E6D1B1','#EFDCBE','#EBD7B5','#E5CEAD']
    rng = random.Random(164)
    cyl('Centre stone',(0,0,-.022),1.5,.04,stones[0],64,0)
    for row in range(25):
        inner, outer = 1.5+row*1.46, 1.5+(row+1)*1.46
        count = max(12,round(tau*inner/3.1))
        # All flags in a course share one mesh; grout is visible between the flags.
        vertices,faces,indices = [],[],[]
        for i in range(count):
            a = (i+(row%2)*.5)*tau/count
            b = a+tau/count
            start = len(vertices)
            for j in range(4):
                ang = a+.009/inner+(b-a-.018/inner)*j/3
                vertices.extend([(r*cos(ang),r*sin(ang),-.003) for r in (inner+.009,outer-.009)])
                if j:
                    k=start+j*2
                    faces.append((k-2,k-1,k+1,k))
            indices.extend([rng.randrange(len(stones))]*3)
        course = mesh('Paving • course %02d'%row,vertices,faces,stones[0])
        from kit import material
        for shade in stones[1:]:
            course.data.materials.append(material(shade))
        for polygon,idx in zip(course.data.polygons,indices):
            polygon.material_index=idx
    for radius in (6.5,8.2,14.6,27.7,31.1,37.35):
        for delta,width,shade in ((-.085,.038,RIM),(0,.095,'#C8B99A'),(.13,.036,RIM)):
            annular('Inlaid promenade fillet',radius+delta,radius+delta+width,0,tau,.004,.008,shade,180)
    for i in range(32):
        a=i*tau/32
        pts=[(cos(a)*r-sin(a)*u,sin(a)*r+cos(a)*u,.012)
             for r,u in [(6.78,0),(7.36,-.16),(7.95,0),(7.36,.16)]]
        mesh('Wind rose • lozenge',pts,[(0,1,2,3)],'#9AAB9C' if i%2 else '#C99C70')
    # Four spoke walks join the central medallion to the bridges and south gate.
    # Long honey-coloured flags and dark border tesserae make the routes legible from above.
    for side in range(4):
        a=side*pi/2
        for i in range(25):
            rad=8.58+i*1.16
            for offset,width,shade in ((-2.08,.19,RIM),(2.08,.19,RIM),(0,3.85,stones[(i+1)%len(stones)])):
                tile=box('Radial promenade • flags',(rad*cos(a)-offset*sin(a),rad*sin(a)+offset*cos(a),.009),
                         (1.14,width,.014),shade,0)
                tile.rotation_euler.z=a
    # The garden crescents sit flush with the stone so their paths stay step-free.
    for q in range(4):
        base=q*pi/2
        for inner,outer,gap,col in [(32.4,36.65,.148,'#91AA72'),(13.4,14.7,.37,'#9AAE78')]:
            a,b=base+gap,base+pi/2-gap
            annular('Garden crescent • limestone edge',inner-.12,outer+.12,a,b,.026,.032,CREAM,48)
            annular('Garden crescent • velvet lawn',inner,outer,a+.003,b-.003,.032,.012,col,48)
            for i in range(18):
                angle=a+(b-a)*(i+.5)/18
                r=(inner+outer)/2+.31*sin(i*2.4)
                pos=(r*cos(angle),r*sin(angle),.066)
                shrub=ell('Crescent • silver foliage',pos,(.31,.22,.09),['#A4B987','#91A77B','#B4BE92'][i%3])
                shrub.rotation_euler.z=angle
    # Short balustrades follow the perimeter, with open bridge / entrance approaches.
    for quadrant in range(4):
        a=quadrant*pi/2+.115
        b=(quadrant+1)*pi/2-.115
        annular('Boundary • limestone seat wall',37.1,37.81,a,b,.44,.49,'#D5BD98',34)
        annular('Boundary • rain cap',37.04,37.86,a,b,.50,.09,CREAM,34)
        for i in range(12):
            ang=a+(b-a)*i/11
            x,y=37.45*cos(ang),37.45*sin(ang)
            p=box('Arcade • square pier',(x,y,.79),(.55,.55,.59),RIM,.055)
            p.rotation_euler.z=ang
            p=box('Arcade • capital',(x,y,1.10),(.65,.65,.12),CREAM,.035)
            p.rotation_euler.z=ang
        for height in (.76,.97):
            tube('Bronze perimeter rail',[(37.46*cos(a+(b-a)*i/54),37.46*sin(a+(b-a)*i/54),height) for i in range(55)],.027,BRASS)


def seat():
    for x in (-.88,.88):
        for y in (-.27,.27):
            rod('Cast leg',(x*1.08,y*1.15,.05),(x,y,.52),.048,TEAL)
        tube('Rolled armrest',[(x,-.32,.49),(x,-.34,.66),(x,-.28,.77),(x,.26,.77),(x,.29,.52)],.043,TEAL)
        rod('Back stile',(x,.20,.38),(x,.43,1.16),.047,TEAL)
    for i in range(4):
        box('Oiled ash seat slat',(0,-.25+.16*i,.52),(2.22,.14,.085),'#BF865A',.032)
    for i in range(3):
        box('Ash back slat',(0,.31+i*.047,.76+i*.155),(2.22,.07,.13),'#C99161',.032)
        for x in (-.88,.88):
            ell('Brass pin',(x,.268+i*.047,.76+i*.155),(.026,.012,.026),BRASS)


def lantern():
    for z,r,h,c in [(.06,.28,.12,CREAM),(.19,.2,.17,TEAL),(.38,.13,.26,TEAL),(1.28,.073,1.67,TEAL),
                    (2.12,.115,.12,BRASS),(2.22,.20,.09,TEAL),(2.29,.23,.09,BRASS)]:
        cyl('Turned lamp standard',(0,0,z),r,h,c)
    ell('Opaline globe',(0,0,2.57),(.233,.233,.33),'#FFDF96')
    for i in range(6):
        a=i*tau/6
        tube('Lantern rib',[(cos(a)*r,sin(a)*r,z) for r,z in ((.14,2.29),(.23,2.45),(.227,2.67),(.13,2.84))],.016,TEAL)
    ell('Spun weather cap',(0,0,2.85),(.25,.25,.094),TEAL)
    ell('Finial',(0,0,2.99),(.06,.06,.10),BRASS)


def flowering_tree():
    rng=random.Random(31)
    cyl('Cut limestone planter',(0,0,.17),1.94,.34,'#D6BE9C',48,.055)
    cyl('Raised coping',(0,0,.36),1.99,.13,CREAM,48,.04)
    cyl('Moss bed',(0,0,.43),1.82,.07,'#829561',48,.02)
    tube('Tree • trunk',[(0,0,.43),(-.12,0,1.35),(.06,.07,2.25),(-.06,.01,3.5)],.18,'#98704D')
    palette=['#719666','#86AA74','#9EB783','#81A374','#B5C398']
    flowers=['#F3CEBE','#F9DECA','#E6B6A7']
    for k in range(16):
        a=k*2.39996
        r=(.75+rng.random()*.83)*(1 if k<11 else .58)
        x,y=r*cos(a),r*sin(a)
        z=3.00+(k%4)*.31+(k>=11)*.83
        rod('Tree • bough',(.01,0,1.77+k%4*.29),(x,y,z),.072,'#9B7656')
        for j in range(4):
            t=j*2.4
            xx,yy=x+.33*cos(t),y+.33*sin(t)
            size=.43+rng.random()*.28
            ell('Crown • leaf cluster',(xx,yy,z+rng.uniform(-.17,.20)),(size,size*.90,size*.80),rng.choice(palette))
            if (k+j)%3==0:
                for n in range(4):
                    q=rng.random()*tau
                    ell('Crown • apple blossom',(xx+.48*cos(q),yy+.48*sin(q),z+.26+rng.random()*.19),
                        (.13,.12,.095),rng.choice(flowers))
    for i in range(28):
        a=tau*i/28
        x,y=1.54*cos(a),1.54*sin(a)
        ell('Border • groundcover',(x,y,.53),(.27,.19,.17),rng.choice(palette))
        if i%2==0:
            ell('Border • blossom',(x,y,.67),(.09,.09,.055),rng.choice(flowers))


def lettering(body,loc,size,color):
    from kit import material
    font=bpy.data.curves.new(body,'FONT')
    font.body=body
    font.size=size
    font.align_x='CENTER'
    font.align_y='CENTER'
    font.extrude=.005
    font.bevel_depth=.002
    obj=bpy.data.objects.new(body,font)
    bpy.context.collection.objects.link(obj)
    obj.location=loc
    obj.rotation_euler.x=pi/2
    font.materials.append(material(color))


def sign(label,theme,kind):
    cyl('Waypost • foot',(0,0,.12),.48,.24,CREAM)
    for x in (-.91,.91):
        cyl('Waypost • cedar standard',(x,0,1.17),.086,2.34,'#996D4B')
        cyl('Gilded collar',(x,0,2.25),.11,.10,BRASS)
        ell('Finial',(x,0,2.39),(.12,.12,.15),BRASS)
    for y,w,d,h,col in [(0,2.40,.20,1.28,CREAM),(-.11,2.27,.10,1.14,BRASS),(-.16,2.21,.08,1.08,theme)]:
        box('Destination enamel',(0,y,1.68),(w,d,h),col,.12)
    lettering(label,(0,-.216,1.48),.27,CREAM)
    if kind=='cloud':
        for x,z,r in [(-.19,1.91,.11),(-.06,1.98,.16),(.11,1.95,.14),(.21,1.90,.09)]:
            ell('Cloud seal',(x,-.224,z),(r,.018,r*.79),CREAM)
    elif kind=='moon':
        ell('Moon enamel',(0,-.227,1.93),(.176,.022,.176),CREAM)
        ell('Crescent shadow',(.069,-.255,1.986),(.144,.012,.144),theme)
    else:
        for x,h in [(-.17,.16),(-.055,.34),(.07,.24),(.18,.13)]:
            box('Skyline enamel',(x,-.224,1.81+h/2),(.095,.024,h),CREAM,.016)


BUILDERS={'plaza-court':court,'garden-seat':seat,'promenade-lantern':lantern,'flowering-tree':flowering_tree,
          'moon-waypost':lambda:sign('MOONLAKE','#577786','moon'),
          'city-waypost':lambda:sign('PETOPIA CITY','#A36956','city'),
          'cloud-waypost':lambda:sign('CLOUD GARDEN','#688264','cloud')}


def parterre():
    # A long limestone bed and clipped olive hedges frame salvia and old roses.
    rng=random.Random(8891)
    for z,r,h,shade in [(.09,1,.18,'#D3BA97'),(.23,1.015,.12,CREAM),(.29,.956,.045,'#78845C')]:
        base=cyl('Parterre • elliptical coping',(0,0,z),r,h,shade,72,.02)
        base.scale=(4.8,1.25,1)
    for i in range(37):
        a=tau*i/37
        x,y=4.26*cos(a),.84*sin(a)
        ell('Clipped boxwood',(x,y,.48),(.39,.29,.25),rng.choice(['#74965C','#849D63','#6F8B57']))
    # Shaped sprays and petal cups form one coloured mesh for the entire bed.
    verts,faces,indices=[],[],[]
    palette=['#678A55','#85A26B','#AEC28A','#EEADAE','#F4C7B7','#FEEDD8','#CAB4CE','#DCAD6F']
    def polygon(pts,index):
        k=len(verts)
        verts.extend(pts)
        faces.append(tuple(range(k,len(verts))))
        indices.append(index)
    for i in range(160):
        a=i*2.39996
        r=(i/160)**.5
        x,y=4.22*r*cos(a),.72*r*sin(a)
        z=.58+rng.random()*.23
        for j in range(5):
            b=tau*j/5+i
            dx,dy=cos(b),sin(b)
            polygon([(x,y,.41),(x+.14*dx-.045*dy,y+.14*dy+.045*dx,z-.07),
                     (x+.24*dx,y+.24*dy,z),(x+.14*dx+.045*dy,y+.14*dy-.045*dx,z-.07)],j%3)
        shade=3+int((x+5)*.65)%4
        for j in range(6):
            b=j*tau/6
            polygon([(x,y,z),(x+.084*cos(b-.6),y+.084*sin(b-.6),z+.055),
                     (x+.12*cos(b),y+.12*sin(b),z+.043),
                     (x+.088*cos(b+.6),y+.088*sin(b+.6),z+.047)],shade)
        polygon([(x+.035*cos(j*pi/4),y+.035*sin(j*pi/4),z+.034) for j in range(8)],7)
    from kit import material
    patch=mesh('Mixed border • roses and leaves',verts,faces,palette[0])
    for shade in palette[1:]:
        patch.data.materials.append(material(shade))
    for p,idx in zip(patch.data.polygons,indices):
        p.material_index=idx


BUILDERS['rose-parterre']=parterre
