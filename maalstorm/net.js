/* Rum med kode: skærmene forbindes direkte. Den, der laver rummet, sender videre til de andre. */
(()=>{
const TEGN='ABCDEFGHJKMNPQRSTUVWXYZ23456789',LEN=5,DEL=4500;
const FEJL={net:'Der er ingen forbindelse til nettet lige nu. Prøv igen om lidt.',ikke:'Der er ikke noget rum med den kode. Tjek koden, og at den anden skærm stadig er åben.',nej:'Skærmene kunne ikke finde hinanden. Prøv med alle skærme på samme wifi.',fuld:'Rummet er fyldt.',lukket:'Forbindelsen til rummet er væk.'};
const rk=()=>Array.from(crypto.getRandomValues(new Uint32Array(LEN)),n=>TEGN[n%TEGN.length]).join(''),nyId=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>b.toString(16).padStart(2,'0')).join('');
const navnRen=n=>String(n||'').replace(/[\u0000-\u001f<>&"]/g,'').trim().slice(0,14)||'Spiller';
window.navnRen=navnRen;
window.lavNet=function({praefiks,max=4}){
 const OPT=window.RUM_SERVER||{};let gen=0,peer=null,conns=new Map(),til=null,fors=0,sidst=new Map();
 const N={id:nyId(),navn:navnRen((()=>{try{return localStorage.getItem('spil-navn')}catch{}})()),kode:'',vaert:false,vaertId:'',st:'ingen',tekst:'',folk:new Map(),paa:{}};
 const kald=(k,...a)=>{try{N.paa[k]?.(...a)}catch(e){console.error(e)}},skift=(s,t='')=>{N.st=s;N.tekst=t;kald('skift')};
 const raa=(c,o)=>{if(!c||!c.open)return;try{const s=JSON.stringify(o);if(s.length<=DEL)return c.send({h:s});const k=nyId(),n=Math.ceil(s.length/DEL);for(let i=0;i<n;i++)c.send({k,i,n,d:s.slice(i*DEL,i*DEL+DEL)})}catch{}};
 const modtag=(c,f)=>{const b=new Map();c.on('data',m=>{if(!m||typeof m!=='object')return;sidst.set(c,Date.now());let s=m.h;if(m.k){if(!(m.n>0&&m.n<2000&&m.i>=0&&m.i<m.n)||typeof m.d!=='string')return;let q=b.get(m.k);if(!q){if(b.size>4)b.clear();b.set(m.k,q={d:[],a:0})}if(q.d[m.i]===undefined){q.d[m.i]=m.d;q.a++}if(q.a<m.n)return;b.delete(m.k);s=q.d.join('')}if(typeof s!=='string')return;let o;try{o=JSON.parse(s)}catch{return}if(o&&typeof o==='object')f(o)})};
 const alle=(o,uden)=>{for(const[k,c]of conns)if(k!==uden)raa(c,o)};
 function ryd(){gen++;for(const c of conns.values())try{c.close()}catch{}conns=new Map();til=null;sidst=new Map();const p=peer;peer=null;N.folk=new Map();try{p?.destroy()}catch{}}
 N.forlad=(t='')=>{if(N.vaert&&N.st==='klar'&&conns.size){alle({t:'farvel'});const c=[...conns.values()],p=peer;conns=new Map();peer=null;setTimeout(()=>{for(const q of c)try{q.close()}catch{}try{p?.destroy()}catch{}},400)}ryd();N.kode='';N.vaert=false;fors=0;skift('ingen',t)};
 N.saetNavn=n=>{N.navn=navnRen(n);try{localStorage.setItem('spil-navn',N.navn)}catch{}};
 /* send til alle, eller til én med o.til. let: må springes over, når linjen er fyldt */
 N.send=(d,o={})=>{if(N.st!=='klar')return;if(N.vaert){for(const[k,c]of conns)if((!o.til||o.til===k)&&!(o.let&&(c.dataChannel?.bufferedAmount||0)>40000))raa(c,{t:'m',f:N.id,d})}else if(!(o.let&&(til?.dataChannel?.bufferedAmount||0)>40000))raa(til,{t:'m',d,til:o.til})};
 N.lav=gammel=>{ryd();const g=gen;N.vaert=true;N.vaertId=N.id;N.kode=gammel||rk();skift('venter','Laver rummet …');const p=peer=new Peer(praefiks+N.kode,OPT);
  p.on('open',()=>{if(g===gen&&N.st!=='klar'){fors=0;skift('klar')}});
  p.on('connection',c=>{let id=null;sidst.set(c,Date.now());
   modtag(c,m=>{if(g!==gen)return;
    if(m.t==='hej'&&!id&&/^[0-9a-f]{16}$/.test(m.id)&&m.id!==N.id){const gl=conns.get(m.id);if(!gl&&conns.size>=max-1){raa(c,{t:'fuld'});setTimeout(()=>c.close(),600);return}id=m.id;conns.set(id,c);if(gl)gl.close();const navn=navnRen(m.navn);raa(c,{t:'velkommen',id:N.id,navn:N.navn,s:[...N.folk].filter(q=>q[0]!==id)});N.folk.set(id,navn);alle({t:'ind',id,navn},id);kald('ind',id,navn);kald('skift');return}
    if(!id||conns.get(id)!==c)return;
    if(m.t==='m'){if(m.til&&m.til!==N.id){raa(conns.get(m.til),{t:'m',f:id,d:m.d});return}if(!m.til)alle({t:'m',f:id,d:m.d},id);kald('besked',id,m.d)}});
   const slut=()=>{sidst.delete(c);if(g===gen&&id&&conns.get(id)===c){conns.delete(id);const n=N.folk.get(id);N.folk.delete(id);alle({t:'ud',id});kald('ud',id,n);kald('skift')}};c.on('close',slut);c.on('error',slut);c.slut=slut});
  p.on('disconnected',()=>{if(g===gen)setTimeout(()=>{if(g===gen&&!p.destroyed&&p.disconnected)try{p.reconnect()}catch{}},1500)});
  p.on('error',e=>{if(g!==gen)return;if(e.type==='unavailable-id'&&fors++<(gammel?12:4)){if(!gammel)return N.lav();ryd();const h=gen;N.kode=gammel;skift('venter','Åbner rummet igen …');setTimeout(()=>{if(h===gen)N.lav(gammel)},3000);return}if(N.st!=='klar')N.forlad(FEJL.net)})};
 N.ind=(k,igen)=>{ryd();const g=gen;N.vaert=false;N.kode=k;if(!igen)fors=0;skift('venter',igen?'Forbindelsen røg. Prøver igen …':'Leder efter rummet …');let inde=false;
  const op=b=>{if(g!==gen)return;if((inde||igen)&&fors<10){fors++;ryd();const h=gen;N.kode=k;skift('venter','Forbindelsen røg. Prøver igen …');setTimeout(()=>{if(h===gen)N.ind(k,true)},Math.min(1000*fors,4000))}else{const v=inde||igen;N.forlad(v?FEJL.lukket:b);if(v)kald('lukket')}};
  setTimeout(()=>{if(!inde)op(FEJL.nej)},15000);const p=peer=new Peer(OPT);
  p.on('open',()=>{if(g!==gen||til)return;const c=til=p.connect(praefiks+k,{reliable:true,serialization:'json'});c.on('open',()=>raa(c,{t:'hej',id:N.id,navn:N.navn}));
   modtag(c,m=>{if(g!==gen)return;if(m.t==='velkommen'){inde=true;igen=false;fors=0;N.vaertId=String(m.id);N.folk=new Map([[N.vaertId,navnRen(m.navn)],...(Array.isArray(m.s)?m.s:[]).slice(0,8).map(q=>[String(q[0]),navnRen(q[1])])]);skift('klar');kald('inde')}
    else if(m.t==='fuld')N.forlad(FEJL.fuld);else if(m.t==='farvel'){N.forlad('Rummet er lukket.');kald('lukket')}else if(m.t==='ind'){N.folk.set(String(m.id),navnRen(m.navn));kald('ind',m.id,navnRen(m.navn));kald('skift')}else if(m.t==='ud'){const n=N.folk.get(m.id);N.folk.delete(m.id);kald('ud',m.id,n);kald('skift')}else if(m.t==='m')kald('besked',String(m.f),m.d)});
   c.on('close',()=>op(FEJL.lukket));c.on('error',()=>op(FEJL.nej))});
  p.on('error',e=>{if(g!==gen||inde)return;op(e.type==='peer-unavailable'?FEJL.ikke:e.type==='webrtc'||e.type==='browser-incompatible'?FEJL.nej:FEJL.net)})};
 setInterval(()=>{if(N.st!=='klar')return;const n=Date.now();if(N.vaert){alle({t:'liv'});for(const c of[...conns.values()])if(n-(sidst.get(c)||n)>25000){try{c.close()}catch{}c.slut?.()}}else{raa(til,{t:'liv'});if(til&&n-(sidst.get(til)||n)>25000){try{til.close()}catch{}}}},4000);
 addEventListener('pagehide',()=>{try{peer?.destroy()}catch{}});addEventListener('pageshow',e=>{if(e.persisted&&N.kode)N.vaert?N.lav(N.kode):N.ind(N.kode,true)});
 return N};
/* fælles felter: navn, lav et rum, skriv en kode, og hvem der er med */
window.rumFelt=function(el,N){const E=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e};el.textContent='';el.className='rumf';
 const a=E('div'),b=E('div'),v=E('p','rumv'),l0=E('label','','Dit navn'),nv=E('input');nv.maxLength=14;nv.id='rumnavn';nv.autocomplete='off';nv.value=N.navn==='Spiller'?'':N.navn;nv.oninput=()=>N.saetNavn(nv.value);l0.append(nv);
 const ny=E('button','go','Lav et rum'),f=E('form'),l1=E('label','','Eller skriv koden fra den anden skærm'),r=E('div','rumr'),k=E('input'),g=E('button','','Gå ind');ny.type='button';ny.id='rumny';g.id='rumind';k.id='rumkode';k.maxLength=LEN;k.autocomplete='off';k.autocapitalize='characters';k.spellcheck=false;k.setAttribute('aria-label','Rumkode');k.oninput=()=>{k.value=k.value.toUpperCase().replace(/[^A-Z0-9]/g,'')};r.append(k,g);f.append(l1,r);
 ny.onclick=()=>N.lav();f.onsubmit=e=>{e.preventDefault();k.blur();if(k.value.length!==LEN){N.tekst='Koden skal være på '+LEN+' tegn.';return tegn()}N.ind(k.value)};a.append(l0,ny,f);
 const kl=E('span','','Rummets kode'),kk=E('strong','rumk'),fo=E('p','rumn'),ud=E('button','','Forlad rummet');ud.type='button';ud.id='rumud';ud.onclick=()=>{if(N.paa.gaa)N.paa.gaa();else N.forlad()};b.append(kl,kk,fo,ud);el.append(a,b,v);for(const i of[nv,k])for(const t of['keydown','keyup'])i.addEventListener(t,e=>e.stopPropagation());
 function tegn(){const u=N.st==='ingen';a.hidden=!u;b.hidden=u;kk.textContent=N.kode;const n=[...N.folk.values()];fo.textContent=N.st==='klar'?(n.length?'Med i rummet: '+[N.navn+' (dig)',...n].join(', '):'Giv koden til den anden. Venter …'):'';v.textContent=N.tekst;v.hidden=!N.tekst}
 tegn();return tegn};
})();
