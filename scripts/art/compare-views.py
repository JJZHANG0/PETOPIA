"""Compose unretouched reference and in-engine image pairs from capture-views.mjs.
Usage: python scripts/art/compare-views.py /path/to/Petopia图像设计 /path/to/captures
"""
from pathlib import Path
import sys
from PIL import Image, ImageDraw, ImageFont, ImageOps
reference=Path(sys.argv[1])
render=Path(sys.argv[2])
destination=Path(__file__).resolve().parents[2]/'docs/art'
destination.mkdir(parents=True,exist_ok=True)
dirs=[reference/'2.1公共空间首页',reference/'2.2墓园系统']
font='/System/Library/Fonts/Hiragino Sans GB.ttc'
def face(size):return ImageFont.truetype(font,size,index=0)
def board(directory,prefix,rect):
    matches=list(dirs[directory].glob(prefix+'*.png'))
    if len(matches)!=1:raise ValueError(prefix)
    origin=Image.open(matches[0]).convert('RGB')
    return origin.crop(tuple(round(v*origin.size[i%2]) for i,v in enumerate(rect)))
groups=[
 ('plaza', '公共广场与入口',[
  ('女访客与伙伴','2.1.1',0,'2.1.1创建公共空间首页（女）',(.007,.069,.992,.615),'plaza-female'),
  ('男访客与伙伴','2.1.1',0,'2.1.1创建公共空间首页（男）',(.007,.069,.992,.615),'plaza-male'),
  ('三跨纪念门','2.1.2',0,'2.1.2',(.008,.055,.677,.595),'gate')]),
 ('islands','三座主题岛',[
  ('云端花园岛','2.2.2',1,'2.2.2墓园封面图（云端花园）',(0,0,1,1),'cloud'),
  ('奇趣城市岛','2.2.1',1,'2.2.1墓园主题和背景（奇趣城市岛）',(.007,.055,.578,.568),'city'),
  ('月光湖畔岛','2.2.1',1,'2.2.1墓园主题和背景（月光湖畔岛）',(.006,.057,.586,.626),'moon')]),
 ('memorial','纪念碑与草坪',[
  ('小豆的纪念碑','2.1.4',0,'2.1.4展示纪念碑名称',(.008,.074,.522,.674),'memorial'),
  ('5 × 5 纪念草坪','2.2.8',1,'2.2.8',(.045,.157,.757,.907),'lawn')])
]
for name,title,items in groups:
    width=1780; side=52; gap=22; col=(width-2*side-gap)//2
    rowdata=[]
    for label,num,directory,prefix,rect,imgid in items:
        l=board(directory,prefix,rect);r=Image.open(render/(imgid+'.jpg')).convert('RGB')
        h=round(col*min(max(l.height/l.width,r.height/r.width),.89))
        rowdata.append((label,num,l,r,h))
    sheet=Image.new('RGB',(width,165+sum(74+h for *_,h in rowdata)+36),'#f6f1e7')
    draw=ImageDraw.Draw(sheet)
    draw.text((side,20),'PETOPIA  /  '+title,fill='#352d24',font=face(43))
    draw.text((side,90),'设计原画',fill='#71603e',font=face(25))
    draw.text((side+col+gap,90),'浏览器实时 3D',fill='#71603e',font=face(25))
    y=139
    for label,num,l,r,h in rowdata:
        draw.line((side,y,width-side,y),fill='#cebea1',width=2)
        draw.text((side,y+10),num+'   '+label,font=face(23),fill='#514335')
        for i,pic in enumerate([l,r]):
            pic=ImageOps.contain(pic,(col,h),Image.Resampling.LANCZOS)
            bx=side+i*(col+gap);by=y+52
            sheet.paste(pic,(bx+(col-pic.width)//2,by+(h-pic.height)//2))
        y+=74+h
    sheet.save(destination/(name+'-comparison.jpg'),quality=91,optimize=True)
