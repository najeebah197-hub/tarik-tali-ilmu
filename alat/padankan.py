"""Jalankan selepas proses_gambar.py. Guna: python3 padankan.py <folder gambar 2x> <folder assets>
Memadankan kepala dengan badan bagi setiap pose:
  leher  - titik tengah kolar pada badan, dan pangkal leher pada kepala
  tangan - kedudukan genggaman (untuk tali) + sprite buku lima yang dilukis di atas tali
  kain   - bahagian bawah tudung yang dibentuk mengikut bahu dan belakang setiap badan"""
import sys, json, os
import numpy as np
from PIL import Image
from scipy import ndimage as N
SRC, OUT = sys.argv[1], sys.argv[2]
DATA = os.path.join(OUT,'..','js','sprite-data.js')
t = open(DATA).read(); M = json.loads(t[t.index('{'):t.rindex('}')+1])
FW, FH = 640, 760
def simpan(c,p): Image.fromarray(c.round().clip(0,255).astype('uint8'),'RGBA').save(p,'WEBP',quality=90,method=6)

# pusat kolar: jarak dari jangkar 'head' (piksel 2x), diukur pada gambar
KOLAR = {
 'b_sukan': [(152,152),(167,153),(191,132),(133,135),(183,152),(142,142)],
 'b_kurta': [(147,155),(163,152),(180,132),(129,134),(180,152),(136,140)],
 'b_melayu':[(151,152),(169,148),(192,128),(132,136),(179,150),(137,140)],
 'g_sukan': [(152,155),(166,155),(191,135),(133,140),(183,155),(141,145)],
 'g_jubah': [(145,158),(160,155),(182,143),(132,146),(178,157),(130,152)],
 'g_kurung':[(152,157),(165,157),(190,139),(135,143),(183,156),(138,146)]}
# pangkal leher pada helaian kepala; dagu = garis antara kepala dan leher
LEHER = {'cap':(78,234),'songkok':(77,238),'kopiah':(76,230)}
CONDONG = [0,.08,.26,-.22,0,.04]            # kecondongan badan: kain jatuh mengikut badan

badan = {n: np.asarray(Image.open(f'{OUT}/{n}.webp').convert('RGBA')).astype(float) for n in M['body']}
def bingkai(n,k): return badan[n][(k//3)*FH:(k//3+1)*FH,(k%3)*FW:(k%3+1)*FW]

for n in badan:                               # buang serpihan nipis garis luar lama di sekitar kolar
    if n[0]!='b': continue
    for k in range(6):
        f = bingkai(n,k); hx,hy = M['body'][n][k]['head']; x0,y0 = int(2*hx)-60, int(2*hy)-60
        w = f[y0:y0+110,x0:x0+120]; m = np.pad(w[...,3]>90,8,mode='edge')
        w[...,3] *= N.binary_dilation(N.binary_opening(m,structure=np.ones((5,5))),iterations=1)[8:-8,8:-8]
    simpan(badan[n],f'{OUT}/{n}.webp')

T = 104; jemari = np.zeros((T*len(badan),T*6,4)); M['tangan'] = {}
for r,n in enumerate(badan):
    for k in range(6):
        hx,hy = M['body'][n][k]['head']; cx,cy = KOLAR[n][k]
        M['body'][n][k]['leher'] = [round(hx+(cx-165)/2,1), round(hy+(cy-130)/2,1)]
    M['tangan'][n] = []
    for k in range(3):
        f = bingkai(n,k); R,G,B,A = [f[...,i] for i in range(4)]
        kulit = (R>190)&(G>125)&(B>85)&(R-B>30)&(R-B<135)&(A>200); kulit[:310] = False; kulit[430:] = False
        l,c = N.label(N.binary_closing(N.binary_opening(kulit,iterations=1),iterations=5)); z = N.sum(l>0,l,range(1,c+1))
        dua = sorted((np.argsort(z)[-2:]+1), key=lambda i: N.center_of_mass(l==i)[1]); titik = []
        for j,i in enumerate(dua):
            m = N.binary_dilation(N.binary_fill_holes(l==i),iterations=4); y,x = N.center_of_mass(l==i)
            titik.append([round(x/2,1),round(y/2,1)]); y0,x0 = round(y)-T//2, round(x)-T//2
            y1,x1 = round(round(y/2,1)*2)-T//2, round(round(x/2,1)*2)-T//2
            p = f[y1:y1+T,x1:x1+T].copy(); p[...,3] *= N.gaussian_filter(m.astype(float),.7)[y1:y1+T,x1:x1+T]
            jemari[r*T:r*T+p.shape[0],(k*2+j)*T:(k*2+j)*T+p.shape[1]] = p
        M['tangan'][n].append(titik)
simpan(jemari,f'{OUT}/tangan.webp')

M['kain'] = {}
gadis = [n for n in badan if n[0]=='g']
for nama in ('khimar','sarung','bawal'):
    semua = np.asarray(Image.open(f'{SRC}/tudung_{nama}.png').convert('RGBA')).astype(float)
    h = M['head'][nama]; H,W,ax,ay = semua.shape[0],semua.shape[1]//4,h['ax'],int(h['ay'])
    nx,ny = ax-20, ay+16
    # helaian muka: hingga dagu sahaja, pudar supaya bercantum dengan kain
    muka = semua[:ay+16].copy(); muka[...,3] *= 1-np.clip((np.arange(ay+16)-(ay+2))/12,0,1)[:,None]
    simpan(muka,f'{OUT}/{nama}.webp'); M['head'][nama] = {'w':W,'h':ay+16,'ax':ax,'ay':h['ay'],'leher':[nx,ny]}
    asal = semua[:,:W].copy(); atas = ay-24; L0 = 90                          # L0: ruang tambahan kiri/kanan
    CW,CH = W+2*L0, H-atas+30; kain = np.zeros((CH*3,CW*6,4))
    pm = asal.copy(); pm[...,:3] *= pm[...,3:]/255
    for r,n in enumerate(gadis):
        for k in range(6):
            bx,by = [2*v for v in M['body'][n][k]['leher']]; A = bingkai(n,k)[...,3]>110
            yy = np.arange(CH)+atas; g = CONDONG[k]*np.clip(yy-ay,0,None)       # condong
            pusat = nx+g; gand = np.ones(CH)
            penuh = asal[...,3]>110
            kiri = np.array([nx-np.argmax(penuh[y]) if y<H and penuh[y].any() else np.nan for y in yy])   # lebar kain di kiri
            hujung = int(np.nanargmax(np.where(yy<ay+75,kiri,np.nan)))            # hujung kain di bahu
            if k!=4:
                sasar = np.full(CH,np.nan)
                for q,y in enumerate(yy):
                    Y = int(round(by+(y-ny)))
                    if 0<=Y<FH and A[Y].any(): sasar[q] = bx-np.argmax(A[Y])+g[q]+5
                mula = next((q for q in range(CH) if q<=hujung and not np.isnan(sasar[q]) and sasar[q]>=kiri[q]),None)
                if mula is None: mula = hujung
                for q in range(mula,hujung+1):
                    if not np.isnan(sasar[q]): gand[q] = np.clip(sasar[q]/kiri[q],.6,1.9)
                gand[hujung+1:] = gand[hujung]
                gand = N.gaussian_filter1d(gand,2.5,mode='nearest')
            X = np.arange(CW)[None]-L0-pusat[:,None]
            X = np.where(X<0,X/gand[:,None],X)
            sy = np.repeat(yy[:,None],CW,1).astype(float)
            o = np.dstack([N.map_coordinates(pm[...,c],[sy,X+nx],order=1,cval=0) for c in range(4)])
            o[...,:3] /= np.maximum(o[...,3:],1)/255
            kain[r*CH:(r+1)*CH,k*CW:(k+1)*CW] = o
    simpan(kain,f'{OUT}/kain_{nama}.webp')
    M['kain'][nama] = {'w':CW,'h':CH,'leher':[nx+L0,ny-atas],'baris':{n:r for r,n in enumerate(gadis)}}
for n,v in LEHER.items(): M['head'][n]['leher'] = list(v)
open(DATA,'w').write('/* Dijana oleh alat/proses_gambar.py dan alat/padankan.py */\nwindow.SPRITE = '+json.dumps(M)+';\n')
