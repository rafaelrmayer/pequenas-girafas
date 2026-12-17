export function setupAreas({stopAudio,clearImport}){
 const panels={atividades:document.getElementById('area-atividades'),historias:document.getElementById('historias'),apoios:document.getElementById('configuracoes'),responsaveis:document.getElementById('responsaveis')};
 const targets={inicio:'atividades',atividade:'atividades',frases:'atividades',historias:'historias',alfabeto:'atividades',configuracoes:'apoios',responsaveis:'responsaveis'};
 const headings={atividades:'activity-title',historias:'stories-title',apoios:'settings-title',responsaveis:'adult-title'};
 const activities=['atividade','frases','alfabeto'];
 let current='inicio';
 function activate(target,{focus=true}={}){
  if(!Object.hasOwn(targets,target))return;
  if(current==='responsaveis' && target!==current){
   clearImport();
   document.getElementById('delete-confirm').hidden=true;
   for(const group of panels.responsaveis.querySelectorAll('.adult-group'))group.open=false;
  }
  const area=targets[target];if(target==='historias')document.getElementById('story-editor').open=true;
  if(current!==target)stopAudio();
  current=target;
  for(const [id,panel] of Object.entries(panels))panel.hidden=id!==area;
  const single=activities.includes(target);
  if(target==='inicio'||target==='atividade')document.getElementById('word-options').open=!single;
  if(target==='inicio'||target==='frases')document.getElementById('phrase-options').open=!single;
  const back=document.getElementById('back-home');
  back.hidden=target==='inicio';
  document.getElementById('inicio').hidden=single;
  for(const id of activities){
   const panel=document.getElementById(id);
   panel.hidden=single&&id!==target;
   for(const heading of panel.querySelectorAll('h2,h3,h4,h5')){
    if(id===target)heading.setAttribute('aria-level',Number(heading.tagName[1])-1);
    else heading.removeAttribute('aria-level');
   }
  }
  for(const link of document.querySelectorAll('#bottom-nav a')){if(!single&&link.dataset.area===area)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');}
  const node=document.getElementById(target==='inicio'?'menu-title':
   single&&target!=='atividade'?target:headings[area]);
  if(focus)node.focus({preventScroll:true});
  const top=back.hidden?node:back;
  top.scrollIntoView({block:'start',behavior:'instant'});
 }
 document.addEventListener('click',event=>{
  const link=event.target.closest('a[href^="#"]');if(!link||event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  const target=link.getAttribute('href').slice(1);if(!targets[target])return;event.preventDefault();
  if(location.hash!=='#'+target)history.pushState(null,'','#'+target);
  activate(target);
 });
 const fromLocation=()=>activate(location.hash.slice(1)||'inicio');
 window.addEventListener('popstate',fromLocation);window.addEventListener('hashchange',fromLocation);
 const menu=document.getElementById('bottom-nav');
 menu.hidden=false;
 document.addEventListener("focusin",({target})=>{
  if(menu.contains(target)||!target.matches(":focus-visible"))return;
  requestAnimationFrame(()=>{
   if(document.activeElement!==target)return;
   const rect=target.getBoundingClientRect();
   const limit=menu.getBoundingClientRect().top-8;
   if(rect.bottom>limit && rect.height<limit)window.scrollBy({top:rect.bottom-limit,behavior:"instant"});
  });
 });
 if(typeof ResizeObserver==='function'){
  const picture=document.querySelector('#atividade .picture-card');
  function fitActivity(){
   if(menu.offsetHeight)document.documentElement.style.setProperty('--menu-height',menu.offsetHeight+'px');
   // Keep at least half of the usable height for letters and controls.
   const available=window.innerHeight-menu.offsetHeight;
   picture.parentElement.classList.toggle('scroll-picture',picture.offsetHeight*2>available);
  }
  const observer=new ResizeObserver(fitActivity);
  observer.observe(menu);
  observer.observe(picture);
  window.addEventListener('resize',fitActivity);
  fitActivity();
 }
 if(targets[location.hash.slice(1)])activate(location.hash.slice(1),{focus:false});
 return {activity(){activate('atividade');if(location.hash!=='#atividade')history.pushState(null,'','#atividade');}};
}
