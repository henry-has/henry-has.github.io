/* 3 Pit wall: the run told as a race. Modules are ranked live, and the moments that matter are found for you. */
(window.UIS=window.UIS||{}).pitwall={why:'Storytelling: modules race each other, and the run’s key moments are found for you',mount(root){
"use strict";
const off=[],on=(e,f)=>off.push(App.on(e,f)),$=s=>root.querySelector(s),$$=s=>[...root.querySelectorAll(s)];
root.innerHTML=`<div class="tower"><div class="clk cd"><b></b><span></span></div><div class="met cd"><button type="button" data-m="core" aria-pressed="true">Hottest core</button><button type="button" data-m="rate">Rise per min</button></div><div class="rows cd"></div><div class="bat cd"><div><span>Charge left</span><span class="soc"></span></div><span class="cell"><i></i></span><div><span class="pw"></span><span class="ht"></span></div></div></div>
<div class="head"><h2></h2><p></p></div>
<div class="view"><canvas aria-label="3D pack. White is cool, dark orange is hot. Drag to orbit."></canvas><div class="mks cd"></div><div class="cam"><button type="button" data-c="lead">Follow leader</button><button type="button" data-c="all" aria-pressed="true">Whole pack</button><button type="button" data-c="air">Air</button></div><div class="lg cd"><i></i><span></span><span></span></div></div>
<ul class="story"></ul><div class="line"><button class="pl" type="button" aria-label="Play or pause"></button><div class="trk"><canvas></canvas></div></div><div class="cyc cd" aria-label="Drive cycle"></div>`;
const view=new Pack3D.PackView($('.view canvas'),{view:'low',fov:22});
const m=view.add(App.run,{map:'orange',ground:'#ebebea',flat:0.30,rough:0.34,coat:0.5,key:0.95,fill:0.28,env:0.5,shadow:0.30,air:'#1d1916',airHeat:0,airAlpha:0.42,selColor:'#1d1916',fog:0.80,steel:'#d3d6da'});
if(root.clientWidth<=640)view.ctl.enableZoom=false;
m.setExplode(20);let metric='core',focus=-1,follow=false,air=false,EV=[],rows=[],mks=[];
const range=()=>[Math.min(App.run.cfg.t0,App.run.cfg.amb)-1,Math.max(60,Math.ceil(App.run.peak().v))];
const rate=(k,t)=>{const a=Math.max(0,t-60),d=Math.max(5,t-a)/60;return (App.run.mod(k,Math.max(t,5))-App.run.mod(k,a))/d;};
function build(){const r=App.run,b=$('.rows');b.innerHTML='';rows=[];$('.mks').innerHTML='';mks=[];for(let k=0;k<r.mods;k++){const e=U.el(`<button type="button" class="rw" aria-pressed="false"><span class="ps"></span><span class="nm">M${k+1}</span><span class="gp"></span><span class="vl"></span></button>`);e.onclick=()=>pick(focus===k?-1:k);e.style.transform=`translateY(${k*54}px)`;b.append(e);rows.push({e,ps:e.children[0],gp:e.children[2],vl:e.children[3]});const q=U.el(`<div class="mk"><span>M${k+1}</span></div>`);$('.mks').append(q);mks.push(q);}
  b.style.height='';if(root.clientWidth<=640)b.style.height=r.mods*54+'px';}
function pick(k,auto){if(!auto)follow=false;focus=k;m.dimMod=k;m.state();k>=0?view.focus(k,650,'hero'):(view.touched=false,view.home(650,'low'));cams();}
function cams(){$$('.cam button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.c==='lead'?follow:b.dataset.c==='all'?focus<0:air));rows.forEach((r,k)=>r.e.setAttribute('aria-pressed',k===focus));}
$$('.cam button').forEach(b=>b.onclick=()=>{const c=b.dataset.c;if(c==='air'){air=!air;m.setAir(air);cams();}else if(c==='lead'){follow=!follow;if(follow)pick(lead(),true);else pick(-1);}else pick(-1);});
$$('.met button').forEach(b=>b.onclick=()=>{metric=b.dataset.m;$$('.met button').forEach(x=>x.setAttribute('aria-pressed',x===b));tick();});
const lead=()=>{let b=0,v=-1e9;for(let k=0;k<App.run.mods;k++){const x=App.run.mod(k,App.t);if(x>v){v=x;b=k;}}return b;};
/* find the moments */
function events(){const r=App.run,p=r.e.PROF,E=[],L=r.list(),mod=t=>{let b=0,v=-1e9;for(let k=0;k<r.mods;k++){const x=r.mod(k,t);if(x>v){v=x;b=k;}}return 'module '+(b+1);};
  E.push([0,'Start',`Cells at ${r.cfg.t0.toFixed(0)} °C, air at ${r.cfg.amb.toFixed(0)} °C`]);
  if(p.power){let mx=0,i0=0;for(let i=0;i<p.Pw.length;i++)if(p.Pw[i]>mx){mx=p.Pw[i];i0=i;}E.push([i0*p.dt,'Biggest pull',`${(mx/1000).toFixed(0)} kW out of the pack`]);}
  for(const v of [45,50,55,60]){const t=r.firstOver(v);if(t&&t>0)E.push([t,v===60?'Over the limit':`Through ${v} °C`,`First in ${mod(t)}`]);}
  if(p.change>0){const a=p.changeAt,b=a+p.change,d=r.val('core',a)-r.val('core',b);E.push([a,'Driver change',`${r.val('core',a).toFixed(1)} °C in the pits`]);E.push([b,'Back out',`${U.time(p.change)} stop took off ${d.toFixed(1)} °C`]);}
  const h=L.find(f=>f.S[App.KI.soc]<0.5);if(h)E.push([h.S[0],'Half charge',`${h.S[App.KI.V].toFixed(0)} V at the terminals`]);
  const pk=r.peak();E.push([pk.t,'Hottest moment',`${pk.v.toFixed(1)} °C in module ${r.e.cells[pk.ci].m+1}`]);if(r.tEnd-pk.t>40)E.push([r.tEnd,'Finish',`${(r.val('soc',r.tEnd)*100).toFixed(0)} % charge left`]);
  EV=E.sort((a,b)=>a[0]-b[0]);const u=$('.story');u.innerHTML='';EV.forEach(e=>{const li=U.el('<li><button type="button"><b class="cd"></b><span><strong class="cd"></strong><span></span></span></button></li>');li.querySelector('b').textContent=U.time(e[0]);li.querySelector('strong').textContent=e[1];li.querySelector('span span').textContent=e[2];li.firstChild.onclick=()=>App.seek(e[0]);u.append(li);});}
let evOn=-2;function tick(){const r=App.run,t=App.t,V=rows.map((_,k)=>metric==='core'?r.mod(k,t):rate(k,t)),o=V.map((_,k)=>k).sort((a,b)=>V[b]-V[a]);const rh=54;
  o.forEach((k,i)=>{const w=rows[k];w.e.style.transform=`translateY(${i*rh}px)`;w.e.classList.toggle('first',i===0);w.ps.textContent=i+1;w.vl.textContent=metric==='core'?V[k].toFixed(1)+'°':U.sign(V[k],2);w.gp.textContent=i?'−'+(V[o[0]]-V[k]).toFixed(metric==='core'?1:2):'';});
  const v=r.val('core',t),mg=60-v,l=lead();$('h2').textContent=`Module ${l+1} runs hottest at ${v.toFixed(1)} °C, ${Math.abs(mg).toFixed(1)} °C ${mg>=0?'under':'over'} the limit`;
  const s=App.status();$('.head p').textContent=`${App.PACKS[r.cfg.pack].name}, ${App.cycleName(r.cfg.prof,r.cfg.pack)}, ${r.cfg.fan==='on'?'fans on':'passive'}${s.f<1?'. '+s.s+(s.f?' '+Math.round(s.f*100)+' %':''):''}`;
  $('.clk b').textContent=U.time(t);$('.clk span').textContent=App.phase(t);const soc=r.val('soc',t);$('.soc').textContent=(soc*100).toFixed(0)+' %';$('.cell i').style.width=soc*100+'%';$('.pw').textContent=`${(r.val('I',t)*r.val('V',t)/1000).toFixed(0)} kW now`;$('.ht').textContent=`${(Math.max(0,r.val('heat',t))/1000).toFixed(2)} kW heat`;
  let on=-1;EV.forEach((e,i)=>{if(e[0]<=t+0.5)on=i;});if(on!==evOn){evOn=on;$$('.story li').forEach((li,i)=>{li.className=i===on?'on':i>on?'fut':'';});const li=$$('.story li')[on],u=$('.story');const all=$$('.story li'),fit=Math.floor(u.clientHeight/(all[0]?all[0].offsetHeight:60)),tp=all[Math.max(0,Math.min(on-Math.max(1,fit-2),all.length-fit))];if(li&&root.clientWidth>640&&u.scrollHeight>u.clientHeight+4)u.scrollTo({top:tp.offsetTop-$('.story li').offsetTop,behavior:App.REDUCED?'auto':'smooth'});}
  if(follow&&l!==focus)pick(l,true);}
/* stint line: core temperature as a filled hill over the two stints, with the moments as flags */
const tc=$('.trk canvas');function track(){const r=App.run,{c,w,h}=U.ctx(tc),X=t=>t/r.tEnd*w,[lo,hi]=range(),y0=h-20,Y=v=>y0-(v-lo)/(hi+3-lo)*(y0-14),S=U.series(r,'core'),p=r.e.PROF;
  c.font='600 15px "Barlow Condensed", "Arial Narrow", sans-serif';const hill=()=>{c.beginPath();c.moveTo(0,y0);for(const [t,v] of S)c.lineTo(X(t),Y(v));c.lineTo(w,y0);c.closePath();};
  c.fillStyle='#d6d3d0';hill();c.fill();c.save();c.beginPath();c.rect(0,0,X(App.t),h);c.clip();c.fillStyle='#b34f00';hill();c.fill();c.restore();
  if(p.change>0){const a=X(p.changeAt),b=X(p.changeAt+p.change);c.fillStyle='#ebebea';c.globalAlpha=0.72;c.fillRect(a,0,b-a,y0);c.globalAlpha=1;c.fillStyle='#1d1916';c.textAlign='center';c.textBaseline='middle';if(b-a>80)c.fillText('Driver change',(a+b)/2,y0-12);}
  c.strokeStyle='#1d1916';c.lineWidth=1.5;c.setLineDash([6,5]);c.beginPath();c.moveTo(0,Y(60));c.lineTo(w,Y(60));c.stroke();c.setLineDash([]);c.fillStyle='#1d1916';c.textAlign='left';c.textBaseline='bottom';c.fillText('60 °C limit',2,Y(60)-2);
  for(const e of EV){const x=Math.min(w-1,X(e[0])),y=Y(r.val('core',e[0]));c.fillStyle='#1d1916';c.fillRect(x-0.75,y-13,1.5,13);c.beginPath();const d=x>w-14?-1:1;c.moveTo(x,y-13);c.lineTo(x+10*d,y-9.5);c.lineTo(x,y-6);c.fill();}
  c.fillStyle='#66605b';c.textBaseline='alphabetic';for(let q=0;q<=r.tEnd/60;q+=w<500?10:5){c.textAlign=q?'center':'left';c.fillText(q+(q?'':' min'),X(q*60),h-4);}
  const x=X(App.t);c.fillStyle='#1d1916';c.fillRect(x-1.5,0,3,y0);}
U.scrub($('.trk'),(x,w)=>x/w*App.run.tEnd);
function cycles(){const b=$('.cyc');b.innerHTML='';for(const c of App.cycles(App.cfg.pack)){let d='M0 38';const n=60;if(c.P){const mx=Math.max(...c.P);for(let i=0;i<n;i++){let v=0;for(let j=Math.floor(i/n*c.P.length);j<(i+1)/n*c.P.length;j++)v=Math.max(v,c.P[j]||0);d+=`L${(i/(n-1)*120).toFixed(1)} ${(38-v/mx*34).toFixed(1)}`;}}else d+=c.k==='const'?'L0 14L120 14':Array.from({length:n},(_,i)=>`L${(i/(n-1)*120).toFixed(1)} ${(24-12*Math.sin(i*1.3)).toFixed(1)}`).join('');
    const e=U.el(`<button type="button" aria-pressed="${c.k===App.cfg.prof}"><span></span><svg viewBox="0 0 120 40" preserveAspectRatio="none" aria-hidden="true"><path d="${d}L120 38Z" fill="currentColor" opacity=".8"/></svg></button>`);e.firstChild.textContent=c.label;e.onclick=()=>App.set({prof:c.k});b.append(e);}
  const a=b.querySelector('[aria-pressed=true]');if(a)b.scrollLeft=a.offsetLeft-b.clientWidth/2+75;}
const scaleUI=()=>{const [a,b]=range(),l=$('.lg');l.children[0].style.background=Pack3D.gradient('orange');l.children[1].textContent=a.toFixed(0)+' °C';l.children[2].textContent=b.toFixed(0)+' °C';};
const icon=()=>{$('.pl').innerHTML=U.playIcon(App.playing);};$('.pl').onclick=()=>App.play();
view.onPick=ci=>{if(ci>=0){const k=App.run.e.cells[ci].m;pick(focus===k?-1:k);}};view.onHover=()=>{};
let dirty=true,n=0;const pads=()=>{view.pad={l:10,r:10,t:40,b:56};view.aspect();if(!view.touched)view.home(0);};
const V3=new THREE.Vector3();
on('run',r=>{const pk=m.run.cfg.pack!==r.cfg.pack;m.setRun(r);if(pk){build();focus=-1;m.dimMod=-1;m.state();view.touched=false;pads();}m.setRange(...range());scaleUI();events();evOn=-2;cycles();cams();dirty=true;});on('data',r=>{if(r===App.run&&(r.done||r.fine.length%60===0)){events();evOn=-2;}dirty=true;});on('time',()=>{dirty=true;});on('play',icon);on('cfg',cycles);
on('frame',dt=>{m.setFrame(App.run.frame(App.t));view.render(dt);const l=lead();mks.forEach((q,k)=>{const b=m.mbox[k];const sd=view.cam.position.x>=view.ctl.target.x;V3.set(sd?b.max.x+26:b.min.x-26,b.min.y,(b.min.z+b.max.z)/2);const p=view.project(V3);q.style.transform=`translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`;q.style.opacity=focus<0||focus===k?1:0;q.style.color=k===l?'#b34f00':'#66605b';});
  if(dirty&&++n%3===0){dirty=false;track();if(n%6===0||!App.playing)tick();}});
const ro=new ResizeObserver(()=>{pads();dirty=true;if(root.clientWidth<=640)$('.rows').style.height=App.run.mods*54+'px';else $('.rows').style.height='';});ro.observe(root);
build();m.setRange(...range());scaleUI();events();cycles();icon();pads();cams();tick();
return ()=>{off.forEach(f=>f());ro.disconnect();view.dispose();};
}};
