/* 2 Spot: a thermal camera. Cells are cut open and glow; the colour bar is itself the control. */
(window.UIS=window.UIS||{}).spot={why:'Inspection: the colour bar is a control, and you pin spots on the cells themselves',mount(root){
"use strict";
const off=[],on=(e,f)=>off.push(App.on(e,f)),$=s=>root.querySelector(s),$$=s=>[...root.querySelectorAll(s)];
root.innerHTML=`<canvas class="gl" aria-label="3D pack cut open, glowing by temperature. Drag to orbit, click a cell to pin a spot."></canvas><div class="pins"></div>
<div class="read"><div class="run"><select id="p-pack" aria-label="Pack"><option value="rs50">2026 RS50 pack</option><option value="p30b">2025 P30B pack</option></select><select id="p-prof" aria-label="Drive cycle"></select></div><div class="big"></div><p class="sub"></p></div>
<div class="scale"><div class="g"></div><button class="e hi" type="button" aria-label="Top of the colour range"></button><button class="e lo" type="button" aria-label="Bottom of the colour range"></button><button class="iso" type="button" aria-label="Isotherm"></button><button class="auto" type="button">Auto</button></div>
<ul class="spots"></ul>
<div class="sheet" hidden></div>
<div class="foot"><div class="ctl"><button class="pl" type="button" aria-label="Play or pause"></button><span class="now"></span>
<div class="seg" data-k="cut"><button type="button" data-v="1">Cut</button><button type="button" data-v="0">Whole</button></div><div class="seg" data-k="map"><button type="button" data-v="iron">Iron</button><button type="button" data-v="white">White hot</button><button type="button" data-v="arctic">Arctic</button></div><div class="seg" data-k="air"><button type="button" data-v="1">Air</button></div>
<button class="setb" type="button" aria-expanded="false">Setup</button></div><div class="rib" title="Power on top, then one row per module, start to finish"><canvas></canvas></div></div>`;
const st={cut:1,map:'iron',air:1,lo:null,hi:null,iso:null,pins:[]};
const view=new Pack3D.PackView($('.gl'),{view:'hero',fov:26});view.glow=0.62;
const m=view.add(App.run,{map:'iron',ground:'#07060c',flat:0.72,glow:0.30,rim:0.16,rimColor:'#8a6cff',wind:0.16,shadow:0,key:0.6,fill:0.1,env:0.3,steel:'#8d8794',airAlpha:0.5,selColor:'#ffffff',fog:0.9});m.setCut(true);
const range=()=>{const r=App.run;return [st.lo===null?Math.min(r.cfg.t0,r.cfg.amb)-2:st.lo,st.hi===null?Math.max(60,Math.ceil(r.peak().v)):st.hi];};
const small=()=>root.clientWidth<700;
function pads(){view.pad=small()?{l:0,r:0,t:210,b:190}:{l:root.clientWidth*0.16,r:70,t:20,b:150};view.zoom=small()?1.0:1.12;view.aspect();if(!view.touched)view.home(0);}
let geo='';function look(){m.setCut(!!+st.cut);m.setAir(!!+st.air);if(m.look.map!==st.map)m.setMap(st.map);const [lo,hi]=range();m.setRange(lo,hi);m.U.uIso.value=st.iso===null?-1:(st.iso-lo)/(hi-lo);
  $('.scale .g').style.background=Pack3D.gradient(st.map,'0deg');$('.hi').textContent=hi.toFixed(0)+' °C';$('.lo').textContent=lo.toFixed(0)+' °C';$('.auto').textContent=st.lo===null&&st.hi===null?'Auto span':'Full span';
  $$('.seg').forEach(s=>s.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(st[s.dataset.k])===b.dataset.v)));isoUI();rib=null;}
function isoUI(){const g=$('.scale .g'),[lo,hi]=range(),b=$('.iso'),v=st.iso===null?hi:st.iso;b.style.top=24+(hi-v)/(hi-lo)*(g.clientHeight||200)+'px';let n=0;if(st.iso!==null){for(let c=0;c<App.run.NCELL;c++)if(App.run.cell(c,App.t).core>=st.iso)n++;}
  b.classList.toggle('idle',st.iso===null);b.innerHTML=st.iso===null?'<span>Drag for an isotherm</span>':`<b>${st.iso.toFixed(1)} °C</b><span>${n} cells above</span>`;}
/* drags on the scale */
function drag(el,fn,key){let s=null;el.addEventListener('pointerdown',e=>{s={y:e.clientY,r:range(),i:st.iso};el.setPointerCapture(e.pointerId);});el.addEventListener('pointermove',e=>{if(s)fn(e.clientY-s.y,s,e);});for(const x of ['pointerup','pointercancel'])el.addEventListener(x,()=>{s=null;});
  el.addEventListener('keydown',e=>{const d={ArrowUp:0.5,ArrowDown:-0.5}[e.key];if(d){e.preventDefault();key(d);}});}
drag($('.hi'),(d,s)=>{st.hi=Math.max(range()[0]+3,Math.min(90,Math.round(s.r[1]-d/5)));look();},d=>{st.hi=range()[1]+d*2;look();});
drag($('.lo'),(d,s)=>{st.lo=Math.min(range()[1]-3,Math.max(0,Math.round(s.r[0]-d/5)));look();},d=>{st.lo=range()[0]+d*2;look();});
drag($('.iso'),(d,s,e)=>{const g=$('.scale .g').getBoundingClientRect(),[lo,hi]=range();const v=hi-(e.clientY-g.top)/g.height*(hi-lo);st.iso=v>=hi-0.05?null:Math.max(lo,Math.round(v*10)/10);look();},d=>{const [,hi]=range();const v=(st.iso===null?hi:st.iso)+d;st.iso=v>=hi?null:v;look();});
$('.auto').onclick=()=>{if(st.lo!==null||st.hi!==null){st.lo=st.hi=null;}else{st.lo=Math.floor(App.run.val('min',App.t));st.hi=Math.max(st.lo+3,Math.ceil(App.run.val('core',App.t)));}if(st.iso!==null&&st.iso>=range()[1])st.iso=null;look();};
$$('.seg button').forEach(b=>b.onclick=()=>{const k=b.parentNode.dataset.k;st[k]=k==='air'?1-st.air:b.dataset.v;look();});

/* spots */
const pins=$('.pins');const mark=(cls)=>{const e=U.el(`<div class="pin ${cls}"><svg viewBox="-17 -17 34 34" fill="none" stroke="#fff" stroke-width="1.6" aria-hidden="true">${cls==='max'?'<path d="M-13-7v-6h6M7-13h6v6M13 7v6H7M-7 13h-6V7"/>':'<circle r="8"/><path d="M0-15v8M0 7v8M-15 0h8M7 0h8"/>'}</svg><div class="lb"><span></span><b></b></div></div>`);pins.append(e);return e;};
const mx=mark('max');mx.querySelector('span').textContent='Max';let pinEls=[];
function setPins(){pinEls.forEach(e=>e.remove());pinEls=st.pins.map((c,i)=>{const e=mark('p');e.querySelector('span').textContent=i+1;return e;});list();}
view.onPick=ci=>{if(ci<0)return;const i=st.pins.indexOf(ci);if(i>=0)st.pins.splice(i,1);else{if(st.pins.length>=4)st.pins.shift();st.pins.push(ci);}App.select(st.pins.length?st.pins[st.pins.length-1]:-1);setPins();};
view.onHover=ci=>m.setHover(ci);
function place(e,ci){const p=view.cellAt(ci,m);e.style.transform=`translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`;e.classList.toggle('flip',p.x>view.w-120);}
function list(){const u=$('.spots');u.innerHTML='';const r=App.run;st.pins.forEach((c,i)=>{const li=U.el(`<li><span>${i+1}</span><span>${r.name(c)}</span><b>${r.cell(c,App.t).core.toFixed(1)} °C</b><button type="button" aria-label="Remove spot ${i+1}">×</button></li>`);li.querySelector('button').onclick=()=>{st.pins.splice(i,1);App.select(-1);setPins();};u.append(li);});
  if(st.pins.length>1)u.append(U.el(`<li class="d"><span>Spot 1 − spot 2</span><b>${U.sign(r.cell(st.pins[0],App.t).core-r.cell(st.pins[1],App.t).core)} °C</b></li>`));if(!st.pins.length)u.append(U.el('<li class="tip">Click a cell to pin a spot.</li>'));}

/* ribbon: one row per module through the whole run, coloured on the same scale, with the power trace above it */
let rib=null;const rc=$('.rib canvas');
function ribbon(){const r=App.run,{c,w,h}=U.ctx(rc),y0=34,rh=(h-y0)/r.mods,[lo,hi]=range();
  const k=r.key+r.fine.length+st.map+lo+hi+w;if(!rib||rib.k!==k){const L=r.list(),o=document.createElement('canvas');o.width=L.length;o.height=r.mods;const x=o.getContext('2d'),im=x.createImageData(L.length,r.mods),f=Pack3D.MAPS[st.map];L.forEach((q,i)=>{for(let j=0;j<r.mods;j++){const a=f(Math.max(0,Math.min(1,(q.S[App.SC.length+j]-lo)/(hi-lo)))),p=(j*L.length+i)*4;im.data[p]=a[0]*255;im.data[p+1]=a[1]*255;im.data[p+2]=a[2]*255;im.data[p+3]=255;}});x.putImageData(im,0,0);rib={k,o};}
  c.imageSmoothingEnabled=false;for(let j=0;j<r.mods;j++)c.drawImage(rib.o,0,j,rib.o.width,1,0,y0+j*rh,w,rh-1.5);
  const pw=U.power(r,Math.floor(w/3)),mxp=Math.max(...pw.map(v=>v[0])),X=App.t/r.tEnd*w;c.fillStyle='#fff';pw.forEach((v,i)=>{c.globalAlpha=i*3<=X?0.85:0.32;const H=(v[0]-v[1])/mxp*26;c.fillRect(i*3,28-v[0]/mxp*24,1.6,Math.max(0.6,H));});c.globalAlpha=1;
  c.fillStyle='#07060c';c.globalAlpha=0.45;c.fillRect(X,y0,w-X,h-y0);c.globalAlpha=1;c.fillStyle='#fff';c.fillRect(X-1,0,2,h);}
U.scrub($('.rib'),(x,w)=>x/w*App.run.tEnd);

/* setup sheet */
const sh=$('.sheet'),SL=[U.slider('amb'),U.slider('cfm'),U.slider('pscale')];sh.append(U.el('<div class="seg" data-f><button type="button" data-fan="on">Fans</button><button type="button" data-fan="off">Passive</button></div>'),...SL);
$$('[data-fan]').forEach(b=>b.onclick=()=>App.set({fan:b.dataset.fan}));$('.setb').onclick=e=>{sh.hidden=!sh.hidden;e.currentTarget.setAttribute('aria-expanded',!sh.hidden);};
const sync=()=>{SL.forEach(s=>s.sync());SL[1].hidden=App.cfg.fan==='off';$$('[data-fan]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.fan===App.cfg.fan));$('#p-pack').value=App.cfg.pack;$('#p-prof').innerHTML=U.cycleOptions(App.cfg.pack,App.cfg.prof);};
$('#p-pack').onchange=e=>App.set({pack:e.target.value});$('#p-prof').onchange=e=>App.set({prof:e.target.value});
const icon=()=>{$('.pl').innerHTML=U.playIcon(App.playing);};$('.pl').onclick=()=>App.play();
function text(){const r=App.run,t=App.t,v=r.val('core',t),mg=60-v,s=App.status();$('.big').innerHTML=`${v.toFixed(1)}<small>°C</small>`;$('.sub').innerHTML=`${r.name(r.val('coreCi',t),1).replace(/,.*/,'')} is hottest, ${Math.abs(mg).toFixed(1)} °C ${mg>=0?'under':'over'} the limit. <span>${s.f<1?s.s+(s.f?' '+Math.round(s.f*100)+' %':'')+'.':''}</span>`;$('.now').textContent=U.time(t);}
let dirty=true,n=0;
on('run',r=>{const pk=m.run.cfg.pack!==r.cfg.pack;m.setRun(r);if(pk){st.pins=[];setPins();m.setCut(!!+st.cut);view.touched=false;pads();}look();text();dirty=true;});on('cfg',sync);on('data',()=>{dirty=true;});on('time',()=>{dirty=true;});on('play',icon);
on('frame',dt=>{m.setFrame(App.run.frame(App.t));view.render(dt);const h=App.hot();place(mx,h);pinEls.forEach((e,i)=>place(e,st.pins[i]));
  if(dirty&&++n%4===0){dirty=false;ribbon();text();mx.querySelector('b').textContent=App.run.val('core',App.t).toFixed(1);pinEls.forEach((e,i)=>{e.querySelector('b').textContent=App.run.cell(st.pins[i],App.t).core.toFixed(1);});if(n%12===0||!App.playing){isoUI();list();}}});
const ro=new ResizeObserver(()=>{pads();isoUI();dirty=true;});ro.observe(root);
sync();pads();look();icon();if(App.sel>=0)st.pins=[App.sel];else{const r=App.run,p=r.groups*r.perRow;st.pins=[p*(r.mods-1)+Math.floor(p*0.2)];}setPins();
return ()=>{off.forEach(f=>f());ro.disconnect();view.dispose();};
}};
