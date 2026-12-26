/* 1 Bench: a CAD-style workspace. Tree, viewport, inspector and timeline are docked and always show the same selection. */
(window.UIS=window.UIS||{}).bench={why:'Everyday tool: everything docked, nothing overlaps, every input typed',mount(root){
"use strict";
const off=[],on=(e,f)=>off.push(App.on(e,f)),$=s=>root.querySelector(s),$$=s=>[...root.querySelectorAll(s)];
const EYE='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z"/><circle cx="8" cy="8" r="2"/></svg>';
root.dataset.tab='results';
root.innerHTML=`
<div class="top"><select id="b-pack" aria-label="Pack"><option value="rs50">2026 · 132S3P RS50</option><option value="p30b">2025 · 130S5P P30B</option></select><select id="b-prof" aria-label="Drive cycle"></select>
 <div class="state" role="status"><b></b><div class="bar"><i></i></div><span class="n"></span></div><button class="btn find" type="button" aria-label="Search commands"><span>Search or type “ambient 40”</span><kbd>/</kbd></button></div>
<div class="tabs"><button type="button" data-t="model">Model</button><button type="button" data-t="inputs">Inputs</button><button type="button" data-t="results" aria-pressed="true">Results</button></div>
<div class="tree"><div class="hd"><h3>Model</h3></div><div role="tree" class="rows"></div></div>
<div class="view"><div class="tools">
 <div class="seg" data-k="cut"><button type="button" data-v="0" aria-pressed="true">Solid</button><button type="button" data-v="1">Cut</button></div>
 <div class="seg" data-k="paint"><button type="button" data-v="1" aria-pressed="true">Temperature</button><button type="button" data-v="0">As built</button></div>
 <div class="seg" data-k="layer"><button type="button" data-v="bus">Busbars</button><button type="button" data-v="air">Air</button></div>
 <label for="b-exp">Explode <input id="b-exp" type="range" min="0" max="1" step="0.01" value="0"></label></div>
 <div class="stage"><canvas aria-label="3D pack, cells coloured by temperature. Drag to orbit, click a cell to select it."></canvas><div class="cube" aria-label="View"></div>
 <div class="leg"><div class="g"></div><div><input id="b-lo" aria-label="Colour range minimum" inputmode="decimal"><span>°C</span><input id="b-hi" aria-label="Colour range maximum" inputmode="decimal"></div></div><div class="tag" hidden></div></div></div>
<div class="time"><div class="tp"><button class="pl" type="button" aria-label="Play or pause"></button><span class="now"></span><select id="b-speed" aria-label="Playback speed" style="height:28px"><option value="10">10×</option><option value="30">30×</option><option value="60">60×</option><option value="150">150×</option></select><span class="ph"></span><div class="key"></div></div><div class="plot"><canvas></canvas><div class="tag" hidden></div></div></div>
<div class="insp"><section class="res"><div class="hd"><h3 class="who"></h3><button class="btn hot" type="button" style="height:26px;padding:0 8px">Hottest</button></div><div class="sel"><canvas aria-label="Temperature section of the selected cell"></canvas><dl></dl></div></section><div class="inp"></div></div>
<dialog aria-label="Commands"><input id="b-cmd" placeholder="Type a command, or an input and a value" autocomplete="off"><ul role="listbox"></ul></dialog>`;
const cv=$('.stage canvas'),col=n=>getComputedStyle(root).getPropertyValue(n).trim();
const rgb=n=>{const d=document.createElement('i');d.style.color=`var(${n})`;root.append(d);const c=getComputedStyle(d).color;d.remove();return c;};
const toHex=c=>'#'+c.match(/[\d.]+/g).slice(0,3).map(v=>Math.round(c.includes('color(')?v*255:v).toString(16).padStart(2,'0')).join('');
const view=new Pack3D.PackView(cv,{view:'iso',zoom:0.98});view.pad={l:10,r:10,t:14,b:44};
const st={cut:0,paint:1,bus:false,air:false,exp:0,iso:-1,range:null};
let m=view.add(App.run,{map:'bench',ground:toHex(rgb('--stage')),sleeve:'#4a5058',rough:0.5,coat:0.25,flat:0.38,selColor:'#ff5a14',airHeat:1,shadow:0.32});
const gridG=new THREE.GridHelper(1800,36,0x888888,0x888888);gridG.material.transparent=true;gridG.material.opacity=0.11;gridG.material.depthWrite=false;m.scene.add(gridG);
const range=()=>st.range||[Math.min(App.run.cfg.t0,App.run.cfg.amb)-2,60];
function look(){m.setCut(!!st.cut);m.U.uPaint.value=st.paint?1:0;m.setBus(st.bus);m.setAir(st.air);const r=range();m.setRange(...r);$('#b-lo').value=r[0];$('#b-hi').value=r[1];gridG.position.y=m.box.min.y-3.5;}
function theme(){m.setGround(toHex(rgb('--stage')));C=null;draw();}
let C=null;const cols=()=>C||(C={ink:rgb('--ink'),mut:rgb('--mut'),ln:rgb('--ln'),s1:rgb('--s1'),s2:rgb('--s2'),s3:rgb('--s3'),s4:rgb('--s4'),crit:rgb('--crit'),pan:rgb('--pan'),acc:rgb('--acc')});
const mo=new MutationObserver(theme);mo.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});const mq=matchMedia('(prefers-color-scheme: dark)');mq.addEventListener('change',theme);
$('.leg .g').style.background=Pack3D.gradient('bench');

/* tree */
const open=new Set([0]);let rows=[];
function tree(){const r=App.run,box=$('.rows');box.textContent='';rows=[];
  const add=(d,label,cells,key,mod,ci)=>{const kids=ci===undefined,o=kids&&open.has(key);const el=U.el(`<div class="tr" role="treeitem" aria-selected="false" style="padding-left:${6+d*14}px"><button type="button" class="tw" tabindex="${kids?0:-1}" aria-label="${kids?(o?'Collapse':'Expand'):''}">${kids?(o?'▾':'▸'):''}</button><button type="button" class="nm"></button><span class="tv"><span></span><i></i></span>${mod!==undefined?`<button type="button" class="iso" aria-pressed="${st.iso===mod}" aria-label="Show only this module" title="Show only this module">${EYE}</button>`:'<span></span>'}</div>`);
    el.querySelector('.nm').textContent=label;if(kids)el.querySelector('.tw').onclick=()=>{o?open.delete(key):open.add(key);tree();};
    el.querySelector('.nm').onclick=()=>{if(ci!==undefined)App.select(ci);else{open.add(key);let b=cells[0],v=-1;for(const c of cells){const t=App.run.cell(c,App.t).core;if(t>v){v=t;b=c;}}App.select(b);}};
    if(mod!==undefined)el.querySelector('.iso').onclick=()=>{st.iso=st.iso===mod?-1:mod;m.dimMod=st.iso;m.state();st.iso>=0?view.focus(mod,500):view.home(500);tree();};
    box.append(el);rows.push({el,cells,ci,t:el.querySelector('.tv span'),i:el.querySelector('.tv i')});};
  const per=r.groups*r.perRow;for(let k=0;k<r.mods;k++){const all=Array.from({length:per},(_,i)=>k*per+i);add(0,`Module ${k+1}`,all,k,k);
    if(open.has(k))for(let g=0;g<r.groups;g++){const cs=Array.from({length:r.perRow},(_,i)=>(k*r.groups+g)*r.perRow+i),key='g'+(k*r.groups+g);add(1,`Group S${k*r.groups+g+1}`,cs,key);if(open.has(key))cs.forEach((c,i)=>add(2,`Cell ${i+1}`,[c],null,undefined,c));}}
  treeVals();}
function treeVals(){const f=App.run.frame(App.t),n=f.T.length/App.run.NCELL,[lo,hi]=range(),s=App.focusCell();
  const core=c=>{let v=0;for(let l=0;l<Math.min(n,40);l++){const x=f.T[c*n+l];if(x>v)v=x;}return v/100-50;};
  for(const r of rows){let v=-99;for(const c of r.cells){const t=core(c);if(t>v)v=t;}r.t.textContent=v.toFixed(1);r.i.style.background=Pack3D.colorAt('bench',(v-lo)/(hi-lo));r.el.setAttribute('aria-selected',App.sel>=0&&(r.ci===s||(r.cells.length<=App.run.perRow&&r.ci===undefined&&r.cells.includes(s)&&!open.has('g'+Math.floor(s/App.run.perRow)))));}}

/* inputs */
const fields=[];
function inputs(){const box=$('.inp');box.innerHTML='';const gs=[...new Set(App.INPUTS.map(i=>i.g))];
  for(const g of gs){const d=U.el(`<section><details ${g==='Layout'||g==='Cell'?'':'open'}><summary>${g}</summary></details></section>`),b=d.firstElementChild;
    if(g==='Cooling'){const f=U.el(`<div class="f" style="grid-template-columns:minmax(0,1fr) auto;padding-right:32px"><span>Fans</span><div class="seg"><button type="button" data-f="on">On</button><button type="button" data-f="off">Passive</button></div></div>`);f.querySelectorAll('button').forEach(x=>x.onclick=()=>App.set({fan:x.dataset.f}));b.append(f);}
    for(const i of App.INPUTS.filter(x=>x.g===g)){const f=U.el(`<div class="f"><label for="b-${i.k}">${i.label}<small></small></label><div class="n"><input id="b-${i.k}" inputmode="decimal" autocomplete="off"><span>${i.unit}</span></div><button class="rv" type="button" aria-label="Reset ${i.label}" title="Reset to default">↺</button></div>`);
      const inp=f.querySelector('input'),put=v=>{v=Math.max(i.min,Math.min(i.max,Math.round(v/i.step)*i.step));if(!Number.isFinite(v)){sync();return;}App.set({[i.k]:+v.toFixed(4)});};
      inp.addEventListener('change',()=>put(parseFloat(inp.value)));inp.addEventListener('focus',()=>inp.select());
      inp.addEventListener('keydown',e=>{if(e.key==='Enter')inp.blur();if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();put(App.val(i.k)+(e.key==='ArrowUp'?1:-1)*i.step*(e.shiftKey?10:1));}});
      const lb=f.querySelector('label');let s=null;lb.addEventListener('pointerdown',e=>{s={x:e.clientX,v:App.val(i.k),mv:0};lb.setPointerCapture(e.pointerId);});lb.addEventListener('pointermove',e=>{if(!s)return;const dx=e.clientX-s.x;if(Math.abs(dx)>3)s.mv=1;if(s.mv)put(s.v+Math.round(dx/3)*i.step);});for(const x of ['pointerup','pointercancel'])lb.addEventListener(x,()=>{setTimeout(()=>{s=null;},0);});lb.addEventListener('click',e=>{if(s&&s.mv)e.preventDefault();});
      f.querySelector('.rv').onclick=()=>App.set({[i.k]:App.def(i.k)});b.append(f);fields.push({i,f,inp});}
    box.append(d);}
  sync();}
function sync(){for(const {i,f,inp} of fields){const v=App.val(i.k),df=App.def(i.k);if(document.activeElement!==inp)inp.value=v.toFixed(i.d);f.classList.toggle('mod',Math.abs(v-df)>1e-6);f.querySelector('small').textContent=i.k==='amb'&&App.logs()[App.cfg.prof]&&App.logs()[App.cfg.prof].meas?`cells start at logged ${App.cfg.t0} °C`:App.source(i.k);f.hidden=!!i.synth&&!['endu','const'].includes(App.cfg.prof);if(i.k==='cfm')f.hidden=App.cfg.fan==='off';if(i.k==='uawall')f.hidden=App.cfg.fan==='on';}
  $$('[data-f]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.f===App.cfg.fan));$('#b-pack').value=App.cfg.pack;$('#b-prof').innerHTML=U.cycleOptions(App.cfg.pack,App.cfg.prof);}
$('#b-pack').onchange=e=>App.set({pack:e.target.value});$('#b-prof').onchange=e=>App.set({prof:e.target.value});

/* results */
function res(){const r=App.run,ci=App.focusCell(),c=r.cell(ci,App.t);$('.who').textContent=(App.sel<0?'Hottest · ':'')+r.name(ci);const [lo,hi]=Pack3D.section($('.sel canvas'),r,ci,App.t,'bench');
  // a draft frame holds one temperature per cell, so nothing inside the cell is known yet
  const w=c.lumped;$('.sel').classList.toggle('wait',w);$('.sel dl').innerHTML=[['Core',c.core.toFixed(1)+' °C','big'],['− terminal, BMS',w?'solving':c.neg.toFixed(1)+' °C'],['+ cap',w?'solving':c.cap.toFixed(1)+' °C'],['Can',w?'solving':(c.canHi-c.canLo<0.05?c.canHi.toFixed(1):c.canLo.toFixed(1)+'–'+c.canHi.toFixed(1))+' °C'],['State of charge',(c.soc*100).toFixed(0)+' %'],['Current, 5 s rms',c.I.toFixed(1)+' A'],['Resistance',c.R.toFixed(1)+' mΩ'],['Heat, 5 s avg',c.q.toFixed(2)+' W'],['R vs average',U.sign((c.mult-1)*100)+' %']].map(([k,v,b])=>`<dt>${k}</dt><dd class="${b||''}">${v}</dd>`).join('');$('.hot').hidden=App.sel<0;}
$('.hot').onclick=()=>App.select(-1);

/* timeline */
let hx=null;const pc=$('.plot canvas'),PADL=34,PADR=12;
function draw(){const r=App.run;if(!r)return;const {c,w,h}=U.ctx(pc),k=cols(),x1=w-PADR,ph=h-54,X=t=>PADL+t/r.tEnd*(x1-PADL);if(w<40||h<60)return;
  const S=[['core','Hottest core',k.s1],['air',App.cfg.fan==='on'?'Air out':'Case air',k.s4]];let lo=Math.min(r.cfg.t0,r.cfg.amb)-2,hi=62;const pk=r.peak().v;hi=Math.max(hi,pk+2);lo=Math.floor(lo/10)*10;hi=Math.ceil(hi/5)*5;const Y=v=>4+(hi-v)/(hi-lo)*(ph-4);
  c.font='12px Geist, system-ui, sans-serif';c.textBaseline='middle';
  const p=r.e.PROF;if(p.change>0){c.fillStyle=k.ln;c.globalAlpha=0.5;c.fillRect(X(p.changeAt),4,X(p.changeAt+p.change)-X(p.changeAt),h-22);c.globalAlpha=1;}
  c.lineWidth=1;c.strokeStyle=k.ln;c.fillStyle=k.mut;c.textAlign='right';for(let v=lo;v<=hi;v+=10){const y=Math.round(Y(v))+.5;c.beginPath();c.moveTo(PADL,y);c.lineTo(x1,y);c.stroke();c.fillText(v,PADL-6,y);}
  c.textAlign='center';for(let q=0;q<=r.tEnd/60;q+=w<460?10:5)c.fillText(q+(q?'':' min'),X(q*60)+(q?0:8),h-8);
  const pw=U.power(r,Math.floor((x1-PADL)/2)),mx=Math.max(...pw.map(v=>v[0])),y0=h-20-3,ps=24/mx;c.fillStyle=k.mut;pw.forEach((v,i)=>{const x=PADL+i*2;c.globalAlpha=x<=X(App.t)?0.75:0.3;c.fillRect(x,y0-v[0]*ps-3,1.4,Math.max(0.5,(v[0]-v[1])*ps));});c.globalAlpha=1;
  c.strokeStyle=k.crit;c.setLineDash([5,4]);c.lineWidth=1.25;c.beginPath();c.moveTo(PADL,Y(60));c.lineTo(x1,Y(60));c.stroke();c.setLineDash([]);
  if(App.prev&&App.prev.cfg.pack===r.cfg.pack&&App.prev.tEnd===r.tEnd&&App.prev!==r){c.strokeStyle=k.mut;c.globalAlpha=0.55;c.lineWidth=1.5;U.line(c,U.series(App.prev,'core'),X,Y);c.globalAlpha=1;}
  c.lineJoin='round';const cov=r.done?r.tEnd:r.cover;
  for(const [key,,co] of S){c.strokeStyle=co;c.lineWidth=2;U.line(c,U.series(r,key,true),X,Y);if(!r.done&&key==='core'){c.globalAlpha=0.35;U.line(c,U.series(r,key).filter(q=>q[0]>=cov),X,Y);c.globalAlpha=1;}}
  if(App.sel>=0){c.strokeStyle=k.s2;U.line(c,r.cellCore(App.sel),X,Y);}
  const x=X(App.t);c.strokeStyle=k.ink;c.lineWidth=1.5;c.beginPath();c.moveTo(x,0);c.lineTo(x,h-20);c.stroke();c.fillStyle=k.ink;c.beginPath();c.moveTo(x-5,0);c.lineTo(x+5,0);c.lineTo(x,7);c.fill();
  const t=App.t;$('.key').innerHTML=S.map(([key,n,co])=>`<span><i style="background:${co}"></i>${n}<b>${r.val(key,t).toFixed(1)}</b></span>`).join('')+(App.sel>=0?`<span><i style="background:${k.s2}"></i>Selected<b>${r.cell(App.sel,t).core.toFixed(1)}</b></span>`:'');
  const tg=$('.plot .tag');if(hx!==null&&hx>PADL&&hx<x1){const tt=(hx-PADL)/(x1-PADL)*r.tEnd;c.strokeStyle=k.mut;c.lineWidth=1;c.beginPath();c.moveTo(hx,4);c.lineTo(hx,h-20);c.stroke();tg.hidden=false;tg.textContent=`${U.time(tt)}  ${r.val('core',tt).toFixed(1)} °C  ${r.val('I',tt).toFixed(0)} A`;tg.style.left=Math.min(w-tg.offsetWidth-6,hx+8)+'px';tg.style.top='4px';}else tg.hidden=true;
  $('.now').textContent=U.time(t);$('.ph').textContent='of '+U.time(r.tEnd)+' · '+App.phase(t);}
const plot=$('.plot');U.scrub(plot,(x,w)=>(x-PADL)/(w-PADL-PADR)*App.run.tEnd);plot.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){hx=e.clientX-plot.getBoundingClientRect().left;dirty=true;}});plot.addEventListener('pointerleave',()=>{hx=null;dirty=true;});
const pl=$('.pl'),icon=()=>{pl.innerHTML=U.playIcon(App.playing);};pl.onclick=()=>App.play();$('#b-speed').value=App.speed;$('#b-speed').onchange=e=>{App.speed=+e.target.value;};

/* viewport */
const FACES=[['Front','front','translateZ(26px)'],['Back','back','rotateY(180deg) translateZ(26px)'],['Right','side','rotateY(90deg) translateZ(26px)'],['Left','left','rotateY(-90deg) translateZ(26px)'],['Top','top','rotateX(90deg) translateZ(26px)'],['Under','bottom','rotateX(-90deg) translateZ(26px)']];
const cube=$('.cube');for(const [n,v,t] of FACES){const b=U.el(`<button type="button" tabindex="-1">${n}</button>`);b.style.transform=t;b.onclick=()=>view.view(v,450);cube.append(b);}
const tag=$('.stage .tag');view.onHover=(ci,e)=>{m.setHover(ci);cv.style.cursor=ci>=0?'pointer':'';if(ci<0){tag.hidden=true;return;}const c=App.run.cell(ci,App.t),b=cv.getBoundingClientRect();tag.hidden=false;tag.textContent=`${App.run.name(ci)}  ${c.core.toFixed(1)} °C`;tag.style.left=Math.min(b.width-tag.offsetWidth-6,e.clientX-b.left+14)+'px';tag.style.top=(e.clientY-b.top+14)+'px';};
view.onPick=ci=>App.select(ci===App.sel?-1:ci);
function tool(k,v){if(k==='layer')st[v]=!st[v];else st[k]=+v;$$('.tools .seg').forEach(s=>s.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',s.dataset.k==='layer'?!!st[b.dataset.v]:String(st[s.dataset.k])===b.dataset.v)));look();}
$$('.tools .seg button').forEach(b=>b.onclick=()=>tool(b.parentNode.dataset.k,b.dataset.v));
function explode(v){st.exp=v;$('#b-exp').value=v;m.setExplode(v*70,v*0.55);look();view.home(0);}
$('#b-exp').oninput=e=>explode(+e.target.value);
for(const id of ['lo','hi'])$('#b-'+id).onchange=()=>{const a=parseFloat($('#b-lo').value),b=parseFloat($('#b-hi').value);st.range=Number.isFinite(a)&&Number.isFinite(b)&&b>a?[a,b]:null;look();dirty=true;};
$$('.tabs button').forEach(b=>b.onclick=()=>{root.dataset.tab=b.dataset.t;$$('.tabs button').forEach(x=>x.setAttribute('aria-pressed',x===b));dirty=true;});

/* command line */
const dlg=$('dialog'),ci=$('#b-cmd'),ul=$('dialog ul');let hits=[],hi=0;
const CMDS=()=>[['Go to the hottest cell','',()=>{App.select(App.hot());view.focus(App.run.e.cells[App.hot()].m,500);}],['Show the whole pack','',()=>{st.iso=-1;m.dimMod=-1;m.state();view.view('iso');tree();}],['Cut cells open','view',()=>tool('cut',1)],['Solid cells','view',()=>tool('cut',0)],['Explode modules','view',()=>explode(st.exp?0:0.8)],['Toggle busbars','view',()=>tool('layer','bus')],['Toggle air','view',()=>tool('layer','air')],['View from top','view',()=>view.view('top')],['View from front','view',()=>view.view('front')],['View from right','view',()=>view.view('side')],['Fans on','cooling',()=>App.set({fan:'on'})],['Passive cooling','cooling',()=>App.set({fan:'off'})],['Reset all inputs','',()=>{const p={fan:'on'};for(const i of App.INPUTS)p[i.k]=App.def(i.k);App.set(p);}],['Jump to the peak','time',()=>App.seek(App.run.peak().t)],...App.cycles(App.cfg.pack).map(c=>['Drive '+c.label,'cycle',()=>App.set({prof:c.k})])];
function cmds(){const q=ci.value.trim().toLowerCase(),n=q.match(/^(.+?)\s*(-?[\d.]+)$/);hits=[];if(n)for(const i of App.INPUTS)if(i.label.toLowerCase().includes(n[1].trim())){const v=Math.max(i.min,Math.min(i.max,+n[2]));hits.push([`Set ${i.label.toLowerCase()} to ${v} ${i.unit}`,`now ${App.val(i.k).toFixed(i.d)}`,()=>App.set({[i.k]:v})]);}
  hits.push(...CMDS().filter(c=>q.split(/\s+/).every(w=>(c[0]+' '+c[1]).toLowerCase().includes(w))));hi=0;list();}
function list(){ul.innerHTML='';hits.slice(0,40).forEach((x,i)=>{const li=U.el(`<li role="option" aria-selected="${i===hi}"><b style="font-weight:500"></b><span></span></li>`);li.firstChild.textContent=x[0];li.lastChild.textContent=x[1];li.onclick=()=>{dlg.close();x[2]();};ul.append(li);if(i===hi)li.scrollIntoView({block:'nearest'});});if(!hits.length)ul.innerHTML='<li>Nothing matches. Try “ambient 40” or “cut”.</li>';}
const openCmd=()=>{ci.value='';cmds();dlg.showModal();ci.focus();};$('.find').onclick=openCmd;ci.oninput=cmds;ci.onkeydown=e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();hi=Math.max(0,Math.min(hits.length-1,hi+(e.key==='ArrowDown'?1:-1)));list();}else if(e.key==='Enter'&&hits[hi]){e.preventDefault();dlg.close();hits[hi][2]();}};dlg.onclick=e=>{if(e.target===dlg)dlg.close();};
const keys=e=>{if((e.key==='/'&&!e.target.closest('input,select,dialog'))||((e.metaKey||e.ctrlKey)&&e.key==='k')){e.preventDefault();openCmd();}};addEventListener('keydown',keys);

function status(){const s=App.status(),r=App.run;$('.state b').textContent=s.s;$('.bar').hidden=s.f===1;$('.bar i').style.width=s.f*100+'%';$('.state .n').textContent=r.done&&s.f===1?`${r.nodes.toLocaleString('en-US')} nodes, ${(r.ms/1000).toFixed(1)} s`:'';}
let dirty=true,n=0;
on('run',r=>{const pk=m.run.cfg.pack!==r.cfg.pack;m.setRun(r);if(pk){m.explode=st.exp*70;st.iso=-1;m.dimMod=-1;m.place();view.touched=false;view.home(0);}look();if(pk||rows.length===0)tree();dirty=true;});
on('cfg',sync);on('status',status);on('data',()=>{dirty=true;});on('time',()=>{dirty=true;});on('play',icon);on('sel',()=>{m.setSel(App.sel);if(App.sel>=0){const c=m.run.e.cells[App.sel];if(!open.has(c.m)){open.add(c.m);tree();}}dirty=true;});
on('frame',dt=>{m.setFrame(App.run.frame(App.t));view.render(dt);const e=view.cam.matrixWorldInverse.elements;cube.style.transform=`matrix3d(${e[0]},${-e[1]},${e[2]},0,${-e[4]},${e[5]},${-e[6]},0,${e[8]},${-e[9]},${e[10]},0,0,0,0,1)`;
  if(dirty&&++n%4===0){dirty=false;draw();res();if(n%12===0)treeVals();}});
const ro=new ResizeObserver(()=>{dirty=true;});ro.observe(plot);
inputs();tree();look();icon();status();m.setSel(App.sel);
return ()=>{off.forEach(f=>f());mo.disconnect();mq.removeEventListener('change',theme);removeEventListener('keydown',keys);ro.disconnect();view.dispose();};
}};
