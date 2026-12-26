"""Besarkan gambar kartun 2x. Perlu: pip install ncnn, dan model realesr-animevideov3-x2 (daripada pakej realesrgan-ncnn-py) dalam folder model/.
Guna: python3 tajamkan.py masuk.jpg keluar.png"""
import ncnn,os,sys,time,numpy as np
from PIL import Image
D=os.path.dirname(os.path.abspath(__file__))+'/model/realesr-animevideov3-x2'
net=ncnn.Net();net.opt.num_threads=4;net.load_param(D+'.param');net.load_model(D+'.bin')
def up(a):
    H,W=a.shape[:2];o=np.zeros((H*2,W*2,3),np.float32);T=256;P=12
    a=np.pad(a.astype(np.float32)/255,((P,P),(P,P),(0,0)),'reflect')
    for y in range(0,H,T):
        for x in range(0,W,T):
            h,w=min(T,H-y),min(T,W-x);t=a[y:y+h+2*P,x:x+w+2*P].transpose(2,0,1).copy()
            ex=net.create_extractor();ex.input(net.input_names()[0],ncnn.Mat(t));_,r=ex.extract(net.output_names()[0])
            r=np.array(r).transpose(1,2,0);o[2*y:2*(y+h),2*x:2*(x+w)]=r[2*P:2*(P+h),2*P:2*(P+w)]
    return (o*255).clip(0,255).round().astype(np.uint8)
if __name__=='__main__':
    t=time.time();im=np.asarray(Image.open(sys.argv[1]).convert('RGB'));
    if len(sys.argv)>3: b=[int(v) for v in sys.argv[3].split(',')];im=im[b[1]:b[3],b[0]:b[2]]
    r=up(im);Image.fromarray(r).save(sys.argv[2]);print(sys.argv[1],r.shape,round(time.time()-t,1))
