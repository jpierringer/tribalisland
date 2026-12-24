"""Draws the app icon and writes every size: browser tab, iPhone and iPad, Android, Windows and Mac. Needs `pip install cairosvg pillow`."""
import cairosvg,io,json
from PIL import Image
O='assets/icons/'
def leaf(a,l,w,c):  # one palm leaf from the crown, drooping
    import math
    r=math.radians(a);dx,dy=math.cos(r),-math.sin(r);x,y=dx*l,dy*l+l*.30;mx,my=dx*l*.5,dy*l*.5-l*.17
    return f'<path d="M0 0Q{mx-w*.4:.0f} {my-w:.0f} {x:.0f} {y:.0f}Q{mx+w*.2:.0f} {my+w*.8:.0f} 0 0z" fill="{c}"/>'
leaves=''.join(leaf(*q) for q in((168,150,30,'#17442f'),(12,150,30,'#17442f'),(205,120,28,'#1d5637'),(-25,120,28,'#1d5637'),(140,140,30,'#2a6f42'),(40,140,30,'#2a6f42'),(95,96,26,'#38894d')))
art=f'''<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e4552a"/><stop offset=".62" stop-color="#ffb347"/><stop offset="1" stop-color="#ffd98a"/></linearGradient>
<linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2aa3a6"/><stop offset="1" stop-color="#0f4d5c"/></linearGradient><radialGradient id="g"><stop offset="0" stop-color="#ffe08a" stop-opacity=".95"/><stop offset="1" stop-color="#ff9a2e" stop-opacity="0"/></radialGradient></defs>
<rect width="512" height="512" fill="url(#s)"/><circle cx="300" cy="222" r="118" fill="#fff0c4"/><rect y="336" width="512" height="176" fill="url(#w)"/>
<path d="M212 352h176l-22 13h-132zM238 382h124l-20 12h-84z" fill="#ffe6a8" opacity=".75"/>
<path d="M44 400C92 330 168 322 232 330C330 322 424 338 470 400C404 452 110 452 44 400z" fill="#e9c987"/><path d="M70 384C112 326 176 314 236 322C322 314 404 330 444 384C380 408 134 410 70 384z" fill="#3f8f4a"/>
<path d="M196 352C186 280 180 214 214 146L232 152C208 218 214 284 226 352z" fill="#5a3820"/><g transform="translate(222 148) scale(1.18)">{leaves}</g>
<circle cx="336" cy="334" r="92" fill="url(#g)"/><g transform="translate(336 372)"><path d="M-52 4 44 -18 48 -4 -48 18zM52 4-44 -18-48 -4 48 18z" fill="#4a2c18"/><path d="M4 -128C10 -92 52 -74 50 -30C48 0 26 10 0 10C-28 10 -48 -4 -48 -32C-48 -60 -30 -68 -24 -94C-12 -84 -8 -76 -6 -66C2 -84 4 -104 4 -128z" fill="#f2541f"/><path d="M2 -66C6 -44 28 -36 26 -12C24 4 12 8 0 8C-14 8 -26 0 -26 -16C-26 -34 -8 -42 2 -66z" fill="#ffd257"/></g>'''
full=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">{art}</svg>'
rnd=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><clipPath id="c"><rect width="512" height="512" rx="112"/></clipPath><g clip-path="url(#c)">{art}</g></svg>'
# Android may cut the icon to a circle, so there the picture sits a little smaller inside the colours
mask=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="336" fill="#e4552a"/><rect y="300" width="512" height="212" fill="#0f4d5c"/><g transform="translate(41 41) scale(.84)"><rect x="-60" y="-60" width="632" height="62" fill="#e4552a"/>{art.replace('<rect width="512" height="512" fill="url(#s)"/>','<rect x="-60" width="632" height="512" fill="url(#s)"/>').replace('<rect y="336" width="512" height="176" fill="url(#w)"/>','<rect x="-60" y="336" width="632" height="176" fill="url(#w)"/>')}</g></svg>'
png=lambda svg,n:Image.open(io.BytesIO(cairosvg.svg2png(svg.encode(),output_width=n,output_height=n)))
open(O+'favicon.svg','w').write(rnd);png(rnd,48).save(O+'favicon-48.png');png(full,180).convert('RGB').save(O+'apple-touch-icon.png')
for n in(192,512):png(rnd,n).save(O+f'icon-{n}.png');png(mask,n).convert('RGB').save(O+f'icon-maskable-{n}.png')
png(rnd,256).save('favicon.ico',sizes=[(16,16),(32,32),(48,48),(256,256)])
I=lambda n,p='any':dict(src=O+(f'icon-{n}.png' if p=='any' else f'icon-maskable-{n}.png'),sizes=f'{n}x{n}',type='image/png',purpose=p)
json.dump(dict(id='./',name='Tribal Island',short_name='Tribal Island',description='Lead Hero to the waterfall, light a fire and grow a tribe.',start_url='./',scope='./',display='fullscreen',display_override=['fullscreen','standalone'],orientation='any',background_color='#17515c',theme_color='#17515c',categories=['games'],icons=[I(192),I(512),I(192,'maskable'),I(512,'maskable')]),open('manifest.webmanifest','w'),indent=1)
