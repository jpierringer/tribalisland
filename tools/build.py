"""Builds index.html (the game) and assets/*.pack (characters and animals), which GitHub Pages serves together.
Also writes tribal-island-single-file.html: everything in one file that opens with a double click (the 3D engine still comes from the web)."""
import glob,json,base64,gzip,hashlib,os,struct
from datetime import datetime
from zoneinfo import ZoneInfo
# shown in the corner of the game: version from package.json, and when it was built
now=datetime.now(ZoneInfo("America/Chicago"));gamever=f"{json.load(open('package.json'))['version']}, {now:%b} {now.day}, {now:%I:%M %p}".replace(", 0",", ")
ver=json.load(open('node_modules/three/package.json'))['version'];t=open('src/index.template.html').read()
js='\n'.join(open(f).read() for f in sorted(glob.glob('src/*.js')))
os.makedirs('assets',exist_ok=True);web={};off={}
for id_,name in(('hero-asset','hero'),('islander-asset','islander'),('fisher-asset','fisher'),('boar-asset','boar')):
    d=json.load(open(f'tools/{name}.json'));m=json.dumps(d['man'],separators=(',',':')).encode();m+=b' '*(-len(m)%4)
    z=gzip.compress(struct.pack('<I',len(m))+m+base64.b64decode(d['b64']),9,mtime=0);f=f'assets/{name}.pack'
    if not os.path.exists(f) or open(f,'rb').read()!=z:open(f,'wb').write(z)
    # the short hash changes only when the file does, so browsers keep what they already have
    web[id_]=dict(url=f'{f}?v={hashlib.sha256(z).hexdigest()[:8]}',size=len(z));off[id_]=dict(data=base64.b64encode(z).decode(),size=len(z))
for out,a in(('index.html',web),('tribal-island-single-file.html',off)):
    h=t.replace('/*GAMEVER*/',gamever).replace('/*VER*/',ver).replace('/*ASSETS*/',json.dumps(a,separators=(',',':'))).replace('/*JS*/',js);open(out,'w').write(h);print(out,round(len(h)/1e6,2),'MB')
print(gamever,'characters',round(sum(a['size'] for a in web.values())/1e6,2),'MB')
