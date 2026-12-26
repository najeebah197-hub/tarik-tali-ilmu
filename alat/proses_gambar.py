"""Tukar 12 gambar skrin hijau (selepas tajamkan.py, 2x) kepada sprite lutsinar + titik sauh (js/sprite-data.js)."""
import sys, glob, json, os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as N
from scipy.spatial import ConvexHull
SRC, OUT = sys.argv[1], sys.argv[2]
HEAD = {'cap':3,'songkok':4,'kopiah':5,'khimar':18,'sarung':16,'bawal':17}
BODY = {'g_sukan':9,'g_jubah':10,'g_kurung':11,'b_sukan':12,'b_kurta':13,'b_melayu':14}

# skala, paksi x, dagu y, panjang tudung bawah dagu, pengecilan lebar
UKUR = {'cap':(.365,115,289,0,1),'songkok':(.35,123,309,0,1),'kopiah':(.32,134,327,0,1),
        'khimar':(.315,163,254,80,1),'sarung':(.32,145,250,66,1),'bawal':(.30,161,271,72,1)}

def key(i):
    a = np.asarray(Image.open(f'{SRC}/{i}.png').convert('RGB')).astype(float)
    bg = np.median(a[:30].reshape(-1,3),0)
    d = a[...,1]-np.maximum(a[...,0],a[...,2])
    full = bg[1]-max(bg[0],bg[2])
    al = 1-np.clip((d-12)/(full*0.82-12),0,1)
    s = np.maximum(al,.02)[...,None]
    c = np.clip((a-(1-al[...,None])*bg)/s,0,255)
    c[...,1] = np.minimum(c[...,1],np.maximum(c[...,0],c[...,2]))
    return np.dstack([c,al*255])

def parts(im):
    l,n = N.label(im[...,3]>90)
    o = N.find_objects(l); z = N.sum(im[...,3]>90,l,range(1,n+1))
    r=[]
    for k,(b,s) in enumerate(zip(o,z)):
        if s<6000: continue
        y0,y1,x0,x1=b[0].start-6,b[0].stop+6,b[1].start-6,b[1].stop+6
        y0=max(0,y0);x0=max(0,x0)
        m=N.binary_dilation(l[y0:y1,x0:x1]==k+1,iterations=6)
        c=im[y0:y1,x0:x1].copy(); c[...,3]*=m
        r.append((x0,y0,c))
    return r
def ungu(c,muka):
    """Warnakan kain tudung (putih) kepada ungu; muka tidak berubah."""
    ys,xs=np.where(muka); q=np.column_stack([xs,ys]); q=q[ConvexHull(q).vertices]          # sampul cembung: mata di tepi turut selamat
    g=Image.new('L',muka.shape[::-1]); ImageDraw.Draw(g).polygon([tuple(map(int,v)) for v in q],fill=1)
    m=N.binary_dilation(np.asarray(g)>0,iterations=3)
    m=N.gaussian_filter(1-m.astype(float),1)[...,None]
    v=c[...,:3].mean(2,keepdims=True)/255
    warna=np.clip(v,0,1)**1.7*np.array([158,98,200.])+np.clip(v-.93,0,1)*np.array([260,300,200.])
    c=c.copy(); c[...,:3]+=(warna-c[...,:3])*m
    return c
def save(c,p): Image.fromarray(c.round().clip(0,255).astype('uint8'),'RGBA').save(p,'WEBP',quality=90,method=6)

# Pilihan: argumen ketiga ialah nama yang hendak diproses semula sahaja, contohnya bawal,sarung
HANYA = sys.argv[3].split(',') if len(sys.argv)>3 else None
DATA = os.path.join(OUT,'..','js','sprite-data.js')
if HANYA:
    t=open(DATA).read(); meta=json.loads(t[t.index('{'):t.rindex('}')+1]); meta.pop('fw'); meta.pop('fh')
    HEAD={k:v for k,v in HEAD.items() if k in HANYA}; BODY={k:v for k,v in BODY.items() if k in HANYA}
else: meta={'body':{},'head':{}}
for name,i in BODY.items():
    ps=sorted(parts(key(i)),key=lambda p:(p[1]>800,p[0]))      # susun ikut baris, lajur
    row1,row2=ps[:3],sorted(ps[3:],key=lambda p:p[0])
    fr=[]; sheetw=640; H=760
    sheet=np.zeros((H*2,sheetw*3,4))
    for k,(x0,y0,c) in enumerate(row1+row2):
        h,w=c.shape[:2]; lum=c[...,:3].mean(2); solid=c[...,3]>128
        # cari bujur kepala kosong: isi dari puncak ke bawah, dikurung garis luar gelap
        ty=np.argmax(solid.any(1)); cx=int(np.median(np.where(solid[ty+1])[0]))
        if k==4: # menang: buku lima lebih tinggi daripada kepala; cari puncak di tengah
            cx=w//2; ty=np.argmax(solid[:,cx])
        lab,_=N.label((lum>120)&solid); 
        q=lab[ty+50,cx]; ov=N.binary_fill_holes(lab==q)
        ys,xs=np.where(ov); ox0,ox1,oy0,oy1=xs.min(),xs.max(),ys.min(),ys.max()
        had=np.zeros_like(ov); had[:int(oy0+1.15*(ox1-ox0))+2]=True
        cloth=(c[...,2]>c[...,0]+18)&(c[...,2]>c[...,1]+18)      # jangan padam kain baju
        er=N.binary_dilation(ov&had,iterations=9)&~cloth
        er=N.gaussian_filter(N.median_filter(er.astype(np.uint8),size=17).astype(float),1.2)
        c[...,3]*=1-er
        # buang serpihan garis luar kepala
        l2,n2=N.label(c[...,3]>60); z=N.sum(c[...,3]>60,l2,range(1,n2+1)); big=np.argmax(z)+1
        keep=N.binary_dilation(l2==big,iterations=3); c[...,3]*=keep
        X,Y=(k%3)*sheetw+(sheetw-w)//2,(k//3)*H+(H-h)
        sheet[Y:Y+h,X:X+w]=c
        fr.append({'head':[float(X-(k%3)*sheetw+(ox0+ox1)/2)/2,round(float(Y-(k//3)*H+oy0+1.15*(ox1-ox0))/2,1)]})
    save(sheet,f'{OUT}/{name}.webp'); meta['body'][name]=fr

for name,i in HEAD.items():
    im=key(i)
    ps=sorted(parts(im),key=lambda p:p[0])
    girl=name in('khimar','sarung','bawal'); cells=[]
    for x0,y0,c in ps:
        h,w=c.shape[:2]
        # muka = komponen warna kulit terbesar
        r,g,b=c[...,0],c[...,1],c[...,2]
        skin=(r>200)&(g>140)&(b>95)&(r-b>45)&(r-b<125)&(g-b>12)&(c[...,3]>200)
        l,n=N.label(N.binary_opening(skin,iterations=3)); z=N.sum(skin,l,range(1,n+1)); f=l==np.argmax(z)+1
        if girl: c=ungu(c,f)
        ys,xs=np.where(f); cells.append((c,xs.min(),xs.max(),ys.min(),ys.max()))
    sc,ax,ay,panjang,lebar=UKUR[name]; 
    K=sc; ax*=2; ay*=2; out=[]                                              # simpan 2x saiz badan supaya tajam
    for (c,*_) in cells:
        h,w=c.shape[:2]; pm=c.copy(); pm[...,:3]*=pm[...,3:]/255
        atas=ay*K; bawah=(h-ay)*K; jb=min(bawah,panjang*2) if panjang else bawah
        M=40; OH,OW=int(atas+jb)+2,int(w*K)+2+2*M                 # M: ruang tepi untuk kain yang dilebarkan
        yy,xx=np.mgrid[0:OH,0:OW].astype(float)
        t=np.clip((yy-atas)/max(jb,1),0,1); sy=np.where(yy<atas,yy/K,ay+t*(h-ay))
        z=np.clip((yy-atas+20)/70,0,1); f=1+(1/lebar-1)*z*z*(3-2*z)
        sx=ax+(xx-M-ax*K)/K*f
        pmb=N.gaussian_filter(pm,(.45/K if K<.9 else 0,.45/K if K<.9 else 0,0))
        o=np.dstack([N.map_coordinates(pmb[...,q],[sy,sx],order=1,cval=0) for q in range(4)])
        o[...,:3]/=np.maximum(o[...,3:],1)/255; out.append(o)
    H,W=out[0].shape[0],max(o.shape[1] for o in out); s=np.zeros((H,W*4,4))
    for k,o in enumerate(out): s[:o.shape[0],k*W:k*W+o.shape[1]]=o
    if girl: Image.fromarray(s.round().clip(0,255).astype('uint8'),'RGBA').save(f'{SRC}/tudung_{name}.png')   # disambung oleh padankan.py
    else: save(s,f'{OUT}/{name}.webp')
    meta['head'][name]={'w':W,'h':H,'ax':round(ax*K+M,1),'ay':round(ay*K,1)}
open(DATA,'w').write('/* Dijana oleh alat/proses_gambar.py */\nwindow.SPRITE = '+json.dumps({'fw':320,'fh':380,**meta})+';\n')
