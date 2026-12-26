/* Switches between the five UIs. They all share one App, so the run, the time and the selected cell carry over. */
{
const UIS=window.UIS||{},ids=Object.keys(UIS),box=document.getElementById('ui'),why=document.getElementById('why');let off=null,cur=null;
const show=()=>{const id=ids.includes(location.hash.slice(1))?location.hash.slice(1):'bench';if(id===cur)return;
  if(off){try{off();}catch(e){console.error(e);}off=null;}box.textContent='';cur=id;
  document.querySelectorAll('#shell a').forEach(a=>{const on=a.hash==='#'+id;on?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current');if(on&&a.scrollIntoView)a.scrollIntoView({block:'nearest',inline:'center'});});
  why.textContent=UIS[id].why;const root=document.createElement('div');root.className='u-'+id;box.append(root);off=UIS[id].mount(root);};
if(!window.THREE||!window.Pack3D){box.innerHTML='<p class="fail">The 3D library did not load. Reload the page to try again.</p>';}
else{
  App.on('run',function first(){if(!cur)show();});
  // a new published version reloads the page: put the setup and the time back
  const hot=window.claude&&window.claude.hot,start=d=>{if(d&&d.cfg)App.cfg=d.cfg;App.go();if(d&&d.t>=0){const go=App.on('run',()=>{go();App.play(false);App.seek(d.t);});}};
  if(hot&&hot.snapshot)hot.snapshot(()=>({cfg:App.cfg,t:App.t}));
  hot&&hot.ready?hot.ready(start):start(hot&&hot.data);
  document.querySelectorAll('#shell a').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();history.replaceState(null,'',a.hash);show();}));
  addEventListener('hashchange',show);
  addEventListener('keydown',e=>{if(e.target.closest&&e.target.closest('input,select,textarea,dialog'))return;if(e.metaKey||e.ctrlKey||e.altKey)return;
    if(e.key>='1'&&e.key<=String(ids.length)){history.replaceState(null,'','#'+ids[+e.key-1]);show();}
    else if(e.key===' '&&!(e.target.closest&&e.target.closest('button,a,summary'))){e.preventDefault();App.play();}});
}
}
