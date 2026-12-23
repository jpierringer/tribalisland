import {chromium} from 'playwright';import fs from 'fs';
// usage: node tools/shot.mjs WxH name:js ...
const [W,HH]=process.argv[2].split('x').map(Number);
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:W,height:HH}});p.setDefaultTimeout(300000);
p.on('console',m=>['error','warning'].includes(m.type())&&!m.text().includes('GPU stall')&&console.log(m.type(),m.text().slice(0,2500)));p.on('pageerror',e=>console.log('PAGEERR',e.stack.slice(0,900)));
await p.route('https://**',r=>{const u=r.request().url(),m=u.match(/three@[^/]+\/(.*)$/);if(m)return r.fulfill({contentType:'text/javascript',body:fs.readFileSync('node_modules/three/'+m[1])});return r.abort()});
await p.route('http://game.test/**',r=>{const f=new URL(r.request().url()).pathname.slice(1)||process.env.PAGE||'index.html';fs.existsSync(f)?r.fulfill({contentType:f.endsWith('.html')?'text/html':'application/octet-stream',body:fs.readFileSync(f)}):r.fulfill({status:404,body:''})});
let t=Date.now();await p.goto('http://game.test/#manual');await p.waitForFunction('window.__game||document.getElementById("loadmsg").textContent.includes("could not")',null,{timeout:300000});console.log('boot',Date.now()-t);
await p.evaluate(()=>{const L=document.getElementById('load');L.style.display='none';window.view=(x,z,d,yaw=0,tilt=0,o={})=>{const g=__game,r=g.rts;r.intro=false;r.follow=false;r.tf.set(x,0,z);r.f.set(x,Math.max(0,g.heightAt(x,z))+1,z);r.d=r.td=d;r.yaw=r.tyaw=yaw;r.tilt=r.ttilt=tilt;for(let i=0;i<(o.n||1);i++)g.frame(o.dt??.016)};window.at=(x,z,yaw)=>{const h=__game.hero;h.pos.set(x,__game.heightAt(x,z),z);h.yaw=yaw??h.yaw}});
for(const a of process.argv.slice(3)){const i=a.indexOf(':'),n=a.slice(0,i),c=a.slice(i+1);t=Date.now();const v=await p.evaluate(c);await p.screenshot({path:`shots/${n}.png`,timeout:300000});console.log(n,Date.now()-t,v??'')}
await b.close();
