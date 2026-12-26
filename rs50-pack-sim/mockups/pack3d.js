/* The 3D pack. PackView owns the renderer and camera; PackModel is one pack (cells, busbars, air) in its own scene, so two packs can share a camera.
   Cells are one instanced mesh with real 21700/18650 profiles. Node temperatures go to a texture, colour comes from a lookup strip. */
(function(){
"use strict";
if(!window.THREE)return;
const VR=8,VZ=28,TX=32,D=Math.PI/180;
const hex=h=>{const n=parseInt(h.slice(1),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];};
function inferno(t){const c=[[0.0002189403691192265,0.001651004631001012,-0.01948089843709184],[0.1065134194856116,0.5639564367884091,3.932712388889277],[11.60249308247187,-3.972853965665698,-15.9423941062914],[-41.70399613139459,17.43639888205313,44.35414519872813],[77.162935699427,-33.40235894210092,-81.80730925738993],[-71.31942824499214,32.62606426397723,73.20951985803202],[25.13112622477341,-12.24266895238567,-23.07032500287172]];
  const o=[0,0,0];for(let k=0;k<3;k++){let v=c[6][k];for(let i=5;i>=0;i--)v=c[i][k]+t*v;o[k]=Math.min(1,Math.max(0,v));}return o;}
const ramp=stops=>{const s=stops.map(hex);return t=>{t=Math.min(1,Math.max(0,t))*(s.length-1);const i=Math.min(s.length-2,Math.floor(t)),f=t-i;return s[i].map((v,k)=>v+f*(s[i+1][k]-v));};};
const MAPS={
  iron:t=>inferno(0.10+0.88*t),
  bench:t=>inferno(0.22+0.70*t),
  white:ramp(['#0d0d10','#3d3d44','#85858c','#cfcfd3','#ffffff']),
  arctic:ramp(['#0a1b3d','#154b8f','#2f8fd0','#9fd0e6','#f2e2b0','#f5a83c','#e4572e']),
  orange:ramp(['#ffffff','#fbdcc0','#f3ab73','#e07a2c','#bf5700','#7d3500','#3c1700']),
  diff:ramp(['#1c4fb4','#5b8be0','#b5cbee','#ededed','#f3b9ae','#e2654f','#a81e16']),
  terrain:ramp(['#6dbccb','#aedcb9','#ecec9f','#f7cb66','#ef9142','#d44f31','#8f1838']),
};
const css=c=>`rgb(${c.map(v=>Math.round(v*255)).join(',')})`;
const gradient=(name,dir)=>`linear-gradient(${dir||'90deg'},${Array.from({length:13},(_,i)=>css(MAPS[name](i/12))+' '+(i/12*100).toFixed(1)+'%').join(',')})`;
const colorAt=(name,t)=>css(MAPS[name](Math.max(0,Math.min(1,t))));

const LOOK={map:'iron',ground:'#101014',paint:1,sleeve:'#3b4048',steel:'#c9ccd1',rough:0.42,metal:0.0,coat:0.35,flat:0.45,glow:0,rim:0,rimColor:'#ffffff',bare:1,bands:0,bandInk:'#13242e',wind:0.10,env:0.42,key:0.85,fill:0.22,shadow:0.28,fog:0.86,air:'#ffffff',airAlpha:0.55,cell:28};

/* ---------------- geometry: one cell, as a lathe ---------------- */
function profile(R,L){const h=L/2;return [[0,-h],[R-1.3,-h],[R-0.45,-h+0.25],[R,-h+1.1],[R,-h/2],[R,0],[R,h/2],[R,h-5.4],[R-0.35,h-5.0],[R-1.05,h-4.4],[R-1.05,h-3.8],[R-0.35,h-3.2],[R,h-2.8],[R,h-0.9],[R-0.4,h-0.2],[R-1.2,h],[R-2.6,h],[R-3.0,h-0.5],[4.9,h-0.6],[4.5,h-0.2],[4.1,h+0.9],[3.6,h+1.15],[0,h+1.15]];}
function cellGeo(R,L,half,seg){
  const P=profile(R,L),pos=[],nor=[],rv=[],idx=[];const vOf=y=>Math.min(1,Math.max(0,(y+L/2)/L));
  const n=P.length,a0=half?Math.PI/2:0,al=half?Math.PI:Math.PI*2,S=half?Math.ceil(seg/2):seg;
  // normals per profile segment, so the crimp and shoulder stay crisp
  for(let i=0;i<n-1;i++){const [r0,y0]=P[i],[r1,y1]=P[i+1];const dx=r1-r0,dy=y1-y0,l=Math.hypot(dx,dy)||1,nr=dy/l,ny=-dx/l,b=pos.length/3;
    for(let s=0;s<=S;s++){const a=a0+s/S*al,sn=Math.sin(a),cs=Math.cos(a);for(const [r,y] of [[r0,y0],[r1,y1]]){pos.push(r*sn,y,r*cs);nor.push(nr*sn,ny,nr*cs);rv.push(r/R,vOf(y),0);}}
    for(let s=0;s<S;s++){const p=b+s*2;idx.push(p,p+2,p+1,p+1,p+2,p+3);}}
  if(half){const b=pos.length/3;for(let i=0;i<n;i++){const [r,y]=P[i];for(const s of [-1,1]){pos.push(s*r,y,0);nor.push(0,0,1);rv.push(s*r/R,vOf(y),1);}}
    for(let i=0;i<n-1;i++){const p=b+i*2;idx.push(p,p+1,p+2,p+1,p+3,p+2);}}
  const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('aRV',new THREE.Float32BufferAttribute(rv,3));g.setIndex(idx);return g;
}
const V_HEAD=`attribute vec3 aRV;attribute float aFlip,aTile,aState,aVert;uniform vec2 uAz;varying vec3 vRV;varying float vTile,vState;varying vec3 vVw;
vec3 cellTurn(vec3 p){p.xy*=aFlip;float a=mix(uAz.x,uAz.y,aVert)*uCutOn;float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}`;
const F_HEAD=`uniform sampler2D uTex,uLut;uniform vec2 uTexSize;uniform vec3 uSleeve,uSteel,uGround,uRimC,uBandC,uSelC;uniform float uPaint,uFlat,uGlow,uRim,uBands,uBare,uWind,uFog,uIso,uRaw;varying vec3 vRV;varying float vTile,vState;varying vec3 vVw;
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
vec3 lut(float t){return lin(texture2D(uLut,vec2(0.002+0.996*clamp(t,0.,1.),0.5)).rgb);}
float gBare,gHeat;vec3 gCol;`;
const F_COLOR=`
{float r=clamp(abs(vRV.x),0.,1.),v=clamp(vRV.y,0.,1.),cut=step(0.5,vRV.z);
float tl=floor(vTile+0.5),ty=floor((tl+0.5)/${TX}.),tx=tl-ty*${TX}.;
vec2 px=vec2(tx*${VR}.+0.5+r*${VR-1}.,ty*${VZ}.+0.5+v*${VZ-1}.);
float t=texture2D(uTex,px/uTexSize).r;gHeat=t;
vec3 h=lut(t);
if(uBands>0.5){float x=t*uBands,f=fract(x),w=max(fwidth(x),1e-4);h=lut((floor(x)+0.5)/uBands);float ln=1.-smoothstep(0.,1.4*w,min(f,1.-f));h=mix(h,lin(uBandC),ln*0.75*step(w,0.45)*step(0.02,w));}
if(uIso>=0.){float g=dot(h,vec3(.3,.6,.1));h=t>=uIso?h:vec3(g*0.55+0.012);}
float capM=step(0.9985,v)*step(r,0.46),neg=step(v,0.0015)*step(r,0.9),gask=step(0.985,v)*step(0.46,r)*step(r,0.80);
gBare=(1.-cut)*uBare*max(capM,neg);
vec3 col=mix(lin(uSleeve),h,uPaint);
col=mix(col,mix(lin(uSteel),h,0.28*uPaint),gBare);
col=mix(col,vec3(0.02),(1.-cut)*gask*uBare*0.85);
if(cut>0.5){col=mix(lin(uSleeve),h,max(uPaint,0.85));float wnd=0.5+0.5*sin(r*120.);col*=1.-uWind*wnd*step(0.12,r)*step(r,0.955);col*=mix(1.,0.45,smoothstep(0.955,0.975,r));col*=mix(1.,0.6,step(r,0.09));}
if(vState>0.5&&vState<1.5)col=mix(col,lin(uSelC),0.10);
if(vState>1.5&&vState<2.5)col=mix(col,vec3(1.),0.16);
gCol=col;diffuseColor.rgb=col*(1.-uFlat);}`;
const F_EMIS=`
totalEmissiveRadiance+=gCol*uFlat+lut(gHeat)*uGlow*pow(clamp(gHeat,0.,1.),2.2);
{float fr=pow(1.-abs(dot(normalize(vVw),normal)),2.6);totalEmissiveRadiance+=lin(uRimC)*fr*uRim*(1.-step(0.5,vRV.z));
if(vState>0.5&&vState<1.5)totalEmissiveRadiance+=lin(uSelC)*(0.10+0.95*pow(1.-abs(dot(normalize(vVw),normal)),1.6));}`;
const F_END=`
if(vState>2.5)gl_FragColor.rgb=mix(gl_FragColor.rgb,uGround,uFog);`;

let ENV=null;
function envMap(ren){if(ENV&&ENV.ren===ren)return ENV.t;const s=new THREE.Scene();s.background=new THREE.Color(0x3a3d42);
  const box=(x,y,z,w,h,d,i)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshBasicMaterial({color:new THREE.Color(i,i,i)}));m.position.set(x,y,z);s.add(m);};
  box(0,9,0,9,0.2,5,7);box(-9,4,3,0.2,5,7,3.2);box(9,3,-2,0.2,6,3,4.5);box(0,3,-10,10,2,0.2,1.8);box(0,-8,0,20,0.2,20,0.25);
  const g=new THREE.PMREMGenerator(ren),t=g.fromScene(s,0.03).texture;g.dispose();ENV={ren,t};return t;}

/* ---------------- one pack ---------------- */
class PackModel{
  constructor(view,run,look){this.view=view;this.look={...LOOK,...look};this.scene=new THREE.Scene();this.group=new THREE.Group();this.scene.add(this.group);
    this.cut=false;this.explode=0;this.spread=0;this.lo=30;this.hi=60;this.sel=-1;this.hover=-1;this.dimMod=-1;this.dimRow=-1;this._f=null;this.time=0;
    const L=this.look;this.key=new THREE.DirectionalLight(0xffffff,L.key);this.key.position.set(260,620,420);this.scene.add(this.key,this.key.target);
    this.hemi=new THREE.HemisphereLight(0xffffff,0x8a8d92,L.fill);this.scene.add(this.hemi);
    this.setGround(L.ground);this.setRun(run);}
  setGround(c){this.look.ground=c;this.scene.background=new THREE.Color(c);if(this.U)this.U.uGround.value.set(c);}
  setMap(name){this.look.map=name;if(!this.lutT){this.lutD=new Uint8Array(256*4);this.lutT=new THREE.DataTexture(this.lutD,256,1,THREE.RGBAFormat);this.lutT.magFilter=this.lutT.minFilter=THREE.LinearFilter;}
    for(let i=0;i<256;i++){const c=MAPS[name](i/255);for(let k=0;k<3;k++)this.lutD[i*4+k]=Math.round(c[k]*255);this.lutD[i*4+3]=255;}this.lutT.needsUpdate=true;if(this.U)this.U.uLut.value=this.lutT;}
  setRun(run){const same=this.run&&this.run.cfg.pack===run.cfg.pack;this.run=run;this._f=null;this.other=null;if(!same)this.build();else{this.place();}}
  build(){
    const e=this.run.e,N=e.NCELL,L=this.look,view=this.view;this.N=N;while(this.group.children.length){const c=this.group.children.pop();c.geometry&&c.geometry.dispose();c.material&&c.material.dispose();}
    const TW=VR*TX,TH=VZ*Math.ceil(N/TX);this.TW=TW;this.data=new Uint8Array(TW*TH*4);this.tex=new THREE.DataTexture(this.data,TW,TH,THREE.RGBAFormat);this.tex.magFilter=this.tex.minFilter=THREE.LinearFilter;
    this.setMap(L.map);
    const C=c=>({value:new THREE.Color(c)}),F=v=>({value:v});
    this.U={uTex:{value:this.tex},uLut:{value:this.lutT},uTexSize:{value:new THREE.Vector2(TW,TH)},uAz:{value:new THREE.Vector2()},uCutOn:F(this.cut?1:0),uSleeve:C(L.sleeve),uSteel:C(L.steel),uGround:C(L.ground),uRimC:C(L.rimColor),uBandC:C(L.bandInk),uSelC:C(L.selColor||'#ffffff'),uPaint:F(L.paint),uFlat:F(L.flat),uGlow:F(L.glow),uRim:F(L.rim),uBands:F(L.bands),uBare:F(L.bare),uWind:F(L.wind),uFog:F(L.fog),uIso:F(-1),uRaw:F(0)};
    const mat=new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:L.rough,metalness:L.metal,clearcoat:L.coat,clearcoatRoughness:0.28,envMap:envMap(view.ren),envMapIntensity:L.env,emissive:0x000000});
    mat.extensions={derivatives:true};
    mat.onBeforeCompile=s=>{Object.assign(s.uniforms,this.U);
      s.vertexShader='uniform float uCutOn;\n'+V_HEAD+'\n'+s.vertexShader.replace('#include <beginnormal_vertex>','vec3 objectNormal=cellTurn(normal);').replace('#include <begin_vertex>','vec3 transformed=cellTurn(position);vRV=aRV;vTile=aTile;vState=aState;').replace('#include <project_vertex>','#include <project_vertex>\nvVw=-mvPosition.xyz;');
      s.fragmentShader=F_HEAD+'\n'+s.fragmentShader.replace('#include <color_fragment>',F_COLOR).replace('#include <metalnessmap_fragment>','float metalnessFactor=mix(metalness,0.9,gBare);').replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness,0.32,gBare);').replace('#include <emissivemap_fragment>',F_EMIS).replace('#include <dithering_fragment>','#include <dithering_fragment>'+F_END);};
    this.mat=mat;const seg=N>500?20:L.cell;
    const mk=half=>{const g=cellGeo(e.GEO.R*1e3,e.GEO.L*1e3,half,seg);const f=(n,fn)=>{const a=new Float32Array(N);for(let i=0;i<N;i++)a[i]=fn(i);const b=new THREE.InstancedBufferAttribute(a,1);g.setAttribute(n,b);return b;};
      f('aTile',i=>i);f('aFlip',i=>e.cells[i].flip);f('aVert',i=>e.cells[i].vert?1:0);f('aState',()=>0);const m=new THREE.InstancedMesh(g,mat,N);m.frustumCulled=false;m.castShadow=!half;m.receiveShadow=false;this.group.add(m);return m;};
    this.full=mk(false);this.half=mk(true);this.full.visible=!this.cut;this.half.visible=this.cut;
    this.W=[];const G=e.GEO,dr=(G.rJ-G.rIn)/4,dz=G.Lj/10;for(let j=0;j<VZ;j++)for(let c=0;c<VR;c++)this.W.push(e.sampleW(c/(VR-1)*G.R,j/(VZ-1)*G.L,4,10,dr,dz,40,50,52));
    this.buildShadow();this.place();}
  buildShadow(){ // soft contact shadow: a blurred blob per module, cheap on phones
    const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');const im=x.createImageData(128,128);
    for(let j=0;j<128;j++)for(let i=0;i<128;i++){const u=Math.max(0,Math.abs(i-63.5)/63.5-0.55)/0.45,v=Math.max(0,Math.abs(j-63.5)/63.5-0.55)/0.45;const d=Math.max(0,1-Math.hypot(u,v));im.data[(j*128+i)*4+3]=255*d*d*(3-2*d);}
    x.putImageData(im,0,0);const t=new THREE.CanvasTexture(c);this.shT=t;this.sh=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:t,transparent:true,opacity:this.look.shadow,depthWrite:false,color:0x000000}),this.run.mods);this.sh.renderOrder=-1;this.sh.frustumCulled=false;if(this.look.shadow>0)this.group.add(this.sh);}
  modShift(m){return (m-(this.run.mods-1)/2)*this.explode;}
  pos(ci,out){const c=this.run.e.cells[ci],s=this.spread;out=out||new THREE.Vector3();const v=c.vert;return out.set(c.x*(1+0.9*s),v?c.y:c.y*(1+0.5*s),c.z+this.modShift(c.m));}
  place(){
    const e=this.run.e,N=this.N,M=new THREE.Matrix4(),Rx=new THREE.Matrix4().makeRotationX(Math.PI/2),p=new THREE.Vector3();
    const box=new THREE.Box3();this.mbox=Array.from({length:this.run.mods},()=>new THREE.Box3());const hl=e.GEO.L*500,R=e.GEO.R*1e3;
    for(let i=0;i<N;i++){this.pos(i,p);M.makeTranslation(p.x,p.y,p.z);const c=e.cells[i];if(!c.vert)M.multiply(Rx);this.full.setMatrixAt(i,M);this.half.setMatrixAt(i,M);
      const ex=c.vert?[R,hl,R]:[R,R,hl];const b=this.mbox[c.m];for(const s of [-1,1])b.expandByPoint(new THREE.Vector3(p.x+s*ex[0],p.y+s*ex[1],p.z+s*ex[2]));}
    for(const m of [this.full,this.half]){m.instanceMatrix.needsUpdate=true;const a=m.geometry.attributes.aFlip;for(let i=0;i<N;i++)a.array[i]=e.cells[i].flip;a.needsUpdate=true;}
    for(const b of this.mbox)box.union(b);this.box=box;
    const fl=box.min.y-3;this.mbox.forEach((b,m)=>{const s=b.getSize(new THREE.Vector3()),c=b.getCenter(new THREE.Vector3());M.makeScale(s.x*1.35,1,s.z*1.7);M.setPosition(c.x+8,fl,c.z+6);this.sh.setMatrixAt(m,M);});this.sh.instanceMatrix.needsUpdate=true;
    if(this.air)this.buildAir();if(this.bus)this.buildBus();this.state();}
  setCut(on){this.cut=on;this.U.uCutOn.value=on?1:0;this.full.visible=!on;this.half.visible=on;}
  setExplode(mm,spread){this.explode=mm;if(spread!==undefined)this.spread=spread;this.place();}
  state(){ // 0 plain, 1 selected, 2 hovered, 3 faded back
    const e=this.run.e;for(const m of [this.full,this.half]){const a=m.geometry.attributes.aState;for(let i=0;i<this.N;i++){const c=e.cells[i];let s=0;if(this.dimMod>=0&&c.m!==this.dimMod)s=3;if(this.selSet&&!this.selSet(c,i))s=3;if(i===this.hover)s=2;if(i===this.sel)s=1;a.array[i]=s;}a.needsUpdate=true;}}
  setSel(ci){if(ci!==this.sel){this.sel=ci;this.state();}}
  setHover(ci){if(ci!==this.hover){this.hover=ci;this.state();}}
  setRange(lo,hi){if(lo!==this.lo||hi!==this.hi){this.lo=lo;this.hi=hi;this._f=null;}}
  // paint the cells from one stored frame; with `ref`, paint the difference this − ref
  setFrame(f,ref){if(!f||(f===this._f&&ref===this._r))return;this._f=f;this._r=ref;const N=this.N,W=this.W,d=this.data,TW=this.TW,lo=this.lo,sp=1/(this.hi-this.lo),n=f.T.length/N,nr=ref?ref.T.length/N:0;
    const T=f.T,Q=ref&&ref.T;
    for(let c=0;c<N;c++){const tx=(c%TX)*VR,ty=Math.floor(c/TX)*VZ,o=c*n,q=c*nr;
      if(n===1&&(!ref||nr===1)){let v=T[o]/100-50;if(ref)v-=Q[q]/100-50;v=Math.max(0,Math.min(255,(v-lo)*sp*255));for(let j=0;j<VZ;j++)for(let k=0;k<VR;k++)d[((ty+j)*TW+tx+k)*4]=v;continue;}
      for(let j=0;j<VZ;j++)for(let k=0;k<VR;k++){const w=W[j*VR+k];let s=0;for(let i=0;i<w.length;i++){let v=T[o+(n===1?0:w[i][0])];if(ref)v-=Q[q+(nr===1?0:w[i][0])];s+=w[i][1]*v;}s=ref?s/100:s/100-50;d[((ty+j)*TW+tx+k)*4]=Math.max(0,Math.min(255,(s-lo)*sp*255));}}
    this.tex.needsUpdate=true;if(this.airM&&f.A){const a=this.airD,A=f.A;for(let i=0;i<A.length;i++){a[i*4]=Math.max(0,Math.min(255,(A[i]/100-50-lo)*sp*255));}this.airT.needsUpdate=true;}}
  /* air: short streaks that wind through the staggered bank, coloured by the solver's local air temperature */
  setAir(on){this.air=on;if(on&&!this.airM)this.buildAir();if(this.airM)this.airM.visible=on;}
  buildAir(){if(this.airM){this.group.remove(this.airM);this.airM.geometry.dispose();this.airM.material.dispose();}
    const e=this.run.e,LY=e.LAY,L=this.look,per=18,n=LY.mods*per,rnd=(()=>{let a=7;return()=>{a=(a*16807)%2147483647;return a/2147483647;};})();
    const b=new THREE.BoxGeometry(1,1,1,14,1,1),g=new THREE.InstancedBufferGeometry();g.index=b.index;g.setAttribute('position',b.attributes.position);
    const A=new Float32Array(n*4),B=new Float32Array(n*4),Lm=e.GEO.L*1e3,H=(LY.perRow-1)*LY.ST+LY.ST/2;let k=0;
    for(let m=0;m<LY.mods;m++){const c0=e.cells[m*LY.groups*LY.perRow],alt=c0.alt?1:0,vert=c0.vert?1:0;const bx=this.mbox[m],cz=(bx.min.z+bx.max.z)/2,cy=(bx.min.y+bx.max.y)/2;
      for(let i=0;i<per;i++){const lane=Math.floor(rnd()*(LY.perRow+0.0));A.set([rnd(),0.75+0.5*rnd(),lane*LY.ST-H/2,(rnd()-0.5)*Lm*0.86],k*4);B.set([m,alt,vert,vert?cz:cz],k*4);if(vert)A[k*4+3]+=0;k++;}
      this._cy=this._cy||[];this._cy[m]=cy;}
    g.setAttribute('aA',new THREE.InstancedBufferAttribute(A,4));g.setAttribute('aB',new THREE.InstancedBufferAttribute(B,4));g.instanceCount=n;
    this.airD=new Uint8Array(LY.mods*LY.groups*4);this.airT=new THREE.DataTexture(this.airD,LY.groups,LY.mods,THREE.RGBAFormat);this.airT.magFilter=this.airT.minFilter=THREE.LinearFilter;this._f=null;
    const tot=(LY.groups-1)*LY.SL*(1+0.9*this.spread);const vC=LY.vertLast?this._cy[LY.mods-1]:0;
    const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uT:{value:0},uTot:{value:tot},uSL:{value:LY.SL*(1+0.9*this.spread)},uST:{value:LY.ST},uYs:{value:1+0.5*this.spread},uVC:{value:vC},uAir:{value:this.airT},uLut:{value:this.lutT},uDim:this.U.uFog,uDimM:{value:-1},uA:{value:L.airAlpha},uTint:{value:new THREE.Color(L.air)},uHeat:{value:L.airHeat===undefined?1:L.airHeat},uM:{value:LY.mods}},
      vertexShader:`attribute vec4 aA,aB;uniform float uT,uTot,uSL,uST,uYs,uVC,uDimM;varying float vS,vX,vM,vD;
      void main(){float s=fract(aA.x+uT*aA.y*0.16);float xc=(s*1.5-0.75)*uTot;float x=xc+position.x*46.;float xl=mix(x,-x,aB.y);float inn=smoothstep(uTot*0.5+30.,uTot*0.5-4.,abs(x));
      float yl=(aA.z+uST*0.25+uST*0.25*cos(3.14159265*(xl+uTot*0.5)/uSL)*inn)*uYs;float y=mix(yl,-yl,aB.y);float w=0.75*(1.-abs(position.x)*1.1);
      vec3 p=aB.z<0.5?vec3(x,y+position.y*w,aB.w+aA.w+position.z*w*2.2):vec3(x,uVC+aA.w+position.y*w*2.2,aB.w+y+position.z*w);
      vS=position.x+0.5;vX=clamp((x+uTot*0.5)/uTot,0.,1.);vM=aB.x;vD=(uDimM>=0.&&abs(uDimM-aB.x)>0.5)?0.15:1.;vD*=smoothstep(0.75,0.62,abs(s*1.5-0.75));gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader:`uniform sampler2D uAir,uLut;uniform vec3 uTint;uniform float uA,uM,uHeat;varying float vS,vX,vM,vD;void main(){float t=texture2D(uAir,vec2(vX,(vM+0.5)/uM)).r;vec3 c=mix(uTint,texture2D(uLut,vec2(0.002+0.996*t,0.5)).rgb,uHeat);gl_FragColor=vec4(c,uA*vD*smoothstep(0.,1.,vS));}`});
    this.airM=new THREE.Mesh(g,mat);this.airM.frustumCulled=false;this.airM.renderOrder=3;this.airM.visible=!!this.air;this.group.add(this.airM);}
  /* busbars: one collector plate per series joint, schematic */
  setBus(on){this.bus=on;if(on&&!this.busM)this.buildBus();if(this.busM)this.busM.visible=on;}
  buildBus(){if(this.busM){this.group.remove(this.busM);this.busM.geometry.dispose();this.busM.material.dispose();}
    const e=this.run.e,LY=e.LAY,w=LY.SL*(1+0.9*this.spread)+13,h=((LY.perRow-1)*LY.ST+LY.ST/2)*(1+0.5*this.spread)+13,r=6;const s=new THREE.Shape();s.moveTo(-w/2+r,-h/2);s.lineTo(w/2-r,-h/2);s.quadraticCurveTo(w/2,-h/2,w/2,-h/2+r);s.lineTo(w/2,h/2-r);s.quadraticCurveTo(w/2,h/2,w/2-r,h/2);s.lineTo(-w/2+r,h/2);s.quadraticCurveTo(-w/2,h/2,-w/2,h/2-r);s.lineTo(-w/2,-h/2+r);s.quadraticCurveTo(-w/2,-h/2,-w/2+r,-h/2);
    for(let a=0;a<2;a++)for(let k=0;k<LY.perRow;k++){const H=(LY.perRow-1)*LY.ST+LY.ST/2,q=new THREE.Path();q.absellipse((a?1:-1)*LY.SL/2*(1+0.9*this.spread),(k*LY.ST+a*LY.ST/2-H/2)*(1+0.5*this.spread),4.6,4.6,0,Math.PI*2,true);s.holes.push(q);}
    const g=new THREE.ExtrudeGeometry(s,{depth:0.9,bevelEnabled:false,curveSegments:8});
    const mat=new THREE.MeshStandardMaterial({color:new THREE.Color('#d99a6c').convertSRGBToLinear(),metalness:0.92,roughness:0.34,envMap:envMap(this.view.ren),envMapIntensity:1.15});
    const list=[];for(let m=0;m<LY.mods;m++)for(let j=0;j<LY.groups-1;j++)list.push([m,j]);this.busM=new THREE.InstancedMesh(g,mat,list.length);this.busM.frustumCulled=false;
    const M=new THREE.Matrix4(),a=new THREE.Vector3(),b=new THREE.Vector3(),hl=e.GEO.L*500;
    list.forEach(([m,j],i)=>{const o=(m*LY.groups+j)*LY.perRow,c0=e.cells[o],c1=e.cells[o+LY.perRow];const f=LY.groups*LY.perRow*m;this.pos(o,a);this.pos(o+LY.perRow,b);const bx=this.mbox[m],cy=(bx.min.y+bx.max.y)/2,cz=(bx.min.z+bx.max.z)/2;
      const side=c0.flip,mir=((j%2)?-1:1)*(c0.alt?-1:1);M.identity();
      // mirrored plates are turned over, not scaled by −1, so their shading stays right
      if(!c0.vert){M.makeRotationX(mir<0?Math.PI:0);M.setPosition((a.x+b.x)/2,cy,cz+side*(hl+1.6)+(mir<0?0.9:0)-(side<0?0.9:0));}
      else{M.makeRotationX(mir<0?-Math.PI/2:Math.PI/2);M.setPosition((a.x+b.x)/2,cy+side*(hl+1.6)+(mir<0?0:0.9)-(side<0?0.9:0),cz);}
      this.busM.setMatrixAt(i,M);});
    mat.side=THREE.DoubleSide;this.busM.visible=!!this.bus;this.group.add(this.busM);}
  update(cam,target,dt){const d=cam.position.clone().sub(target);this.U.uAz.value.set(Math.atan2(d.x,-d.y),Math.atan2(d.x,d.z));if(this.airM&&this.air){this.airM.material.uniforms.uT.value+=dt;this.airM.material.uniforms.uDimM.value=this.dimMod;}}
  dispose(){this.group.traverse(o=>{o.geometry&&o.geometry.dispose();o.material&&o.material.dispose&&o.material.dispose();});this.tex.dispose();this.lutT.dispose();this.shT.dispose();}
}

/* ---------------- renderer, camera, picking ---------------- */
const VIEWS={iso:[0.56,0.43,0.72],top:[0.001,1,0.012],front:[0,0.02,1],side:[1,0.05,0.001],back:[0,0.02,-1],left:[-1,0.05,0.001],bottom:[0.001,-1,0.012],low:[0.45,0.16,0.88],hero:[0.72,0.36,0.6]};
class PackView{
  constructor(canvas,opt){opt=opt||{};this.cv=canvas;this.ren=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});this.ren.setPixelRatio(Math.min(devicePixelRatio||1,2));this.ren.outputEncoding=THREE.sRGBEncoding;this.ren.autoClear=false;
    this.cam=new THREE.PerspectiveCamera(opt.fov||24,1,10,12000);this.ctl=new THREE.OrbitControls(this.cam,canvas);Object.assign(this.ctl,{enableDamping:!App.REDUCED,dampingFactor:0.09,minDistance:160,maxDistance:6000,enablePan:true,rotateSpeed:0.7});
    this.pad={l:0,r:0,t:0,b:0};this.models=[];this.regions=null;this.zoom=opt.zoom||1;this.dir=new THREE.Vector3(...VIEWS[opt.view||'iso']).normalize();this.tgt=new THREE.Vector3();this.fresh=true;this.drag=false;
    this.ro=new ResizeObserver(()=>this.resize());this.ro.observe(canvas);
    let dn=null;canvas.addEventListener('pointerdown',e=>{dn=[e.clientX,e.clientY];this.fly=null;this.touched=true;});
    canvas.addEventListener('pointerup',e=>{if(dn&&Math.hypot(e.clientX-dn[0],e.clientY-dn[1])<6&&this.onPick)this.onPick(this.pick(e),e);dn=null;});
    canvas.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||e.buttons)return;if(this.onHover)this.onHover(this.pick(e),e);});canvas.addEventListener('pointerleave',e=>{if(this.onHover)this.onHover(-1,e);});
    canvas.addEventListener('wheel',()=>{this.fly=null;this.touched=true;},{passive:true});}
  add(run,look){const m=new PackModel(this,run,look);this.models.push(m);if(this.models.length===1)this.home(0);return m;}
  get m(){return this.models[0];}
  resize(){const w=this.cv.clientWidth,h=this.cv.clientHeight;if(!w||!h)return;this.w=w;this.h=h;this.ren.setSize(w,h,false);this.aspect();if(!this.touched)this.home(0);}
  aspect(split){const w=split?this.w/2:this.w;this.cam.aspect=w/this.h;const p=this.pad;if(!split&&(p.l||p.r||p.t||p.b))this.cam.setViewOffset(w,this.h,(p.r-p.l)/2,(p.b-p.t)/2,w,this.h);else this.cam.clearViewOffset();this.cam.updateProjectionMatrix();}
  // distance at which a box fills the free part of the canvas, looking along dir
  dist(box,dir,split){const W=split?this.w/2:this.w,H=this.h,fw=Math.max(80,W-this.pad.l-this.pad.r),fh=Math.max(80,H-this.pad.t-this.pad.b);const f=dir.clone().negate(),up=Math.abs(dir.y)>0.98?new THREE.Vector3(0,0,-1):new THREE.Vector3(0,1,0),r=new THREE.Vector3().crossVectors(f,up).normalize(),u=new THREE.Vector3().crossVectors(r,f),c=box.getCenter(new THREE.Vector3());
    const tv=Math.tan(this.cam.fov*D/2),ty=tv*fh/H,tx=tv*fw/H;let d=0;for(let i=0;i<8;i++){const p=new THREE.Vector3(i&1?box.max.x:box.min.x,i&2?box.max.y:box.min.y,i&4?box.max.z:box.min.z).sub(c);const z=p.dot(dir);d=Math.max(d,Math.abs(p.dot(r))/tx+z,Math.abs(p.dot(u))/ty+z);}
    return d*1.08/this.zoom;}
  goto(box,dir,ms){if(!this.w)return;const d=(dir||this.dir).clone().normalize();this.dir=d;const c=box.getCenter(new THREE.Vector3());const to=c.clone().add(d.clone().multiplyScalar(this.dist(box,d,this.split)));
    if(!ms||App.REDUCED){this.cam.position.copy(to);this.ctl.target.copy(c);this.ctl.update();this.fly=null;return;}
    this.fly={a:this.cam.position.clone().sub(this.ctl.target),b:to.clone().sub(c),ta:this.ctl.target.clone(),tb:c,t:0,ms};}
  home(ms,view){if(!this.models.length)return;this.goto(this.m.box,view?new THREE.Vector3(...VIEWS[view]):null,ms);}
  view(name,ms){this.touched=false;this.home(ms===undefined?500:ms,name);}
  focus(m,ms,name){const b=this.m.mbox[m];this.touched=true;this.goto(b,name?new THREE.Vector3(...VIEWS[name]):null,ms);}
  pick(e){const r=this.cv.getBoundingClientRect();let x=(e.clientX-r.left)/r.width*2-1;const y=-(e.clientY-r.top)/r.height*2+1;let md=this.m;if(this.split){const L=x<0;x=L?x*2+1:x*2-1;if(!L&&this.models[1])md=this.models[1];}else if(this.pickModel)md=this.pickModel(e.clientX-r.left);
    const ray=new THREE.Raycaster();ray.setFromCamera({x,y},this.cam);const o=ray.ray.origin,d=ray.ray.direction,E=md.run.e,R=E.GEO.R*1e3,hl=E.GEO.L*500,p=new THREE.Vector3();let best=1e9,hit=-1;
    for(let i=0;i<md.N;i++){md.pos(i,p);const v=E.cells[i].vert;const ax=v?'y':'z',b=v?'z':'y';const ox=o.x-p.x,ob=o[b]-p[b],oa=o[ax]-p[ax],dx=d.x,db=d[b],da=d[ax];const A=dx*dx+db*db,B=ox*dx+ob*db,C=ox*ox+ob*ob-R*R;const q=B*B-A*C;
      if(A>1e-9&&q>0){const t=(-B-Math.sqrt(q))/A;if(t>0&&t<best&&Math.abs(oa+t*da)<=hl){best=t;hit=i;}}
      if(Math.abs(da)>1e-6){const t=((da>0?-hl:hl)-oa)/da;if(t>0&&t<best){const X=ox+t*dx,Y=ob+t*db;if(X*X+Y*Y<=R*R){best=t;hit=i;}}}}
    return hit;}
  project(p){const v=p.clone().project(this.cam);let x=(v.x+1)/2*this.w;if(this.split)x/=2;return {x,y:(1-v.y)/2*this.h,z:v.z};}
  cellAt(ci,md){const m=md||this.m,p=m.pos(ci);const v=m.run.e.cells[ci].vert;return this.project(p);}
  render(dt){if(!this.w||!this.models.length)return;
    if(this.fly){const f=this.fly;f.t=Math.min(1,f.t+dt*1000/f.ms);const k=f.t<0.5?4*f.t**3:1-Math.pow(-2*f.t+2,3)/2;const la=f.a.length(),lb=f.b.length();const q=f.a.clone().normalize().lerp(f.b.clone().normalize(),k);if(q.lengthSq()<1e-4)q.x+=0.01;q.normalize().multiplyScalar(la+(lb-la)*k);const c=f.ta.clone().lerp(f.tb,k);this.ctl.target.copy(c);this.cam.position.copy(c).add(q);this.cam.lookAt(c);if(f.t>=1)this.fly=null;}
    this.ctl.update();for(const m of this.models)m.update(this.cam,this.ctl.target,dt);this.cam.updateMatrixWorld();
    const r=this.ren;
    if(this.regions){r.setScissorTest(true);for(const g of this.regions){if(g.w<=0)continue;r.setViewport(g.vx===undefined?0:g.vx,0,g.vw||this.w,this.h);r.setScissor(g.x,0,g.w,this.h);r.clear();r.render(g.m.scene,this.cam);}r.setScissorTest(false);}
    else{r.setViewport(0,0,this.w,this.h);r.clear();r.render(this.m.scene,this.cam);if(this.glow)this.glowPass();}}
  // glow: the scene again at quarter size, hot parts only, blurred and added back
  glowPass(){const r=this.ren,w=Math.max(2,Math.round(this.w/3)),h=Math.max(2,Math.round(this.h/3));let g=this._g;
    if(!g){const rt=()=>new THREE.WebGLRenderTarget(w,h,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});g=this._g={a:rt(),b:rt(),cam:new THREE.OrthographicCamera(-1,1,1,-1,0,1),s:new THREE.Scene()};
      g.m=new THREE.ShaderMaterial({uniforms:{t:{value:null},d:{value:new THREE.Vector2()},k:{value:0}},depthTest:false,depthWrite:false,vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform sampler2D t;uniform vec2 d;uniform float k;varying vec2 v;void main(){vec3 c=vec3(0.);float s=0.;for(int i=-8;i<=8;i++){float w=exp(-float(i*i)/28.);vec3 p=texture2D(t,v+d*float(i)).rgb;if(k<0.5)p*=smoothstep(0.10,0.55,dot(p,vec3(.45,.45,.1)));c+=p*w;s+=w;}gl_FragColor=vec4(c/s*(k>1.5?this_gain:1.),1.);}'.replace('this_gain',(this.glow).toFixed(2))});
      g.q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),g.m);g.q.frustumCulled=false;g.s.add(g.q);}
    if(g.a.width!==w||g.a.height!==h){g.a.setSize(w,h);g.b.setSize(w,h);}
    const pass=(src,dst,dx,dy,k)=>{g.m.uniforms.t.value=src;g.m.uniforms.d.value.set(dx,dy);g.m.uniforms.k.value=k;g.m.blending=k>1.5?THREE.AdditiveBlending:THREE.NoBlending;g.m.transparent=k>1.5;r.setRenderTarget(dst);r.render(g.s,g.cam);};
    r.setRenderTarget(g.a);r.clear();r.render(this.m.scene,this.cam);pass(g.a.texture,g.b,1.6/w,0,0);pass(g.b.texture,g.a,0,1.6/h,1);pass(g.a.texture,g.b,3.2/w,0,1);pass(g.b.texture,null,0,3.2/h,2);}
  setSplit(on){this.split=on;this.aspect(on);}
  dispose(){this.ro.disconnect();this.models.forEach(m=>m.dispose());this.ctl.dispose();ENV=null;if(this._g){this._g.a.dispose();this._g.b.dispose();}this.ren.dispose();if(this.ren.forceContextLoss)this.ren.forceContextLoss();}
}

/* axial section of one cell, drawn to a 2D canvas, scaled to its own min and max */
function section(cv,run,ci,t,map,fixed){const W=(section.W||(section.W={}))[run.cfg.pack]||(()=>{const e=run.e,G=e.GEO,dr=(G.rJ-G.rIn)/4,dz=G.Lj/10,o=[];for(let j=0;j<VZ;j++)for(let c=0;c<VR;c++)o.push(e.sampleW(c/(VR-1)*G.R,j/(VZ-1)*G.L,4,10,dr,dz,40,50,52));return section.W[run.cfg.pack]=o;})();
  const f=run.frame(t),n=f.T.length/run.NCELL,v=W.map(w=>w.reduce((s,[l,k])=>s+k*(f.T[ci*n+(n===1?0:l)]/100-50),0));let lo=Math.min(...v),hi=Math.max(...v);const rl=lo,rh=hi;if(fixed){[lo,hi]=fixed;}else if(hi-lo<0.05)hi=lo+0.05;
  const s=section.c||(section.c=document.createElement('canvas'));s.width=VR*2-1;s.height=VZ;const x=s.getContext('2d'),im=x.createImageData(s.width,VZ);
  for(let j=0;j<VZ;j++)for(let i=0;i<s.width;i++){const k=Math.abs(i-(VR-1)),c=MAPS[map]((v[(VZ-1-j)*VR+k]-lo)/(hi-lo)),o=(j*s.width+i)*4;im.data[o]=c[0]*255;im.data[o+1]=c[1]*255;im.data[o+2]=c[2]*255;im.data[o+3]=255;}
  x.putImageData(im,0,0);const {c,w,h}=U.ctx(cv);const cap=h*0.03,r=Math.min(6,w*0.08);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  c.fillStyle=css(MAPS[map]((v[(VZ-1)*VR]-lo)/(hi-lo)));c.fillRect(w*0.31,0,w*0.38,cap+2);c.save();c.beginPath();const y0=cap,H=h-cap,g=H*0.055;
  c.moveTo(r,y0);c.lineTo(w-r,y0);c.quadraticCurveTo(w,y0,w,y0+r);c.lineTo(w,y0+g);c.lineTo(w*0.955,y0+g+H*0.012);c.lineTo(w*0.955,y0+g+H*0.022);c.lineTo(w,y0+g+H*0.034);c.lineTo(w,h-r);c.quadraticCurveTo(w,h,w-r,h);c.lineTo(r,h);c.quadraticCurveTo(0,h,0,h-r);c.lineTo(0,y0+g+H*0.034);c.lineTo(w*0.045,y0+g+H*0.022);c.lineTo(w*0.045,y0+g+H*0.012);c.lineTo(0,y0+g);c.lineTo(0,y0+r);c.quadraticCurveTo(0,y0,r,y0);c.closePath();c.clip();
  c.drawImage(s,0.5,0.5,s.width-1,VZ-1,0,y0,w,H);c.restore();return [rl,rh];}
window.Pack3D={PackView,PackModel,MAPS,gradient,colorAt,section,VIEWS};
})();
