import glob,json,re
ver=json.load(open('node_modules/three/package.json'))['version'];t=open('src/index.template.html').read()
js='\n'.join(open(f).read() for f in sorted(glob.glob('src/*.js')))
t=t.replace('/*VER*/',ver).replace('/*HERO*/',open('tools/hero.json').read()).replace('/*ISL*/',open('tools/islander.json').read()).replace('/*BOAR*/',open('tools/boar.json').read()).replace('/*JS*/',js);open('index.html','w').write(t);print(len(t)/1e6,'MB')
