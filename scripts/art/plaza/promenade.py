"""Pass-through park architecture, with an unbroken walkable deck at each entry."""
from math import cos, pi, sin, tau
from kit import box, cyl, ell, mesh, rod, tube

IVORY = "#f5deb5"
STONE = "#d7b899"
CAP = "#eed4ad"
BRICK = ["#d7b99c", "#e0c3a4", "#ccb096", "#e8cdb1"]
OAK = "#aa744b"
LIGHT_WOOD = "#ca9360"
DARK_WOOD = "#855a3c"
GOLD = "#cea05a"
TEAL = "#73aba1"
COPPER = ["#73aca0", "#689c93", "#81b5a7", "#7cae9f"]


def spun(name, x, y, rings, color, n=48):
    verts=[(x+r*cos(i*tau/n), y+r*sin(i*tau/n), z) for r,z in rings for i in range(n)]
    faces=[(k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i)
           for k in range(len(rings)-1) for i in range(n)]
    faces += [tuple(reversed(range(n))), tuple(range(len(verts)-n,len(verts)))]
    obj=mesh(name,verts,faces,color)
    for poly in list(obj.data.polygons)[:-2]: poly.use_smooth=True
    return obj


def baluster(x,y,z,h):
    spun("Turned gallery baluster",x,y,[(.068,z),(.076,z+.045),(.057,z+.095),
        (.041,z+h*.31),(.067,z+h*.54),(.058,z+h*.66),(.038,z+h*.80),(.055,z+h-.055),
        (.064,z+h-.038),(.064,z+h)],IVORY,12)


def button_lamp(x,y,z):
    spun("Lantern • brass crown",x,y,[(.145,z+.13),(.185,z+.16),(.12,z+.22),(.045,z+.26)],GOLD,16)
    spun("Lantern • opaline shade",x,y,[(.065,z-.15),(.108,z-.115),(.143,z+.10),(.13,z+.14)],"#ffe7b4",16)
    for i in range(4):
        a=tau*i/4
        rod("Lantern • bronze muntin",(x+.108*cos(a),y+.108*sin(a),z-.105),
            (x+.144*cos(a),y+.144*sin(a),z+.12),.011,DARK_WOOD)


def arcade_pier(x,y,h):
    box("Pier • carved stone shoe",(x,y,.20),(.47,.48,.40),STONE,.055)
    box("Pier • beveled plinth",(x,y,.43),(.50,.50,.095),CAP,.035)
    box("Pier • laminated timber shaft",(x,y,(.47+h)/2),(.275,.28,h-.47),OAK,.035)
    for dx in (-.08,.08):
        box("Pier • reed moulding",(x+dx,y-.147,(.49+h)/2),(.033,.024,h-.53),LIGHT_WOOD,.009)
    box("Pier • abacus",(x,y,h),(.425,.425,.14),LIGHT_WOOD,.04)
    box("Pier • cornice block",(x,y,h+.095),(.50,.49,.092),IVORY,.024)


def bridge_arch(x,center_y,span):
    # The vertical spandrels contain a real cut-through arch beneath each bay.
    spring=-1.73
    rise=1.01
    rad=span*.458
    edge=[(center_y-span/2,-.30),(center_y-span/2,spring)]
    edge += [(center_y+rad*cos(pi-i*pi/30),spring+rise*sin(pi-i*pi/30)) for i in range(31)]
    edge += [(center_y+span/2,spring),(center_y+span/2,-.30)]
    n=len(edge)
    verts=[(xx,y,z) for xx in (x-.18,x+.18) for y,z in edge]
    faces=[tuple(reversed(range(n))),tuple(range(n,2*n))]
    faces += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    mesh("Limestone • arch spandrel",verts,faces,STONE,.018)
    # Masonry voussoirs follow the arched underside as separate radial wedges.
    for i in range(13):
        a=i*pi/13+.008; b=(i+1)*pi/13-.008
        vertices=[]
        for xx in (x-.202,x+.202):
            for r,t in ((0,a),(.135,a),(.135,b),(0,b)):
                vertices.append((xx,center_y+(rad+r)*cos(t),spring+(rise+r)*sin(t)))
        faces=[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
        mesh("Bridge • voussoir",vertices,faces,BRICK[i%4],.009)


def gallery_roof(ya,yb):
    # Hipped copper ends and two broad standing-seam roof slopes.
    y0,y1=ya+.72,yb-.72
    eave=3.04; ridge=3.90; width=2.70
    verts=[(-width,ya,eave),(width,ya,eave),(width,yb,eave),(-width,yb,eave),
           (0,y0,ridge),(0,y1,ridge)]
    mesh("Pavilion bridge • copper roof",verts,[(0,1,4),(1,2,5,4),(2,3,5),(3,0,4,5)],TEAL)
    for x in (-width,width):
        rod("Roof • rolled copper hip",(x,ya,eave),(0,y0,ridge),.048,COPPER[1])
        rod("Roof • rolled copper hip",(x,yb,eave),(0,y1,ridge),.048,COPPER[1])
        box("Roof • moulded fascia",(x,(ya+yb)/2,eave-.06),(.12,yb-ya+.09,.14),IVORY,.027)
        for j in range(1,10):
            t=j/10
            rod("Roof • standing seam",(x,ya+t*(yb-ya),eave+.012),
                (0,y0+t*(y1-y0),ridge+.012),.021,COPPER[(j+1)%4])
    for yy in (ya,yb):
        box("Roof • end fascia",(0,yy,eave-.06),(2*width,.135,.14),IVORY,.026)
    rod("Ridge • brass cap",(0,y0,ridge),(0,y1,ridge),.069,GOLD)
    for yy in (y0,y1):
        spun("Ridge • bead finial",0,yy,[(.08,ridge),(.09,ridge+.07),(.052,ridge+.11),(.025,ridge+.21)],GOLD,16)


def island_gallery():
    ys=[-6.48,-3.24,0,3.24,6.48]
    box("Bridge • continuous deck",(0,0,-.205),(5.0,13.6,.39),STONE,.036)
    # A staggered, flush-jointed floor with a mosaic band on both sides.
    for i in range(5):
        x=(i-2)*.88
        ends=[-6.8]+[y for j in range(12) if -6.79<(y:=-6.8+(j+.5*(i%2))*1.36)<6.79]+[6.8]
        for j,(a,b) in enumerate(zip(ends,ends[1:])):
            box("Limestone floor • honed flags",(x,(a+b)/2,.018),(.872,b-a-.011,.064),
                BRICK[(j*3+i)%4],.009)
    for side in (-1,1):
        x=side*2.28
        box("Inset mosaic • sage margin",(side*2.20,0,.030),(.075,13.58,.038),TEAL,.005)
        box("Facade • coping",(side*2.44,0,-.21),(.15,13.60,.13),IVORY,.024)
        for ya,yb in zip(ys,ys[1:]):
            mid=(ya+yb)/2
            bridge_arch(x,mid,yb-ya)
            box("Gallery • handrail",(x,mid,1.01),(.14,yb-ya,.11),LIGHT_WOOD,.038)
            box("Gallery • lower rail",(x,mid,.32),(.13,yb-ya,.12),IVORY,.018)
            for j in range(1,8):
                baluster(x,ya+(yb-ya)*j/8,.38,.59)
            for s in (-1,1):
                y=ya if s<0 else yb
                path=[(x,y-s*.8*t,2.92-.80*(1-t)**2) for t in (0,.1,.2,.3,.4,.5,.6,.7,.8,.9,1)]
                tube("Gallery • carved timber knee brace",path,.077,LIGHT_WOOD)
        for idx,y in enumerate(ys):
            arcade_pier(x,y,2.78)
            box("Bridge • masonry footing",(x,y,-1.08),(.62,.55,1.72),STONE,.055)
            box("Bridge • pier shoe",(x,y,-1.90),(.79,.72,.25),CAP,.063)
            if idx in (1,3):
                button_lamp(x-side*.17,y,2.21)
        box("Gallery • timber tie beam",(x,0,2.90),(.24,13.48,.21),OAK,.035)
    # Two sheltered ends frame a sunlit pergola in the middle of the span.
    gallery_roof(-6.80,-1.52)
    gallery_roof(1.52,6.80)
    for j in range(5):
        y=(j-2)*.60
        box("Pergola • open rafter",(0,y,3.025),(5.26,.115,.19),LIGHT_WOOD,.04)
    for y in (-6.48,-3.24,3.24,6.48):
        box("Gallery • truss tie",(0,y,2.88),(4.59,.17,.19),OAK,.027)
        rod("Gallery • king post",(0,y,2.95),(0,y,3.61),.07,LIGHT_WOOD)
        for side in (-1,1):
            rod("Gallery • principal rafter",(side*2.31,y,2.97),(0,y,3.69),.072,LIGHT_WOOD)
    for y in (-4.03,4.03):
        rod("Lantern hanger",(0,y,3.03),(0,y,3.64),.02,DARK_WOOD)
        button_lamp(0,y,2.82)


def roof_shell():
    # An ogee drum and standing-seam radial panels form the pavilion lantern.
    rows=[(3.38,3.03),(3.28,3.14),(2.99,3.21),(2.61,3.34),(2.27,3.51),
          (1.95,3.72),(1.65,3.98),(1.36,4.19),(1.05,4.38),(.76,4.49),(.58,4.54)]
    n=16; k=6
    for panel in range(n):
        verts=[]
        for r,z in rows:
            for j in range(k+1):
                a=tau*(panel+j/k)/n
                verts.append((r*cos(a),r*sin(a),z+.025*sin(pi*j/k)))
        faces=[(i*(k+1)+j,i*(k+1)+j+1,(i+1)*(k+1)+j+1,(i+1)*(k+1)+j)
               for i in range(len(rows)-1) for j in range(k)]
        obj=mesh("Cupola • hand-laid patinated copper",verts,faces,COPPER[panel%len(COPPER)])
        for p in obj.data.polygons: p.use_smooth=True
        a=tau*panel/n
        tube("Cupola • rolled seam",[(r*cos(a),r*sin(a),z+.01) for r,z in rows],.027,TEAL)
    spun("Cupola • eaves moulding",0,0,[(3.12,2.87),(3.26,2.91),(3.27,2.95),
         (3.38,2.99),(3.39,3.033)],IVORY,96)
    spun("Lantern • collar",0,0,[(.62,4.48),(.65,4.54),(.55,4.61),(.52,4.66)],GOLD)
    spun("Lantern • opal clerestory",0,0,[(.51,4.63),(.48,4.98)],"#b3d7c8",16)
    for i in range(8):
        a=tau*i/8
        rod("Lantern • mullion",(.50*cos(a),.50*sin(a),4.62),(.49*cos(a),.49*sin(a),4.98),.036,GOLD)
    spun("Lantern • onion cap",0,0,[(.55,4.965),(.56,5.02),(.45,5.07),(.33,5.17),
         (.18,5.28),(.08,5.34),(.047,5.43)],TEAL)
    ell("Finial • gold bead",(0,0,5.46),(.103,.103,.11),GOLD)
    spun("Finial • spire",0,0,[(.062,5.53),(.07,5.56),(.021,5.74),(.003,5.79)],GOLD,20)


def promenade_pavilion():
    spun("Pavilion • accessible beveled threshold",0,0,[(3.49,.001),(3.49,.018),(3.25,.095)],
         CAP,96)
    cyl("Pavilion • floor field",(0,0,.085),3.255,.035,BRICK[1],96,.009)
    for r in (1.22,2.95):
        tube("Floor • circular brass inlay",[(r*cos(j*tau/96),r*sin(j*tau/96),.104) for j in range(96)],.016,GOLD,True)
    for i in range(8):
        a=i*tau/8
        # Flush compass tesserae orient the visitor inside the shelter.
        pts=[(.20*cos(a),.20*sin(a),.106),(.48*cos(a+.16),.48*sin(a+.16),.106),
             (1.02*cos(a),1.02*sin(a),.106),(.48*cos(a-.16),.48*sin(a-.16),.106)]
        mesh("Floor • compass tessera",pts,[(3,2,1,0)],TEAL)
        t=a+pi/8; u=t+tau/8
        x,y=2.83*cos(t),2.83*sin(t); nx,ny=2.83*cos(u),2.83*sin(u)
        # Balustraded sitting bays alternate with four open, level entrances.
        arcade_pier(x,y,2.69)
        rod("Pavilion • lintel",(x,y,2.85),(nx,ny,2.85),.115,LIGHT_WOOD)
        for j in (0,1):
            xa,ya,xb,yb=(x,y,nx,ny) if j==0 else (nx,ny,x,y)
            path=[(xa+(xb-xa)*.31*v,ya+(yb-ya)*.31*v,2.80-.60*(1-v)**2)
                  for v in (0,.1,.2,.3,.4,.5,.6,.7,.8,.9,1)]
            tube("Pavilion • bentwood bracket",path,.066,OAK)
        if i%2==0:
            rod("Bench bay • back rail",(x,y,.90),(nx,ny,.90),.078,LIGHT_WOOD)
            for s in (.20,.40,.60,.80):
                baluster(x*(1-s)+nx*s,y*(1-s)+ny*s,.13,.72)
            for radial in (.81,.86,.91):
                rod("Pavilion bench • rounded elm slat",
                    ((.83*x+.17*nx)*radial,(.83*y+.17*ny)*radial,.53),
                    ((.17*x+.83*nx)*radial,(.17*y+.83*ny)*radial,.53),.09,LIGHT_WOOD)
            for s in (.24,.76):
                bx=(x*(1-s)+nx*s)*.86; by=(y*(1-s)+ny*s)*.86
                box("Pavilion bench • support",(bx,by,.31),(.19,.19,.42),OAK,.04)
        if i%2==1:
            button_lamp(x*.92,y*.92,2.33)
    roof_shell()


BUILDERS={"promenade-pavilion":promenade_pavilion,"island-gallery":island_gallery}
