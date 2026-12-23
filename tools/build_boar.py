"""Wild boar: smooth implicit body -> mesh, skinned to a small quadruped rig, with bristle cards. Units: decimetres."""
import numpy as np, json, base64, trimesh
from skimage.measure import marching_cubes
from scipy.spatial import cKDTree
from trimesh.ray.ray_pyembree import RayMeshIntersector
rng=np.random.default_rng(3)
hx=lambda h:(np.array([int(h[i:i+2],16) for i in(0,2,4)])/255)**2.2
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
B=['root','chest','neck','head','tail'];P0={'root':(0,4.6,-2.6),'chest':(0,4.7,.2),'neck':(0,5.1,2.4),'head':(0,4.85,4.1),'tail':(0,5.3,-4.35)};PA={'root':None,'chest':'root','neck':'chest','head':'neck','tail':'root'}
LEG={}
for s,x in(('L',1.),('R',-1.)):
    LEG['F'+s]=[(x*.95,4.2,1.45),(x*1.0,2.75,1.15),(x*.98,1.4,1.42),(x*.98,.5,1.36),(x*.98,.16,1.62)];LEG['H'+s]=[(x*.9,4.4,-2.95),(x*1.05,2.95,-2.2),(x*.98,1.65,-3.25),(x*.98,.5,-2.98),(x*.98,.16,-2.72)]
for k,p in LEG.items():
    for i,n in enumerate(('a','b','c')):B.append(k+n);P0[k+n]=p[i];PA[k+n]=(('chest' if k[0]=='F' else 'root') if i==0 else k+'ab'[i-1])
P0={k:np.array(v,float) for k,v in P0.items()}
# capsules: a, b, ra, rb, x-squash, bone
C=[((0,4.75,-3.2),(0,4.55,-1.0),1.62,1.72,.86,'root'),((0,4.45,-1.2),(0,4.75,1.4),1.7,1.92,.80,'chest'),((0,5.75,.5),(0,5.85,2.0),1.05,1.0,.62,'chest'),((0,4.95,1.8),(0,4.85,3.9),1.72,1.3,.80,'neck'),((0,4.8,4.0),(0,4.2,5.6),1.26,.74,.84,'head'),((0,4.2,5.5),(0,3.72,7.0),.66,.47,.95,'head'),((0,3.70,6.95),(0,3.66,7.12),.50,.46,1.15,'head'),((.42,4.0,4.7),(.3,3.7,5.9),.55,.36,1,'head'),((-.42,4.0,4.7),(-.3,3.7,5.9),.55,.36,1,'head')]
for k,p in LEG.items():
    r=(1.0,.56,.34,.27,.30) if k[0]=='F' else (1.28,.74,.37,.28,.30)
    for i in range(4):C.append((p[i],p[i+1],r[i],r[i+1],.8 if i==0 else 1,k+'abcc'[i]))
def cap(X,a,b,ra,rb,sq):
    a=np.array(a,float);b=np.array(b,float);S=np.array([1/sq,1,1]);A=a*S;Bb=b*S;Y=X*S-0
    d=Bb-A;t=np.clip(((Y-A)@d)/(d@d),0,1);return (np.linalg.norm(Y-A-t[:,None]*d,axis=1)-(ra+(rb-ra)*t))*min(1,sq**.5)
def field(X):
    k=.34;out=None
    for a,b,ra,rb,q,_ in C:
        # mirror squash about the capsule's own x
        cx=np.array([(a[0]+b[0])/2,0,0]);d=cap(X-cx,np.array(a)-cx,np.array(b)-cx,ra,rb,q)
        if out is None:out=d;continue
        h=np.clip(.5+.5*(d-out)/k,0,1);out=d*(1-h)+out*h-k*h*(1-h)
    # nostrils, mouth line, eye sockets, hoof split
    x=np.abs(X[:,0])
    out=np.maximum(out,-(np.sqrt(((x-.2)/.8)**2+(X[:,1]-3.72)**2+((X[:,2]-7.62)/1.6)**2)-.115)) 
    out+=.055*np.exp(-((X[:,1]-(3.52+.09*(6.9-X[:,2])))/.035)**2)*sm(4.9,5.3,X[:,2])*sm(7.3,6.9,X[:,2])
    out+=.09*np.exp(-(((x-.72)/.25)**2+((X[:,1]-4.95)/.2)**2+((X[:,2]-4.95)/.25)**2))
    return out
vs=.135;lo=np.array([-2.4,-.3,-5.4]);hi=np.array([2.4,7.4,8.0]);n=np.ceil((hi-lo)/vs).astype(int);g=np.stack(np.meshgrid(*[lo[i]+np.arange(n[i])*vs for i in range(3)],indexing='ij'),-1)
f=np.concatenate([field(c) for c in np.array_split(g.reshape(-1,3),40)]).reshape(n);v,t,_,_=marching_cubes(f,0,spacing=(vs,)*3);v+=lo
m=trimesh.Trimesh(v,t,process=True);trimesh.smoothing.filter_taubin(m,iterations=6)
if m.volume<0:m.invert()
m=max(m.split(only_watertight=False),key=lambda q:len(q.vertices));V=np.array(m.vertices);T=np.array(m.faces)
e=.05;N=np.stack([field(V+np.eye(3)[i]*e)-field(V-np.eye(3)[i]*e) for i in range(3)],1);N/=np.linalg.norm(N,axis=1,keepdims=True)
def weights(X):
    D=np.full((len(X),len(B)),9.)
    for a,b,ra,rb,q,bn in C:
        cx=np.array([(a[0]+b[0])/2,0,0]);d=cap(X-cx,np.array(a)-cx,np.array(b)-cx,ra,rb,q);j=B.index(bn);D[:,j]=np.minimum(D[:,j],d)
    for k in LEG:
        for n_ in 'abc':
            j=B.index(k+n_);D[(X[:,0]*(1 if k[1]=='L' else -1)<-.05),j]=9
    w=np.exp(-np.maximum(D-D.min(1,keepdims=True),0)/.13);return w/w.sum(1,keepdims=True)
from numpy import pi
nz=lambda X,f,s:(np.sin(X@np.array([1.7,2.3,1.1])*f+s)+np.sin(X@np.array([-2.1,1.2,1.9])*f*1.3+s*2)+np.sin(X@np.array([1.1,-1.8,2.4])*f*1.9+s*3))/3
def colour(X):
    c=np.repeat(hx('4a3526')[None],len(X),0);mix=lambda c,d,t:c*(1-t[:,None])+hx(d)*t[:,None]
    c=mix(c,'6d543c',sm(-.1,.7,nz(X,1.1,1))*.7);c=mix(c,'2a1d15',sm(5.6,6.6,X[:,1])*.85)                  # dark spine
    c=mix(c,'8a7358',np.exp(-(((np.abs(X[:,0])-.8)/.5)**2+((X[:,1]-4.0)/.55)**2+((X[:,2]-4.9)/.8)**2))*.65)  # pale cheek
    c=mix(c,'1d1511',sm(2.6,1.4,X[:,1])*.85);c=mix(c,'2b201a',sm(5.8,6.5,X[:,2])*.6);c=mix(c,'7d5a50',sm(6.95,7.2,X[:,2])*.8);c=mix(c,'0e0b0a',sm(.42,.3,X[:,1]))
    return c*(1+.16*nz(X,5.5,4))[:,None]
parts=[];off=0
def add(p,n,c,r,w,t):
    global off
    p=np.asarray(p,float);parts.append((p,n,np.c_[np.broadcast_to(c,(len(p),3)),np.broadcast_to(r,(len(p),))],w,np.asarray(t)+off));off+=len(p)
add(V,N,colour(V),np.where(V[:,2]>6.95,.38,.8),weights(V),T)
one=lambda b,k:np.repeat(np.eye(len(B))[B.index(b)][None],k,0)
def vn(p,t):
    n=np.zeros_like(p);fn=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]])
    for k in range(3):np.add.at(n,t[:,k],fn)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
def tube(P,R,c,r,b,s=7):
    P=np.asarray(P,float);R=np.asarray(R);tn=np.gradient(P,axis=0);tn/=np.linalg.norm(tn,axis=1,keepdims=True);p=[];n=[]
    a=np.cross(tn[0],[.3,.2,1.]);
    for i in range(len(P)):
        a=a-tn[i]*(a@tn[i]);a/=np.linalg.norm(a);q=np.cross(tn[i],a)
        for k in range(s):
            w=2*pi*k/s;d=a*np.cos(w)+q*np.sin(w);p.append(P[i]+d*R[i]);n.append(d)
    t=[]
    for i in range(len(P)-1):
        for k in range(s):u=i*s+k;w=i*s+(k+1)%s;t+=[(u,w,u+s),(w,w+s,u+s)]
    add(p,np.array(n),c,r,one(b,len(p)),t)
for x in(1,-1):
    q=np.linspace(0,1,8)[:,None];tube(np.array([x*.36,3.62,5.95])+q*np.array([x*.42,-.05,.25])+np.array([0,.75,0])*q**2+np.array([-x*.1,0,-.22])*q**3,.105*(1-q[:,0])**.7+.004,hx('e9dfc6'),.3,'head')   # tusk
    s=trimesh.creation.icosphere(subdivisions=2,radius=.135);add(s.vertices+np.array([x*.70,4.93,5.02]),s.vertices/.135,hx('0c0705'),.08,one('head',len(s.vertices)),s.faces)
    # cupped ear, two sided
    k,l=9,5;p=[]
    for i in range(k):
        u=i/(k-1);wd=.46*np.sin(pi*min(1,u*.86+.13))**.8
        for j in range(l):
            h=(j/(l-1)*2-1);p.append(np.array([x*.62,5.65,3.95])+u*np.array([x*.62,1.25,-.12])+h*wd*np.array([x*-.25,.1,.95])+(h*h*.34-.1)*np.array([x*.7,-.3,.25])*(1.1-u*.5))
    p=np.array(p);t=[]
    for i in range(k-1):
        for j in range(l-1):a=i*l+j;t+=[(a,a+1,a+l),(a+1,a+l+1,a+l)]
    t=np.array(t);n_=vn(p,t);sg=1 if (n_[:,0]*x).mean()>0 else -1
    add(p+n_*sg*.02,n_*sg,hx('7a5f4b'),.8,one('head',len(p)),t if sg>0 else t[:,::-1]);add(p-n_*sg*.02,-n_*sg,hx('4b372b'),.85,one('head',len(p)),t[:,::-1] if sg>0 else t)
tube([(0,5.3,-4.55),(0,4.9,-5.0),(.05,4.2,-5.15),(.1,3.4,-5.1),(.1,2.9,-5.05)],[.17,.13,.1,.1,.02],hx('2a1d15'),.8,'tail')
body=[np.concatenate([p[i] for p in parts]) for i in range(5)]
# ---- bristles ----
ar=m.area_faces;cen=V[T].mean(1);dens=ar*np.clip(.12+1.2*sm(1.6,3.2,cen[:,1]),0,1)*np.where(cen[:,2]>5.7,.0,1)*np.where((np.abs(cen[:,0])>.45)&(cen[:,2]>4.6)&(cen[:,1]>4.6),.15,1);dens*=1+2.6*sm(5.7,6.5,cen[:,1])
K=7600;fi=rng.choice(len(T),K,p=dens/dens.sum());a,b=rng.random((2,K));fl=a+b>1;a[fl]=1-a[fl];b[fl]=1-b[fl];W=np.stack([1-a-b,a,b],1);tri=T[fi]
P=(V[tri]*W[...,None]).sum(1);Nn=(N[tri]*W[...,None]).sum(1);Nn/=np.linalg.norm(Nn,axis=1,keepdims=True);ridge=sm(5.9,6.6,P[:,1])*sm(-3.5,0,P[:,2])*sm(.75,.2,np.abs(P[:,0]))
fl_=np.stack([0*P[:,0],-.35-.4*sm(5.5,3.5,P[:,1]),-np.ones(K)],1);fl_[P[:,1]<2.4]=[0,-1,-.15];d=fl_-Nn*(fl_*Nn).sum(1,keepdims=True);d/=np.maximum(np.linalg.norm(d,axis=1,keepdims=True),1e-6)
d=d+Nn*(.32+1.1*ridge+.2*rng.random(K))[:,None]+rng.normal(0,.13,(K,3));d/=np.linalg.norm(d,axis=1,keepdims=True);L=(.42+.35*rng.random(K)+.75*ridge)*np.where(P[:,1]<2.4,.55,1)*np.where(P[:,2]>4.2,.55,1);s=np.cross(d,Nn);s/=np.linalg.norm(s,axis=1,keepdims=True);w=.055+.045*rng.random(K)
fp=np.stack([P-Nn*.02-s*w[:,None],P-Nn*.02+s*w[:,None],P+d*L[:,None]],1).reshape(-1,3);fn=np.repeat(Nn,3,0);c0=colour(P);br=rng.uniform(.65,1.35,K)[:,None];tip=np.where(rng.random(K)[:,None]<.4,hx('a68c69'),hx('5d4631'));fc=np.stack([c0*br*.75,c0*br*.75,c0*.35*br+tip*.65*br],1).reshape(-1,3)
fw=np.repeat(weights(P),3,0);ft=np.arange(K*3).reshape(-1,3)
rt=RayMeshIntersector(trimesh.Trimesh(np.r_[body[0]],body[4],process=False))
def ao(p,n,R=96,far=3.):
    q=rng.normal(size=(len(p),R,3));q/=np.linalg.norm(q,axis=2,keepdims=True);q+=n[:,None]*1.03;q/=np.linalg.norm(q,axis=2,keepdims=True);o=(p[:,None]+n[:,None]*.05+q*.01).reshape(-1,3)
    loc,ir,_=rt.intersects_location(o,q.reshape(-1,3),multiple_hits=False);h=np.zeros(len(o));h[ir]=np.clip(1-np.linalg.norm(loc-o[ir],axis=1)/far,0,1)**.7;return np.clip(1-h.reshape(len(p),R).mean(1),0,1)
aB=ao(body[0],body[1])*(.72+.28*sm(0,5,body[0][:,1]));aF=np.repeat(ao(P+Nn*.03,Nn,48),3)*np.tile([.6,.6,1.],K)
# ---- piglet: coarser copy, only a light coat (stripes and proportions are done in the game) ----
vs2=.235;n2=np.ceil((hi-lo)/vs2).astype(int);g2=np.stack(np.meshgrid(*[lo[i]+np.arange(n2[i])*vs2 for i in range(3)],indexing='ij'),-1)
f2=np.concatenate([field(c) for c in np.array_split(g2.reshape(-1,3),20)]).reshape(n2);v2,t2,_,_=marching_cubes(f2,0,spacing=(vs2,)*3);m2=trimesh.Trimesh(v2+lo,t2,process=True);trimesh.smoothing.filter_taubin(m2,iterations=4)
if m2.volume<0:m2.invert()
m2=max(m2.split(only_watertight=False),key=lambda q:len(q.vertices));V2=np.array(m2.vertices);T2=np.array(m2.faces);N2=np.stack([field(V2+np.eye(3)[i]*e)-field(V2-np.eye(3)[i]*e) for i in range(3)],1);N2/=np.linalg.norm(N2,axis=1,keepdims=True)
keep=parts[1:];parts=[];off=0;add(V2,N2,colour(V2),.8,weights(V2),T2)
for q,p in enumerate(keep):
    if q%5==0 and q<10:continue   # no tusks
    add(p[0],p[1],p[2][:,:3],p[2][:,3],p[3],p[4]-p[4].min())
pig=[np.concatenate([p[i] for p in parts]) for i in range(5)]
K2=1500;fi=rng.choice(len(T),K2,p=dens/dens.sum());P2=V[T[fi]].mean(1);Nq=N[T[fi]].mean(1);Nq/=np.linalg.norm(Nq,axis=1,keepdims=True);d2=np.array([0,-.35,-1.])-Nq*(Nq@np.array([0,-.35,-1.]))[:,None];d2/=np.linalg.norm(d2,axis=1,keepdims=True);d2=d2+Nq*.28+rng.normal(0,.12,(K2,3));d2/=np.linalg.norm(d2,axis=1,keepdims=True);s2=np.cross(d2,Nq);s2/=np.linalg.norm(s2,axis=1,keepdims=True)
pp=np.stack([P2-Nq*.03-s2*.12,P2-Nq*.03+s2*.12,P2+d2*.62],1).reshape(-1,3);pc=np.repeat(colour(P2),3,0)*np.tile([.9,.9,1.3],K2)[:,None]
buf=bytearray();man=dict(meshes={},bones=[[b,B.index(PA[b]) if PA[b] else -1]+((P0[b]-(P0[PA[b]] if PA[b] else 0))/10).round(5).tolist() for b in B])
def put(a):
    while len(buf)%4:buf.append(0)
    o=len(buf);buf.extend(a.tobytes());return[o,a.size,a.dtype.name]
def expo(n,p,nr,c,w,t,a):
    i=np.argsort(-w,1)[:,:4];q=np.take_along_axis(w,i,1);q/=q.sum(1,keepdims=True);q=np.round(q*255).astype(int);q[:,0]+=255-q.sum(1);assert len(p)<65536
    man['meshes'][n]=dict(p=put(np.round(p/20*32767).astype(np.int16)),n=put(np.round(np.c_[nr,0*nr[:,0]]*127).astype(np.int8)),i=put(i.astype(np.uint8)),w=put(q.astype(np.uint8)),t=put(np.asarray(t).astype(np.uint16).ravel()),c=put(np.round(np.c_[np.clip(c[:,:3],0,1)**(1/2.2),c[:,3:]]*255).clip(0,255).astype(np.uint8)),a=put(np.round(a*255).astype(np.uint8)));print(n,len(p),len(t))
expo('body',body[0],body[1],body[2],body[3],body[4],aB);expo('fur',fp,fn,np.c_[fc,np.full(len(fc),.85)],fw,ft,aF)
expo('pigBody',pig[0],pig[1],pig[2],pig[3],pig[4],ao(pig[0],pig[1],64)*(.72+.28*sm(0,5,pig[0][:,1])));expo('pigFur',pp,np.repeat(Nq,3,0),np.c_[pc,np.full(len(pc),.85)],np.repeat(weights(P2),3,0),np.arange(K2*3).reshape(-1,3),np.tile([.7,.7,1.],K2))
json.dump(dict(man=man,b64=base64.b64encode(bytes(buf)).decode()),open('tools/boar.json','w'),separators=(',',':'));print('MB',len(buf)/1e6)
