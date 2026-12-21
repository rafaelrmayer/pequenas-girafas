export function setupAreas({stopAudio,gate,onLeaveAdult}){
 const panels={atividades:document.getElementById('area-atividades'),historias:document.getElementById('historias'),apoios:document.getElementById('configuracoes'),responsaveis:document.getElementById('responsaveis')};
 const targets={atividade:'atividades',frases:'atividades',historias:'historias',alfabeto:'atividades',configuracoes:'apoios',responsaveis:'responsaveis'};
 const headings={atividades:'activity-title',historias:'stories-title',apoios:'settings-title',responsaveis:'adult-title'};
 const scroll={atividades:0,historias:0,apoios:0,responsaveis:0},lastFocus={};
 let current='atividades',currentTarget='atividade',epoch=0,awaitingAdult=false;
 function activate(target,{restore=false,focus=true}={}){
  const area=targets[target];if(!area)return;if(target==='historias')document.getElementById('story-editor').open=true;
  if(current!==area){
   scroll[current]=window.scrollY;stopAudio();
   if(current==='responsaveis')onLeaveAdult?.();
  }
  for(const [id,panel] of Object.entries(panels))panel.hidden=id!==area;
  document.querySelector('.intro').hidden=area!=='atividades';current=area;currentTarget=target;
  for(const link of document.querySelectorAll('#bottom-nav a')){if(link.dataset.area===area)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');}
  const previous=restore&&lastFocus[area]?.isConnected&&!lastFocus[area].disabled&&!lastFocus[area].closest('[hidden]')?lastFocus[area]:null;
  const node=previous||document.getElementById(area==='atividades'&&target!=='atividade'?target:headings[area]);
  if(focus)node?.focus({preventScroll:true});
  if(restore)window.scrollTo({top:scroll[area],behavior:'instant'});else node?.scrollIntoView({block:'start',behavior:'instant'});
 }
 async function navigate(target,{restore=false,focus=true,push=false}={}){
  if(!targets[target])return;
  if(target==='responsaveis'&&current!=='responsaveis'){
   if(awaitingAdult)return;
   const token=++epoch;
   awaitingAdult=true;
   const allowed=await gate.request('Esta área contém registros, configurações e cópias de segurança. Peça ajuda a um responsável.');
   if(token!==epoch)return;
   awaitingAdult=false;
   // Opening via hash, refresh or history must pass the same gate.
   if(!allowed){
    if(location.hash==='#responsaveis')history.replaceState(null,'','#'+currentTarget);
    return;
   }
  }else if(target!=='responsaveis'){
   epoch++;awaitingAdult=false;gate.cancel();
  }
  if(push&&location.hash!=='#'+target)history.pushState(null,'','#'+target);
  activate(target,{restore,focus:target==='responsaveis'||focus});
 }
 document.addEventListener('focusin',event=>{for(const [area,panel] of Object.entries(panels))if(panel.contains(event.target))lastFocus[area]=event.target;});
 document.addEventListener('click',event=>{
  const link=event.target.closest('a[href^="#"]');if(!link||event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  const target=link.getAttribute('href').slice(1);if(!targets[target])return;event.preventDefault();
  void navigate(target,{restore:link.dataset.area==='atividades',push:true});
 });
 const fromLocation=()=>void navigate(location.hash.slice(1)||'atividade');
 window.addEventListener('popstate',fromLocation);window.addEventListener('hashchange',fromLocation);
 document.getElementById('adult-lock').addEventListener('click',()=>void navigate('atividade',{restore:true,push:true}));
 // Do not restore a previously unlocked adult panel via the back-forward cache.
 window.addEventListener('pagehide',()=>{
  epoch++;awaitingAdult=false;gate.cancel();
  if(current==='responsaveis')activate('atividade',{focus:false});
 });
 window.addEventListener('pageshow',event=>{if(event.persisted)fromLocation();});
 document.getElementById('bottom-nav').hidden=false;
 if(targets[location.hash.slice(1)])void navigate(location.hash.slice(1),{focus:false});
 return {activity(){void navigate('atividade',{restore:true,push:true});}};
}
