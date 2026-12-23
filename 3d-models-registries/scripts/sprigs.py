"""Composes the leaf sheet of the game from photographed sprigs.
   python3 3d-models-registries/scripts/sprigs.py <ez-tree leaves folder>
Writes trees/textures/sprigs.webp: five 256 px cells in grey levels with an
alpha channel (oak, ash, aspen and pine clusters, then a flat spruce bough).
The game tints them per species. Source pictures: ez-tree, MIT."""
import math,random,sys,pathlib,shutil
from PIL import Image,ImageStat
here=pathlib.Path(__file__).resolve().parents[1]
src=pathlib.Path(sys.argv[1]);S=1024;out=Image.new('RGBA',(5*256,256))
def grey(name):
    i=Image.open(src/f'{name}_color.png').convert('RGBA').resize((768,768),Image.LANCZOS)
    a=i.getchannel('A');m=ImageStat.Stat(i.convert('RGB'),a.point(lambda v:255 if v>128 else 0)).mean
    # Keep the slight shifts of hue around the mean colour of the photograph.
    bands=[c.point(lambda v,m=m[k]:int(min(255,v/m*132))) for k,c in enumerate(i.convert('RGB').split())]
    return Image.merge('RGBA',(*bands,a))
def shade(i,f):
    r,g,b,a=i.split();return Image.merge('RGBA',(*[c.point(lambda v:int(min(255,v*f))) for c in (r,g,b)],a))
random.seed(7)
for k,(name,count,scale,fan) in enumerate([('oak',11,.62,1),('ash',15,.66,1),('aspen',11,.6,1),('pine',13,.6,1)]):
    sprig=grey(name);cell=Image.new('RGBA',(S,S))
    for j in range(count):
        t=j/count;a=360*((j*.618)%1)+random.uniform(-14,14);s=int(768*scale*(.86+.3*random.random())*(1-.22*t))
        p=sprig.resize((s,s),Image.LANCZOS);pad=Image.new('RGBA',(2*s,2*s));pad.alpha_composite(p,(s//2,0 if name!='pine' else s//12))
        p=shade(pad.rotate(a,Image.BICUBIC),.62+.52*t)
        push=S*.03*(1-t);x=S/2-s+push*math.sin(math.radians(a));y=S/2-s-push*math.cos(math.radians(a))
        cell.alpha_composite(p.crop((max(0,-int(x)),max(0,-int(y)),2*s,2*s)).crop((0,0,min(2*s,S),min(2*s,S))),(max(0,int(x)),max(0,int(y)))) if x+1<S else None
    out.paste(cell.resize((256,256),Image.LANCZOS),(256*k,0))
pine=grey('pine');cell=Image.new('RGBA',(S,S))
for j in range(20):
    t=j/20;side=1 if j%2 else -1;s=int(560*(1-.62*t)+90);a=-90-side*(66-34*t)
    p=pine.resize((int(s*.7),s),Image.LANCZOS);pad=Image.new('RGBA',(2*s,2*s));pad.alpha_composite(p,(s-int(s*.35),0))
    p=shade(pad.rotate(a+0,Image.BICUBIC),.66+.5*random.random());x=int(30+S*.8*t)-s;y=S//2-s
    layer=Image.new('RGBA',(S,S));layer.paste(p,(x,y));cell.alpha_composite(layer)
s=S;p=pine.resize((int(s*.42),s),Image.LANCZOS).rotate(-90,expand=True);cell.alpha_composite(p,(0,(S-p.height)//2))
out.paste(cell.resize((256,256),Image.LANCZOS),(1024,0))
f=here/'trees/textures/sprigs.webp';out.save(f,quality=82,alpha_quality=80,method=6);shutil.copy(f,here.parent/'web/src/sprigs.webp');print(f.stat().st_size)
