import {chromium} from 'playwright';import fs from 'fs';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:1000,height:640}});p.setDefaultTimeout(120000);p.on('console',m=>m.type()=='error'&&!/ERR_FAILED/.test(m.text())&&console.log(m.text().slice(0,600)));p.on('pageerror',e=>console.log('PAGEERR',e.message));
await p.route('https://**',r=>{const m=r.request().url().match(/three@[^/]+\/(.*)$/);return m?r.fulfill({contentType:'text/javascript',body:fs.readFileSync('node_modules/three/'+m[1])}):r.abort()});await p.route('http://game.test/**',r=>{const f=new URL(r.request().url()).pathname.slice(1)||process.env.PAGE||'index.html';fs.existsSync(f)?r.fulfill({contentType:f.endsWith('.html')?'text/html':'application/octet-stream',body:fs.readFileSync(f)}):r.fulfill({status:404,body:''})});
await p.addInitScript(()=>localStorage.setItem('tribe.quality','low'));const open=async()=>{await p.goto('about:blank');await p.goto('http://game.test/#manual');await p.waitForFunction('document.body.classList.contains("ready")');await p.evaluate(()=>{window.sim=(n,f)=>{const g=__game,R=g.pipe.render;g.pipe.render=()=>{};let i=0;for(;i<n&&!(f&&f());i++)g.frame(1/30);g.pipe.render=R;return i};window.draw=()=>__game.frame(.001);document.getElementById('load').style.display='none';__game.rts.intro=false});};
const S=(l)=>p.evaluate(()=>{const g=__game,q=g.quest;const H=g.hunt;return ['hunt',H.state,H.where,'d',H.dist.toFixed(0),'aw',H.boar.aware.toFixed(2),H.boar.state,'sneak',g.hero.sneak,'act',document.getElementById('actlabel').textContent,'|',q.state,'home',q.home&&q.home.map(v=>v.toFixed(1)),'solid',!!q.solid,'btn',document.getElementById('firelabel').textContent,'toast',document.getElementById('toast').textContent,'ls',localStorage.getItem('tribe.camp')].join(' ')}).then(v=>console.log(l,'|',v));

await p.addInitScript(()=>{if(!sessionStorage.k){sessionStorage.k=1;localStorage.setItem('tribe.camp','23,-44');localStorage.setItem('tribe.hunt','done');localStorage.setItem('tribe.tribe','2');const P=[];for(let i=0;i<=26;i++){const x=-150+i*12;P.push([x,-20,20])};localStorage.setItem('tribe.stuff',JSON.stringify({stock:{tuber:4,berry:6},foraged:1,tools:{carry:'satchel',peng:true,knife:{q:.9,p:P}}}))}});

const R=(l,f)=>p.evaluate(f).then(v=>console.log(l,'|',typeof v=='string'?v:JSON.stringify(v)));const pic=async n=>{await p.evaluate(()=>draw());await p.screenshot({path:'shots/'+n+'.png'})};

await p.setViewportSize({width:1280,height:800});await open();await p.evaluate(()=>sim(60));const G=()=>p.evaluate(()=>document.getElementById('goal').innerText.replace(/\n+/g,' / '));console.log('goal |',await G());


/* a full store must never block the first foraging mission */
const set=o=>p.evaluate(o=>{const s=JSON.parse(localStorage.getItem('tribe.stuff'));Object.assign(s,o);s.tools.carry='satchel';s.tools.kai=false;s.bags=o.bags;localStorage.setItem('tribe.stuff',JSON.stringify(s))},o);
const T=()=>document.getElementById('toast').textContent;await p.evaluate(()=>{window.T=()=>document.getElementById('toast').textContent});
const load=async()=>{await p.evaluate(()=>localStorage.setItem('tribe.inventory','open'));await open();await p.evaluate(()=>{window.T=()=>document.getElementById('toast').textContent;__game.hunt.sow.root.visible=false});};
await set({stock:{berry:21,tuber:3},foraged:false});await load();
await R('full, seaweed in hand',()=>{const g=__game;const b=[g.village.room];g.tribe.u.pos.set(60,g.heightAt(60,-44),-44);g.pengG.bag.seaweed=4;g.tribe.order(24,-40);const n=sim(3000,()=>!g.pengG.load);sim(5);return[b,(n/30|0)+'s',g.stock,g.pengG.bag,T(),document.getElementById('banner').innerText.slice(0,60)]});
await set({stock:{berry:21,tuber:3},foraged:false,bags:[[{},{}],[{berry:9,seaweed:2},{}],[{},{}]]});await load();
await R('hands full of berries, after reload',()=>{const g=__game;const a={...g.pengG.bag};sim(200);return[a,g.stock,g.pengG.bag,T()]});
await R('enough berries',()=>{const g=__game,n=g.nodes.list.find(n=>n.k=='berry'&&!n.foul&&n.ready);g.tribe.mode='forage';g.pengG.pick(n);sim(4000,()=>!g.pengG.job);return[T(),g.pengG.bag]});
await p.evaluate(()=>{const g=__game;g.pengG.bag={};g.stock.berry=20;g.stock.seaweed=1;g.stock.tuber=3;g.pengG.dirty=true;sim(3);document.getElementById('hud').style.opacity='';draw()});await p.screenshot({path:'shots/store.png'});
await p.click('[data-toss=berry]');await p.click('[data-toss=berry]');await R('thrown out by hand',()=>[__game.stock,__game.village.room]);
await set({stock:{berry:24},foraged:true,bags:[[{},{}],[{tuber:3},{}],[{},{}]]});await load();await R('later: full store keeps food in hand',()=>{sim(200);return[__game.stock,__game.pengG.bag]});await p.click('[data-toss=berry]');await R('room made',()=>{sim(30);return[__game.stock,__game.pengG.bag]});
await b.close();