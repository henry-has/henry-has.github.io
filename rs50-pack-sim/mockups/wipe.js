/* 4 Wipe: two setups on one pack. Drag the divider across the cells to see what a change buys. */
(window.UIS=window.UIS||{}).wipe={why:'Comparison: two setups share one camera and one clock, so only the change is different',mount(root){
"use strict";
const off=[],on=(e,f)=>off.push(App.on(e,f)),$=s=>root.querySelector(s),$$=s=>[...root.querySelectorAll(s)];
const PRE=[['Fans or passive',{fan:'on'},()=>({fan:'off'})],['5 or 10 CFM',{fan:'on',cfm:5},()=>({cfm:10})],['35 or 25 °C day',{amb:35},()=>({amb:25})],['This pack or last year’s',{pack:'rs50'},c=>({pack:'p30b',amb:c.amb})]];
const side=k=>`<div class="side ${k}"><div class="nm"></div><div class="tm"></div><div class="row"><select data-k="pack" aria-label="Pack"><option value="rs50">2026 RS50</option><option value="p30b">2025 P30B</option></select><select data-k="prof" aria-label="Drive cycle"></select><button class="tg" type="button"></button></div><div class="sls"></div></div>`;
root.innerHTML=`<div class="bar"><div class="pre">${PRE.map((p,i)=>`<button type="button" data-p="${i}">${p[0]}</button>`).join('')}</div><div class="mode"><button type="button" data-m="wipe">Wipe</button><button type="button" data-m="split">Side by side</button><button type="button" data-m="diff">Difference</button></div></div>
<div class="stage"><canvas aria-label="3D pack. Left of the divider is setup A, right of it is setup B."></canvas>${side('a')}${side('b')}<button class="hd" type="button" role="slider" aria-label="Divider between A and B" aria-valuemin="0" aria-valuemax="100"><span><svg viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M8 6l-5 5 5 5M14 6l5 5-5 5"/></svg></span></button><div class="lg"><span></span><i></i><span></span></div></div>
<div class="pan"><div><h2></h2><div class="tr"><button class="pl" type="button" aria-label="Play or pause"></button><span><b></b> <span class="of"></span></span></div></div><div class="cht"><canvas></canvas></div><table><thead><tr><th></th><th><i class="ka"></i>A</th><th><i class="kb"></i>B</th><th>B − A</th></tr></thead><tbody></tbody></table></div>`;
let mode='wipe',pos=0.5,A=null,B=null,preset=0;
if(!App.cfgB)App.cfgB=App.merge(App.cfg,{fan:App.cfg.fan==='on'?'off':'on'});
const view=new Pack3D.PackView($('.stage canvas'),{view:'iso',fov:22});
const base={map:'iron',rough:0.36,coat:0.55,flat:0.42,shadow:0.30,wind:0.12};
A=view.add(App.run,{...base,ground:'#e8eaec',selColor:'#3451ff'});
const mkB=()=>{if(!App.runB)return;if(B){B.setRun(App.runB);}else{B=new Pack3D.PackModel(view,App.runB,{...base,ground:'#17191d',shadow:0.5,selColor:'#8fa0ff',env:0.5});view.models.push(B);}modeUI();};
const same=()=>App.runB&&App.runB.cfg.pack===App.run.cfg.pack;
const range=()=>{const a=App.run,b=App.runB||a;return [Math.min(a.cfg.t0,b.cfg.t0,a.cfg.amb,b.cfg.amb)-2,Math.max(60,Math.ceil(Math.max(a.peak().v,b.peak().v)))];};
let dMax=5;
function modeUI(){if(mode==='diff'&&!same())mode='wipe';$$('[data-m]').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.m===mode);if(b.dataset.m==='diff'){b.disabled=!same();b.title=same()?'':'Needs the same pack on both sides';}});
  $('.hd').hidden=mode!=='wipe';const w=view.w||root.clientWidth;$('.hd').style.left=pos*100+'%';$('.hd').setAttribute('aria-valuenow',Math.round(pos*100));view.setSplit(mode==='split');root.classList.toggle('split',mode==='split');
  if(B){const d=mode==='diff';if(d!==!!B._diff){B._diff=d;B.setMap(d?'diff':'iron');B.setGround(d?'#f4f4f5':'#17191d');B._f=null;}}
  const b=mode==='diff'?'#15171a':'#fff';$('.side.b').style.color=b;if(mode!=='diff')$('.side.b').style.color='#fff';
  view.regions=!B?null:mode==='wipe'?[{m:A,x:0,w:Math.round(w*pos)},{m:B,x:Math.round(w*pos),w:w-Math.round(w*pos)}]:mode==='split'?[{m:A,x:0,w:Math.floor(w/2),vx:0,vw:w/2},{m:B,x:Math.floor(w/2),w:Math.ceil(w/2),vx:w/2,vw:w/2}]:[{m:B,x:0,w}];
  // text on either side has to stay legible as the divider passes under it
  $('.side.a').style.color=mode==='wipe'&&pos<0.2?'#fff':'#15171a';if(mode==='wipe'&&pos>0.8)$('.side.b').style.color='#15171a';legend();if(!view.touched)view.home(0);dirty=true;}
function legend(){const l=$('.lg').children,[lo,hi]=range(),d=mode==='diff';if(d){let mx=0;const te=Math.min(App.run.tEnd,App.runB.tEnd);for(const t of [te*0.25,te*0.5,te*0.75,te]){const a=App.run.frame(t),b=App.runB.frame(t),na=a.T.length/App.run.NCELL,nb=b.T.length/App.run.NCELL;for(let i=0;i<App.run.NCELL;i++)mx=Math.max(mx,Math.abs(b.T[i*nb]-a.T[i*na])/100);}dMax=Math.max(2,Math.ceil(mx));}
  l[0].textContent=d?`−${dMax} °C`:lo.toFixed(0)+' °C';l[2].textContent=d?`+${dMax} °C`:hi.toFixed(0)+' °C';l[1].style.background=Pack3D.gradient(d?'diff':'iron');A.setRange(lo,hi);if(B)B.setRange(d?-dMax:lo,d?dMax:hi);}
view.pickModel=x=>mode==='diff'?B:(B&&x>pos*view.w?B:A);
const hd=$('.hd');let dr=false;hd.addEventListener('pointerdown',e=>{dr=true;hd.setPointerCapture(e.pointerId);});hd.addEventListener('pointermove',e=>{if(!dr)return;const r=$('.stage').getBoundingClientRect();pos=Math.max(0.02,Math.min(0.98,(e.clientX-r.left)/r.width));modeUI();});for(const x of ['pointerup','pointercancel'])hd.addEventListener(x,()=>{dr=false;});
hd.addEventListener('keydown',e=>{const d={ArrowLeft:-0.03,ArrowRight:0.03}[e.key];if(d){e.preventDefault();pos=Math.max(0.02,Math.min(0.98,pos+d));modeUI();}});
$$('[data-m]').forEach(b=>b.onclick=()=>{mode=b.dataset.m;view.touched=false;modeUI();pads();});

/* setups */
const S={};for(const k of ['a','b']){const el=$('.side.'+k),get=()=>k==='a'?App.cfg:App.cfgB,set=p=>{preset=-1;k==='a'?App.set(p):App.setB(p);};
  const sl=['amb','cfm'].map(q=>U.slider(q,{id:q+k,label:q==='amb'?'Ambient':'Airflow',get:()=>App.val(q,get()),set:v=>set({[q]:v})}));el.querySelector('.sls').append(...sl);
  // a new pack or cycle keeps this side's ambient, so the two sides stay comparable
  el.querySelectorAll('select').forEach(s=>s.onchange=()=>set({[s.dataset.k]:s.value,amb:get().amb}));el.querySelector('.tg').onclick=()=>set({fan:get().fan==='on'?'off':'on'});
  S[k]=()=>{const c=get();sl.forEach(s=>s.sync());sl[1].hidden=c.fan==='off';el.querySelector('[data-k=pack]').value=c.pack;el.querySelector('[data-k=prof]').innerHTML=U.cycleOptions(c.pack,c.prof);el.querySelector('.tg').textContent=c.fan==='on'?'Fans on':'Passive';el.querySelector('.nm').textContent=k.toUpperCase()+'  '+label(k);};}
const label=k=>{const a=App.cfg,b=App.cfgB,c=k==='a'?a:b,o=[];if(a.pack!==b.pack)o.push(App.PACKS[c.pack].short);if(a.prof!==b.prof)o.push(App.cycleName(c.prof,c.pack));if(a.fan!==b.fan)o.push(c.fan==='on'?'Fans':'Passive');if(a.amb!==b.amb)o.push(App.val('amb',c).toFixed(0)+' °C');if(a.fan==='on'&&b.fan==='on'&&a.pack===b.pack&&App.val('cfm',a)!==App.val('cfm',b))o.push(App.val('cfm',c).toFixed(1)+' CFM');return o.length?o.join(', '):'Same setup';};
$$('[data-p]').forEach(b=>b.onclick=()=>{const p=PRE[+b.dataset.p];App.set(p[1]);App.cfgB=App.merge(App.cfg,p[2](App.cfg));App.setB({});preset=+b.dataset.p;sync();});
function sync(){S.a();S.b();$$('[data-p]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.p===preset));}

/* numbers */
function verdict(){const a=App.run,b=App.runB;if(!b){$('h2').textContent='Solving setup B';return;}const d=b.peak().v-a.peak().v,n=label('b'),nm=n==='Same setup'?'B':n.length<26?n:'Setup B';
  $('h2').textContent=Math.abs(d)<0.05?'Both setups peak at the same temperature':`${nm} peaks ${Math.abs(d).toFixed(1)} °C ${d>0?'hotter':'cooler'}`;
  const dg=(v,q)=>U.sign(v,q),rows=[['Peak core, °C',a.peak().v,b.peak().v,1],['Margin to 60 °C',60-a.peak().v,60-b.peak().v,1],['Minutes above 50 °C',a.timeOver(50)/60,b.timeOver(50)/60,1],['Heat made, Wh',a.heatWh(),b.heatWh(),0],['Charge left, %',a.val('soc',a.tEnd)*100,b.val('soc',b.tEnd)*100,1]];
  $('tbody').innerHTML=rows.map(([k,x,y,q])=>`<tr><td>${k}</td><td>${x<0?'−':''}${Math.abs(x).toFixed(q)}</td><td>${y<0?'−':''}${Math.abs(y).toFixed(q)}</td><td>${dg(+y.toFixed(q)-+x.toFixed(q),q)}</td></tr>`).join('');}
const cc=$('.cht canvas'),PL=30,PR=34;function chart(){const a=App.run,b=App.runB,{c,w,h}=U.ctx(cc),te=Math.max(a.tEnd,b?b.tEnd:0),X=t=>PL+t/te*(w-PL-PR),[lo0,hi0]=range(),lo=Math.floor(lo0/10)*10,hi=Math.ceil((hi0+1)/5)*5,Y=v=>8+(hi-v)/(hi-lo)*(h-34);
  c.font='13px "Schibsted Grotesk", system-ui, sans-serif';c.textBaseline='middle';c.lineWidth=1;for(let v=lo;v<=hi;v+=10){c.strokeStyle='#e4e6e8';c.beginPath();c.moveTo(PL,Math.round(Y(v))+.5);c.lineTo(w-PR,Math.round(Y(v))+.5);c.stroke();c.fillStyle='#5b6067';c.textAlign='right';c.fillText(v,PL-7,Y(v));}
  c.textAlign='center';for(let q=0;q<=te/60;q+=10)c.fillText(q+(q?'':' min'),X(q*60)+(q?0:10),h-8);
  c.strokeStyle='#c4262b';c.setLineDash([5,4]);c.beginPath();c.moveTo(PL,Y(60));c.lineTo(w-PR,Y(60));c.stroke();c.setLineDash([]);c.fillStyle='#c4262b';c.textAlign='left';c.fillText('60 °C limit',PL+4,Y(60)-9);
  const sa=U.series(a,'core'),sb=b?U.series(b,'core'):[];if(b){c.fillStyle='#3451ff';c.globalAlpha=0.12;c.beginPath();sa.forEach(([t,v],i)=>i?c.lineTo(X(t),Y(v)):c.moveTo(X(t),Y(v)));for(let i=sb.length-1;i>=0;i--)c.lineTo(X(sb[i][0]),Y(sb[i][1]));c.closePath();c.fill();c.globalAlpha=1;}
  c.lineWidth=2.25;c.lineJoin='round';c.strokeStyle='#15171a';U.line(c,sa,X,Y);if(b){c.strokeStyle='#3451ff';U.line(c,sb,X,Y);}
  const end=(s,t,q)=>{const e=s[s.length-1];c.fillStyle='#15171a';c.font='700 14px "Schibsted Grotesk", system-ui, sans-serif';c.textAlign='left';c.fillText(t,X(e[0])+8,Y(e[1])+q);};if(b&&sb.length){const g=Math.abs(Y(sa[sa.length-1][1])-Y(sb[sb.length-1][1]))<15&&a.tEnd===b.tEnd?8:0,up=sa[sa.length-1][1]>sb[sb.length-1][1];end(sa,'A',up?-g:g);end(sb,'B',up?g:-g);}
  c.fillStyle='#15171a';c.fillRect(X(App.t)-0.75,0,1.5,h-22);for(const [r,co] of [[a,'#15171a'],[b,'#3451ff']]){if(!r||App.t>r.tEnd)continue;c.beginPath();c.arc(X(App.t),Y(r.val('core',App.t)),5.5,0,7);c.fillStyle='#fff';c.fill();c.beginPath();c.arc(X(App.t),Y(r.val('core',App.t)),4,0,7);c.fillStyle=co;c.fill();}}
U.scrub($('.cht'),(x,w)=>(x-PL)/(w-PL-PR)*Math.max(App.run.tEnd,App.runB?App.runB.tEnd:0));
function nums(){const t=App.t,a=App.run,b=App.runB;$('.side.a .tm').innerHTML=a.val('core',t).toFixed(1)+'<small>°C</small>';$('.side.b .tm').innerHTML=b?b.val('core',Math.min(t,b.tEnd)).toFixed(1)+'<small>°C</small>':'';$('.tr b').textContent=U.time(t);const s=App.status();$('.of').textContent='of '+U.time(a.tEnd)+(s.f<1||(b&&!b.done)?', refining':'');}
const icon=()=>{$('.pl').innerHTML=U.playIcon(App.playing);};$('.pl').onclick=()=>App.play();
view.onHover=ci=>{A.setHover(ci);if(B&&same())B.setHover(ci);};view.onPick=()=>{};
let dirty=true,n=0;const pads=()=>{const s=root.clientWidth<=640;view.pad=s?{l:0,r:0,t:262,b:50}:{l:30,r:30,t:root.clientWidth<900||view.split?215:root.clientWidth<1100?120:30,b:50};view.zoom=s?1:root.clientWidth<1100?1:1.12;view.aspect(view.split);if(!view.touched)view.home(0);};
on('run',r=>{A.setRun(r);modeUI();verdict();dirty=true;});on('runB',()=>{mkB();verdict();dirty=true;});on('data',r=>{if(r.done||r.fine.length%30===0){verdict();legend();}dirty=true;});on('time',()=>{dirty=true;});on('play',icon);on('cfg',sync);
on('frame',dt=>{const fa=App.run.frame(App.t);if(mode!=='diff')A.setFrame(fa);if(B&&App.runB){const fb=App.runB.frame(App.t);mode==='diff'?B.setFrame(fb,fa):B.setFrame(fb);}view.render(dt);if(dirty&&++n%3===0){dirty=false;chart();nums();}});
const ro=new ResizeObserver(()=>{pads();requestAnimationFrame(modeUI);dirty=true;});ro.observe(root);
if(App.runB)mkB();App.goB();sync();icon();pads();modeUI();verdict();
return ()=>{off.forEach(f=>f());ro.disconnect();view.dispose();App.dropB();};
}};
