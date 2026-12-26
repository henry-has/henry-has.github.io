/* 5 Contour: every design at once. The map is peak temperature over two inputs; your design is the pin. */
(window.UIS=window.UIS||{}).contour={why:'Design space: see every setup at once, drag the pin to the one you want',mount(root){
"use strict";
const off=[],on=(e,f)=>off.push(App.on(e,f)),$=s=>root.querySelector(s),$$=s=>[...root.querySelectorAll(s)];
// q > 0 packs more solver runs at the low end, where the surface bends most
const AX={cfm:{n:'Airflow per module',u:'CFM',lo:1,hi:15,q:0.62,d:1,fan:'on'},amb:{n:'Ambient',u:'°C',lo:15,hi:45,q:0,d:0},pscale:{n:'Power scale',u:'×',lo:0.6,hi:1.4,q:0,d:2},rscale:{n:'Heat factor',u:'×',lo:0.8,hi:1.8,q:0,d:2},uawall:{n:'Case walls',u:'W/K',lo:0,hi:15,q:0.4,d:1,fan:'off'}};
const N=7;let ax=App.cfg.fan==='on'?'cfm':'uawall',ay='amb',G=null,stage=0,limit=55,LO=30,HI=70,tok=0;
const at=(k,i)=>{const a=AX[k];const s=i/(N-1);return a.lo+(a.hi-a.lo)*((1-a.q)*s+a.q*s*s);},ix=(k,v)=>{const a=AX[k];const y=Math.max(0,Math.min(1,(v-a.lo)/(a.hi-a.lo))),b=1-a.q;return (a.q?(Math.sqrt(b*b+4*a.q*y)-b)/(2*a.q):y)*(N-1);};
root.innerHTML=`<div class="map"><h2></h2><div class="plot"><canvas aria-label="Map of peak temperature"></canvas><div class="hit" role="application" aria-label="Design pin. Arrow keys move it." tabindex="0"></div><div class="pin"><svg viewBox="0 0 34 46" aria-hidden="true"><path d="M17 45C17 45 3 27 3 16a14 14 0 0 1 28 0c0 11-14 29-14 29z" fill="#c40f70" stroke="#fff" stroke-width="2.5"/><circle cx="17" cy="16" r="5" fill="#fff"/></svg><b></b></div><select class="ax y" aria-label="Vertical axis"></select><select class="ax x" aria-label="Horizontal axis"></select></div></div>
<div class="pack"><canvas aria-label="3D pack with temperature contours on the cells. Drag to orbit."></canvas><div class="set"><select id="c-pack" aria-label="Pack"><option value="rs50">2026 RS50 pack</option><option value="p30b">2025 P30B pack</option></select><select id="c-prof" aria-label="Drive cycle"></select><button type="button" data-f="on">Fans</button><button type="button" data-f="off">Passive</button></div><div class="leg"></div><div class="tm"><button class="pl" type="button" aria-label="Play or pause"></button><input id="c-t" type="range" min="0" max="1000" aria-label="Time"><span></span></div></div>
<div class="prof"><p class="ask"><label for="c-lim">Keep every core under</label><input id="c-lim" type="range" min="40" max="60" step="1"><output></output></p><p class="ans"></p><div class="cut"><canvas></canvas></div></div>`;
const view=new Pack3D.PackView($('.pack canvas'),{view:'iso',fov:22});const m=view.add(App.run,{map:'terrain',ground:'#fbfbf2',flat:0.50,rough:0.28,coat:0.9,key:0.85,fill:0.3,env:0.42,shadow:0.22,bandInk:'#6b2f08',selColor:'#c40f70',steel:'#e2e4df'});m.setExplode(26);
if(root.clientWidth<=900)view.ctl.enableZoom=false;

/* solver grid: 16 runs for a rough map, then the other 33 */
function compute(){const my=++tok;G=null;stage=0;const c={...App.cfg};delete c[ax];delete c[ay];const lg=App.logs(c.pack)[c.prof],logged=lg&&lg.meas;const V=Array.from({length:N},()=>new Array(N).fill(null)),P=[];
  const patch=(i,j)=>{const p={[ax]:at(ax,i),[ay]:at(ay,j)};if('amb'in p&&!logged)p.t0=p.amb;return p;};const rough=[],rest=[];for(let j=0;j<N;j++)for(let i=0;i<N;i++)(i%2===0&&j%2===0?rough:rest).push({i,j,patch:patch(i,j)});
  let n=0;App.grid(c,rough.concat(rest),q=>{if(my!==tok)return;V[q.j][q.i]=q.peak;n++;if(n>=rough.length&&stage===0&&rough.every(r=>V[r.j][r.i]!==null)){G=fill(V);stage=1;scale();}if(n===N*N){G=V;stage=2;scale();}dirtyMap=true;});dirtyMap=true;}
function fill(V){const o=V.map(r=>r.slice());for(let j=0;j<N;j+=2)for(let i=1;i<N;i+=2)if(o[j][i]===null)o[j][i]=(o[j][i-1]+o[j][i+1])/2;for(let j=1;j<N;j+=2)for(let i=0;i<N;i++)if(o[j][i]===null)o[j][i]=(o[j-1][i]+o[j+1][i])/2;return o;}
function scale(){let a=1e9,b=-1e9;for(const r of G)for(const v of r){a=Math.min(a,v);b=Math.max(b,v);}LO=Math.floor(a/10)*10;HI=Math.max(LO+30,Math.ceil(b/10)*10);bands();}
function bands(){m.setRange(LO,HI);m.U.uBands.value=(HI-LO)/2;const k=(HI-LO)/10,o=[];for(let i=0;i<k;i++)o.push(`<span><i style="background:${Pack3D.colorAt('terrain',(i+.5)/k)}"></i>${(LO+(HI-LO)*i/k).toFixed(0)}°</span>`);$('.leg').innerHTML=o.join('')+`<span><i style="border:0"></i>${HI}°</span>`;}
// Catmull-Rom through the solver runs
const cr=(a,b,c,d,t)=>b+0.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
function look(u,v){if(!G)return NaN;const i=Math.min(N-2,Math.floor(u)),j=Math.min(N-2,Math.floor(v)),fx=u-i,fy=v-j,g=(x,y)=>{x=Math.max(-1,Math.min(N,x));y=Math.max(0,Math.min(N-1,y));if(x<0)return 2*G[y][0]-G[y][1];if(x>N-1)return 2*G[y][N-1]-G[y][N-2];return G[y][x];};
  const row=y=>cr(g(i-1,y),g(i,y),g(i+1,y),g(i+2,y),fx);const r=[-1,0,1,2].map(q=>{const y=j+q;return y<0?2*row(0)-row(1):y>N-1?2*row(N-1)-row(N-2):row(y);});return cr(r[0],r[1],r[2],r[3],fy);}
const peak=(x,y)=>look(ix(ax,x),ix(ay,y));
const cur=k=>App.val(k);

/* map drawing */
const mc=$('.plot canvas'),box={l:58,r:22,t:42,b:66};let field=null;
const Xp=(v,w)=>box.l+(v-AX[ax].lo)/(AX[ax].hi-AX[ax].lo)*(w-box.l-box.r),Yp=(v,h)=>h-box.b-(v-AX[ay].lo)/(AX[ay].hi-AX[ay].lo)*(h-box.t-box.b);
function map(){const {c,w,h}=U.ctx(mc),x1=w-box.r,y1=h-box.b,pw=x1-box.l,ph=y1-box.t;if(pw<50||ph<50)return;const hit=$('.hit');Object.assign(hit.style,{left:box.l+'px',top:box.t+'px',width:pw+'px',height:ph+'px'});
  c.fillStyle='#fbfbf2';c.fillRect(box.l,box.t,pw,ph);c.font='600 14px Overpass, system-ui, sans-serif';
  if(G){const nx=96,ny=80,F=[];for(let j=0;j<=ny;j++){const r=[];const yv=AX[ay].lo+(AX[ay].hi-AX[ay].lo)*j/ny;for(let i=0;i<=nx;i++)r.push(peak(AX[ax].lo+(AX[ax].hi-AX[ax].lo)*i/nx,yv));F.push(r);}field=F;
    const px=i=>box.l+i/nx*pw,py=j=>y1-j/ny*ph;
    // flat colour between 2 °C contours, painted low to high so the edges are clean
    const poly=(lv,col)=>{c.fillStyle=col;c.beginPath();for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const v=[F[j][i],F[j][i+1],F[j+1][i+1],F[j+1][i]];if(Math.max(...v)<lv)continue;const P=[[px(i),py(j)],[px(i+1),py(j)],[px(i+1),py(j+1)],[px(i),py(j+1)]],o=[];for(let k=0;k<4;k++){const a=v[k],b=v[(k+1)%4],A=P[k],B=P[(k+1)%4];if(a>=lv)o.push(A);if((a>=lv)!==(b>=lv)){const t=(lv-a)/(b-a);o.push([A[0]+t*(B[0]-A[0]),A[1]+t*(B[1]-A[1])]);}}if(o.length>2){c.moveTo(o[0][0],o[0][1]);for(let k=1;k<o.length;k++)c.lineTo(o[k][0],o[k][1]);c.closePath();}}c.fill();c.strokeStyle=col;c.lineWidth=0.7;c.stroke();};
    for(let v=LO;v<HI;v+=2)poly(v,Pack3D.colorAt('terrain',(v+1-LO)/(HI-LO)));
    const seg=lv=>{const S=[];for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const v=[F[j][i],F[j][i+1],F[j+1][i+1],F[j+1][i]],P=[[px(i),py(j)],[px(i+1),py(j)],[px(i+1),py(j+1)],[px(i),py(j+1)]],o=[];for(let k=0;k<4;k++){const a=v[k],b=v[(k+1)%4];if((a>=lv)!==(b>=lv)){const t=(lv-a)/(b-a),A=P[k],B=P[(k+1)%4];o.push([A[0]+t*(B[0]-A[0]),A[1]+t*(B[1]-A[1])]);}}for(let k=0;k+1<o.length;k+=2)S.push([o[k],o[k+1]]);}return S;};
    const stroke=(S,col,lw)=>{c.strokeStyle=col;c.lineWidth=lw;c.lineCap='round';c.beginPath();for(const [a,b] of S){c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);}c.stroke();};
    const pX=Xp(cur(ax),w),pY=Yp(cur(ay),h);const label=(S,t,col,at,bg)=>{if(!S.length)return;let b=null,bd=1e9;for(const s of S){const d=Math.abs(s[0][0]-(box.l+pw*at))+Math.abs(s[0][1]-(box.t+ph*0.5))*0.25+(s[0][0]>pX-110&&s[0][0]<pX+170&&s[0][1]>pY-70&&s[0][1]<pY+26?1e4:0);if(d<bd&&s[0][1]>box.t+14&&s[0][1]<y1-14){bd=d;b=s;}}if(!b)return;const tw=c.measureText(t).width;c.fillStyle=bg||'rgba(251,251,242,.88)';c.fillRect(Math.min(x1-tw-10,Math.max(box.l+2,b[0][0]-tw/2-5)),b[0][1]-9,tw+10,18);c.fillStyle=col;c.textAlign='left';c.textBaseline='middle';c.fillText(t,Math.min(x1-tw-5,Math.max(box.l+7,b[0][0]-tw/2)),b[0][1]+1.5);};
    const LB=[];for(let v=LO+2;v<HI;v+=2){const big=v%10===0,S=seg(v);stroke(S,'#8f4513',big?1.8:0.7);if(big&&v!==60&&v!==limit)LB.push([S,v+'°']);}
    LB.forEach(([S,t],i)=>label(S,t,'#6b2f08',0.62));
    // past the limit: hatched
    c.save();c.beginPath();for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)if(F[j][i]>=60&&F[j][i+1]>=60&&F[j+1][i]>=60)c.rect(px(i)-.3,py(j+1)-.3,pw/nx+.6,ph/ny+.6);c.clip();c.strokeStyle='rgba(19,36,46,.42)';c.lineWidth=1.2;c.beginPath();for(let q=-ph;q<pw;q+=9){c.moveTo(box.l+q,y1);c.lineTo(box.l+q+ph,box.t);}c.stroke();c.restore();
    const S6=seg(60);stroke(S6,'#fbfbf2',6);stroke(S6,'#13242e',3);if(limit!==60){const SL=seg(limit);c.setLineDash([]);stroke(SL,'#fbfbf2',6);stroke(SL,'#c40f70',3);label(SL,`your ${limit}° line`,'#fff',0.34,'#c40f70');}label(S6,'60° limit','#fff',0.22,'#13242e');
    const X=Xp(cur(ax),w),Y=Yp(cur(ay),h);c.strokeStyle='#13242e';c.lineWidth=1;c.setLineDash([2,4]);c.beginPath();c.moveTo(box.l,Y);c.lineTo(x1,Y);c.moveTo(X,box.t);c.lineTo(X,y1);c.stroke();c.setLineDash([]);
  }else{c.fillStyle='#45565f';c.textAlign='center';c.textBaseline='middle';c.fillText('Surveying 49 designs',box.l+pw/2,box.t+ph/2);}
  c.strokeStyle='#13242e';c.lineWidth=2;c.strokeRect(box.l,box.t,pw,ph);c.fillStyle='#13242e';c.font='600 14px Overpass, system-ui, sans-serif';
  const tick=k=>{const a=AX[k],s=k==='amb'?5:k==='pscale'||k==='rscale'?0.2:k==='cfm'?2:3,o=[];for(let v=Math.ceil(a.lo/s-1e-6)*s;v<=a.hi+1e-6;v+=s)o.push(+v.toFixed(2));return o;};
  c.textAlign='center';c.textBaseline='top';for(const v of tick(ax)){const x=Xp(v,w);c.fillRect(x-.75,y1,1.5,6);c.fillText(v,x,y1+11);}c.textAlign='right';c.textBaseline='middle';for(const v of tick(ay)){const y=Yp(v,h);c.fillRect(box.l-6,y-.75,6,1.5);c.fillText(v,box.l-11,y+1);}
  pin();}
function pin(){const w=mc.clientWidth,h=mc.clientHeight,x=Xp(Math.max(AX[ax].lo,Math.min(AX[ax].hi,cur(ax))),w),y=Yp(Math.max(AX[ay].lo,Math.min(AX[ay].hi,cur(ay))),h);const p=$('.pin');p.style.transform=`translate(${x}px,${y}px)`;p.classList.toggle('flip',x>w-150);const v=G?peak(cur(ax),cur(ay)):App.run.peak().v;p.querySelector('b').textContent=v.toFixed(1)+' °C';}
const hit=$('.hit');let dr=false;const put=e=>{const r=hit.getBoundingClientRect(),a=AX[ax],b=AX[ay],fx=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),fy=1-Math.max(0,Math.min(1,(e.clientY-r.top)/r.height));mv(a.lo+fx*(a.hi-a.lo),b.lo+fy*(b.hi-b.lo));};
function mv(x,y){const q=(k,v)=>{const s=k==='amb'?0.5:k==='cfm'||k==='uawall'?0.1:0.01;return +Math.max(AX[k].lo,Math.min(AX[k].hi,Math.round(v/s)*s)).toFixed(3);};App.set({[ax]:q(ax,x),[ay]:q(ay,y)});}
hit.addEventListener('pointerdown',e=>{dr=true;hit.setPointerCapture(e.pointerId);put(e);});hit.addEventListener('pointermove',e=>{if(dr)put(e);});for(const x of ['pointerup','pointercancel'])hit.addEventListener(x,()=>{dr=false;});
hit.addEventListener('keydown',e=>{const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];if(d){e.preventDefault();mv(cur(ax)+d[0]*(AX[ax].hi-AX[ax].lo)/40,cur(ay)+d[1]*(AX[ay].hi-AX[ay].lo)/30);}});

/* the answer: smallest move along x that meets the target, and the cross-section it comes from */
const fmt=(k,v)=>AX[k].u==='×'?`${v.toFixed(2)}× ${AX[k].n.toLowerCase()}`:k==='amb'?`${v.toFixed(0)} °C`:`${v.toFixed(AX[k].d)} ${AX[k].u}`;
function solveFor(k,other){const a=AX[k],f=v=>k===ax?peak(v,cur(ay)):peak(cur(ax),v);const n=200;let prev=f(a.lo);for(let i=1;i<=n;i++){const v=a.lo+(a.hi-a.lo)*i/n,q=f(v);if((prev-limit)*(q-limit)<=0&&prev!==q)return a.lo+(a.hi-a.lo)*(i-1+(limit-prev)/(q-prev))/n;prev=q;}return null;}
function answer(){const v=G?peak(cur(ax),cur(ay)):App.run.peak().v,h=60-v;$('h2').textContent=`${fmt(ay,cur(ay))} and ${fmt(ax,cur(ax))}: the hottest core peaks ${Math.abs(h).toFixed(1)} °C ${h>=0?'under':'over'} the limit`;$('.ask output').textContent=limit+' °C';if(!G){$('.ans').textContent='Working it out.';return;}
  const x=solveFor(ax),y=solveFor(ay),ok=v<=limit,A=$('.ans');const dir=k=>k==='cfm'||k==='uawall'?'at least':'no more than';const p=[];
  p.push(x===null?(ok?`At ${fmt(ay,cur(ay))} the whole ${AX[ax].n.toLowerCase()} range holds it`:`At ${fmt(ay,cur(ay))} nothing in the ${AX[ax].n.toLowerCase()} range gets there`):`At ${fmt(ay,cur(ay))} you need ${dir(ax)} <b>${fmt(ax,x)}</b>`);p.push(y===null?'':`with ${fmt(ax,cur(ax))} it holds up to <b>${fmt(ay,y)}</b>`);A.innerHTML=(ok?'You are there. ':'Not yet. ')+p.filter(Boolean).join('; ')+'.';}
const pc=$('.cut canvas');function cut(){const {c,w,h}=U.ctx(pc);if(!G)return;const l=38,r=w-12,t=10,b=h-24,a=AX[ax],X=v=>l+(v-a.lo)/(a.hi-a.lo)*(r-l),S=[];for(let i=0;i<=120;i++){const v=a.lo+(a.hi-a.lo)*i/120;S.push([v,peak(v,cur(ay))]);}
  let lo=Math.min(...S.map(s=>s[1]),limit)-3,hi=Math.max(...S.map(s=>s[1]),62)+1;const Y=v=>t+(hi-v)/(hi-lo)*(b-t);
  c.save();c.beginPath();c.moveTo(X(a.lo),b);S.forEach(s=>c.lineTo(X(s[0]),Y(s[1])));c.lineTo(X(a.hi),b);c.closePath();c.clip();for(let v=Math.floor(lo/2)*2;v<hi;v+=2){c.fillStyle=Pack3D.colorAt('terrain',(v+1-LO)/(HI-LO));c.fillRect(l,Y(v+2),r-l,Y(v)-Y(v+2)+.5);}c.restore();
  c.strokeStyle='#8f4513';c.lineWidth=2;U.line(c,S,X,Y);c.font='600 14px Overpass, system-ui, sans-serif';c.textBaseline='middle';
  c.strokeStyle='#13242e';c.lineWidth=2;c.beginPath();c.moveTo(l,Y(60));c.lineTo(r,Y(60));c.stroke();if(limit!==60){c.strokeStyle='#c40f70';c.beginPath();c.moveTo(l,Y(limit));c.lineTo(r,Y(limit));c.stroke();}
  c.fillStyle='#13242e';c.textAlign='right';c.fillText('60°',l-6,Y(60)+1);if(limit!==60&&Math.abs(Y(limit)-Y(60))>13){c.fillStyle='#c40f70';c.fillText(limit+'°',l-6,Y(limit)+1);}
  const v=peak(cur(ax),cur(ay));c.fillStyle='#fff';c.beginPath();c.arc(X(cur(ax)),Y(v),7.5,0,7);c.fill();c.fillStyle='#c40f70';c.beginPath();c.arc(X(cur(ax)),Y(v),5.5,0,7);c.fill();
  c.fillStyle='#45565f';c.textBaseline='alphabetic';c.textAlign='left';c.fillText(`${a.lo} ${a.u}`,l,h-5);c.textAlign='right';c.fillText(`${a.hi} ${a.u}`,r,h-5);c.textAlign='center';c.fillText(`Peak core along the ${fmt(ay,cur(ay))} line`,(l+r)/2,h-5);}

/* controls */
const axes=()=>{for(const [s,k,o] of [['.ax.x',ax,ay],['.ax.y',ay,ax]]){$(s).innerHTML=Object.entries(AX).filter(([q,a])=>q!==o&&(!a.fan||a.fan===App.cfg.fan)).map(([q,a])=>`<option value="${q}"${q===k?' selected':''}>${a.n}, ${a.u}</option>`).join('');}};
$('.ax.x').onchange=e=>{ax=e.target.value;axes();compute();};$('.ax.y').onchange=e=>{ay=e.target.value;axes();compute();};
$('#c-lim').value=limit;$('#c-lim').oninput=e=>{limit=+e.target.value;dirtyMap=true;};
$('#c-pack').onchange=e=>App.set({pack:e.target.value});$('#c-prof').onchange=e=>App.set({prof:e.target.value});$$('[data-f]').forEach(b=>b.onclick=()=>App.set({fan:b.dataset.f}));
// the map only needs re-solving when something off its two axes changes
let sig='';function sync(){$('#c-pack').value=App.cfg.pack;$('#c-prof').innerHTML=U.cycleOptions(App.cfg.pack,App.cfg.prof);$$('[data-f]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.f===App.cfg.fan));
  const f=App.cfg.fan;if(AX[ax].fan&&AX[ax].fan!==f)ax=f==='on'?'cfm':'uawall';if(AX[ay].fan&&AX[ay].fan!==f)ay=f==='on'?'cfm':'uawall';const c={...App.cfg};for(const k of [ax,ay,'t0'])delete c[k];const s=JSON.stringify(c);if(s!==sig){sig=s;axes();compute();}dirtyMap=true;}
const icon=()=>{$('.pl').innerHTML=U.playIcon(App.playing);};$('.pl').onclick=()=>App.play();$('#c-t').oninput=e=>{App.play(false);App.seek(e.target.value/1000*App.run.tEnd);};
view.onHover=ci=>m.setHover(ci);
let dirtyMap=true,n=0;const pads=()=>{view.pad={l:10,r:10,t:56,b:root.clientWidth<=640?112:64};view.aspect();if(!view.touched)view.home(0);};
on('run',r=>{const pk=m.run.cfg.pack!==r.cfg.pack;m.setRun(r);if(pk){view.touched=false;pads();}bands();dirtyMap=true;});on('cfg',sync);on('play',icon);on('data',()=>{if(!G)dirtyMap=true;});
on('frame',dt=>{m.setFrame(App.run.frame(App.t));view.render(dt);if(++n%3===0){if(dirtyMap){dirtyMap=false;map();cut();answer();}if(document.activeElement!==$('#c-t')||App.playing)$('#c-t').value=App.t/App.run.tEnd*1000;$('.tm span').textContent=U.time(App.t);}});
const ro=new ResizeObserver(()=>{pads();dirtyMap=true;});ro.observe(root);
App.play(false);App.seek(App.run.peak().t);bands();sync();icon();pads();
return ()=>{off.forEach(f=>f());App.gridStop();tok++;ro.disconnect();view.dispose();};
}};
