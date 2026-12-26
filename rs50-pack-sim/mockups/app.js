/* Shared state for all five mockups: config, solver runs, playhead, selection. Each UI only reads this and calls App.set / App.seek / App.select. */
(function(){
"use strict";
const FR=PACK_FR, SC=PACK_SC, KI=Object.fromEntries(SC.map((k,i)=>[k,i]));
const BASE={pack:'rs50',prof:'o612',amb:35,t0:35,fan:'on'};
const REDUCED=matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------- inputs: what can be changed, in what unit, and where the default comes from ---------------- */
const INPUTS=[
  {g:'Environment',k:'amb',label:'Ambient',unit:'°C',min:5,max:45,step:0.5,d:1},
  {g:'Cooling',k:'cfm',label:'Airflow per module',unit:'CFM',min:0.2,max:30,step:0.1,d:1},
  {g:'Cooling',k:'uawall',label:'Case walls',unit:'W/K',min:0,max:15,step:0.5,d:1},
  {g:'Load',k:'pscale',label:'Power scale',unit:'×',min:0.5,max:1.5,step:0.01,d:2},
  {g:'Load',k:'rms',label:'RMS current',unit:'A',min:10,max:70,step:1,d:0,synth:true},
  {g:'Layout',k:'st',label:'Transverse pitch',unit:'mm',min:23,max:45,step:0.1,d:2},
  {g:'Layout',k:'sl',label:'Longitudinal pitch',unit:'mm',min:11,max:30,step:0.1,d:1},
  {g:'Cell',k:'rscale',label:'Heat factor',unit:'×',min:0.8,max:1.8,step:0.05,d:2},
  {g:'Cell',k:'cv',label:'R spread',unit:'%',min:0,max:6,step:0.5,d:1},
  {g:'Cell',k:'ccell',label:'Heat capacity',unit:'J/K',min:30,max:80,step:0.1,d:1},
  {g:'Cell',k:'kr',label:'k radial',unit:'W/m·K',min:0.3,max:3,step:0.05,d:2},
  {g:'Cell',k:'kz',label:'k axial',unit:'W/m·K',min:5,max:45,step:1,d:0},
];
const PACKS={rs50:{name:'2026 · 132S3P RS50',short:'RS50',cell:'Reliance RS50 21700'},p30b:{name:'2025 · 130S5P P30B',short:'P30B',cell:'Molicel P30B 18650'}};
const PROF_NAMES={endu:'Synthetic laps',const:'Constant current'};

/* ---------------- runs ---------------- */
class Run{
  constructor(cfg){
    this.cfg={...cfg};this.key=JSON.stringify(cfg);this.fine=[];this.draft=[];this.done=false;this.ms=0;this.nodes=0;
    this.e=createEngine(cfg.pack,cfg);this.e.prep();const p=this.e.PROF;this.tEnd=p.tEnd;this.NCELL=this.e.NCELL;this.mods=this.e.LAY.mods;this.groups=this.e.LAY.groups;this.perRow=this.e.LAY.perRow;
    this._peak=null;this._cs=new Map();
  }
  get ready(){return this.draft.length>0;}
  get cover(){return this.fine.length?this.fine[this.fine.length-1].S[0]:0;}
  isFine(t){return this.fine.length>0&&t<=this.cover+1e-6;}
  frame(t){const i=Math.max(0,Math.floor(Math.min(t,this.tEnd)/FR+1e-6));
    if(this.isFine(t))return this.fine[Math.min(i,this.fine.length-1)];
    return this.draft[Math.min(i,this.draft.length-1)];}
  list(){ // fine frames, then the draft for the part not solved yet
    return this.fine.length>=this.draft.length?this.fine:this.fine.concat(this.draft.slice(this.fine.length));}
  val(k,t){const i=typeof k==='number'?k:KI[k];const a=this.frame(t);if(!a)return NaN;const b=this.frame(Math.min(this.tEnd,t+FR));
    if(k==='coreCi'||k==='negCi')return a.S[i];const dt=b.S[0]-a.S[0];const w=dt>0?Math.min(1,Math.max(0,(t-a.S[0])/dt)):0;return a.S[i]+w*(b.S[i]-a.S[i]);}
  mod(m,t){return this.val(SC.length+m,t);}
  peak(){const n=this.fine.length;if(this._peak&&this._peak.n===n&&this._peak.d===this.draft.length)return this._peak;let v=-1e9,t=0,ci=0;
    for(const f of this.list())if(f.S[KI.core]>v){v=f.S[KI.core];t=f.S[0];ci=f.S[KI.coreCi];}
    return this._peak={v,t,ci,n,d:this.draft.length};}
  cell(ci,t){const f=this.frame(t),n=f.T.length/this.NCELL,T=f.T,o=ci*n,g=l=>T[o+(n===1?0:l)]/100-50;let core=-1e9,sum=0,cl=1e9,ch=-1e9;
    for(let l=0;l<40;l++){const v=g(l);if(v>core)core=v;sum+=v;}for(let l=40;l<50;l++){const v=g(l);cl=Math.min(cl,v);ch=Math.max(ch,v);}
    const soc=f.C[3*ci],I=f.C[3*ci+1],q=f.C[3*ci+2],mult=this.e.cells[ci].mult;
    return {lumped:n===1,core,mean:sum/40,canLo:cl,canHi:ch,neg:g(50),cap:g(52),soc,I,q,mult,R:this.e.P.rscale*mult*this.e.rMap(sum/40,soc,Math.max(I,0.5))};}
  cellCore(ci){const c=this._cs.get(ci);const L=this.list();if(c&&c.n===this.fine.length&&c.a.length===L.length)return c.a;
    const a=L.map(f=>{const n=f.T.length/this.NCELL,o=ci*n;let m=0;if(n===1)m=f.T[o];else for(let l=0;l<40;l++)if(f.T[o+l]>m)m=f.T[o+l];return [f.S[0],m/100-50];});
    this._cs.set(ci,{n:this.fine.length,a});if(this._cs.size>12)this._cs.delete(this._cs.keys().next().value);return a;}
  name(ci,long){const c=this.e.cells[ci],s=c.m*this.groups+c.g+1;return long?`Module ${c.m+1}, group S${s}, cell ${c.k+1}`:`M${c.m+1} · S${s} · ${c.k+1}`;}
  firstOver(v){for(const f of this.list())if(f.S[KI.core]>=v)return f.S[0];return null;}
  timeOver(v){let s=0;const L=this.list();for(let i=1;i<L.length;i++)if(L[i].S[KI.core]>=v)s+=L[i].S[0]-L[i-1].S[0];return s;}
  heatWh(){let s=0;const L=this.list();for(let i=1;i<L.length;i++)s+=L[i].S[KI.heat]*(L[i].S[0]-L[i-1].S[0]);return s/3600;}
}

/* ---------------- solver client ---------------- */
// workers load engine.js; if the host blocks that, the same code goes in through a blob; if that fails too, a lumped solve runs on this thread
const cache=new Map();let via=0;
const blobUrl=()=>blobUrl.u||(blobUrl.u=URL.createObjectURL(new Blob([PACK_ENGINE.toString()+'\nPACK_ENGINE(self);'],{type:'text/javascript'})));
function spawn(){while(via<2){try{const w=new Worker(via?blobUrl():'engine.js');w.via=via;return w;}catch(_){via++;}}return null;}
function localFallback(run,cb){setTimeout(()=>{const b=[];__packHandle({cmd:'solve',cfg:run.cfg,draftOnly:true},m=>b.push(m));b.forEach(m=>onMsg(run,m,cb));},30);}
function onMsg(run,m,cb){if(m.type==='frames'){const a=run[m.tier];for(const f of m.frames)a.push(f);}else if(m.type==='done'){run.done=true;run.ms=m.ms;run.nodes=m.nodes;if(run.w){run.w.terminate();run.w=null;}}cb(run,m);}
function solve(cfg,cb){
  const key=JSON.stringify(cfg);let run=cache.get(key);
  if(run&&(run.done||run.w)){cache.delete(key);cache.set(key,run);run.cb=cb;if(run.ready)setTimeout(()=>cb(run,{type:'cached'}),0);return run;}
  run=new Run(cfg);run.cb=cb;const go=(r,m)=>run.cb(r,m);
  const start=()=>{const w=spawn();if(!w){localFallback(run,go);return;}run.w=w;w.onmessage=ev=>onMsg(run,ev.data,go);w.onerror=e=>{e.preventDefault&&e.preventDefault();w.terminate();run.w=null;if(run.ready)return;via=Math.max(via,w.via+1);start();};w.postMessage({cmd:'solve',cfg});};start();
  cache.set(key,run);while(cache.size>5){const [k,r]=cache.entries().next().value;if(r===App.run||r===App.runB||r===App.prev||r===run){cache.delete(k);cache.set(k,r);if([...cache.values()].every(x=>x===App.run||x===App.runB||x===App.prev||x===run))break;continue;}if(r.w)r.w.terminate();cache.delete(k);}
  return run;
}
function cancel(run){if(run&&run.w){run.w.terminate();run.w=null;cache.delete(run.key);}}
let gridWs=[];
function grid(cfg,pts,onPt,onDone){
  gridWs.forEach(w=>w.terminate());gridWs=[];const n=Math.max(1,Math.min(3,(navigator.hardwareConcurrency||4)-2));let left=n;
  for(let i=0;i<n;i++){const w=spawn();const part=pts.filter((_,k)=>k%n===i);
    if(!w){let k=0;const one=()=>{if(k>=part.length){onDone&&onDone();return;}__packHandle({cmd:'grid',cfg,pts:[part[k++]]},m=>m.type==='pt'&&onPt(m));setTimeout(one,20);};one();continue;}
    gridWs.push(w);w.onmessage=ev=>{if(ev.data.type==='pt')onPt(ev.data);else{w.terminate();if(--left===0)onDone&&onDone();}};w.onerror=()=>{via=Math.max(via,w.via+1);};w.postMessage({cmd:'grid',cfg,pts:part});}
}
function gridStop(){gridWs.forEach(w=>w.terminate());gridWs=[];}

/* ---------------- app ---------------- */
const meta=createEngine('rs50',{}), metaP=createEngine('p30b',{});
const engFor=p=>p==='p30b'?metaP:meta;
const ls={};
let userAmb=35, timer=null, timerB=null;
const App={
  FR,KI,SC,INPUTS,PACKS,REDUCED,Run,solve,grid,gridStop,
  cfg:{...BASE},cfgB:null,run:null,runB:null,prev:null,t:0,playing:!REDUCED,speed:60,sel:-1,hover:-1,busy:false,
  on(ev,fn){(ls[ev]=ls[ev]||new Set()).add(fn);return ()=>ls[ev].delete(fn);},
  emit(ev,x){if(ls[ev])for(const f of [...ls[ev]])f(x);},
  logs:p=>engFor(p||App.cfg.pack).LOGS,
  cycles(pack){const L=App.logs(pack);return Object.keys(L).filter(k=>pack==='p30b'||(k!=='o411'&&k!=='o531')).map(k=>({k,label:L[k].label,P:L[k].P})).concat([{k:'endu',label:PROF_NAMES.endu,P:null},{k:'const',label:PROF_NAMES.const,P:null}]);},
  cycleName(k,pack){const l=App.logs(pack)[k];return l?l.label:PROF_NAMES[k];},
  def(k,cfg){cfg=cfg||App.cfg;const d=createDefaults(cfg.pack);if(k==='amb')return App.temps(cfg.prof,cfg.pack).amb;return d[k];},
  source(k,pack){const d=engFor(pack||App.cfg.pack).PACKDEF[pack||App.cfg.pack][k];return d?d[1]:'';},
  val(k,cfg){cfg=cfg||App.cfg;return cfg[k]!==undefined?cfg[k]:App.def(k,cfg);},
  temps(prof,pack){const lg=App.logs(pack)[prof];const s=engFor(pack).startTemps(prof,userAmb);if(!s.logged&&pack==='p30b'&&lg&&lg.amb!==undefined)return {t0:lg.amb,amb:lg.amb,logged:false};return s;},
  // merge a change into a config, applying the sim's own rules for start temperature
  merge(cfg,patch){const c={...cfg,...patch};
    if('pack'in patch&&patch.pack!==cfg.pack){for(const i of INPUTS)if(i.k!=='amb'&&i.k!=='pscale'&&!(i.k in patch))delete c[i.k];if(c.pack==='rs50'&&(c.prof==='o411'||c.prof==='o531'))c.prof='o612';}
    if(c.prof!==cfg.prof||c.pack!==cfg.pack){if(!('amb'in patch)){const s=App.temps(c.prof,c.pack);c.amb=s.amb;c.t0=s.t0;}}
    if('amb'in patch){const s=App.logs(c.pack)[c.prof];c.t0=s&&s.meas?App.temps(c.prof,c.pack).t0:patch.amb;}
    for(const i of INPUTS)if(i.k!=='amb'&&c[i.k]!==undefined&&Math.abs(c[i.k]-App.def(i.k,c))<1e-9)delete c[i.k];
    return c;},
  set(patch){if('amb'in patch)userAmb=patch.amb;App.cfg=App.merge(App.cfg,patch);App.emit('cfg');clearTimeout(timer);App.busy=true;App.emit('status');timer=setTimeout(App.go,110);},
  setB(patch){App.cfgB=App.merge(App.cfgB||App.cfg,patch);App.emit('cfg');clearTimeout(timerB);timerB=setTimeout(App.goB,110);},
  go(){const old=App.run,frac=old?App.t/old.tEnd:0.52;
    if(App._pend&&App._pend!==old&&App._pend!==App.runB&&!App._pend.done)cancel(App._pend);
    App._pend=solve(App.cfg,(run,m)=>{
      if(run!==App._pend)return;
      if(App.run!==run&&run.ready){const o=App.run;if(o&&o!==run){App.prev=o;if(!o.done&&o!==App.runB)cancel(o);}App.run=run;App.busy=false;
        App.t=o&&o.tEnd===run.tEnd?App.t:frac*run.tEnd;if(App.sel>=run.NCELL||(o&&o.cfg.pack!==run.cfg.pack))App.sel=-1;App.emit('run',run);App.emit('sel');}
      App.emit('data',run);App.emit('status');});},
  goB(){if(!App.cfgB)return;const r=solve(App.cfgB,(run)=>{if(run!==App._pendB)return;if(App.runB!==run&&run.ready){App.runB=run;App.emit('runB',run);}App.emit('data',run);App.emit('status');});App._pendB=r;},
  dropB(){if(App._pendB&&App._pendB!==App.run&&App._pendB!==App._pend&&!App._pendB.done)cancel(App._pendB);App.runB=null;App._pendB=null;},
  seek(t){App.t=Math.max(0,Math.min(App.run?App.run.tEnd:0,t));App.emit('time');},
  play(on){if(on===undefined)on=!App.playing;if(on&&App.run&&App.t>=App.run.tEnd-0.5)App.t=0;App.playing=on;App.emit('play');},
  select(ci){App.sel=ci;App.emit('sel');},
  hot(){return App.run?App.run.val('coreCi',App.t):0;},
  focusCell(){return App.sel>=0?App.sel:App.hot();},
  status(){const r=App.run;if(!r)return {s:'Solving',f:0};if(App.busy)return {s:'Updating',f:0};if(!r.done)return {s:'Refining',f:r.cover/r.tEnd};return {s:'Solved',f:1};},
  phase(t){const p=App.run.e.PROF;if(t>=p.tEnd-0.5)return 'Finished';if(p.change>0&&t>=p.changeAt&&t<p.changeAt+p.change)return 'Driver change';if(p.change>0)return t<p.changeAt?'First stint':'Second stint';return 'Driving';},
};
const _d={};function createDefaults(p){return _d[p]||(_d[p]=(()=>{const e=createEngine(p,{});return {...e.P,pscale:1};})());}
let last=performance.now(),acc=0;
function loop(now){const dt=Math.min(0.1,(now-last)/1000);last=now;
  if(App.run&&App.playing){App.t+=dt*App.speed;if(App.t>=App.run.tEnd){App.t=App.run.tEnd;App.playing=false;App.emit('play');}App.emit('time');}
  App.emit('frame',dt);requestAnimationFrame(loop);}
requestAnimationFrame(loop);

/* ---------------- small helpers the UIs share ---------------- */
const U={
  time(s){s=Math.max(0,Math.round(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');},
  el(html){const t=document.createElement('template');t.innerHTML=html.trim();return t.content.firstElementChild;},
  sign(v,d){return (v>=0?'+':'−')+Math.abs(v).toFixed(d===undefined?1:d);},
  // size a canvas to its box and return a 2D context in CSS pixels
  ctx(cv){const d=Math.min(2,devicePixelRatio||1),w=cv.clientWidth,h=cv.clientHeight;const W=Math.max(1,Math.round(w*d)),H=Math.max(1,Math.round(h*d));if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H;}const c=cv.getContext('2d');c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);return {c,w,h};},
  line(c,pts,X,Y){c.beginPath();let on=false;for(const [x,y] of pts){on?c.lineTo(X(x),Y(y)):c.moveTo(X(x),Y(y));on=true;}c.stroke();},
  series(run,k,fine){const i=typeof k==='number'?k:KI[k],o=[];const L=fine?run.fine:run.list();for(const f of L)o.push([f.S[0],f.S[i]]);return o;},
  // drive-cycle power, kW, peak-held into n buckets so short spikes survive
  power(run,n){if(run._pw&&run._pw.length===n)return run._pw;const p=run.e.PROF,a=p.power?p.Pw:p.I,k=p.power?1e-3:0.48,o=[];for(let i=0;i<n;i++){let hi=0,lo=0;const s=Math.floor(i/n*a.length),e=Math.max(s+1,Math.floor((i+1)/n*a.length));for(let j=s;j<e;j++){if(a[j]>hi)hi=a[j];if(a[j]<lo)lo=a[j];}o.push([hi*k,lo*k]);}return run._pw=o;},
  scrub(el,toT){let on=false;const f=e=>{const r=el.getBoundingClientRect();App.seek(toT(e.clientX-r.left,r.width));};
    el.addEventListener('pointerdown',e=>{on=true;try{el.setPointerCapture(e.pointerId);}catch(_){}App.playing=false;App.emit('play');f(e);});el.addEventListener('pointermove',e=>{if(on)f(e);});for(const x of ['pointerup','pointercancel'])el.addEventListener(x,()=>{on=false;});
    el.tabIndex=0;el.setAttribute('role','slider');el.setAttribute('aria-label','Time');el.addEventListener('keydown',e=>{const s={ArrowLeft:-10,ArrowRight:10,PageDown:-60,PageUp:60}[e.key];if(s){e.preventDefault();App.seek(App.t+s);}else if(e.key==='Home')App.seek(0);else if(e.key==='End')App.seek(1e9);});},
  cycleOptions(pack,cur){return App.cycles(pack).map(c=>`<option value="${c.k}"${c.k===cur?' selected':''}>${c.label}</option>`).join('');},
  // a labelled range input bound to one config value; call .sync() when the config changes
  slider(k,o){o=o||{};const i={...INPUTS.find(x=>x.k===k),...o};const set=o.set||(v=>App.set({[k]:v})),get=o.get||(()=>App.val(k));const el=U.el(`<label class="sl"><span></span><output></output><input type="range" min="${i.min}" max="${i.max}" step="${i.step}"></label>`);
    el.querySelector('span').textContent=i.label;const r=el.querySelector('input'),u=el.querySelector('output');r.id='s-'+(o.id||k);const show=v=>{u.textContent=v.toFixed(i.d)+(i.unit==='×'?'×':' '+i.unit);r.style.setProperty('--p',((v-i.min)/(i.max-i.min)*100)+'%');};
    r.oninput=()=>{show(+r.value);set(+r.value);};el.sync=()=>{const v=get();if(document.activeElement!==r||Math.abs(+r.value-v)>i.step)r.value=v;show(v);};el.sync();return el;},
  playIcon(on){return on?'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 3h3v10H4zM9 3h3v10H9z" fill="currentColor"/></svg>':'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z" fill="currentColor"/></svg>';},
};
window.App=App;window.U=U;
})();
