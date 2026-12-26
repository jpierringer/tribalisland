"""Builds index.html (the game) and assets/*.pack (characters and animals), which GitHub Pages serves together.
Also writes tribal-island-single-file.html: everything in one file that opens with a double click (the 3D engine still comes from the web)."""
import html,glob,json,base64,gzip,hashlib,os,struct
from datetime import datetime
from zoneinfo import ZoneInfo
# shown in the corner of the game: version from package.json, and when it was built
now=datetime.now(ZoneInfo("America/Chicago"));gamever=f"{json.load(open('package.json'))['version']}, {now:%b} {now.day}, {now:%I:%M %p}".replace(", 0",", ")
ICONS=('<link rel="icon" href="assets/icons/favicon.svg" type="image/svg+xml">','<link rel="icon" href="assets/icons/favicon-48.png" sizes="48x48" type="image/png">','<link rel="apple-touch-icon" href="assets/icons/apple-touch-icon.png">','<link rel="manifest" href="manifest.webmanifest">','<meta name="theme-color" content="#17515c">','<meta name="mobile-web-app-capable" content="yes">','<meta name="apple-mobile-web-app-capable" content="yes">','<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">','<meta name="apple-mobile-web-app-title" content="Tribal Island">')
# the single file carries its own small icon and has no manifest
ALONE='<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,'+base64.b64encode(open('assets/icons/favicon.svg','rb').read()).decode()+'">'
ver=json.load(open('node_modules/three/package.json'))['version'];t=open('src/index.template.html').read()
js='\n'.join(open(f).read() for f in sorted(glob.glob('src/*.js')))
os.makedirs('assets',exist_ok=True);web={};off={}
for id_,name in(('hero-asset','hero'),('islander-asset','islander'),('fisher-asset','fisher'),('boar-asset','boar')):
    d=json.load(open(f'tools/{name}.json'));m=json.dumps(d['man'],separators=(',',':')).encode();m+=b' '*(-len(m)%4)
    z=gzip.compress(struct.pack('<I',len(m))+m+base64.b64decode(d['b64']),9,mtime=0);f=f'assets/{name}.pack'
    if not os.path.exists(f) or open(f,'rb').read()!=z:open(f,'wb').write(z)
    # the short hash changes only when the file does, so browsers keep what they already have
    web[id_]=dict(url=f'{f}?v={hashlib.sha256(z).hexdigest()[:8]}',size=len(z));off[id_]=dict(data=base64.b64encode(z).decode(),size=len(z))
# the change log in the settings menu comes from CHANGELOG.md, and every version must have an entry
def changes():
    o=[]
    for s in open('CHANGELOG.md').read().split('\n## ')[1:]:
        head,*rest=s.strip().split('\n');v,day,name=map(html.escape,head.split(' | '))
        o.append(f'<section data-v="{v}"><h3>{name}</h3><p>Version {v}, {day}</p><ul>'+''.join(f'<li>{html.escape(l[2:])}</li>' for l in rest if l.startswith('- '))+'</ul></section>')
    v=json.load(open('package.json'))['version']
    if f'data-v="{v}"' not in o[0]:raise SystemExit(f'CHANGELOG.md has no entry for {v} at the top')
    return ''.join(o)
log=changes()
z=open('assets/sound.pack','rb').read();snd={'index.html':dict(url=f'assets/sound.pack?v={hashlib.sha256(z).hexdigest()[:8]}'),'tribal-island-single-file.html':dict(data=base64.b64encode(z).decode())}
for out,a,ic in(('index.html',web,'\n'.join(ICONS)),('tribal-island-single-file.html',off,ALONE)):
    h=t.replace('/*CHANGES*/',log).replace('/*GAMEVER*/',gamever).replace('/*ICONS*/',ic).replace('/*VER*/',ver).replace('/*SOUNDS*/',json.dumps(snd[out],separators=(',',':'))).replace('/*ASSETS*/',json.dumps(a,separators=(',',':'))).replace('/*JS*/',js);open(out,'w').write(h);print(out,round(len(h)/1e6,2),'MB')
print(gamever,'characters',round(sum(a['size'] for a in web.values())/1e6,2),'MB')
