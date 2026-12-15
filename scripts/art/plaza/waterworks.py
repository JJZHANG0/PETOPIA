"""The public plaza armillary fountain and freestanding lily pool."""
import math
import random

from kit import cyl, ell, material, mesh, rod, tube

PI = math.pi
TAU = math.tau
C, S = math.cos, math.sin
SHELL = '#eed7b6'
CAP = '#f5e3c8'
STONE = ['#d9c09f','#e1c7a5','#ddc29e','#e7d0b0','#dcc4a4']
REED = '#71834f'
GOLD = '#d99a3c'
GILT = '#f3bd57'
GILT_LIGHT = '#f8d788'
POOL = '#66bfbd'
SPILL = '#79ccce'
FOAM = '#cff5e6'


def finish(hexcolor, rough, metal=0):
    m=material(hexcolor)
    bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Metallic'].default_value=metal
    bs.inputs['Roughness'].default_value=rough
    return m


def wedge(name,ri,ro,a,b,bottom,top,col,stretch=(1,1),segments=None,bevel=0):
    segments=segments or max(2,math.ceil((b-a)*17))
    vs=[]; fs=[]
    for i in range(segments+1):
        t=a+(b-a)*i/segments
        for radius,z in [(ro,bottom),(ro,top),(ri,top),(ri,bottom)]:
            vs.append((C(t)*radius*stretch[0],S(t)*radius*stretch[1],z))
    for i in range(segments):
        for j in range(4):
            k=4*i+j;l=4*i+(j+1)%4
            fs.append((k,k+4,l+4,l))
    fs.extend([(0,1,2,3),tuple(reversed(range(segments*4,segments*4+4)))])
    return mesh(name,vs,fs,col,bevel)


def course(name,ri,ro,h0,h1,cnt,arc=(0,TAU),phase=0,stretch=(1,1),colours=STONE):
    a,b=arc
    delta=(b-a)/cnt
    for k in range(cnt):
        start=a+k*delta+phase
        wedge(name,ri,ro,start+.0018,start+delta-.0018,h0,h1,colours[k%len(colours)],
              stretch,segments=max(2,math.ceil(delta*15)),bevel=min(.013,(h1-h0)*.11))


def radial_line(name,r,z,col,thick=.022,stretch=(1,1)):
    return tube(name,[(r*stretch[0]*C(i*TAU/96),r*stretch[1]*S(i*TAU/96),z)
                for i in range(96)],thick,col,True)


def pattern_beds(groups):
    """One draw surface for all folded leaf blades, blossoms, and lavender bells."""
    rng=random.Random(71);vs=[];fs=[];idx=[]
    palette=['#52764a','#79954e','#a5aa59','#d88d9f','#f3b0bc','#faece1',
             '#ebc56b','#8d77a8','#bc9dc6','#58834a']
    def poly(points,m):
        i=len(vs);vs.extend(points)
        fs.append(tuple(range(i,len(vs))))
        idx.append(m)
    def leaves(x,y,z,s):
        for j in range(12):
            phi=rng.random()*TAU
            dx=C(phi);dy=S(phi)
            l=rng.uniform(.17,.33)*s; sw=rng.uniform(.045,.083)*s
            base=(x+dx*.025,y+dy*.025,z+.01)
            ridge=(x+dx*l*.55,y+dy*l*.55,z+s*rng.uniform(.15,.23))
            tip=(x+dx*l,y+dy*l,z+s*rng.uniform(.13,.24))
            left=(ridge[0]-sw*dy,ridge[1]+sw*dx,ridge[2]-.044*s)
            right=(ridge[0]+sw*dy,ridge[1]-sw*dx,ridge[2]-.044*s)
            poly([base,right,tip,ridge],j%3)
            poly([base,ridge,tip,left],(j+1)%3)
    def daisy(x,y,z,s,kind):
        p=rng.random()*TAU
        for j in range(6):
            t=p+TAU*j/6
            pts=[(x,y,z)]
            for k in range(7):
                a=t+(k-3)*.14;l=s*(.057+.055*C((k-3)*.45))
                pts.append((x+l*C(a),y+l*S(a),z+s*(.036-.002*(k-3)**2)))
            poly(pts,kind)
        poly([(x+C(k*PI/4)*.034*s,y+S(k*PI/4)*.034*s,z+.022*s) for k in range(8)],6)
    def lavender(x,y,z,s):
        for i in range(5):
            a=i*TAU/5+.14
            dx=.14*C(a)*s;dy=.14*S(a)*s
            height=s*rng.uniform(.34,.55)
            for t in range(5):
                f=(t+1)/6
                xx=x+dx*f;yy=y+dy*f; zz=z+.12+height*f
                width=(.041-.004*t)*s
                for k in range(4):
                    p=k*PI/2+a
                    poly([(xx,yy,zz-.029),(xx+width*C(p-.6),yy+width*S(p-.6),zz),
                          (xx+width*C(p),yy+width*S(p),zz+.057*s),
                          (xx+width*C(p+.6),yy+width*S(p+.6),zz)],7+t%2)
            poly([(x-.008,y,z),(x+dx+.008,y+dy,z+.13+height),
                  (x+dx-.008,y+dy,z+.13+height),(x+.008,y,z)],9)
    for x,y,z,s,kind in groups:
        leaves(x,y,z,s)
        if kind==7:
            lavender(x,y,z,s)
        else:
            for j in range(4):
                phi=j*PI/2+rng.uniform(-.36,.36)
                daisy(x+.115*s*C(phi),y+.115*s*S(phi),z+s*rng.uniform(.20,.31),s,kind)
    obj=mesh('Planted borders • layered garden flowers',vs,fs,palette[0])
    for mat in palette[1:]:
        obj.data.materials.append(material(mat))
    for p,k in zip(obj.data.polygons,idx):
        p.material_index=k


def spun(name,profile,color,segments=80,open_top=False):
    vv=[(r*C(i*TAU/segments),r*S(i*TAU/segments),z)
        for r,z in profile for i in range(segments)]
    ff=[(j*segments+i,j*segments+(i+1)%segments,(j+1)*segments+(i+1)%segments,
         (j+1)*segments+i) for j in range(len(profile)-1) for i in range(segments)]
    ff.append(tuple(reversed(range(segments))))
    if not open_top:
        ff.append(tuple(range((len(profile)-1)*segments,len(profile)*segments)))
    ob=mesh(name,vv,ff,color)
    for p in list(ob.data.polygons)[:(len(profile)-1)*segments]:
        p.use_smooth=True
    return ob


def scalloped_lip():
    finish(SPILL,.24,.05); finish(FOAM,.27)
    for j in range(10):
        t=j*TAU/10+.12
        width=.14
        vs=[];fs=[]
        path=[(2.45,1.865),(2.50,1.864),(2.54,1.838),(2.565,1.786),
              (2.58,1.68),(2.595,1.54),(2.62,1.43),(2.68,1.395)]
        for k,(r,z) in enumerate(path):
            for i in range(13):
                u=i/12
                angle=t+width*(2*u-1)*(1+.12*k/7)
                rip=.012*C(6*PI*u+.3*k)
                vs.append(((r+rip)*C(angle),(r+rip)*S(angle),z+(.009*S(17*u) if k>3 else 0)))
        for k in range(len(path)-1):
            for i in range(12):
                n=k*13+i
                fs.append((n,n+13,n+14,n+1))
        sheet=mesh('Fluted spill curtain',vs,fs,SPILL)
        for face in sheet.data.polygons:
            face.use_smooth=True
        for i in (1,4,8,11):
            angle=t+width*(2*i/12-1)
            tube('Water catchlight',[((r+.011)*C(angle),(r+.011)*S(angle),z+.008)
                 for r,z in path],.0065,'#b3ece1')
        arc=[(2.73*C(t+width*(k/10-1)),2.73*S(t+width*(k/10-1)),1.395) for k in range(21)]
        tube('Foamy spill pool crescent',arc,.019,FOAM)


def vertical_ring(name,R,r,depth,center_z,col,start=0,end=TAU,segments=100):
    vv=[];ff=[]
    for i in range(segments+1):
        a=start+(end-start)*i/segments
        for rad,y in [(R,-depth/2),(r,-depth/2),(r,depth/2),(R,depth/2)]:
            vv.append((rad*C(a),y,center_z+rad*S(a)))
    for i in range(segments):
        for k in range(4):
            a=i*4+k;b=i*4+(k+1)%4
            ff.append((a,a+4,b+4,b))
    ff.extend([(0,1,2,3),tuple(reversed(range(4*segments,4*segments+4)))])
    ob=mesh(name,vv,ff,col,.014)
    return ob


def paw_medallion(z,colour):
    # A single pear-shaped pad and four separately sculpted toe beans.
    pts=[]
    for j in range(72):
        a=TAU*j/72
        x=.487*C(a)*(1-.29*S(a))
        h=.355*S(a) + .066*C(2*a) - .075*math.exp(-((x/.20)**2))*max(0,-S(a))
        pts.append((x,h))
    vv=[(x,y,z-.17+h) for y in [-.295,-.355] for x,h in pts]
    n=len(pts)
    fs=[tuple(reversed(range(n))),tuple(range(n,2*n))]
    fs.extend((k,(k+1)%n,(k+1)%n+n,k+n) for k in range(n))
    mesh('Ivory paw • main pad',vv,fs,colour,.025)
    for x,h,w,hh,tilt in [(-.51,.16,.14,.185,-.38),(-.185,.48,.16,.216,-.12),
                          (.185,.48,.16,.216,.12),(.51,.16,.14,.185,.38)]:
        ob=ell('Ivory paw • toe bean',(x,-.327,z+h),(w,.047,hh),colour)
        ob.rotation_euler.y=tilt


def armillary():
    for col,r,m in [(GOLD,.28,.55),(GILT,.25,.48),(GILT_LIGHT,.29,.42),
                    (POOL,.22,.10)]:
        finish(col,r,m)
    # The crescent planting bed yields to six wide fan-shaped steps at the front.
    a0=-PI/2+.71; a1=1.5*PI-.71
    cyl('Ground course',(0,0,.085),5.45,.17,STONE[0],96,.035)
    course('Garden wall • first course',3.59,5.43,.16,.54,30,(a0,a1))
    course('Garden wall • second course',3.59,5.43,.54,.92,30,(a0,a1))
    wedge('Garden • dark cultivated earth',3.60,5.34,a0,a1,.913,.985,'#7d7954')
    course('Garden wall • eased coping',5.13,5.46,.915,1.035,33,(a0,a1),colours=[SHELL,CAP])
    course('Inner garden sill',3.48,3.78,.928,1.035,24,(a0,a1),colours=[CAP,SHELL])
    a=-PI/2-.71;b=-PI/2+.71
    for k in range(6):
        ro=5.50-k*.303; surface=.177+k*.159
        course('Radial stair • sandstone tread',3.48,ro,.06 if k==0 else surface-.16,
               surface,7,(a,b),colours=[SHELL,CAP,SHELL])
        for edge in [a,b-.065]:
            wedge('Curved stair cheek',ro-.31,ro+.012,edge,edge+.065,surface,
                  surface+.12,STONE[(k+2)%5],bevel=.015)
    cyl('Upper promenade',(0,0,.71),3.78,.65,SHELL,96,.035)
    course('Poolside mosaic',3.18,3.78,1.01,1.065,40,colours=[CAP,SHELL])
    flower_groups=[]
    rng=random.Random(23)
    for k in range(66):
        t=a0+.05+(a1-a0-.1)*k/65
        for row in range(3):
            r=3.91+.45*row+rng.uniform(-.065,.065)
            angle=t+row*.019
            kind=(7,3,3,5,4,7,5)[(k//3+row)%7]
            flower_groups.append((r*C(angle),r*S(angle),.959,rng.uniform(.87,1.14),kind))
    pattern_beds(flower_groups)
    spun('Lower carved basin',[(2.95,1.057),(3.14,1.057),(3.22,1.11),(3.29,1.34),
          (3.32,1.40),(3.28,1.475),(3.14,1.475),(3.09,1.39)],SHELL,96,open_top=True)
    cyl('Lower reflecting basin',(0,0,1.364),3.149,.05,POOL,96,.013)
    radial_line('Basin gold reveal',3.26,1.28,GOLD,.018)
    radial_line('Inner waterline',2.94,1.392,'#8ed5c9',.009)
    spun('Upper spill bowl',[(2.17,1.39),(2.39,1.40),(2.49,1.52),(2.53,1.74),
          (2.52,1.835),(2.46,1.87)],GOLD,open_top=True)
    cyl('Upper turquoise mirror',(0,0,1.841),2.46,.044,POOL,96,.012)
    radial_line('Brass weir lip',2.49,1.838,GILT,.034)
    scalloped_lip()
    spun('Central limestone foot',[(.97,1.858),(1.05,1.89),(1.05,2.016),(.94,2.08)],CAP)
    spun('Turned armillary pedestal',[(.73,2.067),(.78,2.12),(.79,2.19),(.74,2.26),
          (.56,2.31),(.51,2.40),(.44,2.53),(.31,2.61),(.29,2.66),(.45,2.68),
          (.48,2.75),(.43,2.84),(.31,2.89),(.25,3.02)],GOLD)
    z=5.35
    vertical_ring('Armillary • cast annulus',2.47,2.20,.36,z,GOLD)
    for k in range(12):
        a=k*TAU/12
        # Fine incised zodiac divisions on the outer face.
        vertical_ring('Ring • engraved division',2.475,2.20,.368,z,'#a77937',a-.003,a+.003,1)
    for angle in range(0,360,60):
        t=math.radians(angle)
        rod('Gilded radial spoke',(.91*C(t),0,z+.91*S(t)),(2.25*C(t),0,z+2.25*S(t)),
            .055,GILT)
    for k in [-1,1]:
        line=[]
        for i in range(144):
            t=i*TAU/144
            # Two closed orbits, with opposite inclinations about the viewing axis.
            x=3.18*C(t);y=1.74*S(t)
            tilt=k*.40
            line.append((x*C(tilt),y,z+x*S(tilt)+.29*S(t)))
        tube('Inclined celestial orbit',line,.081,GILT,True)
    for y,rad,depth,col in [(0,1.08,.43,GOLD),(-.226,.99,.103,GILT),(.229,.98,.10,GILT),
                            (-.283,.905,.043,'#dfab51'),(.286,.894,.033,'#d6a349')]:
        o=cyl('Paw insignia medallion',(0,y,z),rad,depth,col,80,.025)
        o.rotation_euler.x=PI/2
    for k in range(12):
        a=k*PI/6
        ell('Rear medallion • brass rivet',(.90*C(a),.305,z+.90*S(a)),
            (.030,.018,.030),GILT_LIGHT)
    paw_medallion(z,'#fff0bd')
    # Spring jets rise in a cluster of domed, tapering plumes.
    for k in range(9):
        t=k*TAU/9
        x=.40*C(t);y=-1.75+.25*S(t)
        h=.34+.13*(1+S(3*t)); r=.124+.027*C(t)
        ob=spun('Bubbling spring jet',[(r*1.13,0),(r*1.05,.06*h),(r*.94,.49*h),
             (r*.80,.79*h),(r*.61,.92*h),(r*.38,.985*h),(.009,h)],SPILL,24)
        ob.location=(x,y,1.852)
        ell('Pearl of foam',(x-.024,y-r*.74,1.86+h*.66),
            (.012,.010,h*.12),FOAM)
    for x,y,h,r in [(.01,-1.76,.85,.148),(-.18,-1.69,.68,.13),(.18,-1.73,.62,.11)]:
        ob=spun('Crown of the spring',[(r*1.17,0),(r,.41*h),(r*.89,.72*h),
                (r*.71,.89*h),(r*.46,.973*h),(.008,h)],'#9edfd9',28)
        ob.location=(x,y,1.851)
    for x,y,s in [(-.57,-1.86,.11),(.33,-2.02,.084),(.53,-1.65,.091)]:
        ell('Bubbled water surface',(x,y,1.872),(s,s,s*.72),SPILL)

def pad(x,y,z,r,t,kind):
    verts=[(x,y,z+.012)]
    for k in range(31):
        a=t+.13+(TAU-.30)*k/30
        rr=r*(1+.025*C(5*a))
        verts.append((x+rr*C(a),y+rr*S(a),z+.025*C(2*a)))
    fs=[(0,k+1,k+2) for k in range(30)]
    mesh('Floating lotus leaf',verts,fs,kind)
    for j in range(5):
        a=t+.60+j*1.22
        rod('Lily leaf vein',(x+.068*r*C(a),y+.068*r*S(a),z+.015),
            (x+.82*r*C(a),y+.82*r*S(a),z+.015+.018*C(2*a)),.0052,'#a3bd7d')


def lotus(x,y,z,scale):
    verts=[];faces=[];idx=[]
    for row,count in enumerate([12,9,6]):
        for k in range(count):
            a=TAU*(k+.47*row)/count
            d=(.24-.05*row)*scale
            h=(.16+.046*row)*scale
            def petal(u,v):
                w=.087*(1-.14*row)*scale*S(PI*u)
                rr=.025*scale+d*u
                return (x+rr*C(a)-v*w*S(a),y+rr*S(a)+v*w*C(a),
                        z+h*(u**1.3)+.037*scale*S(PI*u)*(1-v*v))
            for j in range(6):
                for i in range(2):
                    n=len(verts)
                    verts.extend([petal(j/6,i-1),petal((j+1)/6,i-1),
                                  petal((j+1)/6,i),petal(j/6,i)])
                    faces.append((n,n+1,n+2,n+3));idx.append(row)
    o=mesh('Waterlily • cupped petals',verts,faces,'#d895a7')
    for code in ['#ecacba','#fad5d2']:
        o.data.materials.append(material(code))
    for p,i in zip(o.data.polygons,idx):
        p.material_index=i
    ell('Golden lotus heart',(x,y,z+.17*scale),(.077*scale,.077*scale,.058*scale),'#eac96a')


def garden():
    finish(POOL,.25,.12)
    # Elliptical basin with staggered blocks, a mosaicked rim and a slim teal lip.
    stretch=(1,.525)
    for h0,h1,r,col in [(0,.12,4.32,STONE[0]),(.106,.22,4.24,SHELL)]:
        ob=cyl('Garden pool • foundation',(0,0,(h0+h1)/2),r,h1-h0,col,96,.033)
        ob.scale.y=stretch[1]
    course('Garden pool • dressed stone',3.72,4.12,.19,.53,34,stretch=stretch)
    course('Wide coping pavers',3.75,4.20,.513,.64,38,stretch=stretch,colours=[CAP,SHELL,STONE[1]])
    wedge('Hand glazed inner waterline',3.68,3.84,0,TAU,.368,.565,'#76a5a0',stretch,96)
    radial_line('Pool • bronze reveal',4.11,.37,GOLD,.014,stretch)
    ob=cyl('Garden pool • still water',(0,0,.455),3.77,.055,POOL,112,.012)
    ob.scale.y=stretch[1]
    for i in range(4):
        x=-1.56+i*.88; y=.54+.28*S(i)
        for j in range(2):
            r=.21+j*.10
            tube('Painted rippled glint',[(x+r*C(-.45+k*.095),y+r*.66*S(-.45+k*.095),.486)
                 for k in range(25)],.009,'#a5dcd0')
    rng=random.Random(43)
    for cx,cy,n in [(-2.16,-.11,10),(1.75,.46,11),(.69,-1.15,4)]:
        for k in range(n):
            a=k*2.40
            r=.32*math.sqrt(k)
            x=cx+r*C(a);y=cy+r*.64*S(a)
            rad=rng.uniform(.19,.30)
            pad(x,y,.508+.004*k,rad,a,['#6a9e72','#92b684','#7da978'][k%3])
            if k in [0,4,8]:
                lotus(x+.07,y+.03,.53+.004*k,rng.uniform(.70,1.02))
    # Brass fountain blossoms and slender stems supply a low bubbling jet.
    for x,y,s in [(-.72,.76,.90),(-.32,.96,1.14),(.15,.77,.84)]:
        rod('Brass fountain reed',(x,y,.48),(x+.075*s,y,.48+.61*s),.032,GOLD)
        for j in range(5):
            t=j*TAU/5
            p=[(x+.075*s,y,.48+.54*s),
               (x+(.075+.082*C(t))*s,y+.082*S(t)*s,.48+.61*s),
               (x+(.075+.102*C(t))*s,y+.102*S(t)*s,.48+.66*s)]
            tube('Lotus nozzle • chased petal',p,.025,GILT)
        p=[]
        for j in range(29):
            u=j/28
            p.append((x+.075*s+.20*s*u,y-.71*s*u,
                      .48+.61*s*(1-u)+.64*s*4*u*(1-u)))
        tube('Silken garden water arc',p,.021,SPILL)
        for r in [.093,.160]:
            tube('Ripple below lotus spout',[(p[-1][0]+r*C(k*TAU/32),
                p[-1][1]+r*.78*S(k*TAU/32),.49) for k in range(32)],.009,FOAM,True)


BUILDERS={'paw-armillary':armillary,'water-garden':garden}
