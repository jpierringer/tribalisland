import {chromium} from 'playwright';import fs from 'fs';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const [VW,VH]=(process.env.VP||'844x390').split('x').map(Number);const cx=await b.newContext({viewport:{width:VW,height:VH},hasTouch:true,isMobile:true,deviceScaleFactor:2});const p=await cx.newPage();p.setDefaultTimeout(120000);p.on('console',m=>m.type()=='error'&&!/ERR_FAILED/.test(m.text())&&console.log(m.text().slice(0,600)));p.on('pageerror',e=>console.log('PAGEERR',e.message));
await p.route('https://**',r=>{const m=r.request().url().match(/three@[^/]+\/(.*)$/);return m?r.fulfill({contentType:'text/javascript',body:fs.readFileSync('node_modules/three/'+m[1])}):r.abort()});await p.route('http://game.test/**',r=>{const f=new URL(r.request().url()).pathname.slice(1)||process.env.PAGE||'index.html';fs.existsSync(f)?r.fulfill({contentType:f.endsWith('.html')?'text/html':'application/octet-stream',body:fs.readFileSync(f)}):r.fulfill({status:404,body:''})});
await p.addInitScript(()=>localStorage.setItem('tribe.nothing','x'));const open=async()=>{await p.goto('about:blank');await p.goto('http://game.test/#manual');await p.waitForFunction('document.body.classList.contains("ready")');await p.evaluate(()=>{window.sim=(n,f)=>{const g=__game,R=g.pipe.render;g.pipe.render=()=>{};let i=0;for(;i<n&&!(f&&f());i++)g.frame(1/30);g.pipe.render=R;return i};window.draw=()=>__game.frame(.001);document.getElementById('load').style.display='none';__game.rts.intro=false});};
/* the game under real fingers, on a phone-sized touch screen */
await p.addInitScript(()=>{if(!sessionStorage.k){sessionStorage.k=1;localStorage.setItem('tribe.camp','23,-44');localStorage.setItem('tribe.hunt','done');localStorage.setItem('tribe.tribe','2');const P=[];for(let i=0;i<=26;i++){const x=-150+i*12;P.push([x,-20,20])};localStorage.setItem('tribe.stuff',JSON.stringify({stock:{tuber:4,berry:9,meat:6,midfish:2,stick:12},foraged:1,tools:{carry:'satchel',peng:true,kai:true,caught:{small:2,big:1},line:true,knife:{q:.9,p:P}}}))}});
const R=(l,f,a)=>p.evaluate(f,a).then(v=>console.log(l,'|',typeof v=='string'?v:JSON.stringify(v)));const pic=async n=>{await p.evaluate(()=>{for(const id of['toast','banner'])document.getElementById(id).style.visibility='hidden';__game.frame(.001);__game.frame(.001)});await p.screenshot({path:'shots/'+n+'.png'})};
await open();await p.evaluate(()=>{sim(30);__game.stock.leather=8;__game.stock.lash=4;__game.stock.rope=2;Object.assign(__game.stock,{reed:20,mud:40,grass:40,stick:40})});
const T=await cx.newCDPSession(p),touch=(type,pts)=>T.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y],id)=>({x,y,id}))}),tap=async(x,y)=>{await touch('touchStart',[[x,y]]);await touch('touchEnd',[]);await p.waitForTimeout(260);await p.evaluate(()=>sim(3))},V=VW<VH?'p':'l',mid=[VW*.55,VH*.45];
const slide=async(A,B,n=8)=>{await touch('touchStart',A);for(let i=1;i<=n;i++)await touch('touchMove',A.map((a,k)=>[a[0]+(B[k][0]-a[0])*i/n,a[1]+(B[k][1]-a[1])*i/n]));await touch('touchEnd',[])};
const cam=()=>p.evaluate(()=>{const r=__game.rts;return[r.td.toFixed(1),r.tyaw.toFixed(2),r.ttilt.toFixed(2),r.tf.x.toFixed(1),r.tf.z.toFixed(1)].join(' ')});
const tp=async id=>{const q=await p.evaluate(id=>{const r=document.querySelector(id).getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]},id);await tap(...q)};
p.on('pageerror',e=>console.log('PAGE ERROR',e.message,(e.stack||'').split('\n').slice(1,3).join('<')));
await p.evaluate(()=>{const g=__game;self.S=g.sound});
console.log('before a touch',await p.evaluate(()=>!!S.ctx));await tap(120,560);await p.waitForFunction('S.ready',null,{timeout:60000});
console.log('loaded',await p.evaluate(()=>[S.ctx.state,Object.keys(S.buf).length,Object.values(S.buf).flat().length,Object.entries(S.loops).map(([k,l])=>k+' '+l.b.duration.toFixed(1))].flat().join(', ')));
/* when do the feet touch the ground? */

await p.evaluate(()=>{self.LG={};const q=S.play.bind(S);S.play=(k,o)=>{const n=S.live;q(k,o);(LG[k]??=[0,0]);LG[k][0]++;if(S.live>n)LG[k][1]++};const A=S.an=S.ctx.createAnalyser();A.fftSize=8192;S.out.connect(A);self.lev=()=>{const d=new Float32Array(8192);A.getFloatTimeDomainData(d);let s=0,m=0;for(const v of d){s+=v*v;m=Math.max(m,Math.abs(v))}return[(s/8192)**.5,m].map(v=>v.toFixed(3)).join('/')}});
const beds=()=>p.evaluate(()=>Object.entries(S.loops).filter(([k,l])=>l.e).map(([k,l])=>k+' '+l.e.gain.value.toFixed(2)).join(', ')+' | level '+lev()+' | '+JSON.stringify(LG));
const run=async n=>{for(let i=0;i<n;i++){await p.evaluate(()=>sim(15));await p.waitForTimeout(160)}};
const go=async(l,f,n=24)=>{await p.evaluate(()=>{LG={}});await p.evaluate(f);await run(n);console.log(l,'|',await beds())};
await go('walk in camp, morning',()=>{const g=__game;g.day.h=33;g.day.apply(true);g.hero.goTo(35,-30)});
await go('waterfall',()=>{const g=__game;g.hero.stop();g.rts.follow=false;g.rts.tf.set(10,0,-50);g.rts.td=14});
await go('beach',()=>{const g=__game;g.rts.tf.set(0,0,165);g.rts.td=22});
await go('night at the pond',()=>{const g=__game;g.day.h=46.5;g.day.apply(true);g.rts.tf.set(30,0,30);g.rts.td=22},50);
await go('high above',()=>{const g=__game;g.rts.td=90});
await go('buttons, news, quest',()=>{const g=__game;g.rts.follow=true;g.rts.td=20;document.getElementById('btnSettings').click();document.getElementById('btnSettings').click();g.stock.stick=5});
await tp('#btnSettings');await pic('snd');
await b.close();
