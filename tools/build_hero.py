import numpy as np, json, trimesh, cv2, base64, sys
from scipy.spatial import cKDTree
FEM=len(sys.argv)>1 and sys.argv[1]=='f'   # second islander: same pipeline, her own body, clothes, hair and paint
KAI=len(sys.argv)>1 and sys.argv[1]=='k'   # the fisherman: older, weathered, short grey hair
rng=np.random.default_rng(19 if FEM else 31 if KAI else 7)
R='ext/mh/makehuman/data/'
# ---------- load ----------
V=[];VT=[];F={};cur=None
for l in open('ext/base.obj'):
    p=l.split()
    if not p: continue
    if p[0]=='v': V.append([float(x) for x in p[1:4]])
    elif p[0]=='vt': VT.append([float(x) for x in p[1:3]])
    elif p[0]=='g': cur=p[1]
    elif p[0]=='f': F.setdefault(cur,[]).append([[int(y) for y in x.split('/')[:2]] for x in p[1:]])
V=np.array(V);VT=np.array(VT)
def tgt(n,w):
    for l in open(R+'targets/macrodetails/'+n+'.target'):
        if l[0]=='#' or not l.strip(): continue
        p=l.split();V[int(p[0])]+=w*np.array([float(x) for x in p[1:4]])
SX='female' if FEM else 'male'
if KAI:
    for e,w in(('african',.2),('asian',.6),('caucasian',.2)): tgt(e+'-male-young',w*.42);tgt(e+'-male-old',w*.58)
    tgt('universal-male-young-averagemuscle-averageweight',.42);tgt('universal-male-old-averagemuscle-averageweight',.58)
if not KAI:
  for e,w in(('african',.3 if FEM else 1/3),('asian',.45 if FEM else 1/3),('caucasian',.25 if FEM else 1/3)): tgt(e+f'-{SX}-young',w)
a_=.35 if FEM else .72
if not KAI:
  tgt(f'universal-{SX}-young-maxmuscle-averageweight',a_);tgt(f'universal-{SX}-young-averagemuscle-averageweight',1-a_)
if not KAI:tgt(f'proportions/{SX}-young-{"average" if FEM else "max"}muscle-averageweight-idealproportions',.6 if FEM else .75)
def tris(g):
    out=[]
    for f in F[g]:
        for i in range(1,len(f)-1): out.append([f[0],f[i],f[i+1]])
    return np.array(out)-1   # (n,3,2)
# ---------- rig ----------
sk=json.load(open(R+'rigs/default.mhskel'));W=json.load(open(R+'rigs/default_weights.mhw'))['weights']
J=lambda n:V[sk['joints'][n]].mean(0)
H=lambda b:J(b+'____head')
B=['root','sp1','sp2','sp3','neck','head']+[b+s for s in'LR' for b in('clav','arm','fore','hand','thigh','shin','foot','toe')]
par={'root':None,'sp1':'root','sp2':'sp1','sp3':'sp2','neck':'sp3','head':'neck'}
for s in'LR':par.update({'clav'+s:'sp3','arm'+s:'clav'+s,'fore'+s:'arm'+s,'hand'+s:'fore'+s,'thigh'+s:'root','shin'+s:'thigh'+s,'foot'+s:'shin'+s,'toe'+s:'foot'+s})
def red(b):
    s=b[-1] if b[-2:]in('.L','.R') else ''
    n=b.split('.')[0]
    if n in('root','pelvis'):return'root'
    if n in('spine05','spine04'):return'sp1'
    if n=='spine03':return'sp2'
    if n in('spine02','spine01','breast'):return'sp3'
    if n.startswith('neck'):return'neck'
    for k,v in(('clavicle','clav'),('shoulder','clav'),('upperarm','arm'),('lowerarm','fore'),('wrist','hand'),('finger','hand'),('metacarpal','hand'),('upperleg','thigh'),('lowerleg','shin'),('foot','foot'),('toe','toe')):
        if n.startswith(k):return v+s
    return'head'
# curl fingers into a relaxed hand before collapsing the finger bones
FW={}
for b,ws in W.items():
    if b.startswith('finger'):FW[b]=ws
kids={}
for b,v in sk['bones'].items():kids.setdefault(v['parent'],[]).append(b)
def sub(b):
    r=[b]
    for k in kids.get(b,[]):r+=sub(k)
    return r
from scipy.spatial.transform import Rotation as Ro
P=V.copy()
for s in'LR':
    wr=H('wrist.'+s);a=H('finger2-1.'+s)-wr;c=H('finger5-1.'+s)-wr
    pn=np.cross(a,c);pn/=np.linalg.norm(pn)
    down=np.array([-1. if s=='L' else 1.,-.6,0]);pn*=np.sign(pn@down)
    for f in range(1,6):
        for j in range(3,0,-1):
            b=f'finger{f}-{j}.{s}'
            h=H(b);t=J(b+'____tail');d=t-h;d/=np.linalg.norm(d)
            ax=np.cross(d,pn);ax/=np.linalg.norm(ax)
            ang={1:.12,2:.34,3:.42,4:.5,5:.55}[f]*(1.1 if j==2 else .8)
            M=Ro.from_rotvec(ax*ang).as_matrix()
            w=np.zeros(len(V))
            for q in sub(b):
                for i,x in W.get(q,[]):w[i]+=x
            idx=w>0;P[idx]+=(((P[idx]-h)@M.T+h)-P[idx])*w[idx,None]
jt={'root':H('root'),'sp1':H('spine05'),'sp2':H('spine03'),'sp3':H('spine02'),'neck':H('neck01'),'head':H('head')}
for s in'LR':
    for a,b in(('clav','clavicle'),('arm','upperarm01'),('fore','lowerarm01'),('hand','wrist'),('thigh','upperleg01'),('shin','lowerleg01'),('foot','foot'),('toe','toe2-1')):jt[a+s]=H(b+'.'+s)
V=P
SW=np.zeros((len(V),len(B)))
for b,ws in W.items():
    k=B.index(red(b))
    for i,x in ws:SW[i,k]+=x
nz=SW.sum(1)==0;SW[nz]=0
bt=tris('body')
used=np.unique(bt[:,:,0]);tree=cKDTree(V[used])
SW/=np.maximum(SW.sum(1,keepdims=True),1e-9)
miss=np.where(SW.sum(1)<.5)[0]
SW[miss]=SW[used[tree.query(V[miss])[1]]]
feet=V[used][:,1].min();print('height dm',V[used][:,1].max()-feet)
# ---------- body mesh, dropping inner mouth etc. by welded uv verts ----------
def build(t):
    key,inv=np.unique(t.reshape(-1,2),axis=0,return_inverse=True)
    return key[:,0],key[:,1],inv.reshape(-1,3)
def vnorm(X,T):
    n=np.zeros_like(X);fn=np.cross(X[T[:,1]]-X[T[:,0]],X[T[:,2]]-X[T[:,0]])
    for k in range(3):np.add.at(n,T[:,k],fn)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
bT=bt[:,:,0];N=vnorm(V,bT)
hy=jt['root'][1]
def dom(b):return SW[:,[B.index(x) for x in b]].sum(1)
# ---------- gear helpers ----------
G=dict(p=[],n=[],c=[],s=[],t=[]);gn=0
def add(p,n,c,rough,s,t):
    global gn
    c=np.broadcast_to(np.asarray(c,float),(len(p),3))
    r=np.broadcast_to(np.asarray(rough,float),(len(p),)) 
    G['p'].append(p);G['n'].append(n);G['c'].append(np.c_[c,r]);G['s'].append(s);G['t'].append(np.asarray(t)+gn);gn+=len(p)
def nearW(p,k=6,mask=None):
    ids=used if mask is None else used[mask[used]]
    d,i=cKDTree(V[ids]).query(p,k=k);w=1/(d+1e-3)**2;w/=w.sum(1,keepdims=True)
    return (SW[ids[i]]*w[...,None]).sum(1)
def clip(X,A,T,f,keep=1):
    """clip triangles to f>0 ; X verts, A attrs"""
    nX=list(X);nA=list(A);out=[];cache={}
    def cut(a,b):
        k=(min(a,b),max(a,b))
        if k not in cache:
            t=f[k[0]]/(f[k[0]]-f[k[1]]);nX.append(X[k[0]]*(1-t)+X[k[1]]*t);nA.append(A[k[0]]*(1-t)+A[k[1]]*t);cache[k]=len(nX)-1
        return cache[k]
    for tr in T:
        pl=[]
        for i in range(3):
            a,b=tr[i],tr[(i+1)%3]
            if f[a]>0:pl.append(a)
            if(f[a]>0)!=(f[b]>0):pl.append(cut(a,b))
        for i in range(1,len(pl)-1):out.append((pl[0],pl[i],pl[i+1]))
    T=np.array(out,int).reshape(-1,3);u,inv=np.unique(T,return_inverse=True)
    return np.array(nX)[u],np.array(nA)[u],inv.reshape(-1,3)
def subdiv(X,A,T):
    n=len(X);m,a=trimesh.remesh.subdivide(np.c_[X,A],T);return m[:,:3],m[:,3:],a
def band(region,field,lo,hi,off,col,rough,smooth=6,thick=.06,colf=None,src=None):
    """strap cut from the body surface between two iso-lines, lifted and given a rolled edge"""
    sT=bT if src is None else src
    T=sT[region[sT].all(1)]
    u,inv=np.unique(T,return_inverse=True);T=inv.reshape(-1,3);X=V[u];A=np.c_[SW[u],field(V[u])]
    m=.25
    X,A,T=clip(X,A,T,A[:,-1]-lo+m);X,A,T=clip(X,A,T,hi+m-A[:,-1])
    cs=trimesh.graph.connected_components(np.r_[T[:,:2],T[:,1:]],min_len=1);big=max(cs,key=len);T=T[np.isin(T[:,0],big)];u_,inv=np.unique(T,return_inverse=True);X=X[u_];A=A[u_];T=inv.reshape(-1,3)
    X,A,T=subdiv(X,A,T);A[:,-1]=field(X)
    # bridge concavities
    E=np.unique(np.sort(np.r_[T[:,:2],T[:,1:],T[:,[0,2]]],1),axis=0)
    base=X.copy();nn=vnorm(X,T)
    for _ in range(smooth):
        s=np.zeros_like(X);c=np.zeros(len(X))
        for a,b in((0,1),(1,0)):np.add.at(s,E[:,a],X[E[:,b]]);np.add.at(c,E[:,a],1)
        Y=s/np.maximum(c,1)[:,None];d=((Y-base)*nn).sum(1)
        X=X+(Y-X)*.6;X+=nn*np.maximum(0,-((X-base)*nn).sum(1))[:,None]
    A[:,-1]=field(X)
    X,A,T=clip(X,A,T,A[:,-1]-lo);X,A,T=clip(X,A,T,hi-A[:,-1])
    n=vnorm(X,T);v=(A[:,-1]-lo)/(hi-lo)
    edge=np.minimum(v,1-v)*(hi-lo);puff=np.sqrt(np.clip(edge/thick,0,1))
    Z=X+n*(off+thick*puff)[:,None]
    # rim: duplicate open boundary, push inwards
    e=np.r_[T[:,:2],T[:,1:],T[:,[2,0]]];k=np.sort(e,1);_,i,c=np.unique(k,axis=0,return_index=True,return_counts=True)
    be=e[i[c==1]];nv=len(Z);inner=X-n*.1
    T2=np.r_[T,np.c_[be[:,1],be[:,0],be[:,0]+nv],np.c_[be[:,1],be[:,0]+nv,be[:,1]+nv]]
    ZZ=np.r_[Z,inner];nn=vnorm(ZZ,T2)
    cc=np.broadcast_to(col,(nv,3)).copy()
    if colf is not None:cc=colf(Z,v,cc)
    cc*= (.62+.38*puff)[:,None]
    add(ZZ,nn,np.r_[cc,cc*.4],rough,np.r_[A[:,:-1],A[:,:-1]],T2);return Z,n,v
hexc=lambda h:(np.array([int(h[i:i+2],16) for i in(0,2,4)])/255)**2.2
LEATHER=hexc('6b4024');DARKL=hexc('43281a');BONE=hexc('e8dcc0');OCHRE=hexc('c9772b');TEAL=hexc('2f8f8a');RED=hexc('a63a26');CORD=hexc('b99a68')
def tube(pts,rad,sides=6,cap=True):
    pts=np.asarray(pts,float);n=len(pts);tan=np.gradient(pts,axis=0);tan/=np.linalg.norm(tan,axis=1,keepdims=True)+1e-9
    up=np.array([0,0,1.]);a=np.cross(tan[0],up)
    if np.linalg.norm(a)<.1:a=np.cross(tan[0],[1.,0,0])
    P_=[];N_=[]
    for i in range(n):
        a=a-tan[i]*(a@tan[i]);a/=np.linalg.norm(a);b=np.cross(tan[i],a)
        for k in range(sides):
            t=2*np.pi*k/sides;d=a*np.cos(t)+b*np.sin(t);P_.append(pts[i]+d*rad[i]);N_.append(d)
    T=[]
    for i in range(n-1):
        for k in range(sides):
            q=i*sides+k;r=i*sides+(k+1)%sides;T+=[(q,r,q+sides),(r,r+sides,q+sides)]
    return np.array(P_),np.array(N_),np.array(T)
def ball(c,r,col,rough,s,det=1,scale=(1,1,1)):
    m=trimesh.creation.icosphere(subdivisions=det,radius=1);p=m.vertices*np.array(scale)*r
    add(p+c,m.vertices/np.linalg.norm(m.vertices,axis=1,keepdims=True),col,rough,np.repeat(np.atleast_2d(s),len(p),0),m.faces)
def one(b):
    s=np.zeros(len(B));s[B.index(b)]=1;return s
# ---------- kilt ----------
kt=tris('helper-skirt')[:,:,0];u,inv=np.unique(kt,return_inverse=True);KT=inv.reshape(-1,3);KX=V[u].copy();KA=SW[u].copy()
knee=(jt['shinL'][1]);waist=jt['sp1'][1]+.75;print('waist',waist,'knee',knee,'skirt top',KX[:,1].max(),'root',hy)
hem=knee+(.15 if FEM else 1.15 if KAI else .75)
KX,KA,KT=clip(KX,KA,KT,KX[:,1]-hem);KX,KA,KT=clip(KX,KA,KT,waist-.2-KX[:,1])
KX,KA,KT=subdiv(KX,KA,KT);KX,KA,KT=subdiv(KX,KA,KT)
cz=.15
def kiltshape(X):
    th=np.arctan2(X[:,0],X[:,2]-cz);v=np.clip((waist-X[:,1])/(waist-hem),0,1)
    r=(.05*np.sin(th*11+1.3*np.sin(th*2))+.035*np.sin(th*23+2))*v**.8+.02+.15*v**1.5
    d=np.c_[np.sin(th),0*th,np.cos(th)];return X+d*r[:,None],th,v
KX,th,v=kiltshape(KX)
# wrap-over: front-left flap sits proud
KN=vnorm(KX,KT)
if (KN*np.c_[np.sin(th),0*th,np.cos(th)]).sum()<0:KT=KT[:,::-1];KN=-KN
KUV=np.c_[th/(2*np.pi)+.5,v]
# fix seam: duplicate verts for triangles crossing u wrap
Tn=KT.copy();ex=[]
for i,t in enumerate(KT):
    uu=KUV[t,0]
    if uu.max()-uu.min()>.5:
        for k in range(3):
            if uu[k]<.5:ex.append(t[k]);Tn[i,k]=len(KX)+len(ex)-1
ex=np.array(ex,int);add_uv=KUV[ex]+[1,0]
KX=np.r_[KX,KX[ex]];KN=np.r_[KN,KN[ex]];KA=np.r_[KA,KA[ex]];KUV=np.r_[KUV,add_uv];KT=Tn;KUV[:,0]/=1.05
# ---------- straps ----------
torso=dom(['root','sp1','sp2','sp3','clavL','clavR','thighL','thighR'])>.55
notarm=dom(['armL','armR'])<.35
fy=lambda X:X[:,1]
band(torso&notarm,fy,waist-.42,waist+.02,.2,LEATHER,.55,smooth=14,thick=.07,colf=lambda Z,v,c:np.where((np.abs(v-.5)<.2)[:,None]&((np.sin(np.arctan2(Z[:,0],Z[:,2]-.1)*26)>.1)[:,None]),OCHRE,c))
sh=np.array([1.05,jt['clavL'][1]+.55,.1]);hp=np.array([-1.15,waist+.2,.1]);ax=hp-sh;ax/=np.linalg.norm(ax);nrm=np.cross(ax,[0,0,1.]);nrm/=np.linalg.norm(nrm)
sp=lambda X:(X-sh)@nrm
ab=(dom(['armL','armR','foreL','foreR','handL','handR'])<.4)&(V[:,1]>waist-.35)&(dom(['head'])<.2)
band(ab,sp,-.2,.2,.05,DARKL,.6,smooth=10,thick=.05,colf=lambda Z,v,c:np.where((np.abs(np.abs(v-.5)-.36)<.05)[:,None],CORD,c))
for s in'LR':
    a,b=jt['fore'+s],jt['hand'+s];d=b-a;L=np.linalg.norm(d);d/=L
    f=lambda X,a=a,d=d,L=L:(X-a)@d/L
    reg=dom(['fore'+s,'hand'+s,'arm'+s])>.7
    band(reg,lambda X:f(X)*L,.42*L,.9*L,.03,LEATHER,.6,smooth=5,thick=.05,colf=lambda Z,v,c:np.where((np.abs((v*7)%1-.5)<.1)[:,None],DARKL,c))
    band(reg,lambda X:f(X)*L,.60*L,.68*L,.085,CORD,.8,smooth=5,thick=.045)
    a2,b2=jt['arm'+s],jt['fore'+s];d2=b2-a2;L2=np.linalg.norm(d2);d2/=L2
    f2=lambda X:(X-a2)@d2
    if s=='R':
        reg=dom(['armR','clavR','foreR'])>.8
        band(reg,f2,.47*L2,.56*L2,.03,BONE*.8,.7,smooth=4,thick=.05)
        band(reg,f2,.585*L2,.615*L2,.03,RED,.8,smooth=4,thick=.05)
    a3,b3=jt['shin'+s],jt['foot'+s];d3=b3-a3;L3=np.linalg.norm(d3);d3/=L3;f3=lambda X:(X-a3)@d3
    reg=dom(['shin'+s,'foot'+s])>.7
    band(reg&(V[:,1]>feet+.35),f3,.52*L3,.93*L3,.035,CORD*.75,.85,smooth=5,thick=.05,colf=lambda Z,v,c:np.where((np.abs((v*6+.12*np.sin(np.arctan2(Z[:,0]-a3[0],Z[:,2]-a3[2])*2))%1-.5)<.13)[:,None],DARKL,c))
    band(reg&(V[:,1]>feet+.35),f3,.50*L3,.545*L3,.08,RED,.8,smooth=5,thick=.05)
if FEM: # woven chest wrap, snug and high, with a patterned edge
    bv=[i for k in W if k.startswith('breast') for i,x in W[k] if x>.35];y0,y1=V[bv][:,1].min(),V[bv][:,1].max();print('wrap',y0,y1)
    band((dom(['armL','armR','foreL','foreR','handL','handR'])<.3)&(dom(['head','neck'])<.2)&(V[:,1]>y0-1.2)&(V[:,1]<y1+1.),fy,y0-.45,y1+.12,.07,hexc('b9854a'),.8,smooth=26,thick=.06,colf=lambda Z,v,c:np.where((np.abs(v-.5)>.42)[:,None],DARKL,np.where(((v>.74)&(np.abs(((np.arctan2(Z[:,0],Z[:,2]-.1)*7)%1)-.5)*1.5+np.abs(v-.83)*9<.62))[:,None],BONE,np.where(((v>.70)|((v>.1)&(v<.17)))[:,None],TEAL,c*(.9+.2*np.sin(v*60))[:,None]))))
# headband (tilted ring around the skull)
eyeC=V[list({x[0]-1 for f in F['helper-l-eye'] for x in f})].mean(0);eyeR=eyeC*[-1,1,1];print('eye',eyeC)
hd=dom(['head'])>.9
hb=lambda X:X[:,1]-(eyeC[1]+.62)+(X[:,2]-.9)*.12
band(hd,hb,-.085,.085,.045,TEAL if FEM or KAI else RED,.8,smooth=12,thick=.05,colf=lambda Z,v,c:np.where((np.abs(((np.arctan2(Z[:,0],Z[:,2]-.45)*9)%1)-.5)*1.4+np.abs(v-.5)<.42)[:,None],BONE,np.where((np.abs(v-.5)>.36)[:,None],DARKL,c)))
# ---------- body collision mesh ----------
bm=trimesh.Trimesh(V,bT,process=False);ray=trimesh.ray.ray_pyembree.RayMeshIntersector(bm)
def cast(o,d):
    loc,ir,_=ray.intersects_location(np.atleast_2d(o),np.atleast_2d(d),multiple_hits=False)
    return loc[0] if len(loc) else None
# necklace
nc=(jt['neck']+[0,0,.1]);cnt=34
for ring,(dy,tilt,rad) in enumerate(((.02,.42,.075),(-.42,.62,.06))[:1 if FEM else 2]):
    for i in range(cnt+ring*8):
        t=2*np.pi*i/(cnt+ring*8);d=np.array([np.sin(t),0,np.cos(t)])
        o=nc+[0,dy+.18-tilt*(.5+.5*np.cos(t))*1.5,0]
        h=cast(o+d*4,-d)
        if h is None:continue
        # walk outwards for shoulders: keep near neck
        if ring==1 and np.cos(t)<.42:continue
        if abs(h[0])>1.0+ring*.25:
            h[0]=np.sign(h[0])*(1.0+ring*.25);q=cast(h*[1,0,1]+[0,20,0],np.array([0,-1.,0]))
            if q is not None:h=q
        n=bm.face_normals[bm.nearest.on_surface([h])[2][0]];c=h+n*rad*.8
        s=nearW(c[None]);col=[BONE,TEAL,BONE,OCHRE][i%4] if ring==0 else [DARKL,CORD][i%2]
        ball(c,rad*(1 if ring else rng.uniform(.9,1.15)),col,.42,s)
        front=np.cos(t)
        if ring==1 and front>.8 and i%2==0:
            L=.36*front**3+.06;q=np.array([[0,0,0],[0,-.35*L,.02],[0,-.7*L,.03],[0,-L,0]])+c;p_,n_,t_=tube(q,np.array([.055,.06,.04,.004]),6);add(p_,n_,BONE*1.05,.35,np.repeat(s,len(p_),0),t_)
# spear across the back (kept as its own mesh so it can leave his back)
sp0=len(G['p']);sg0=gn
top=np.array([1.75,jt['head'][1]+1.9,-1.28]);bot=np.array([-2.0,waist-3.6,-1.72]);ax=top-bot;Ls=np.linalg.norm(ax);ax/=Ls
s1=one('sp3')
ts=np.linspace(0,1,26);wob=np.c_[np.sin(ts*9)*.02,0*ts,np.cos(ts*7)*.02]
p_,n_,t_=tube(bot+ax*ts[:,None]*Ls+wob,.075-.018*ts,8);c=hexc('7a5230')*(.8+.35*rng.random((26,1))).repeat(8,0).reshape(-1,1);add(p_,n_,c,.6,np.repeat(s1[None],len(p_),0),t_)
for a0,a1,cc in((.9,.985,CORD),(.44,.52,LEATHER),(.60,.63,RED)):
    k=int((a1-a0)*Ls/.035);tt=np.linspace(a0,a1,k*2+1);p_,n_,t_=tube(bot+ax*tt[:,None]*Ls,.085+.022*(np.arange(k*2+1)%2),8);add(p_,n_,cc,.8,np.repeat(s1[None],len(p_),0),t_)
# knapped stone blade
sd=np.cross(ax,[0,0,1.]);sd/=np.linalg.norm(sd);fd=np.cross(sd,ax);prof=[(0,.05),(.12,.17),(.35,.2),(.7,.13),(1,.0)]
bp=[];bt_=[];bc=[]
for sg in(1,-1):
    for i in range(4):
        (a,wa),(b,wb)=prof[i],prof[i+1]
        A=[top+ax*a*1.15-sd*wa,top+ax*a*1.15+fd*sg*.05*(1-a),top+ax*a*1.15+sd*wa];C=[top+ax*b*1.15-sd*wb,top+ax*b*1.15+fd*sg*.05*(1-b),top+ax*b*1.15+sd*wb]
        for q in((A[0],A[1],C[1]),(A[0],C[1],C[0]),(A[1],A[2],C[2]),(A[1],C[2],C[1])):
            q=np.array(q);n=np.cross(q[1]-q[0],q[2]-q[0])
            if n@(fd*sg)<0:q=q[::-1];n=-n
            if np.linalg.norm(n)<1e-6:continue
            add(q,np.repeat((n/np.linalg.norm(n))[None],3,0),hexc('4b5560')*rng.uniform(.7,1.5),.28,np.repeat(s1[None],3,0),[[0,1,2]])
def feather(root,d,L,w,col,sk_):
    d=d/np.linalg.norm(d);side=np.cross(d,[.2,.1,1]);side/=np.linalg.norm(side);nn=np.cross(side,d);k=9;p=[];c=[]
    for i in range(k):
        t=i/(k-1);wd=w*np.sin(np.pi*min(1,(t*.93+.05)))**.6;m=root+d*L*t+nn*.18*L*t*t
        for q in(-1,0,1):p.append(m+side*wd*q-nn*abs(q)*.03+d*abs(q)*L*.05);c.append(col[0]*.6+BONE*.2 if q==0 else(col[1] if t>.72 else col[0]))
    T=[]
    for i in range(k-1):
        for q in(0,1):a=i*3+q;T+=[(a,a+1,a+3),(a+1,a+4,a+3)]
    p=np.array(p);T=np.array(T);T=np.r_[T,T[:,::-1]+len(p)];n=vnorm(p,T[:len(T)//2]);add(np.r_[p,p],np.r_[n,-n],np.r_[c,c],.7,np.repeat(sk_[None],2*len(p),0),T)
for i,(cc,dd) in enumerate((((BONE,DARKL),(-.3,-1,-.25)),((RED,DARKL),(.05,-1,-.4)),((TEAL,BONE*.6),(-.55,-.9,-.1)))):feather(bot+ax*Ls*(.9-.01*i)+[0,0,-.08],np.array(dd,float),.95-.12*i,.1,cc,s1)
spear={k:np.concatenate(v[sp0:]) for k,v in G.items()};spear['t']=spear['t']-sg0
for k in G:del G[k][sp0:]
gn=sg0
# local frame: +Y towards the blade, origin at the grip
def basis(y,hint):
    y=y/np.linalg.norm(y);x=np.cross(y,hint);x/=np.linalg.norm(x);return np.stack([x,y,np.cross(x,y)],1)
Rb=basis(ax,np.array([0,0,1.]));grip0=bot+ax*Ls*.47;spear['p']=(spear['p']-grip0)@Rb;spear['n']=spear['n']@Rb
wrR=jt['handR'];kn=(H('finger2-1.R')+H('finger5-1.R'))/2;fR=kn-wrR;fL_=np.linalg.norm(fR);fR/=fL_;pR=np.cross(H('finger2-1.R')-wrR,H('finger5-1.R')-wrR);pR/=np.linalg.norm(pR);pR*=np.sign(pR@np.array([1.,-.6,0]))
aR=np.cross(fR,pR);aR*=np.sign(aR[2]);Rh=basis(aR,fR);grip=wrR+fR*fL_*1.05+pR*.33
print('grip axis',aR,'finger',fR,'palm',pR)
mount=dict(back=(((grip0-jt['sp3'])/10).tolist(),Ro.from_matrix(Rb).as_quat().tolist()),hand=(((grip-wrR)/10).tolist(),Ro.from_matrix(Rh).as_quat().tolist()))
# headband feathers behind right ear
for i,(cc,dd) in enumerate((((BONE,DARKL),(-.35,1,-.9)),((TEAL,DARKL),(-.6,.75,-1.0)))[1:] if FEM else (((BONE,DARKL),(-.35,1,-.9)),((TEAL,DARKL),(-.6,.75,-1.0)))):
    h=cast([-4,eyeC[1]+.66,.35-.12*i],np.array([1.,0,0]));feather(h+[-.09,0,0],np.array(dd,float),1.25-.25*i,.12,cc,one('head'))
# hip pouch
pc=np.array([-1.62,waist-.72,.35]);h=cast([-6,waist-.5,.35],np.array([1.,0,0]));pc[0]=h[0]-.32
ps=np.zeros(len(B));ps[B.index('root')]=.8;ps[B.index('thighR')]=.2
ball(pc,1,LEATHER*1.1,.6,ps,3,(.24,.4,.36));ball(pc+[-.06,.16,0],1,DARKL,.6,ps,3,(.23,.27,.39));ball(pc+[-.27,.0,0],.07,BONE,.4,ps)
# front apron panel hanging from belt
nu,nv=9,16;p=[]
for j in range(nv):
    for i in range(nu):
        x=(i/(nu-1)-.5)*1.05;y=waist-.3-j/(nv-1)*2.75
        i0=np.argmin(((KX[:,:2]-[x,y])**2).sum(1)+100*(KX[:,2]<.3));p.append([x,y-(.22*(1-abs(x)*1.9) if j==nv-1 else 0),KX[i0,2]])
p=np.array(p);Z=p[:,2].reshape(nv,nu);Z=cv2.GaussianBlur(np.maximum(Z,cv2.dilate(Z,np.ones((3,3)))),(5,5),1.2)+.09;p[:,2]=Z.ravel()
T=[]
for j in range(nv-1):
    for i in range(nu-1):a=j*nu+i;T+=[(a,a+nu,a+1),(a+1,a+nu,a+nu+1)]
T=np.array(T);T=T if vnorm(p,T)[:,2].mean()>0 else T[:,::-1]
kd=cKDTree(KX);dq,iq=kd.query(p,k=10);aS=KA[iq].mean(1);l,r=B.index('thighL'),B.index('thighR');m=(aS[:,l]+aS[:,r])/2;aS[:,l]=m;aS[:,r]=m
APX,APA=p,aS;xx=p[:,0];yy=(waist-p[:,1])/3
APS=[];pp,AA,TT=subdiv(p,aS,T);pp,AA,TT=subdiv(pp,AA,TT);nn=vnorm(pp,TT);x=pp[:,0];y=waist-.3-pp[:,1]
c=np.broadcast_to(hexc('8a5a34'),(len(pp),3)).copy()
def pat(x,y):
    z=np.abs(((y*1.6)%1)-.5);c=np.zeros((len(x),3))+hexc('7a4c2b')
    dia=np.abs(x)*1.9+np.abs(((y)/.62)%1-.5)*1.5
    c[(dia<.62)]=BONE*.85;c[dia<.42]=RED;c[dia<.2]=OCHRE;c[np.abs(x)>.43]=DARKL;return c
add(pp,nn,pat(x,y),.75,AA,TT);add(pp-nn*.03,-nn,hexc('4a2f1d'),.8,AA,TT[:,::-1])
gear={k:np.concatenate(v) for k,v in G.items()}
# ---------- hair ----------
hs=np.where(hd&np.isin(np.arange(len(V)),used))[0]
sc=trimesh.Trimesh(V,bT,process=False)
def scalp(X):# >0 inside the hairline
    x=np.abs(X[:,0]);e=eyeC
    front=X[:,1]-(e[1]+.60+.0*x-.55*np.clip((e[2]-.25-X[:,2]),0,9)*1.0)
    side=X[:,1]-(e[1]+.15-(e[2]-.75-X[:,2])*.9)
    return np.where(X[:,2]>e[2]-.6,front,np.where(X[:,2]>e[2]-.95,np.minimum(front+.5,side),X[:,1]-(e[1]-.52)))
ear=lambda X:(np.abs(X[:,0])>.74)&(X[:,1]<eyeC[1]+.22)&(X[:,2]>.0)&(X[:,2]<.75)
hv=V[hs];ft=bT[np.isin(bT,hs).all(1)];cent=V[ft].mean(1);ok=(scalp(cent)>0)&~ear(cent)&(np.linalg.norm(cent-[0,eyeC[1],.3],axis=1)>.7)
ft=ft[ok];ar=np.linalg.norm(np.cross(V[ft[:,1]]-V[ft[:,0]],V[ft[:,2]]-V[ft[:,0]]),axis=1)
seeds=[];
for _ in range(9000):
    f=rng.choice(len(ft),p=ar/ar.sum());a,b=rng.random(2)
    if a+b>1:a,b=1-a,1-b
    q=V[ft[f]];x=q[0]+(q[1]-q[0])*a+(q[2]-q[0])*b
    if all(((x-y[0])**2).sum()>.098**2 for y in seeds):seeds.append((x,bm.face_normals[np.where((bT==ft[f]).all(1))[0][0]]))
    if len(seeds)>=330:break
print('locks',len(seeds))
near=trimesh.proximity.ProximityQuery(bm)
S=np.array([s[0] for s in seeds]);Nn=np.array([s[1] for s in seeds]);SEG=14 if FEM else 8 if KAI else 11
pos=S-Nn*.09;d=Nn*.5+np.array([0,.25,-.8]);d/=np.linalg.norm(d,axis=1,keepdims=True)
Ln=((2.7 if FEM else .62 if KAI else 1.55)+.55*rng.random(len(S))+.35*(S[:,1]-eyeC[1]))/SEG
paths=[pos.copy()];side=np.sign(S[:,0]+1e-6)[:,None]
ph=rng.random((len(S),2))*6.28
for i in range(SEG):
    fall=np.clip((.35-pos[:,2])/.8,0,1)[:,None]
    aim=np.array([0,-.12,-1.])*(1-fall)+np.array([0,-1.,-.12])*fall+side*np.array([.12,0,0])
    aim=aim+np.c_[np.sin(ph[:,0]+i*1.05),0*fall,np.cos(ph[:,1]+i*.9)]*.22
    d=d*.55+aim/np.linalg.norm(aim,axis=1,keepdims=True)*.45;d/=np.linalg.norm(d,axis=1,keepdims=True)
    pos=pos+d*Ln[:,None]
    c,dist,tid=near.on_surface(pos);n=bm.face_normals[tid];sg=((pos-c)*n).sum(1);need=.07+.05*rng.random(len(S))+.01*i
    push=np.maximum(0,need-sg)[:,None];pos=pos+n*push;paths.append(pos.copy())
paths=np.array(paths)
for _ in range(2):paths[2:-1]=paths[2:-1]*.5+(paths[1:-2]+paths[3:])*.25
HP=[];HN=[];HC=[];HS=[];HT=[];HU=[];n0=0
hw=one('head');nw=one('neck');s3=one('sp3')
for k in range(len(S)):
    q=paths[:,k];t=np.linspace(0,1,len(q));r=.085*(1-.75*t**2.2)*(0.75+.5*rng.random());r[-1]=.006;r[0]*=.35;r[1]*=.85
    p,n,T=tube(q,r,5);b=rng.uniform(.75,1.3);tt=t.repeat(5)
    c=hexc('1c100b' if FEM else '6b645c' if KAI else '20120c')*b*(1-tt[:,None])+hexc('5e331c' if FEM else 'b9b0a3' if KAI else '43271a')*b*tt[:,None]
    below=np.clip((eyeC[1]-.55-p[:,1])/1.3,0,1)[:,None]
    HP.append(p);HN.append(n);HC.append(np.c_[c,np.full(len(p),.5)]);HS.append(hw*(1-below)+(nw*.55+s3*.45)*below);HT.append(T+n0);HU.append(np.c_[np.tile(np.arange(5)/5,len(q)),tt+rng.random()*10]);n0+=len(p)
hair=dict(p=np.concatenate(HP),n=np.concatenate(HN),c=np.concatenate(HC),s=np.concatenate(HS),t=np.concatenate(HT),u=np.concatenate(HU))
# ---------- body export verts ----------
vi,ti,BT=build(bt)
body=dict(p=V[vi].copy(),n=N[vi],s=SW[vi],t=BT,u=VT[ti])
hid=(body['p'][:,1]<waist-.35)&(body['p'][:,1]>hem+.35)&(dom(['handL','handR','foreL','foreR'])[vi]<.1)
body['p'][hid]-=body['n'][hid]*.07
# eyes
et=np.r_[tris('helper-l-eye'),tris('helper-r-eye')]
ei,_,ET=build(np.stack([et[:,:,0],et[:,:,0]],2));EP=V[ei];EN=vnorm(EP,ET);cen=np.where(EP[:,:1]>0,eyeC,eyeR)
if((EP-cen)*EN).sum()<0:ET=ET[:,::-1];EN=-EN
eye=dict(p=EP,n=EN,s=np.repeat(one('head')[None],len(EP),0),t=ET,l=(EP-cen)/np.linalg.norm(EP-cen,axis=1).max())
print('eye r',np.linalg.norm(EP-cen,axis=1).max())
# ---------- AO ----------
allm=trimesh.util.concatenate([trimesh.Trimesh(a,b,process=False) for a,b in((body['p'],BT),(gear['p'],gear['t']),(hair['p'],hair['t']),(KX,KT))])
from trimesh.ray.ray_pyembree import RayMeshIntersector
rt=RayMeshIntersector(allm)
def ao(p,n,rays=72,far=3.2):
    d=rng.normal(size=(len(p),rays,3));d/=np.linalg.norm(d,axis=2,keepdims=True);d+=n[:,None]*1.02;d/=np.linalg.norm(d,axis=2,keepdims=True)
    o=p[:,None]+n[:,None]*.035+d*.01
    loc,ir,_=rt.intersects_location(o.reshape(-1,3),d.reshape(-1,3),multiple_hits=False)
    h=np.zeros(len(p)*rays);dist=np.linalg.norm(loc-o.reshape(-1,3)[ir],axis=1);h[ir]=np.clip(1-dist/far,0,1)**.7
    return 1-h.reshape(len(p),rays).mean(1)
aoB=ao(body['p'],body['n'],128);aoG=ao(gear['p'],gear['n']);aoH=ao(hair['p'],hair['n']);aoK=ao(KX,KN);aoE=ao(EP,EN)
aoB=np.clip(aoB,0,1)
# ---------- skin texture ----------
TS=1536
def raster(uv,T,attrs):
    acc=np.zeros((TS,TS,attrs.shape[1]),np.float32);mask=np.zeros((TS,TS),np.uint8)
    px=np.c_[uv[:,0]*TS-.5,(1-uv[:,1])*TS-.5]
    for t in T:
        a,b,c=px[t];x0,y0=np.floor(np.minimum(np.minimum(a,b),c)).astype(int)-1;x1,y1=np.ceil(np.maximum(np.maximum(a,b),c)).astype(int)+1
        x0=max(x0,0);y0=max(y0,0);x1=min(x1,TS-1);y1=min(y1,TS-1)
        gx,gy=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1));D=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(D)<1e-9:continue
        l0=((b[1]-c[1])*(gx-c[0])+(c[0]-b[0])*(gy-c[1]))/D;l1=((c[1]-a[1])*(gx-c[0])+(a[0]-c[0])*(gy-c[1]))/D;l2=1-l0-l1
        m=(l0>-.02)&(l1>-.02)&(l2>-.02)
        if m.any():acc[gy[m],gx[m]]=l0[m,None]*attrs[t[0]]+l1[m,None]*attrs[t[1]]+l2[m,None]*attrs[t[2]];mask[gy[m],gx[m]]=1
    return acc,mask
# cavity
E=np.unique(np.sort(np.r_[bT[:,:2],bT[:,1:],bT[:,[0,2]]],1),axis=0);cv=np.zeros(len(V));cc=np.zeros(len(V))
for a,b in((0,1),(1,0)):
    dd=V[E[:,b]]-V[E[:,a]];np.add.at(cv,E[:,a],(dd*N[E[:,a]]).sum(1)/np.linalg.norm(dd,axis=1));np.add.at(cc,E[:,a],1)
cv/=np.maximum(cc,1)
grp=np.c_[dom(['handL','handR']),dom(['footL','footR','toeL','toeR']),dom(['armL']),dom(['armR']),dom(['head']),dom(['sp3','sp2','clavL','clavR'])]
at=np.c_[body['p'],body['n'],aoB,cv[vi],grp[vi]].astype(np.float32)
M,mask=raster(body['u'],BT,at);iy,ix=np.where(mask);q=M[iy,ix];X=q[:,:3];Nq=q[:,3:6];A_=np.clip(q[:,6],.02,1);C_=q[:,7];gH,gF,gAL,gAR,gHd,gT=q[:,8:].T
def noise3(X,f,seed):
    r=np.random.default_rng(seed).random((32,32,32)).astype(np.float32);from scipy.ndimage import map_coordinates
    return map_coordinates(r,((X*f)%32).T,order=1,mode='grid-wrap')
fb=lambda f,s:noise3(X,f,s)*.5+noise3(X,f*2.1,s+1)*.3+noise3(X,f*4.3,s+2)*.2
sm=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
mix=lambda c,d,t:c*(1-t[:,None])+d*t[:,None]
col=np.repeat(hexc('b27a54' if FEM else '96603f' if KAI else 'a86f4b')[None],len(X),0)
col=mix(col,hexc('8d5534'),sm(.35,.7,fb(1.2,1))*.55);col=mix(col,hexc('bd7f58'),sm(.5,.8,fb(2.7,9))*.4)
col*=(1+(noise3(X,22,5)-.5)*.13)[:,None]
ax_=np.abs(X[:,0]);ex=ax_-eyeC[0];ey=X[:,1]-eyeC[1];ez=X[:,2]-eyeC[2]
face=gHd*sm(.2,.6,Nq[:,2])
g=lambda dx,dy,dz,sx,sy=None:np.exp(-((dx/sx)**2+(dy/(sy or sx))**2+(dz/sx)**2))
red_=.55*g(ex-.13,ey+.38,ez,.26)+.7*g(ax_,ey+.42,ez-.35,.17)+.5*(gHd*sm(.72,.85,ax_)*(ey<.25))
for j in('foreL','foreR','shinL','shinR'):red_+=.35*np.exp(-((X-jt[j])**2).sum(1)/.35)
red_+=gH*sm(.5,.8,noise3(X,3,3))*.3
col=mix(col,hexc('a34e36'),np.clip(red_,0,1)*.55)
palm=np.maximum(gH*sm(.1,.7,-Nq[:,1]*.3-np.sign(X[:,0])*Nq[:,0]*.9),gF*sm(.4,.9,-Nq[:,1]));col=mix(col,hexc('c99070'),palm*.7)
# areola, navel shading comes from AO
# lips: find mouth line on the profile
mb=[i for i in used if abs(V[i,0])<.03 and eyeC[1]-1.0<V[i,1]<eyeC[1]-.35 and V[i,2]>1.0]
np.save('/tmp/prof.npy',V[mb]);MY=float(V[sorted({x[0]-1 for f in F['helper-upper-teeth'] for x in f})][:,1].min())
mouth=np.array([0,MY+.045,0]);dy=X[:,1]-mouth[1];w=.27
up=.075*np.sqrt(np.clip(1-(ax_/w)**2,0,1))*(1-.18*np.exp(-(ax_/.045)**2));lo=-.1*np.sqrt(np.clip(1-(ax_/w)**2,0,1))
lip=gHd*(X[:,2]>1.05)*sm(-.02,.02,np.minimum(up-dy,dy-lo))*(ax_<w+.02);col=mix(col,hexc('94402f' if FEM else '8d4738'),lip*.8)
# stubble / short beard
jaw=gHd*sm(.12,-.12,dy-.16-.9*np.clip(ax_-.42,0,1))*sm(-.62,-.38,ey*0+dy)*(X[:,2]>.55)*(1-lip)
mous=gHd*np.exp(-((dy-.14)/.05)**2)*sm(.36,.2,ax_)*(X[:,2]>1.1)
st=(0. if FEM else 1.)*np.clip(np.maximum(jaw*sm(.12,.2,np.hypot(ax_*1.0,dy-.02)),mous),0,1);col=mix(col,hexc('8d857b' if KAI else '3a2116'),st*((.75 if KAI else .42)+.35*noise3(X,30,31)))
# brows
t=(ax_-.12)/.46;by=eyeC[1]+.2+.075*np.sin(np.clip(t,0,1)*2.2)-.02*t;th_=(.05 if FEM else .068)*np.clip(1-t*.62,.15,1)
stro=noise3(np.c_[ax_*26-X[:,1]*18,X[:,1]*7,X[:,2]*0],1,40)
brow=gHd*(X[:,2]>.7)*sm(1.25,.55,np.abs(X[:,1]-by)/th_)*sm(-.06,.05,t)*sm(1.06,.85,t);col=mix(col,hexc('1b0f0a'),np.clip(brow*(.65+.7*stro),0,1))
# lash line + eye socket
lv=np.array(sorted({x[0]-1 for g_ in F if 'eyelashes' in g_ for f in F[g_] for x in f}));dl=cKDTree(V[lv]).query(X)[0]
dE=np.minimum(np.linalg.norm(X-eyeC,axis=1),np.linalg.norm(X-eyeR,axis=1));eR=np.linalg.norm(EP-cen,axis=1).max()
col=mix(col,hexc('1a0d08'),gHd*sm(.05,.012,dl)*sm(eR+.12,eR+.03,dE)*.9);col=mix(col,hexc('7c4630'),gHd*np.exp(-((dE-eR)/.09)**2)*.35)
# scalp under hair
XS=X;sc_=sm(-.12,.16,scalp(XS)+(noise3(X,9,71)-.5)*.16)*gHd*(~ear(XS))*(np.linalg.norm(X-[0,eyeC[1],.3],axis=1)>.7);col=mix(col,hexc('21140d'),sc_*.92)
# --- body paint -----------------------------------------------------------
chalk=hexc('eadfc8');wear=sm(.22,.42,fb(3.2,60)+.12)*sm(.1,.3,noise3(X,14,61)+.12)
paint=np.zeros(len(X));och=np.zeros(len(X))
aL=jt['armL'];dA=jt['foreL']-aL;LA=np.linalg.norm(dA);dA/=LA;r=X-aL;tA=(r@dA)/LA
e1=np.cross(dA,[0,0,1.]);e1/=np.linalg.norm(e1);e2=np.cross(dA,e1);ang=np.arctan2(r@e2,r@e1)/(2*np.pi)
tri=np.abs(((ang*7)%1)-.5)*2
ln=lambda a,b:sm(a-.008,a+.004,tA)*sm(b+.008,b-.004,tA)
arm=np.maximum.reduce([ln(.36,.385),ln(.60,.625),ln(.65,.665),sm(.03,-.03,np.abs((tA-.4)/.18-tri*.9)-.12)*(tA>.385)*(tA<.60)])
paint=np.maximum(paint,arm*sm(.5,.8,gAL+0*tA)*(0 if FEM or KAI else 1));
# pectoral sun: arcs around left shoulder
pc_=jt['armL']+[-.62,-.35,1.0];rr=np.hypot(X[:,0]-pc_[0],X[:,1]-pc_[1]);an=np.arctan2(X[:,1]-pc_[1],X[:,0]-pc_[0]);fr=gT*sm(.05,.3,Nq[:,2])
sun=np.maximum.reduce([sm(.03,.01,np.abs(rr-.2)),sm(.03,.01,np.abs(rr-.31)),sm(.012,-.012,np.abs(((an/(2*np.pi)*14)%1)-.5)*rr*.45-.035*(1-(rr-.36)/.24))*(rr>.37)*(rr<.6),(rr<.1)*1.])
paint=np.maximum(paint,sun*fr*(X[:,0]>0)*(0 if FEM or KAI else .9))
# face: two bars on each cheek, stripe on nose bridge/chin
fc=gHd*(X[:,2]>.75)
u_=ex*.95+ey*.0;yl=ey+.27+ex*.28
bar=np.maximum(sm(.032,.018,np.abs(yl)),sm(.03,.016,np.abs(yl+.115)))*sm(-.14,-.08,ex)*sm(.36,.26,ex)
if FEM: # a row of dots under each eye, a line on the chin, bands on the right arm
    dots=np.max([sm(.034,.02,np.hypot(ex-dx,(ey+.25+.35*(dx-.02)**2))) for dx in(-.10,.0,.10,.20,.29)],0);paint=np.maximum(paint,dots*fc);och=np.maximum(och,sm(.035,.02,ax_)*sm(-.16,-.2,dy)*sm(-.5,-.44,dy)*fc)
    rR=X-jt['armR'];dR=jt['foreR']-jt['armR'];LR=np.linalg.norm(dR);tR=(rR@dR)/LR**2;paint=np.maximum(paint,np.maximum(sm(.02,.01,np.abs(tR-.38)),sm(.012,.004,np.abs(tR-.43)))*sm(.5,.8,gAR))
else:paint=np.maximum(paint,bar*fc);och=np.maximum(och,sm(.04,.025,ax_)*sm(.28,.36,ey)*sm(.62,.55,ey)*fc)
col=mix(col,chalk*.92,np.clip(paint*wear,0,1)*.88);col=mix(col,hexc('c4551f'),np.clip(och*wear,0,1)*.85)
# dirt on feet/shins
col=mix(col,hexc('6a4a32'),sm(feet+1.8,feet+.1,X[:,1])*sm(.35,.7,fb(2.4,80))*.5)
cav=np.clip(1-C_*1.1,.72,1.12);col*=cav[:,None]
aoC=np.stack([A_**.75,A_**1.0,A_**1.08],1);col*=.25+.75*aoC   # warm bleed in occluded areas
img=np.zeros((TS,TS,3),np.float32);img[iy,ix]=col
k=np.ones((3,3),np.uint8);mk=mask.copy()
for _ in range(10):
    bl=cv2.blur(img*mk[...,None].astype(np.float32),(3,3));wt=cv2.blur(mk.astype(np.float32),(3,3));n_=(mk==0)&(wt>0);img[n_]=bl[n_]/wt[n_][:,None];mk[n_]=1
img8=(np.clip(img,0,1)**(1/2.2)*255).astype(np.uint8);SK='tools/skin_f.jpg' if FEM else 'tools/skin_k.jpg' if KAI else 'tools/skin.jpg'
cv2.imwrite(SK,img8[:,:,::-1],[cv2.IMWRITE_JPEG_QUALITY,86])
# ---------- anim ----------
def bvh(path):
    L=open(path,errors='ignore').read().replace('\r','').split('MOTION');tok=L[0].split();nm=[];pr=[];of=[];ch=[];st_=[];i=0;end=False
    while i<len(tok):
        a=tok[i]
        if a in('ROOT','JOINT'):nm.append(tok[i+1]);pr.append(st_[-1] if st_ else -1);i+=2;end=False;continue
        if a=='End':end=True;i+=2;continue
        if a=='{':st_.append(-9 if end else len(nm)-1);i+=1;continue
        if a=='}':st_.pop();end=False;i+=1;continue
        if a=='OFFSET':
            if not end:of.append([float(x) for x in tok[i+1:i+4]])
            i+=4;continue
        if a=='CHANNELS':n=int(tok[i+1]);ch.append(tok[i+2:i+2+n]);i+=2+n;continue
        i+=1
    d=np.array([[float(x) for x in l.split()] for l in L[1].strip().split('\n')[2:] if l.strip()])
    GR={};c=0;pos=None
    for j,n in enumerate(nm):
        cs=ch[j];seg=d[:,c:c+len(cs)];c+=len(cs);r=[(x[0],k) for k,x in enumerate(cs) if 'rot' in x]
        if len(cs)==6:pos=seg[:,:3]
        R_=Ro.from_euler(''.join(x for x,_ in r).upper(),seg[:,[k for _,k in r]],degrees=True)
        GR[n]=R_ if pr[j]<0 else GR[nm[pr[j]]]*R_
    return GR,pos,dict(zip(nm,of))
bmap={'root':'Hips','sp1':'LowerBack','sp2':'Spine','sp3':'Spine1','neck':'Neck1','head':'Head'}
for s,S_ in(('L','Left'),('R','Right')):bmap.update({'clav'+s:S_+'Shoulder','arm'+s:S_+'Arm','fore'+s:S_+'ForeArm','hand'+s:S_+'Hand','thigh'+s:S_+'UpLeg','shin'+s:S_+'Leg','foot'+s:S_+'Foot','toe'+s:S_+'ToeBase'})
def arc(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);c=np.cross(a,b);s=np.linalg.norm(c);return Ro.from_rotvec(c/s*np.arctan2(s,a@b)) if s>1e-6 else Ro.identity()
def retarget(path,travel=True,face=None):
    g,pos,of=bvh(path);st=2
    g={k:v[st:] for k,v in g.items()};pos=pos[st:]
    Al={b:Ro.identity() for b in B}
    for s,S_ in(('L','Left'),('R','Right')):
        for a,b,o in(('arm','fore','ForeArm'),('fore','hand','Hand'),('thigh','shin','Leg'),('shin','foot','Foot')):Al[a+s]=arc(jt[b+s]-jt[a+s],np.array(of[S_+o]))
        Al['hand'+s]=Al['fore'+s];Al['foot'+s]=arc(jt['toe'+s]-jt['foot'+s],np.array(of[S_+'ToeBase']));Al['toe'+s]=Al['foot'+s]
        Al['clav'+s]=Ro.identity()
    if travel:d=pos[-1]-pos[0];yaw=np.arctan2(d[0],d[2])
    else:f=g['Hips'].apply([0,0,1.]).mean(0);yaw=np.arctan2(f[0],f[2])
    Y=Ro.from_euler('y',-yaw);out={b:Y*g[bmap[b]]*Al[b] for b in B};sc=(jt['thighL'][1]-jt['footL'][1])/(np.linalg.norm(of['LeftLeg'])+np.linalg.norm(of['LeftFoot']))
    return out,Y.apply(pos)*sc
def fk(out,rp,i):
    loc={'root':rp};
    for b in B[1:]:loc[b]=loc[par[b]]+out[par[b]][i].apply(jt[b]-jt[par[b]])
    return loc
def makeclip(name,path,lo,hi,nf,travel=True,rng_=None,feetplant=True):
    out,rp=retarget(path,travel);n=len(rp);loc={b:np.r_[[rp][0]] for b in['root']}
    J_={'root':rp}
    for b in B[1:]:J_[b]=J_[par[b]]+out[par[b]].apply(jt[b]-jt[par[b]])
    feat=np.concatenate([J_[b]-rp for b in('footL','footR','shinL','shinR','handL','handR','toeL','toeR','head')],1);vel=np.gradient(feat,axis=0)*8;fe=np.c_[feat,vel]
    best=None;harm=np.maximum(J_['handL'][:,1],J_['handR'][:,1])-rp[:,1];lat=np.abs(J_['handL'][:,0]-J_['handR'][:,0])
    for s in range(4,n-lo-4,2):
        for e in range(s+lo,min(n-4,s+hi),1):
            c=((fe[s]-fe[e])**2).sum()
            if not travel:c+=max(0,harm[s:e:12].max()+.7)*40
            if best is None or c<best[0]:best=(c,s,e)
    _,s,e=best
    if travel:# phase zero = left foot furthest forward
        zf=(J_['footL']-J_['footR'])[s:e,2];
    L=e-s;t=np.linspace(0,L,nf,endpoint=False);q={}
    from scipy.spatial.transform import Slerp
    bl=max(3,int(L*.18))
    disp=rp[e]-rp[s]
    for b in B:
        R_=out[b][s:e+1].as_quat()
        for i in range(1,len(R_)):
            if R_[i]@R_[i-1]<0:R_[i]*=-1
        # distribute closing error across the loop
        err=(Ro.from_quat(R_[0])*Ro.from_quat(R_[-1]).inv()).as_rotvec()
        w=(np.arange(L+1)/L)[:,None];q[b]=(Ro.from_rotvec(err*w)*Ro.from_quat(R_))
        q[b]=Slerp(np.arange(L+1),q[b])(t)
    pp=rp[s:e+1]-disp*(np.arange(L+1)/L)[:,None] if travel else rp[s:e+1]-(rp[e]-rp[s])*(np.arange(L+1)/L)[:,None]
    pp=np.stack([np.interp(t,np.arange(L+1),pp[:,k]) for k in range(3)],1);pp[:,[0,2]]-=pp[:,[0,2]].mean(0)
    # ground: lowest toe/heel over the loop = ground
    def low(i):
        l={'root':pp[i]};
        for b in B[1:]:l[b]=l[par[b]]+q[par[b]][i].apply(jt[b]-jt[par[b]])
        m=9
        for s_ in'LR':
            for b in('foot','toe'):
                ref=V[used][dom([b+s_])[used]>.6];m=min(m,(q[b+s_][i].apply(ref-jt[b+s_])+l[b+s_])[:,1].min())
        return m
    lows=np.array([low(i) for i in range(nf)]);base=np.sort(lows)[:max(1,nf//3)].mean();pp[:,1]-=base-feet
    if travel:
        zz=np.array([(lambda l:l['footL'][2]-l['footR'][2])(dict((lambda l:l)(fk(q,pp[i],i)))) for i in range(nf)]);k=int(np.argmax(zz))
        for b in B:q[b]=Ro.from_quat(np.roll(q[b].as_quat(),-k,0))
        pp=np.roll(pp,-k,0)
    loc={b:(q[b] if par[b] is None else q[par[b]].inv()*q[b]).as_quat() for b in B}
    for b in B:
        a=loc[b]
        for i in range(1,nf):
            if a[i]@a[i-1]<0:a[i]*=-1
    dur=L/120;sp_=np.hypot(disp[0],disp[2])/10/dur
    print(name,'frames',s,e,'dur',round(dur,2),'speed m/s',round(sp_,2),'err',round(best[0],2),'lowrange',(lows-base).round(2).min(),(lows-base).round(2).max())
    Q=np.stack([loc[b] for b in B],1)
    return dict(name=name,dur=dur,speed=sp_,nf=nf,pos=((pp-jt['root'])/10).round(4).ravel().tolist()),np.round(Q*32767).astype(np.int16)
clips=[makeclip('walk','ext/07_01.bvh',100,170,32),makeclip('run','ext/09_06.bvh',70,110,28)]
# hand-keyed idle: weight on one leg, breathing, slow look around; feet solved with IK so they stay planted
def idle(nf=96,dur=9.0):
    I=Ro.identity;qs={b:[] for b in B};pp=[]
    E_=lambda x=0,y=0,z=0:Ro.from_euler('yxz',[y,x,z],degrees=True)
    for i in range(nf):
        p=2*np.pi*i/nf;br=np.sin(p*3);sw=np.sin(p);look=np.sin(p)*.7+np.sin(p*2+.6)*.45
        rp_=jt['root']+np.array([.33+.07*sw,-.17-.012*br+.02*np.cos(p),-.05]);g={'root':E_(1,-5+1.2*sw,-3.2-.5*sw)}
        g['sp1']=E_(1.5,-3,-.5);g['sp2']=E_(0,-1+1*sw,1.8);g['sp3']=E_(-2.2-1.1*br,1+1.5*sw,2.6+.4*sw)
        g['neck']=E_(5-.4*br,4+look*9,1);g['head']=E_(1+1.2*np.sin(p*2),6+look*20,-1.2-look*2)
        for s_,sg in(('L',1),('R',-1)):
            g['clav'+s_]=E_(0,0,sg*(-3+1.1*br))
            out_=11 if s_=='L' else 13;el=20 if s_=='L' else 27
            da=np.array([sg*np.sin(np.radians(out_)),-np.cos(np.radians(out_)),.02-.12*(s_=='R')+.02*sw]);tw=E_(0,-sg*8,0)
            A1=arc(jt['fore'+s_]-jt['arm'+s_],da);g['arm'+s_]=A1
            db=np.array([sg*.05,-1,np.tan(np.radians(el))+.02*sw]);g['fore'+s_]=arc(A1.apply(jt['hand'+s_]-jt['fore'+s_]),db)*A1
            g['hand'+s_]=Ro.from_euler('y',sg*-14,degrees=True)*g['fore'+s_]
            hip=rp_+g['root'].apply(jt['thigh'+s_]-jt['root']);f0=jt['foot'+s_]+np.array([-.22,0,-.28] if s_=='L' else [-.30,0,.62])
            yaw=6 if s_=='L' else -20
            a=np.linalg.norm(jt['shin'+s_]-jt['thigh'+s_]);b=np.linalg.norm(jt['foot'+s_]-jt['shin'+s_]);d=f0-hip;D=min(np.linalg.norm(d),(a+b)*.9995);u=d/np.linalg.norm(d)
            pole=np.array([np.sin(np.radians(yaw)),0,np.cos(np.radians(yaw))]);pole-=u*(pole@u);pole/=np.linalg.norm(pole)
            x=(a*a-b*b+D*D)/(2*D);kn=hip+u*x+pole*np.sqrt(max(a*a-x*x,0));Yw=Ro.from_euler('y',yaw,degrees=True)
            g['thigh'+s_]=arc(Yw.apply(jt['shin'+s_]-jt['thigh'+s_]),kn-hip)*Yw;g['shin'+s_]=arc(Yw.apply(jt['foot'+s_]-jt['shin'+s_]),f0-kn)*Yw
            g['foot'+s_]=Yw;g['toe'+s_]=Yw
        for b_ in B:qs[b_].append(g[b_])
        pp.append(rp_)
    loc=np.stack([np.array([(g_ if par[b] is None else h_.inv()*g_).as_quat() for g_,h_ in zip(qs[b],qs[par[b] or b])]) for b in B],1)
    for f in range(1,nf):
        fl=(loc[f]*loc[f-1]).sum(1)<0;loc[f][fl]*=-1
    return dict(name='idle',dur=dur,speed=0,nf=nf,pos=((np.array(pp)-jt['root'])/10).round(4).ravel().tolist()),np.round(loc*32767).astype(np.int16)
clips.append(idle())
# kneeling at the fire: right knee down, torso folded forward, hands working in turn (all solved with IK)
def build(nf=64,dur=3.2):
    qs={b:[] for b in B};pp=[];E_=lambda x=0,y=0,z=0:Ro.from_euler('yxz',[y,x,z],degrees=True)
    def ik(h,t,a,b,pole):
        d=t-h;D=min(np.linalg.norm(d),(a+b)*.998);u=d/np.linalg.norm(d);pole=pole-u*(pole@u);pole=pole/np.linalg.norm(pole);x=(a*a-b*b+D*D)/(2*D)
        return h+u*x+pole*np.sqrt(max(a*a-x*x,0)),h+u*D
    ln=lambda a,b:np.linalg.norm(jt[b]-jt[a])
    for i in range(nf):
        p=2*np.pi*i/nf;w=np.sin(p);w2=np.sin(p*2)
        rp_=np.array([.05*w,feet+ln('thighR','shinR')+.95+.07*w2,-.6+.1*w]);g={'root':E_(14,2*w,0)}
        g['sp1']=E_(24,3*w,0);g['sp2']=E_(33,5*w,1*w);g['sp3']=E_(43+1.5*w2,8*w,2*w);g['neck']=E_(38,5*w,0);g['head']=E_(40+2*w2,4*w,0)
        L={'root':rp_}
        for b in('sp1','sp2','sp3','neck','head'):L[b]=L[par[b]]+g[par[b]].apply(jt[b]-jt[par[b]])
        for s_,sg in(('L',1),('R',-1)):
            hip=rp_+g['root'].apply(jt['thigh'+s_]-jt['root']);fy=jt['foot'+s_][1]
            if s_=='L':ft=np.array([1.15,fy,2.3]);pole=np.array([.22,.35,1.]);fr=E_(0,8,0)
            else:ft=np.array([-1.05,feet+1.15,-4.6]);pole=np.array([-.12,-.55,1.]);fr=E_(62,-4,0)
            k,ft=ik(hip,ft,ln('thigh'+s_,'shin'+s_),ln('shin'+s_,'foot'+s_),pole);Y=E_(0,8*sg,0)
            g['thigh'+s_]=arc(Y.apply(jt['shin'+s_]-jt['thigh'+s_]),k-hip)*Y;g['shin'+s_]=arc(Y.apply(jt['foot'+s_]-jt['shin'+s_]),ft-k)*Y;g['foot'+s_]=fr;g['toe'+s_]=fr if s_=='L' else E_(8,-4,0)
            g['clav'+s_]=g['sp3']*E_(0,-sg*14,0)
            c=L['sp3']+g['sp3'].apply(jt['clav'+s_]-jt['sp3']);a_=c+g['clav'+s_].apply(jt['arm'+s_]-jt['clav'+s_])
            q=p+(0 if s_=='L' else np.pi);t=np.array([sg*(1.0+.35*np.cos(q)),feet+2.0+.75*max(0,np.sin(q)),6.1+.75*np.cos(q)])
            e,h_=ik(a_,t,ln('arm'+s_,'fore'+s_),ln('fore'+s_,'hand'+s_),np.array([sg*1.,-.1,-.5]))
            g['arm'+s_]=arc(jt['fore'+s_]-jt['arm'+s_],e-a_);g['fore'+s_]=arc(g['arm'+s_].apply(jt['hand'+s_]-jt['fore'+s_]),h_-e)*g['arm'+s_];g['hand'+s_]=g['fore'+s_]
        for b_ in B:qs[b_].append(g[b_])
        pp.append(rp_)
    loc=np.stack([np.array([(g_ if par[b] is None else h_.inv()*g_).as_quat() for g_,h_ in zip(qs[b],qs[par[b] or b])]) for b in B],1)
    for f in range(1,nf):
        fl=(loc[f]*loc[f-1]).sum(1)<0;loc[f][fl]*=-1
    return dict(name='build',dur=dur,speed=0,nf=nf,pos=((np.array(pp)-jt['root'])/10).round(4).ravel().tolist()),np.round(loc*32767).astype(np.int16)
clips.append(build())
# ---- general posed clips: hips, spine, feet and hands given as targets, limbs solved with IK ----
def posed(name,nf,dur,f,speed=0,loop=True):
    qs={b:[] for b in B};pp=[];E_=lambda x=0,y=0,z=0:Ro.from_euler('yxz',[y,x,z],degrees=True);ln=lambda a,b:np.linalg.norm(jt[b]-jt[a])
    def ik(h,t,a,b,pole):
        d=t-h;D=min(np.linalg.norm(d),(a+b)*.998);u=d/np.linalg.norm(d);pole=pole-u*(pole@u);pole=pole/np.linalg.norm(pole);x=(a*a-b*b+D*D)/(2*D)
        return h+u*x+pole*np.sqrt(max(a*a-x*x,0)),h+u*D
    for i in range(nf):
        o=f(i/nf if loop else i/(nf-1));rp_=np.array(o['hip'],float)+[0,feet,0];g={b:E_(*o[b]) for b in('root','sp1','sp2','sp3','neck','head')};L={'root':rp_}
        for b in('sp1','sp2','sp3','neck','head'):L[b]=L[par[b]]+g[par[b]].apply(jt[b]-jt[par[b]])
        for s_,sg in(('L',1),('R',-1)):
            pos,yaw,pitch=o['foot'+s_];hip=rp_+g['root'].apply(jt['thigh'+s_]-jt['root']);ft=np.array(pos,float)+[0,jt['foot'+s_][1],0];Y=E_(0,yaw,0);pole=Y.apply(o.get('knee'+s_,[.12*sg,.25,1.]))
            k,ft=ik(hip,ft,ln('thigh'+s_,'shin'+s_),ln('shin'+s_,'foot'+s_),pole)
            g['thigh'+s_]=arc(Y.apply(jt['shin'+s_]-jt['thigh'+s_]),k-hip)*Y;g['shin'+s_]=arc(Y.apply(jt['foot'+s_]-jt['shin'+s_]),ft-k)*Y;g['foot'+s_]=E_(pitch,yaw,0);g['toe'+s_]=E_(min(pitch,12),yaw,0)
            g['clav'+s_]=g['sp3']*E_(0,-sg*o.get('reach'+s_,0),sg*o.get('shrug'+s_,0));c=L['sp3']+g['sp3'].apply(jt['clav'+s_]-jt['sp3']);a_=c+g['clav'+s_].apply(jt['arm'+s_]-jt['clav'+s_])
            t=np.array(o['hand'+s_],float)
            t=(L['sp3']+g['sp3'].apply(t)) if o.get('chest') else t+[0,feet,0]
            e,h_=ik(a_,t,ln('arm'+s_,'fore'+s_),ln('fore'+s_,'hand'+s_),np.array(o.get('elbow'+s_,(sg*.6,-.6,-.5)),float))
            g['arm'+s_]=arc(jt['fore'+s_]-jt['arm'+s_],e-a_);g['fore'+s_]=arc(g['arm'+s_].apply(jt['hand'+s_]-jt['fore'+s_]),h_-e)*g['arm'+s_];g['hand'+s_]=g['fore'+s_]
            if s_=='R' and o.get('shaft') is not None: # wrist turns so the gripped shaft points where asked
                z=np.array(o['shaft'],float);z/=np.linalg.norm(z);fd=h_-e;fd=fd/np.linalg.norm(fd)+np.array(o.get('cock',(0,0,0)));fd=fd-z*(fd@z);fd/=np.linalg.norm(fd)
                A=np.stack([aR,fR,np.cross(aR,fR)],1);C=np.stack([z,fd,np.cross(z,fd)],1);g['handR']=Ro.from_matrix(C@np.linalg.inv(A))
        for b_ in B:qs[b_].append(g[b_])
        pp.append(rp_)
    loc=np.stack([np.array([(g_ if par[b] is None else h_.inv()*g_).as_quat() for g_,h_ in zip(qs[b],qs[par[b] or b])]) for b in B],1)
    for f_ in range(1,nf):
        fl=(loc[f_]*loc[f_-1]).sum(1)<0;loc[f_][fl]*=-1
    return dict(name=name,dur=dur,speed=speed,nf=nf,pos=((np.array(pp)-jt['root'])/10).round(4).ravel().tolist()),np.round(loc*32767).astype(np.int16)
hipY=jt['root'][1]-feet
def crouch(t,go):
    p=2*np.pi*t;A=3.1*go;st=.62
    def foot(ph,sg):
        ph%=1.
        if ph<st:z=A*(1-2*ph/st);y=0;pt=0 if ph<st*.75 else 22*(ph/st-.75)*4
        else:
            q=(ph-st)/(1-st);z=-A+2*A*(q*q*(3-2*q));y=1.15*np.sin(np.pi*q);pt=22*(1-q)-14*np.sin(np.pi*q)*q
        if not go:z=1.7 if sg>0 else -1.9;y=0;pt=0 if sg>0 else 16;y=0 if sg>0 else .35
        return ([sg*1.05,y,z-.3],sg*9,pt)
    s=np.sin(p)*go;br=np.sin(p) if not go else 0
    return dict(hip=[.25*np.sin(p)*go,hipY-2.15+.14*np.cos(2*p)*go+.05*br,-1.1],root=(15,-5*s-4,0),sp1=(24,-3*s,0),sp2=(31,0,0),sp3=(37+br,5*s+6,0),neck=(22,2,0),head=(6,-2,0),
      footL=foot(t,1),footR=foot(t+.5,-1),handL=[3.0-.2*s,8.0+.12*br,4.0+.7*s],handR=[-2.9,7.7+.1*br,2.2-.35*s],reachL=6,reachR=2,elbowL=(1,-.5,-.6),elbowR=(-.9,-.3,-1),shaft=(.10,.16,1.),cock=(0,-.8,0))
clips.append(posed('sneak',40,1.3,lambda t:crouch(t,1),speed=6.2/10/(.62*1.3)))
clips.append(posed('crouch',40,3.6,lambda t:crouch(t,0)))
from scipy.interpolate import PchipInterpolator
TK=[0,.22,.42,.52,.62,.80,1.]   # ready, wind up, coil, release at .55, follow through, recover
key=lambda *v:PchipInterpolator(TK,np.array(v,float),axis=0)
kH=key([0,hipY-.6,-.3],[0,hipY-.7,-1.5],[0,hipY-.75,-1.4],[0,hipY-.8,.3],[0,hipY-.95,1.2],[0,hipY-.7,.9],[0,hipY-.3,.2])
kT=key([4,-10,0],[-9,-52,4],[-12,-58,5],[10,8,-2],[26,34,-3],[18,20,0],[4,0,0])      # chest pitch, yaw, roll
kR=key([-2.6,9.5,3.0],[-3.6,15.6,-3.8],[-3.4,16.4,-4.8],[-1.7,18.6,2.0],[-.2,14.0,6.0],[.4,9.5,4.6],[-2.4,8.6,1.6])
kL=key([2.6,10,3.4],[1.6,14.6,6.2],[1.9,14.4,6.0],[3.4,11.5,1.5],[3.6,9.5,-1.4],[3.2,9,.4],[2.6,8.6,1.2])
kFL=key([1.0,0,1.0],[1.0,.9,2.6],[1.0,.2,4.4],[1.0,0,4.4],[1.0,0,4.4],[1.0,0,3.6],[1.0,0,.6])
kS=key([0,.12,1],[.05,.10,1],[.05,.14,1],[0,.02,1],[.1,-.5,1],[.1,-.3,1],[0,0,1])
def throw(t):
    c=kT(t);r=kR(t)
    return dict(hip=kH(t),root=(c[0]*.3,c[1]*.45,0),sp1=(c[0]*.5,c[1]*.6,0),sp2=(c[0]*.75,c[1]*.8,c[2]*.5),sp3=(c[0],c[1],c[2]),neck=(c[0]*.5,c[1]*.35,0),head=(2,c[1]*.08,0),
      footL=(kFL(t),4,0),footR=([-1.05,.55*np.sin(np.pi*np.clip((t-.45)/.55,0,1)),-1.9-.4*np.sin(np.pi*t)+1.6*np.clip((t-.8)/.2,0,1)],-32,float(28*np.sin(np.pi*np.clip((t-.38)/.62,0,1)))),
      handR=r,handL=kL(t),elbowR=(-1,.1,-.2) if .1<t<.6 else (-.8,-.5,-.5),elbowL=(.8,-.5,-.2),shaft=kS(t),cock=(0,.0,0),reachR=0,shrugR=-8*np.sin(np.pi*min(1,t/.6)))
if not FEM:clips.append(posed('throw',54,1.55,throw,loop=False))
KTf=lambda ts,*v:PchipInterpolator(ts,np.array(v,float),axis=0)
# leaping aside: drive off one leg, stretch out low, land and gather
td=[0,.18,.45,.72,1.];dH=KTf(td,[0,hipY-1.6,-.2],[0,hipY-2.6,.6],[0,hipY-1.7,1.2],[0,hipY-3.2,.8],[0,hipY-.6,0]);dT=KTf(td,[14],[34],[30],[44],[8]);dL=KTf(td,[1,0,.8],[1,.6,3.2],[1,2.6,5.6],[1,0,4.6],[1,0,.8]);dR=KTf(td,[-1,0,-.8],[-1,.2,-2.6],[-1,2.3,-5.4],[-1,.6,-3.4],[-1,0,-.6]);dA=KTf(td,[9,2],[8,-3],[11.5,5],[6.5,4.4],[8.6,1.5])
def dodge(t):
    c=float(dT(t)[0]);a=dA(t);return dict(hip=dH(t),root=(c*.45,0,0),sp1=(c*.6,0,0),sp2=(c*.85,0,0),sp3=(c,0,0),neck=(c*.4,0,0),head=(4,0,0),footL=(dL(t),5,float(-12*np.sin(np.pi*t))),footR=(dR(t),-5,float(46*np.sin(np.pi*np.clip(t*1.15,0,1)))),handL=[3.4,a[0]*.95,a[1]+1.2],handR=[-3.6,a[0],a[1]*.8-.6],elbowL=(1,-.3,-.6),elbowR=(-1,-.3,-.6))
clips.append(posed('dodge',30,.62,dodge,loop=False))
# knocked down: thrown onto his back, props himself up, gets to his feet
tk=[0,.14,.27,.50,.72,.88,1.];kh=KTf(tk,[0,hipY-.6,0],[0,hipY-2.2,-2.6],[0,1.35,-4.2],[0,1.3,-4.2],[0,3.3,-2.9],[0,hipY-1.7,-.9],[0,hipY-.3,0]);kp=KTf(tk,[-6],[-42],[-74],[-56],[26],[34],[4]);kfl=KTf(tk,[1,0,.6],[1.2,3.4,3.6],[1.4,2.0,3.6],[1.5,0,1.9],[1.4,0,.5],[1.2,0,.3],[1,0,.4]);kfr=KTf(tk,[-1,0,.2],[-1.2,1.6,3.2],[-1.5,.3,3.4],[-1.4,0,2.9],[-1.3,.2,-2.6],[-1.2,.1,-1.6],[-1,0,-.4]);kl=KTf(tk,[3,11,3],[5,13,2],[5,1.2,-7.5],[3.6,.8,-7.2],[3.2,1.6,1.6],[2.8,6.5,3.2],[2.6,8.6,1.2]);kr=KTf(tk,[-3,11,3],[-5.4,14,1],[-5.2,1.2,-8],[-3.6,.8,-7.4],[-2.6,5.0,2.0],[-2.4,5.6,3.4],[-2.6,8.6,1.2])
def knock(t):
    c=float(kp(t)[0]);return dict(hip=kh(t),root=(c,0,0),sp1=(c,0,0),sp2=(c*.96,0,0),sp3=(c*.92,3,0),neck=(c*.7,0,0),head=(c*.45,0,0),footL=(kfl(t),10,0),footR=(kfr(t),-10,float(max(0,c)*.9)),handL=kl(t),handR=kr(t),elbowL=(1,.1,-.6),elbowR=(-1,.1,-.6),kneeL=[.3,.9,.6],kneeR=[-.3,.9,.6])
clips.append(posed('knock',56,2.0,knock,loop=False))
# knife thrust: coil at the hip, lunge, drive the point home, step back
ts=[0,.22,.42,.55,.75,1.];sH=KTf(ts,[0,hipY-.9,0],[0,hipY-1.4,-1.2],[0,hipY-2.3,2.0],[0,hipY-2.4,2.3],[0,hipY-1.5,.9],[0,hipY-.6,0]);sT=KTf(ts,[10,0],[14,-34],[24,30],[25,32],[18,8],[8,0]);sR=KTf(ts,[-2.8,8.4,2.2],[-2.9,8.2,-2.0],[-1.2,9.0,8.6],[-1.1,8.8,9.0],[-2.0,8.4,4.6],[-2.6,8.4,1.6]);sL=KTf(ts,[2.6,9,3],[2.4,10.5,4.4],[3.4,8.6,-1.2],[3.4,8.4,-1.4],[3,8.8,1],[2.6,8.6,1.4]);sF=KTf(ts,[1,0,1],[1,.8,2],[1,0,4.9],[1,0,4.9],[1,0,3],[1,0,.6])
def stab(t):
    c=sT(t);return dict(hip=sH(t),root=(c[0]*.4,c[1]*.4,0),sp1=(c[0]*.6,c[1]*.6,0),sp2=(c[0]*.8,c[1]*.8,0),sp3=(c[0],c[1],0),neck=(c[0]*.5,c[1]*.3,0),head=(4,0,0),footL=(sF(t),4,0),footR=([-1.05,0,-1.8],-28,float(20*np.sin(np.pi*t))),handR=sR(t),handL=sL(t),elbowR=(-.8,-.5,-.6),elbowL=(1,-.3,-.5),shaft=[.05,.02,1.],cock=(0,0,0))
clips.append(posed('stab',36,.75,stab,loop=False))
# axe: up over the shoulder and down hard
cR=KTf(ts,[-2.6,9.5,3.0],[-2.8,16.4,-2.6],[-1.4,13.0,6.4],[-1.0,6.6,7.0],[-1.8,7.6,4.6],[-2.6,8.4,1.6]);cS=KTf(ts,[0,.7,.7],[-.1,.7,-.75],[0,.75,.66],[0,-.35,1.],[0,.1,1.],[0,.3,1.]);cTq=KTf(ts,[8,0],[-10,-30],[22,16],[40,26],[26,8],[8,0])
def chop(t):
    o=stab(t);c=cTq(t);o.update(root=(c[0]*.3,c[1]*.4,0),sp1=(c[0]*.55,c[1]*.6,0),sp2=(c[0]*.8,c[1]*.8,0),sp3=(c[0],c[1],0),neck=(c[0]*.4,c[1]*.2,0),handR=cR(t),shaft=cS(t),elbowR=(-1,.1,-.3));return o
clips.append(posed('chop',36,.85,chop,loop=False))
# sitting cross-legged by the fire, now and then taking a bite
def sit(t):
    p=2*np.pi*t;br=np.sin(p*3);b=np.clip(np.sin(p)*2.2-.9,0,1);b=b*b*(3-2*b);lk=np.sin(p*2+1)*8
    return dict(hip=[0,1.35,-1.2],root=(-4,0,0),sp1=(6,0,0),sp2=(12,1,0),sp3=(17+br*.8+4*b,2,0),neck=(16+5*b,3+lk*.4,0),head=(8+8*b,lk,0),footL=([-1.5,.25,1.9],58,18),footR=([1.35,.15,2.9],-58,18),kneeL=[1.,.34,.35],kneeR=[-1.,.34,.35],
      handL=[2.9,3.1+.05*br,2.5],handR=np.array([-2.5,3.3,2.7])*(1-b)+np.array([-.75,8.1,2.9])*b,elbowL=(1,-.5,-.2),elbowR=(-1,-.6,-.1))
if FEM: # she kneels back on her heels instead
    sit0=sit
    def sit(t):
        o=sit0(t);o.update(hip=[0,2.75,-1.3],root=(3,0,0),sp1=(3,0,0),sp2=(5,1,0),footL=([.75,.42,-2.5],-6,66),footR=([-.75,.42,-2.5],6,66),kneeL=[.10,.25,1.],kneeR=[-.10,.25,1.],handL=[1.5,4.6,2.6])
        b=np.clip(np.sin(2*np.pi*t)*2.2-.9,0,1);b=b*b*(3-2*b);o['handR']=np.array([-1.5,4.6,2.6])*(1-b)+np.array([-.6,9.6,2.5])*b;return o
clips.append(posed('sit',72,6.4,sit))
# open-handed greeting
def wave(t):
    p=2*np.pi*t;w=np.sin(p*3);return dict(hip=[.2,hipY-.14,0],root=(1,0,-2),sp1=(1,0,0),sp2=(0,1,1),sp3=(-2,3,2),neck=(3,0,2),head=(-2,0,3),footL=([1.1,0,-.1],8,0),footR=([-1.2,0,.5],-16,0),handL=[2.7,8.0,1.2],handR=[-3.3+.75*w,15.6,2.6],elbowL=(.7,-.4,-.7),elbowR=(-1,-.7,.0))
clips.append(posed('wave',48,2.4,wave))
# ---- fishing: hold the rod, lean back on it, cast, stand with the spear raised, drive it down ----
def rodp(t,go):
    p=2*np.pi*t;b=np.sin(p)
    return dict(hip=[0,hipY-.45-1.0*go,-.1-1.5*go],root=(4-9*go,-4,0),sp1=(5-9*go,-6,0),sp2=(7-7*go,-7,0),sp3=(9-5*go+b*.7,-8,0),neck=(8+4*go,6,0),head=(6+3*go,5,0),footL=([1.25,0,1.5+.9*go],10,0),footR=([-1.25,0,-1.0],-24,0),
      handR=[-.75,8.3+.12*b+1.5*go,3.7-.9*go+.25*go*b],handL=[.55,9.1+.12*b+1.7*go,4.6-1.0*go+.25*go*b],elbowR=(-1,-.6,-.3),elbowL=(1,-.6,-.2),shaft=[.02,.55+.55*go,.86-.35*go],cock=(0,0,0))
clips.append(posed('rod',40,3.4,lambda t:rodp(t,0)))
clips.append(posed('haul',30,1.1,lambda t:rodp(t,1)))
tc=[0,.30,.48,.62,.82,1.];cH=KTf(tc,[0,hipY-.45,-.1],[0,hipY-.6,-1.2],[0,hipY-.7,.3],[0,hipY-.8,1.0],[0,hipY-.6,.4],[0,hipY-.45,-.1]);cT=KTf(tc,[8,-7],[-10,-30],[8,-6],[20,8],[13,0],[8,-7]);cA=KTf(tc,[-.75,8.3,3.7],[-1.9,14.6,-.6],[-1.5,14.6,3.4],[-1.0,10.6,5.6],[-.8,9.0,4.6],[-.75,8.3,3.7]);cB=KTf(tc,[.55,9.1,4.6],[-.3,14.6,.8],[.1,13.8,4.4],[.5,10.2,6.0],[.6,9.4,5.2],[.55,9.1,4.6]);cZ=KTf(tc,[0,.55,.86],[-.05,.72,-.70],[0,1.,.2],[0,.12,1.],[0,.35,.95],[0,.55,.86])
def cast(t):
    c=cT(t);return dict(hip=cH(t),root=(c[0]*.3,c[1]*.5,0),sp1=(c[0]*.5,c[1]*.7,0),sp2=(c[0]*.8,c[1]*.9,0),sp3=(c[0],c[1],0),neck=(6,-c[1]*.5,0),head=(5,-c[1]*.4,0),footL=([1.25,0,1.5],10,0),footR=([-1.25,0,-1.0],-24,0),handR=cA(t),handL=cB(t),elbowR=(-1,-.4,-.4),elbowL=(1,-.5,-.2),shaft=cZ(t),cock=(0,0,0))
clips.append(posed('cast',40,.95,cast,loop=False))
def poise(t):
    b=np.sin(2*np.pi*t);return dict(hip=[0,hipY-1.1,-.3],root=(6,-14,0),sp1=(9,-18,0),sp2=(13,-20,0),sp3=(16+b*.6,-20,0),neck=(16,14,0),head=(12,12,0),footL=([1.2,0,1.9],8,0),footR=([-1.3,0,-1.5],-34,0),handR=[-2.9,13.9+.1*b,.6],handL=[.7,10.4+.1*b,4.6],elbowR=(-1,.2,-.4),elbowL=(1,-.5,-.1),shaft=[.16,-.50,.85],cock=(0,0,0))
clips.append(posed('poise',40,3.0,poise))
tj=[0,.24,.42,.62,.82,1.];jH=KTf(tj,[0,hipY-1.1,-.3],[0,hipY-2.5,1.3],[0,hipY-2.9,1.6],[0,hipY-2.6,1.4],[0,hipY-1.6,.3],[0,hipY-1.1,-.3]);jT=KTf(tj,[16,-20],[40,10],[46,14],[42,10],[26,-8],[16,-20]);jR=KTf(tj,[-2.9,13.9,.6],[-1.3,8.6,6.6],[-1.1,7.2,7.4],[-1.3,8.0,6.6],[-2.2,11.2,3.4],[-2.9,13.9,.6]);jL=KTf(tj,[.7,10.4,4.6],[1.6,8.2,5.6],[2.0,7.6,5.0],[1.6,8.0,5.0],[1.0,9.4,4.8],[.7,10.4,4.6])
def jab(t):
    c=jT(t);return dict(hip=jH(t),root=(c[0]*.3,c[1]*.6,0),sp1=(c[0]*.55,c[1]*.8,0),sp2=(c[0]*.8,c[1],0),sp3=(c[0],c[1],0),neck=(c[0]*.4,-c[1]*.6,0),head=(8,-c[1]*.5,0),footL=([1.2,0,1.9],8,0),footR=([-1.3,0,-1.5],-34,float(16*np.sin(np.pi*t))),handR=jR(t),handL=jL(t),elbowR=(-1,.1,-.4),elbowL=(1,-.5,-.1),shaft=[.10,-.62,.78],cock=(0,0,0))
clips.append(posed('jab',34,.7,jab,loop=False))
# arms for a load across the shoulders; used as an upper-body overlay on walking
clips.append(posed('carry',4,1.,lambda t:dict(hip=[0,hipY,0],root=(3,0,0),sp1=(9,0,0),sp2=(14,0,0),sp3=(17,0,0),neck=(24,0,0),head=(9,0,0),footL=([1,0,0],5,0),footR=([-1,0,0],-5,0),chest=1,handL=[3.35,2.0,1.75],handR=[-3.55,2.0,1.75],elbowL=(.7,-1,.35),elbowR=(-.7,-1,.35),shrugL=6,shrugR=6)))
# ---------- export ----------
buf=bytearray();man=dict(meshes={},bones=[[b,(B.index(par[b]) if par[b] else -1)]+((jt[b]-(jt[par[b]] if par[b] else np.array([0,feet,0])))/10).round(5).tolist() for b in B],clips=[])
def put(a):
    while len(buf)%4:buf.append(0)
    o=len(buf);buf.extend(a.tobytes());return [o,a.size,a.dtype.name]
def top4(s):
    i=np.argsort(-s,1)[:,:4];w=np.take_along_axis(s,i,1);w/=w.sum(1,keepdims=True);w=np.round(w*255).astype(int);w[:,0]+=255-w.sum(1);return i.astype(np.uint8),w.astype(np.uint8)
def expo(n,p,nr,s,t,uv=None,col=None,ao_=None,loc=None):
    i,w=top4(s);nr=nr/np.maximum(np.linalg.norm(nr,axis=1,keepdims=True),1e-9);d=dict(p=put(np.round((p-[0,feet,0])/20*32767).astype(np.int16)),n=put(np.round(np.c_[nr,np.zeros(len(nr))]*127).astype(np.int8)),i=put(i),w=put(w),t=put(np.asarray(t).astype(np.uint16).ravel()))
    if uv is not None:d['u']=put(uv.astype(np.float32))
    if col is not None:d['c']=put(np.round(np.c_[np.clip(col[:,:3],0,1)**(1/2.2),col[:,3:]]*255).clip(0,255).astype(np.uint8))
    if ao_ is not None:d['a']=put(np.round(np.clip(ao_,0,1)*255).astype(np.uint8))
    if loc is not None:d['l']=put(loc.astype(np.float32))
    assert len(p)<65536;man['meshes'][n]=d;print(n,len(p),len(t))
expo('skin',body['p'],body['n'],body['s'],BT,uv=body['u'],ao_=aoB)
expo('eyes',EP,EN,eye['s'],ET,loc=eye['l'],ao_=aoE)
expo('gear',gear['p'],gear['n'],gear['s'],gear['t'],col=gear['c'],ao_=aoG)
if not FEM and not KAI:expo('spear',spear['p']+[0,feet,0],spear['n'],spear['s'],spear['t'],col=spear['c'],ao_=np.full(len(spear['p']),.88))
if not FEM and not KAI:man['mount']=mount
expo('hair',hair['p'],hair['n'],hair['s'],hair['t'],uv=hair['u'],col=hair['c'],ao_=aoH)
expo('kilt',KX,KN,KA,KT,uv=KUV,ao_=aoK)
for m,Q in clips:m['q']=put(Q);man['clips'].append(m)
man['skin']=put(np.frombuffer(open(SK,'rb').read(),np.uint8))
json.dump(dict(man=man,b64=base64.b64encode(bytes(buf)).decode()),open('tools/islander.json' if FEM else 'tools/fisher.json' if KAI else 'tools/hero.json','w'),separators=(',',':'));print('MB',len(buf)/1e6)
