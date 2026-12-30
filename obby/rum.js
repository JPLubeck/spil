/* Multiplayer på hver sin skærm: skærmene forbindes direkte med en rumkode. Den, der laver rummet, sender videre til de andre. */
(()=>{
const FOR='sjoveobby-v1-',TEGN='ABCDEFGHJKMNPQRSTUVWXYZ23456789',LEN=5,MAX=8,OPT=window.RUM_SERVER||{};
const nyId=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>b.toString(16).padStart(2,'0')).join('');
const nyKode=()=>Array.from(crypto.getRandomValues(new Uint32Array(LEN)),n=>TEGN[n%TEGN.length]).join('');
const mig=nyId(),andre=new Map(),lyt=new Set(),forb=new Set();
let egen=Object.freeze({}),snap=[],peer=null,vaert=false,kode='',conns=new Map(),til=null,tilstand='ingen',besked='',gen=0,forsoeg=0,snart=0,sendT=0;
const P=(id,pr,me)=>Object.freeze({peer:id,by:null,isMe:me,sameTab:me,kind:'viewer',guest:false,presence:pr,updatedAt:Date.now()});
let migP=P(mig,egen,true);
function lav(){snap=Object.freeze([migP,...[...andre.values()].map(a=>a.p)])}lav();
function nyt(){lav();if(snart)return;snart=1;queueMicrotask(()=>{snart=0;const c={peers:snap,joined:[],left:[],updated:[]};for(const f of[...lyt])try{f(c)}catch(e){console.error(e)}tegn()})}
function skift(t,b=''){const f=tilstand==='klar';tilstand=t;besked=b;if(f!==(t==='klar'))for(const h of[...forb])try{h(t==='klar')}catch{}tegn()}
const ok=c=>c&&c.open&&(c.dataChannel?.bufferedAmount||0)<65536;
const send=(c,m)=>{if(ok(c))try{c.send(m)}catch{}};
function ud(m,uden){if(vaert)for(const c of conns.values()){if(c!==uden)send(c,m)}else if(til)send(til,m)}
function minStatus(){sendT=0;ud({t:'p',id:mig,s:egen})}
function saet(id,s){if(typeof id!=='string'||id===mig||!s||typeof s!=='object'||Array.isArray(s)||JSON.stringify(s).length>8192)return false;andre.set(id,{p:P(id,Object.freeze(s),false),t:Date.now()});nyt();return true}
function vaek(id){if(andre.delete(id)){nyt();if(vaert)ud({t:'x',id})}}
function ryd(){gen++;for(const c of conns.values())try{c.close()}catch{}conns.clear();til=null;const p=peer;peer=null;vaert=false;andre.clear();try{p?.destroy()}catch{}nyt()}
function forlad(b=''){ryd();kode='';forsoeg=0;skift('ingen',b)}
const FEJL={net:'Der er ingen forbindelse til nettet lige nu. Prøv igen om lidt.',ikke:'Der er ikke noget rum med den kode. Tjek koden, og at den anden skærm stadig er åben.',nej:'Skærmene kunne ikke finde hinanden. Prøv med alle skærme på samme wifi.',fuld:'Rummet er fyldt.',lukket:'Rummet er lukket. Lav et nyt.'};

function lavRum(gammel){ryd();const g=gen;vaert=true;kode=gammel||nyKode();skift('venter','Laver rummet …');
 const p=peer=new Peer(FOR+kode,OPT);
 p.on('open',()=>{if(g===gen){forsoeg=0;skift('klar')}});
 p.on('connection',c=>{let id=null;
  c.on('open',()=>{if(g!==gen)return c.close();if(conns.size>=MAX-1){send(c,{t:'fuld'});setTimeout(()=>c.close(),500)}});
  c.on('data',m=>{if(g!==gen||!m||typeof m!=='object')return;
   if(m.t==='hej'&&!id&&typeof m.id==='string'&&/^[0-9a-f]{16}$/.test(m.id)&&m.id!==mig){if(conns.size>=MAX-1&&!conns.has(m.id))return;const gl=conns.get(m.id);id=m.id;conns.set(id,c);if(gl&&gl!==c)gl.close();
    send(c,{t:'velkommen'});send(c,{t:'p',id:mig,s:egen});for(const[k,a]of andre)if(k!==id)send(c,{t:'p',id:k,s:a.p.presence});return}
   if(m.t==='p'&&id&&conns.get(id)===c&&saet(id,m.s))ud({t:'p',id,s:m.s},c)});
  const slut=()=>{if(g===gen&&id&&conns.get(id)===c){conns.delete(id);vaek(id)}};c.on('close',slut);c.on('error',slut)});
 p.on('disconnected',()=>{if(g===gen)setTimeout(()=>{if(g===gen&&!p.destroyed&&p.disconnected)try{p.reconnect()}catch{}},1500)});
 p.on('error',e=>{if(g!==gen)return;if(e.type==='unavailable-id'&&forsoeg++<4)return lavRum();if(tilstand!=='klar')forlad(FEJL.net)})}

function gaaInd(k,igen){ryd();const g=gen;kode=k;if(!igen)forsoeg=0;skift('venter',igen?'Forbindelsen røg. Prøver igen …':'Leder efter rummet …');let inde=false;
 const op=b=>{if(g!==gen)return;if((inde||igen)&&forsoeg<6){forsoeg++;ryd();const h=gen;kode=k;skift('venter','Forbindelsen røg. Prøver igen …');setTimeout(()=>{if(h===gen)gaaInd(k,true)},Math.min(1000*forsoeg,4000))}else forlad(inde||igen?FEJL.lukket:b)};
 setTimeout(()=>{if(!inde)op(FEJL.nej)},15000);
 const p=peer=new Peer(OPT);
 p.on('open',()=>{if(g!==gen||til)return;const c=til=p.connect(FOR+k,{reliable:true,serialization:'json'});
  c.on('open',()=>send(c,{t:'hej',id:mig}));
  c.on('data',m=>{if(g!==gen||!m||typeof m!=='object')return;
   if(m.t==='velkommen'){inde=true;forsoeg=0;igen=false;skift('klar');minStatus()}
   else if(m.t==='fuld')forlad(FEJL.fuld);
   else if(m.t==='p')saet(m.id,m.s);else if(m.t==='x')vaek(m.id)});
  c.on('close',()=>op(FEJL.lukket));c.on('error',()=>op(FEJL.nej))});
 p.on('error',e=>{if(g!==gen||inde)return;op(e.type==='peer-unavailable'?FEJL.ikke:e.type==='webrtc'||e.type==='browser-incompatible'?FEJL.nej:FEJL.net)})}

/* livstegn: en skærm, der er væk i 20 sekunder, fjernes */
setInterval(()=>{if(tilstand!=='klar')return;minStatus();const n=Date.now();for(const[k,a]of[...andre])if(n-a.t>20000){const c=conns.get(k);conns.delete(k);try{c?.close()}catch{}vaek(k)}},3000);
addEventListener('pagehide',()=>{if(peer)try{peer.destroy()}catch{}});
addEventListener('pageshow',e=>{if(e.persisted&&kode){vaert?lavRum(kode):gaaInd(kode,true)}});

const rum={presence(p){const o={...egen};for(const k in p)if(p[k]===null)delete o[k];else o[k]=p[k];const s=JSON.stringify(o);if(s.length>8192)return Promise.reject(new Error('for stor'));if(s!==JSON.stringify(egen)){egen=Object.freeze(JSON.parse(s));migP=P(mig,egen,true);nyt();if(!sendT)sendT=setTimeout(minStatus,40)}return Promise.resolve()},
 peers:()=>snap,onPeers(f){lyt.add(f);queueMicrotask(()=>lyt.has(f)&&f({peers:snap,joined:snap,left:[],updated:[]}));return()=>lyt.delete(f)},
 connected:()=>tilstand==='klar',onConnection(f){forb.add(f);queueMicrotask(()=>forb.has(f)&&f(tilstand==='klar'));return()=>forb.delete(f)},emit:()=>Promise.resolve(),on:()=>()=>{}};
window.claude={use:n=>Promise.resolve(n==='room'&&window.Peer&&window.RTCPeerConnection?rum:null)};

/* felterne i lobbyen */
let E=null;
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e};
function byg(){const r=document.getElementById('rum');if(!r||E)return;E={r,a:el('div'),b:el('div'),v:el('p','rumv')};
 const ny=el('button','go alt','Lav et rum'),el2=el('div','lab','Eller skriv koden fra den anden skærm'),f=el('form','rumf'),i=el('input'),g=el('button','hat','Gå ind');
 i.id='rumkode';i.maxLength=LEN;i.autocomplete='off';i.autocapitalize='characters';i.spellcheck=false;i.placeholder='Kode';i.setAttribute('aria-label','Rumkode');g.type='submit';ny.type='button';ny.id='rumny';g.id='rumind';f.append(i,g);
 i.oninput=()=>{i.value=i.value.toUpperCase().replace(/[^A-Z0-9]/g,'')};for(const h of['keydown','keyup'])i.addEventListener(h,e=>e.stopPropagation());
 ny.onclick=()=>lavRum();f.onsubmit=e=>{e.preventDefault();i.blur();if(i.value.length!==LEN){besked='Koden skal være på '+LEN+' tegn.';tegn();return}gaaInd(i.value)};E.a.append(ny,el2,f);
 const l=el('div','lab','Rummets kode'),k=el('div','rumk'),ud=el('button','hat','Forlad rummet');ud.type='button';ud.id='rumud';ud.onclick=()=>forlad();E.k=k;E.b.append(l,k,ud);r.append(E.a,E.b,E.v);tegn()}
function tegn(){if(!E)return;const ude=tilstand==='ingen';E.a.hidden=!ude;E.b.hidden=ude;E.k.textContent=kode;E.v.textContent=besked;E.v.hidden=!besked}
addEventListener('DOMContentLoaded',byg);
window.RUM={get kode(){return kode},get tilstand(){return tilstand},get antal(){return andre.size}};
})();
