"""Makes assets/sound.pack from the recordings in tools/sounds (all CC0, see assets/SOUNDS.md).
Every sound is trimmed, faded, tuned and evened out here; the game picks among the takes so that nothing repeats."""
import json,subprocess,os,struct,gzip,hashlib,sys
import numpy as np
from scipy.signal import butter,sosfilt,resample_poly
SR=44100;SRC='tools/sounds/';OUT='assets/sound.pack'
def load(n):
    f=SRC+n.replace('/','__')+'.mp3'
    if not os.path.exists(f):
        o='/tmp/gse/package/public/sounds/'+n+'.mp3';open(f,'wb').write(open(o,'rb').read())
    return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout,np.float32).astype(float)
def pitch(a,r):
    if r==1:return a
    n=int(len(a)/r);return np.interp(np.arange(n)*r,np.arange(len(a)),a)
def filt(a,kind,f,o=2):return sosfilt(butter(o,f,kind,fs=SR,output='sos'),a)
def trim(a,th=.012):
    m=np.abs(a)>th*np.abs(a).max();i=np.argmax(m);j=len(a)-np.argmax(m[::-1]);return a[max(0,i-130):min(len(a),j+900)]
def fade(a,i=.002,o=.03):
    a=a.copy();n=min(len(a)//2,int(i*SR));m=min(len(a)//2,int(o*SR));a[:n]*=np.linspace(0,1,n);a[-m:]*=np.linspace(1,0,m)**1.5;return a
def loud(a,peak=.8):
    # even out by the loudest 60 ms, never above the peak
    w=int(.06*SR);p=np.convolve(a*a,np.ones(w)/w,'same').max()**.5;return a*min(.24/max(p,1e-6),peak/np.abs(a).max())
def one(n,r=1,hp=0,lp=0,t0=0,t1=None,out=.05,inn=.002):
    a=load(n);a=a[int(t0*SR):int(t1*SR) if t1 else None];a=trim(a);a=pitch(a,r)
    if hp:a=filt(a,'highpass',hp)
    if lp:a=filt(a,'lowpass',lp)
    return loud(fade(a,inn,out))
def mix(*L):
    n=max(len(a) for a,_ in L);o=np.zeros(n)
    for a,g in L:o[:len(a)]+=a*g
    return loud(o)
def lay(a,sec):
    # as long as wanted, by overlapping the recording with itself
    x=int(.5*SR);o=a.copy()
    while len(o)<sec*SR:
        k=np.sin(np.linspace(0,np.pi/2,x));o=np.concatenate([o[:-x],o[-x:]*k[::-1]+a[:x]*k,a[x:]])
    return o[:int(sec*SR)]
def even(a,t=.10):return a*t/((a*a).mean()**.5)
def loops():
    r=np.random.default_rng(5);fall=load('opengameart/water_flow-3');brown=np.cumsum(r.normal(size=SR*12));brown=filt(brown-brown.mean(),'bandpass',[45,240]);
    yield 'l_fall',even(even(lay(pitch(fall,.52),11))*1+even(lay(pitch(fall[::1],.83),11))*.6+even(brown[:SR*11])*.8,.11)
    yield 'l_creek',even(even(lay(load('opengameart/water_flow-2'),11))+even(lay(filt(load('opengameart/water_flow-1'),'highpass',500),11))*.45)
    f=lay(filt(load('opengameart/campfire-1'),'highpass',130),13);c=lay(filt(load('opengameart/campfire-2'),'highpass',260),13);yield 'l_fire',even(even(f)*.7+even(c)*.8,.07)
    yield 'l_wind',even(filt(load('opengameart/wind-4'),'highpass',60)[:SR*14])
    yield 'l_birds',even(filt(load('opengameart/forest-1'),'highpass',300),.07)
    yield 'l_crickets',even(filt(load('opengameart/crickets-2'),'highpass',900),.07)
    yield 'l_sizzle',even(filt(load('freesound/frying_sizzle-1'),'highpass',400)[:SR*9],.07)
K='impact-sounds/';G='opengameart/';F='freesound/';R='rpg-audio/'
SNAP={'wade','leaves','twig','leather','scrape','arrow','eat','ignite','dig'} # these answer a hand or a foot, so they begin at once
def snap(a):
    i=int(np.argmax(np.abs(a)>.3*np.abs(a).max()));return fade(a[max(0,i-int(.035*SR)):],.012,.01)
def takes(name,L):
    if name in SNAP:L=[snap(a) for a in L]
    for i,a in enumerate(L):yield f'{name}.{i}',a
def shots():
    S=lambda k,n=5:[f'{K}{k}_{i:03d}' for i in range(n)]
    yield from takes('grass',[one(n,.95,hp=90) for n in S('footstep_grass')]);yield from takes('sand',[one(n,.82,lp=5200) for n in S('footstep_snow')]);yield from takes('wood',[one(n) for n in S('footstep_wood')])
    yield from takes('wade',[one(G+'swim-1',1.15,t1=.6),one(G+'swim-1',.9),one(G+'splash-5',1.35,lp=6000,out=.2),one(G+'splash-2',1.5,lp=6000,out=.2)])
    yield from takes('splash',[one(G+'splash-2',.95,out=.2),one(G+'splash-5',.95,out=.2),one(G+'splash-1',.9,out=.2)]);yield from takes('bigsplash',[one(G+'splash-3',.95,out=.5),one(G+'splash-3',.78,out=.6)]);yield from takes('blub',[one(G+'bubbles-3',1.1),one(G+'bubbles-5',1.0),one(G+'bubbles-2',.9)])
    yield from takes('leaves',[one(G+f'leaves-{i}',.95,lp=9000,out=.15) for i in (1,3,5)]);yield from takes('twig',[one(G+'twig_snap-1',.8),one(G+'twig_snap-2',.8)])
    yield from takes('knock',[one(n) for n in S('impactWood_medium')]);yield from takes('tap',[one(n) for n in S('impactWood_light')]);yield from takes('thud',[one(n) for n in S('impactWood_heavy',3)]);yield from takes('chop',[one(G+f'wood_chop-{i}') for i in (2,4)]+[one(R+'chop')])
    yield from takes('stone',[one(n) for n in S('impactMining')]);yield from takes('pebble',[one(n,1.45,hp=300) for n in S('impactMining',3)]);yield from takes('clay',[one(n,.8) for n in S('impactPlate_light',4)]);yield from takes('smash',[one(n) for n in S('impactPlate_heavy',2)]);yield from takes('glass',[one(n,.8,out=.12) for n in S('impactGlass_light',4)])
    yield from takes('soft',[one(n) for n in S('impactSoft_medium',4)]);yield from takes('heavy',[one(n,.9) for n in S('impactSoft_heavy',3)]);yield from takes('punch',[one(n) for n in S('impactPunch_heavy',4)]);yield from takes('slice',[one(R+'knifeSlice'),one(R+'knifeSlice2')])
    yield from takes('cloth',[one(R+f'cloth{i}') for i in (1,2,3,4)]);yield from takes('leather',[one(R+'handleSmallLeather'),one(R+'handleSmallLeather2'),one(R+'dropLeather')]);yield from takes('creak',[one(R+'creak1',.8),one(R+'creak2',.8)]);yield from takes('scrape',[one(R+'drawKnife3',.7,hp=200),one(R+'drawKnife2',.62,lp=5000)])
    yield from takes('whoosh',[one(G+'whoosh-3',r,t1=.62,out=.22,inn=.05,hp=150,lp=5200) for r in (1.35,1.15,.95)]);yield from takes('arrow',[one(G+'arrow-1',1.2,t0=.3,t1=1.3,out=.3),one(G+'arrow-2',1.2,t0=.35,t1=1.4,out=.3)])
    yield from takes('ignite',[one(F+'matchstick-1',.55,lp=6500,out=.3),one(F+'matchstick-4',.5,lp=6500,out=.25)]);yield from takes('douse',[one(G+'hiss-1',.6,lp=6000,out=.4)])
    yield from takes('eat',[one(G+f'eat-{i}',.85,lp=8500) for i in (1,2,4)]);yield from takes('drink',[one(G+f'drink-{i}',1.1,hp=170) for i in (2,4,5)]);yield from takes('dig',[one(G+'dig-1',.8,lp=8000)])
    yield from takes('pig',[one(F+'pig-2'),one(F+'pig-3'),one(F+'pig-1',out=.2)]);yield from takes('squeal',[one(F+'pig-4')]);yield from takes('boar',[one(F+'pig-2',.62,hp=60),one(F+'pig-3',.60,hp=60),one(F+'pig-1',.7,hp=50,out=.3)]);yield from takes('hen',[one(F+f'chicken-{i}',out=.2) for i in (1,2,3)])
    yield from takes('dog',[one(G+f'dog-{i}') for i in (1,2,4)]);yield from takes('growl',[one(G+'roar-1',.9,out=.5),one(G+'roar-3',.85,out=.6)]);yield from takes('roar',[one(G+'roar-2',.82,out=.6),one(G+'roar-2',.92,out=.6)]);yield from takes('howl',[one(F+'wolf_howl-2',.86,out=1.3),one(F+'wolf_howl-1',.74,t1=3.0,out=1.2)]);yield from takes('breath',[one(G+'breath-3',.62,out=.4)])
    yield from takes('bird',[one(G+f'bird-{i}',out=.4) for i in (1,2,3,4,5)]);yield from takes('gull',[one(G+f'seagull-{i}',out=.2,hp=400) for i in (2,4,5)]);yield from takes('owl',[one(F+f'owl-{i}',out=.6) for i in (1,2,3)]);yield from takes('frog',[one(G+f'frog-{i}') for i in (1,2,3,4)]);yield from takes('cricket',[one(G+'crickets-1',t1=5,out=.8),one(G+'crickets-4',t1=5,out=.8)]);yield from takes('flap',[one(G+'wing_flap-2')])
    yield from takes('wave',[one(G+f'ocean_wave-{i}',r,out=1.0,inn=.35) for i,r in ((1,.85),(2,.62),(3,.62),(4,.8))])
    skin=lambda d,r,s,w:mix((pitch(load(G+d),r),1.0),(one(K+s,.8),.42),(one(K+w,.7,lp=1800),.16))
    yield from takes('drum',[loud(fade(skin('drum-3',.92,'impactSoft_heavy_000','impactWood_heavy_000'),.001,.2)),loud(fade(skin('drum-3',.90,'impactSoft_heavy_001','impactWood_heavy_001'),.001,.2))]);yield from takes('drumhi',[loud(fade(skin('drum-2',.95,'impactSoft_medium_000','impactWood_medium_000'),.001,.12)),loud(fade(skin('drum-2',.98,'impactSoft_medium_001','impactWood_medium_001'),.001,.12))])
    yield from takes('heart',[one(G+'heartbeat-2')])
def mp3(a,q):
    return subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-map_metadata','-1','-codec:a','libmp3lame','-q:a',str(q),'-f','mp3','-'],input=a.astype(np.float32).tobytes(),capture_output=True,check=True).stdout
man=[];blob=b'';secs=0
for q,it in ((4,loops()),(5,shots())):
    for n,a in it:
        assert np.isfinite(a).all() and len(a)>SR*.03,n
        a=np.clip(a,-.98,.98);m=mp3(a,q);man.append([n,len(blob),len(m)]);blob+=m;secs+=len(a)/SR
        if '-v' in sys.argv:print(f'{n:14s}{len(a)/SR:6.2f}s {len(m)/1000:6.1f} kB peak {np.abs(a).max():.2f}')
h=json.dumps(man,separators=(',',':')).encode();h+=b' '*(-len(h)%4);open(OUT,'wb').write(struct.pack('<I',len(h))+h+blob);print(len(man),'sounds',round(secs),'s',round(os.path.getsize(OUT)/1e6,2),'MB')
