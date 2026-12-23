import glob,json,re
from datetime import datetime
from zoneinfo import ZoneInfo
# shown in the corner of the game: version from package.json, and when it was built
now=datetime.now(ZoneInfo("America/Chicago"));gamever=f"{json.load(open('package.json'))['version']}, {now:%b} {now.day}, {now:%I:%M %p}".replace(", 0",", ")
ver=json.load(open('node_modules/three/package.json'))['version'];t=open('src/index.template.html').read()
js='\n'.join(open(f).read() for f in sorted(glob.glob('src/*.js')))
t=t.replace('/*GAMEVER*/',gamever).replace('/*VER*/',ver).replace('/*HERO*/',open('tools/hero.json').read()).replace('/*ISL*/',open('tools/islander.json').read()).replace('/*KAI*/',open('tools/fisher.json').read()).replace('/*BOAR*/',open('tools/boar.json').read()).replace('/*JS*/',js);open('index.html','w').write(t);print(gamever,len(t)/1e6,'MB')
