import numpy as np,cv2,math,json,random,glob,os,subprocess,sys
from PIL import Image
T=6.0   # dongu; k = dongu basina tekrar
r=lambda cx,cy,rx,ry,px,py,a,k=2,f=0:dict(tur='don',m=[cx,cy],r=[rx,ry],p=[px,py],a=a,k=k,f=f)
n=lambda cx,cy,rx,ry,a,k=2,f=0:dict(tur='nefes',m=[cx,cy],r=[rx,ry],a=a,k=k,f=f)
d=lambda cx,cy,rx,ry,ax,ay,k=3,dal=1.5,f=0:dict(tur='dalga',m=[cx,cy],r=[rx,ry],a=[ax,ay],k=k,dal=dal,f=f)
H={
'1_hurda/1_hurda_yiyen':dict(z='kivilcim',e=[r(.12,.22,.20,.30,.32,.55,5,2,0),r(.13,.85,.20,.24,.34,.70,-4.5,2,0),r(.82,.15,.15,.3,.72,.5,6,1,1),r(.93,.42,.07,.2,.9,.22,14,2,2)]),
'1_hurda/2_demirdis':dict(z='kivilcim',e=[r(.10,.5,.17,.45,.31,.42,6,2,0),r(.90,.5,.17,.45,.69,.42,-6,2,.5),r(.27,.88,.10,.25,.36,.6,6,4,0),r(.72,.88,.14,.25,.62,.6,-6,4,1.5),n(.49,.5,.12,.3,.025,4)],testere=[[.112,.54,.10],[.888,.54,.10]]),
'1_hurda/3_kara_amiral':dict(z='kivilcim',e=[d(.77,.17,.11,.10,0,.030,6,2.2),d(.41,.80,.06,.18,.016,.006,4,.8),d(.70,.75,.05,.14,.014,.006,4,.8,1),d(.81,.77,.05,.14,.014,.006,4,.8,2),r(.10,.88,.16,.22,.30,.68,-4,2,0)]),
'2_buz/1_buz_yilani':dict(z='kar',e=[r(.12,.2,.15,.32,.27,.40,4.5,2,0),r(.10,.80,.12,.25,.24,.48,-6,2,0),d(.6,.6,.5,.6,0,.030,2,1.1),r(.80,.18,.18,.3,.95,.6,7,2,1)]),
'2_buz/2_kiragi_muhafizi':dict(z='kar',e=[r(.12,.72,.24,.28,.44,.48,6,2,0),r(.89,.5,.15,.6,.74,.38,-4,2,.8),n(.5,.35,.16,.35,.025,2),r(.47,.95,.2,.15,.5,.7,5,2,2)]),
'2_buz/3_kristal_dev':dict(z='kar',e=[r(.14,.62,.20,.35,.33,.32,6,2,0),r(.88,.68,.18,.35,.70,.32,-6,2,.7),n(.5,.42,.2,.35,.035,2),r(.5,.1,.12,.16,.5,.3,3,1,1)]),
'3_kovan/1_zehir_solucani':dict(z='spor',e=[n(.11,.42,.15,.45,.055,4),d(.6,.65,.55,.6,0,.035,2,1.1),r(.83,.12,.17,.28,.96,.5,8,2,1)]),
'3_kovan/2_dikenli_avci':dict(z='spor',e=[r(.07,.62,.12,.42,.18,.25,8,2,0),r(.33,.72,.13,.35,.52,.5,7,2,1.2),r(.28,.12,.16,.22,.44,.28,4,2,.5),d(.27,.05,.14,.09,.012,.02,6,1),n(.86,.65,.18,.35,.045,4)]),
'3_kovan/3_kovan_ana':dict(z='spor',e=[r(.12,.38,.22,.33,.36,.45,4,2,0),n(.81,.42,.22,.32,.055,3),r(.08,.82,.16,.22,.25,.62,6,2,1),r(.55,.88,.14,.18,.55,.6,3,2,2)]),
'4_gunes/1_kor_akrep':dict(z='kor',e=[r(.68,.18,.20,.32,.95,.55,9,2,0),r(.10,.70,.15,.25,.30,.62,7,2,.8),r(.23,.88,.18,.2,.42,.68,-6,2,1.6),d(.68,.85,.25,.2,.010,.012,6,2.5)]),
'4_gunes/2_kor_tasiyici':dict(z='kor',e=[r(.08,.55,.17,.35,.28,.62,5,2,0),n(.58,.4,.35,.45,.018,2),r(.13,.92,.1,.15,.17,.7,4,2,1)]),
'4_gunes/3_alev_titani':dict(z='kor',e=[r(.80,.32,.28,.38,.48,.32,-8,2,0),r(.13,.22,.20,.27,.30,.5,4.5,2,.6),r(.95,.75,.14,.25,.72,.92,-6,2,1),n(.28,.58,.12,.2,.05,4)]),
'5_bosluk/1_bin_goz':dict(z='hic',e=[d(.88,.5,.28,.7,.006,.045,3,1.6),n(.14,.48,.13,.3,.07,4),r(.1,.82,.16,.18,.3,.6,-4,2,0)]),
'5_bosluk/2_golge_yargic':dict(z='hic',e=[r(.12,.42,.2,.6,.38,.5,7,2,0),d(.85,.72,.28,.42,.012,.050,3,1.6),d(.28,.72,.12,.3,.022,.008,3,1,1),r(.56,.2,.12,.2,.57,.45,3,1,.5)]),
'5_bosluk/3_bosluk_efendisi':dict(z='hic',e=[r(.08,.18,.2,.25,.38,.32,6,2,0),r(.92,.18,.2,.25,.62,.32,-6,2,0),r(.08,.7,.18,.35,.38,.48,-6,2,1),r(.92,.7,.18,.35,.62,.48,6,2,1),d(.5,.86,.45,.14,.022,.016,3,1),n(.46,.42,.09,.12,.06,4),d(.5,.98,.25,.1,.014,.02,4,2)]),
}
AD_={'1_hurda':(255,130,50),'2_buz':(110,205,255),'3_kovan':(170,255,60),'4_gunes':(255,150,40),'5_bosluk':(165,90,255)}
PAD=.10
class Boss:
  def __init__(s,k,w):
    s.k=k;s.h=H[k];p=Image.open(f'paket/gorseller/bosslar/{k}.png').convert('RGBA');hh=round(w*p.height/p.width);p=p.convert('RGBa').resize((w,hh),Image.LANCZOS)
    s.w,s.hh=w,hh;s.P=int(w*PAD);a=np.array(p).astype(np.float32);s.a=np.pad(a,((s.P,)*2,(s.P,)*2,(0,0)))
    H_,W_=s.a.shape[:2];y,x=np.mgrid[:H_,:W_].astype(np.float32);s.x,s.y=x,y;s.u=(x-s.P)/w;s.v=(y-s.P)/hh;s.or_=hh/w
    f=s.a[...,:3];mx,mn=f.max(2),f.min(2);m=np.clip((mx-165)/60,0,1)*np.clip((mx-mn-85)/60,0,1)*(s.a[...,3]>200);s.i=cv2.GaussianBlur(m,(0,0),w/330)*.7+cv2.GaussianBlur(m,(0,0),w/60)*1.0
    s.W=[]
    for e in s.h['e']:
      cx,cy=e['m'];rx,ry=e['r'];q=((s.u-cx)/rx)**2+((s.v-cy)/ry)**2;s.W.append(np.exp(-q*.75))
    s.c=AD_[k.split('/')[0]]
  def alan(s,t,g=1,sal=0):
    """yer degistirme alani (piksel). g: siddet, sal: saldiri 0..1"""
    X=np.zeros_like(s.x);Y=np.zeros_like(s.x);o=2*math.pi/T
    for e,w in zip(s.h['e'],s.W):
      ph=o*e['k']*t+e['f']
      if e['tur']=='don':
        a=math.radians(e['a'])*(math.sin(ph)*g+sal*1.7);px,py=s.P+e['p'][0]*s.w,s.P+e['p'][1]*s.hh;dx,dy=s.x-px,s.y-py;c,n_=math.cos(a)-1,math.sin(a);X+=w*(dx*c-dy*n_);Y+=w*(dx*n_+dy*c)
      elif e['tur']=='nefes':
        a=e['a']*(math.sin(ph)*g+sal);X+=w*(s.x-s.P-e['m'][0]*s.w)*a;Y+=w*(s.y-s.P-e['m'][1]*s.hh)*a
      else:
        f=ph-2*math.pi*e['dal']*((s.u-e['m'][0])/max(e['r'][0],.05)*.5+(s.v-e['m'][1])*.4);X+=w*np.sin(f+.8)*e['a'][0]*s.w*g;Y+=w*np.sin(f)*e['a'][1]*s.w*g
    return X,Y
  def kare(s,t,g=1,sal=0,vur=0,isik=None,faz=0):
    X,Y=s.alan(t,g,sal);q=cv2.remap(s.a,s.x-X,s.y-Y,cv2.INTER_LINEAR);i=cv2.remap(s.i,s.x-X,s.y-Y,cv2.INTER_LINEAR);o=2*math.pi/T
    pu=.28+.30*np.sin(o*3*t-s.u*5)+.25*sal+faz*.35;c=np.array(isik or s.c,np.float32)/255;A=np.clip(i*np.clip(pu,0,2),0,1)[...,None]
    q[...,:3]=q[...,:3]+(255-q[...,:3])*A*c
    if vur:q[...,:3]+=(q[...,3:]-q[...,:3])*vur*.65
    return q
def yapistir(C,q,x,y,o=1,olc=1,ac=0):
  h,w=q.shape[:2]
  if olc!=1 or ac or x%1 or y%1:
    c,n_=math.cos(ac)*olc,math.sin(ac)*olc;pad=0;M=np.float32([[c,-n_,x-c*w/2+n_*h/2],[n_,c,y-n_*w/2-c*h/2]]);q=cv2.warpAffine(q,M,(C.shape[1],C.shape[0]),flags=cv2.INTER_LINEAR);C*=1-q[...,3:]/255*o;C+=q[...,:3]*o
def nokta(C,x,y,R,col,g):
  s=int(R*4)+2;X,Y=int(x),int(y);x0,y0,x1,y1=max(0,X-s),max(0,Y-s),min(C.shape[1],X+s),min(C.shape[0],Y+s)
  if x1<=x0 or y1<=y0:return
  yy,xx=np.mgrid[y0:y1,x0:x1];D=np.hypot(xx-x,yy-y);A=np.clip(np.exp(-(D/R)**2)+.35*np.exp(-(D/(R*2.4))**2),0,1)[...,None]*g;b=C[y0:y1,x0:x1];b+=(255-b)*np.clip(A*np.array(col)/255+A**3*.5,0,1)
def parcacik(C,b,x,y,t,n_=12,on=True,say=1,ol=1):
  z=b.h['z'];rg=random.Random(b.k)
  for i in range(int(n_*say)):
    u0,v0,f,l,k=rg.random(),rg.random(),rg.random(),rg.choice((1,2)),rg.uniform(.7,1.4);p=(t*l/T+f)%1;px=x+(u0-.5)*b.w*.95;py=y+(v0-.5)*b.hh*.7;o=math.sin(math.pi*p);R=k*b.w/240
    if (i%2==0)!=on:continue
    if z=='kor':px+=p*b.w*.12+math.sin(p*9+i)*4;py-=p*b.hh*.55;c=(255,150,50)
    elif z=='kar':px+=p*b.w*.10+math.sin(p*6+i)*5;py+=p*b.hh*.35;c=(170,228,255)
    elif z=='spor':px+=math.sin(p*7+i)*7;py+=(p*.45 if i%3 else -p*.35)*b.hh;c=(180,255,70)
    elif z=='hic':  # icine cekilen
      cx,cy=x-b.w*.04,y-b.hh*.05;px=px*(1-p)+cx*p+math.sin(p*5+i)*6;py=py*(1-p)+cy*p;c=(170,100,255)
    else:  # kivilcim: kisa patlama
      p=(p*3)%1;o=(1-p)*(1 if (t*l/T+f)%1<.45 else 0);px+=math.cos(i*2.4)*p*b.w*.09;py+=(math.sin(i*2.4)*p*.10+p*p*.16)*b.w;c=(255,185,80);R*=.8
    nokta(C,px,py,R*1.5*ol,c,.85*o)
def testere(C,b,x,y,t):
  for u,v,R in b.h.get('testere',[]):
    # testerenin merkezi kolla birlikte gider
    X,Y=b._d;ix,iy=int(b.P+u*b.w),int(b.P+v*b.hh);cx=x-b.w/2+u*b.w+X[iy,ix];cy=y-b.hh/2+v*b.hh+Y[iy,ix];L=np.zeros(C.shape[:2],np.uint8)
    for j in range(3):cv2.ellipse(L,(int(cx*8),int(cy*8)),(int(R*b.w*8*.86),)*2,(1 if u<.5 else -1)*t*600+j*120,0,42,255,max(1,round(b.w/150)),cv2.LINE_AA,3)
    A=cv2.GaussianBlur(L,(0,0),1.2).astype(np.float32)[...,None]/255*.75;C+=(255-C)*A*np.array([1,.86,.6])
def ciz(C,b,x,y,t,**k):
  o=2*math.pi/T;buz='kristal_dev' in b.k or 'kor_tasiyici' in b.k;by=math.sin(o*2*t+len(b.k))*b.w*(.004 if buz else .012);bx=math.sin(o*t+1)*b.w*.006;ac=math.radians((.35 if buz else .9)*math.sin(o*t+2))
  sar=k.pop('sars',0);ol=k.pop('olc',1);dx=k.pop('dx',0);say=k.pop('say',1);X=x+bx+dx+math.sin(t*67)*sar;Y=y+by+math.cos(t*59)*sar*.7
  parcacik(C,b,X,Y,t,on=False,say=say);b._d=b.alan(t,k.get('g',1),k.get('sal',0));yapistir(C,b.kare(t,**k),X+.001,Y+.001,1,ol,ac);testere(C,b,X,Y,t);parcacik(C,b,X,Y,t,on=True,say=say)
if __name__=='__main__':
  m=sys.argv[1]
  if m in('izgara','bak'):
    B=[Boss(k,300) for k in H];CW,CH=364,250;W,Hh=CW*5,CH*3;BG=[]
    for i,k in enumerate(H):
      s_=k.split('/')[0];g=sorted(glob.glob(f'paket/gorseller/haritalar/*{s_[2:4]}*boss*.png')+glob.glob(f'paket/gorseller/haritalar/{s_}*.png'));q=np.zeros((CH,CW,3),np.float32)
      if g:
        z=Image.open(g[-1]).convert('RGB');z=z.resize((round(z.width*CH/z.height),CH));o=max(0,(z.width-CW)//2);q=np.array(z.crop((o,0,o+CW,CH))).astype(np.float32)*.42
      BG.append(q)
    def kr(t):
      F=np.zeros((Hh,W,3),np.float32)
      for i,b in enumerate(B):
        c=BG[i].copy();ciz(c,b,CW/2,CH/2+4,t);X,Y=i%5*CW,i//5*CH;F[Y:Y+CH,X:X+CW]=c;F[Y:Y+CH,X:X+1]=60;F[Y:Y+1,X:X+CW]=60
      return np.uint8(np.clip(F,0,255))
    if m=='bak':
      a,b_=kr(.75),kr(2.25);Image.fromarray(np.vstack([a,b_])).save('q.png');print(np.abs(kr(0).astype(int)-kr(6.0).astype(int)).max())
    else:
      f=subprocess.Popen(f'ffmpeg -y -loglevel error -f rawvideo -pix_fmt rgb24 -s {W}x{Hh} -r 30 -i - -c:v libx264 -crf 19 -pix_fmt yuv420p -movflags +faststart ek21/referans/boss_bekleme_15.mp4'.split(),stdin=subprocess.PIPE)
      K=[kr(i/30) for i in range(180)]
      for _ in range(2):
        for k in K:f.stdin.write(k.tobytes())
      f.stdin.close();f.wait()
