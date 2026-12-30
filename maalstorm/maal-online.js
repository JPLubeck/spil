/* Målstorm på hver sin skærm: værten kører kampen, og den anden skærm sender styring og viser billedet */
var NET=null;const ME=()=>NET?NET.me:0,myShot=()=>shooterHuman()&&(!NET||P.turn===NET.me),myKeep=()=>keeperHuman()&&(!NET||P.turn!==NET.me);
const OL=(()=>{
 const N=lavNet({praefiks:'maalstorm-v1-',max:2}),LAG=80;let tg=null,valg={hold:'own',lige:false},andet=null,tS=0,tI=0,sidstI='',kø=[],snaps=[],off=null,sk=null;
 const rn=(v,a,b,d)=>Number.isFinite(+v)?cl(+v,a,b):d,hx=(v,d)=>/^#[0-9a-f]{6}$/i.test(v)?v:d,tx=(v,n)=>String(v??'').replace(/[<>&]/g,'').slice(0,n);
 const renS=p=>({id:0,n:tx(p?.n,12)||'Spiller',no:rn(p?.no,1,99,9)|0,ty:tx(p?.ty,12),a:Array.from({length:6},(_,i)=>rn(p?.a?.[i],10,99,50)|0),skin:rn(p?.skin,0,4,0)|0,hs:rn(p?.hs,0,5,0)|0,hc:rn(p?.hc,0,7,0)|0,boot:rn(p?.boot,0,5,0)|0,h:rn(p?.h,.85,1.15,1),fit:rn(p?.fit,20,100,100),inj:0,age:20,pot:90,cap:600,g:0,own:true,...(Array.isArray(p?.sp)?{sp:p.sp.slice(0,6).map(s=>tx(s,24))}:{})});
 const renT=t=>({name:tx(t?.name,18)||'Hold',a:hx(t?.a,'#1b4fd8'),b:hx(t?.b,'#ffffff'),p:rn(t?.p,0,3,0)|0}),renTac=t=>({f:FORM[t?.f]?t.f:'4-3-3',f2:FORM[t?.f2]?t.f2:'4-4-2',s:['-1','0','1'].includes(t?.s)?t.s:'0',p:t?.p==='1'?'1':'0',w:['0','1','2'].includes(t?.w)?t.w:'1',d:['0','1','2'].includes(t?.d)?t.d:'1',ro:Object.fromEntries(Object.entries(t?.ro||{}).slice(0,11).filter(([k,v])=>+k>0&&+k<11&&v>=0&&v<4).map(([k,v])=>[k,v|0]))});
 const kar=()=>S.slots.map((c,i)=>({c,i})).filter(q=>q.c&&q.c.x&&q.c.sq&&q.c.sq.length>=11);
 function mitHold(){const k=valg.hold.startsWith('k')&&kar().find(q=>'k'+q.i===valg.hold);const T=k?k.c.x.t:(S.who==='own'?S.t[0]:S.ownX.t),sq=k?k.c.sq:S.own,tac=k?k.c.x.tac:(S.who==='own'?S.tac:S.ownX.tac);return JSON.parse(JSON.stringify({t:renT(T),tac:renTac(tac),sq:sq.slice(0,11).map(renS)}))}
 const lige=sq=>{const m=sq.reduce((a,p)=>a+natOvr(p),0)/11,f=72/Math.max(20,m);return sq.map(p=>({...p,a:p.a.map(v=>cl(Math.round(v*f),12,99))}))};
 /* ---- lobbyen ---- */
 function aabn(){$('onl').hidden=false;if(!tg)tg=rumFelt($('onlR'),N);tegn()}
 function tegn(){if(!tg)return;tg();const K=kar(),k=N.st==='klar',hs2=[['own',(S.ownX||{t:S.t[0]}).t.name],...K.map(q=>['k'+q.i,q.c.x.t.name+' (karriere)'])];if(!hs2.some(h=>h[0]===valg.hold))valg.hold='own';
  $('onlH').innerHTML=hs2.map(([v,t])=>`<option value="${v}"${v===valg.hold?' selected':''}></option>`).join('');[...$('onlH').options].forEach((o,i)=>o.textContent=hs2[i][1]);
  $('onlV').hidden=!k||!N.vaert;$('onlS').hidden=!k||!N.vaert;$('onlS').disabled=!N.folk.size;$('onlG').hidden=!(k&&!N.vaert);$('onlG').textContent='Vent på, at '+([...N.folk.values()][0]||'den anden')+' starter kampen.';$('onlL').checked=valg.lige;for(const b of $('onlM').children)b.setAttribute('aria-pressed',b.dataset.m===(S.mode==='pen'?'pen':'kamp'))}
 $('onlH').onchange=e=>{valg.hold=e.target.value;meld()};$('onlL').onchange=e=>valg.lige=e.target.checked;$('onlM').onclick=e=>{const b=e.target.closest('button');if(b){S.mode=b.dataset.m;tegn()}};$('onlS').onclick=()=>start(S.mode==='pen'?'pen':'kamp');
 $('onlX').onclick=()=>{$('onl').hidden=true;N.forlad();andet=null;sync()};
 const meld=()=>{if(N.st==='klar'&&!N.vaert)N.send({k:'hold',h:mitHold()})};
 N.paa.skift=()=>{tegn();if(NET&&N.st==='venter')tip(N.tekst);if(NET&&N.st==='klar')tip('')};N.paa.inde=meld;
 N.paa.ud=(id,n)=>{andet=null;if(NET)slutAf((n||'Den anden')+' har forladt kampen.')};N.paa.lukket=()=>{if(NET)slutAf('Forbindelsen til den anden skærm er væk.')};
 function slutAf(t){NET.væk=true;paused=true;box('Kampen er afbrudt',t,['Til menuen',()=>home()])}
 N.paa.besked=(f,d)=>{if(!d||typeof d!=='object')return;
  if(N.vaert){if(d.k==='hold'){andet={t:renT(d.h?.t),tac:renTac(d.h?.tac),sq:Array.from({length:11},(_,i)=>renS(d.h?.sq?.[i]))};return}
   if(d.k==='igen'){start(d.m==='pen'?'pen':'kamp');return}if(!NET)return;
   if(d.k==='i'&&M){const I=inp[1];I.x=rn(d.x,-1,1,0);I.y=rn(d.y,-1,1,0);I.run=!!d.r;I.hold=['shot','curl'].includes(d.h)?d.h:'';I.m=d.m?{x:rn(d.m[0],-200,L+200,0),y:rn(d.m[1],-200,B+200,0)}:null;for(const e of Array.isArray(d.e)?d.e:[]){if(['pass','thr','lob','skill','smart'].includes(e))I[e]=true;else if(e==='shot'||e==='curl')I.shot=e}}
   else if(d.k==='pa')pauseSaet(!!d.v,d.v);else if(d.k==='sp'){if(M)M.skip=true}
   else if(d.k==='sk'&&P&&P.ph==='aim'&&P.turn===1){P.au=rn(d.u,-1.15,1.15,0);P.av=rn(d.v,.03,1.15,.4);if(Math.abs(d.r-P.ring)<1.2)P.ring=+d.r;penShoot(true)}else if(d.k==='dv'&&P&&P.turn===0)penDive(rn(d.u,-1,1,0),rn(d.v,.15,.95,.4),true);
   return}
  if(d.k==='start')return gaest(d);if(!NET)return;if(d.k==='s'){snaps.push(d);if(snaps.length>12)snaps.shift();const e=performance.now()-d.T;off=off==null?e:Math.min(off+.25,e)}else if(d.k==='slut')visSlut(d);else if(d.k==='pa')pauseSaet(!!d.v,d.v)};
 /* ---- start ---- */
 function klar(){for(const i of['menu','squad','box','pens','keys','hub','sub','onl','live','dr','rep','legend'])$(i).hidden=true;$('score').style.display='';$('hud').hidden=false;hudKey='';lgK='';setK='';tip('');audio();clearIn();paused=false;speed=1;P=null;Object.assign(inp[1],{x:0,y:0,run:false,hold:'',pass:false,shot:'',thr:false,lob:false,skill:false,smart:false,ch:0,m:null})}
 function skaerm(){[0,1].forEach(t=>{$('n'+t).textContent=abb(S.t[t].name);$('c'+t).style.background=KIT[t].a});$('legend').hidden=!!P||touchOn;$('radar').hidden=!!P||touchOn&&W<900;$('radar').style.bottom='12px';showTouch();if(!P){tip('Du spiller for '+S.t[NET.me].name+'. I skyder mod '+(NET.me?'venstre':'højre')+'.');const n=NET;setTimeout(()=>{if(NET===n&&!P&&!n.væk)tip('')},6000)}whistle()}
 function saetNet(o){if(!NET){setWho('own');save();o.gem=S.t;o.stop=save}else o.gem=NET.gem;NET=o}
 function start(mode){if(!andet||!N.folk.size||!N.vaert)return;const a=mitHold(),b=andet,sq=valg.lige?[lige(a.sq),lige(b.sq)]:[a.sq,b.sq],lg=rn(S.len,1,20,4),o={k:'start',mode,t:[a.t,b.t],sq,len:lg*60,easy:S.help==='3',help:Math.min(2,+S.help),real:S.feel==='1',wx:wxNow()};saetNet({me:0,g:false,mode,sq,rør:0});S.t=o.t;klar();kits();setWeather(o.wx);recolor();
  if(mode==='pen'){newMatch({demo:true});newPen(true,1,sq)}else newMatch({sq,hum:[true,true],k:[1,1],ez:.75,help:o.help,easy:o.easy,kb:true,ts:(o.real?.86:1)*(o.easy?.92:1),offs:o.real,cards:true,len:o.len,tac:[a.tac,b.tac]});NET.o=o;N.send(o);tS=0;skaerm()}
 function gaest(d){const sq=[0,1].map(t=>Array.from({length:11},(_,i)=>renS(d.sq?.[t]?.[i]))),mode=d.mode==='pen'?'pen':'kamp';saetNet({me:1,g:true,mode,sq});S.t=[renT(d.t?.[0]),renT(d.t?.[1])];snaps=[];off=null;sk=null;kø=[];sidstI='';klar();kits();setWeather(['sol','aften','regn','sne'].includes(d.wx)?d.wx:'sol');recolor();
  newMatch({sq,demo:mode==='pen',hum:[true,true],help:rn(d.help,0,2,2),easy:!!d.easy,kb:true,cards:true,len:rn(d.len,60,1200,240),tac:[renTac(),renTac()]});if(mode==='pen'){newPen(true,1,sq)}skaerm()}
 /* ---- værten sender ---- */
 const r1=v=>Math.round(v*10)/10,pid=p=>p?p.t*11+p.i:-1,r2=v=>Math.round(v*100)/100;
 function snap(){const b=M.ball,o={k:'s',T:Math.round(performance.now())};
  if(P){o.P=[P.turn,P.ph,r2(P.t),r2(P.ring),r2(P.u),r2(P.v),r2(P.ku),r2(P.kv),P.dv?r2(P.dv.t):null,P.res,P.k,r2(P.T||1),P.sv?1:0,P.out?1:0,P.single?1:0,NET.sq[P.turn].indexOf(P.sh),NET.sq[1-P.turn].indexOf(P.gk),r2(P.au),r2(P.av)]}
  if(!M.demo){const a=[];for(const p of M.pl)a.push(pid(p),r1(p.x),r1(p.y),r2(p.dx),r2(p.dy),Math.round(p.vx),Math.round(p.vy),r2(p.run),r2(p.kt),r2(p.lun),r2(p.sk),r2(p.thr),r2(p.st),Math.round(p.spd||0));
   Object.assign(o,{p:a,b:[r1(b.x),r1(b.y),r1(b.z),Math.round(b.vx),Math.round(b.vy),Math.round(b.vz),pid(b.own)],a:[pid(M.act[0]),pid(M.act[1])],g:pid(M.tgt[1]),ph:M.phase,sc:M.score,ms:M.msg,sb:M.sub,t:r2(M.t),gt:M.gt,sr:pid(M.scorer),st:M.set?[pid(M.set.p),M.set.kind]:0,rp:M.rp?[r1(M.rp.i),M.rp.f.length]:0,ch:[r2(inp[0].ch),r2(inp[1].ch)]})}return o}
 function sendInd(dt){tI+=dt;const i=inp[0];for(const e of['pass','thr','lob','skill','smart'])if(i[e]){kø.push(e);i[e]=false}if(i.shot){kø.push(i.shot);i.shot=''}const o={k:'i',x:r2(i.x),y:r2(i.y),r:i.run?1:0,h:i.hold,m:i.m?[Math.round(i.m.x),Math.round(i.m.y)]:0},s=JSON.stringify(o);if(kø.length||(s!==sidstI&&tI>.033)||tI>.5){tI=0;sidstI=s;N.send({...o,e:kø});kø=[]}}
 function billede(dt){if(!snaps.length||off==null)return;const T=performance.now()-off-LAG;let i=snaps.length-1;while(i>0&&snaps[i].T>T)i--;const a=snaps[i],b=snaps[i+1]||a,u=b===a?0:cl((T-a.T)/(b.T-a.T||1),0,1);if(i>1)snaps.splice(0,i-1);
  if(a.p&&!M.demo){const F=new Map(M.pl.map(p=>[pid(p),p])),be=new Map();for(let j=0;j<b.p.length;j+=14)be.set(b.p[j],j);const med=new Set(),ph0=M.phase,s0=M.score[0]+M.score[1];
   for(let j=0;j<a.p.length;j+=14){const q=a.p,p=F.get(q[j]);if(!p)continue;med.add(p);const k=be.get(q[j]),e=k===undefined?q:b.p,z=k===undefined?j:k,hop=hyp(e[z+1]-q[j+1],e[z+2]-q[j+2])>90,l=n=>hop?q[j+n]:q[j+n]+(e[z+n]-q[j+n])*u;p.x=l(1);p.y=l(2);p.dx=l(3);p.dy=l(4);p.vx=q[j+5];p.vy=q[j+6];p.run=l(7);if(q[j+8]>p.kt+.15&&a.ph!=='rep')kickS();p.kt=q[j+8];p.lun=q[j+9];p.sk=q[j+10];p.thr=q[j+11];p.st=q[j+12];p.spd=q[j+13]}
   if(med.size&&med.size<M.pl.length)M.pl=M.pl.filter(p=>med.has(p));const c=M.ball,x=a.b,y=b.b,hop=hyp(x[0]-y[0],x[1]-y[1])>140,l=n=>hop?x[n]:x[n]+(y[n]-x[n])*u,w=n=>F.get(n)||null;c.x=l(0);c.y=l(1);c.z=l(2);c.vx=x[3];c.vy=x[4];c.vz=x[5];c.own=w(x[6]);
   M.act=[w(a.a[0]),w(a.a[1])];M.tgt=[null,w(a.g)];M.score=a.sc;M.msg=String(a.ms);M.sub=String(a.sb);M.t=a.t;M.gt=a.gt;M.scorer=w(a.sr);M.set=a.st?{p:w(a.st[0]),kind:a.st[1],t:0}:null;if(M.set&&!M.set.p)M.set=null;M.rp=a.rp?{i:a.rp[0],f:{length:a.rp[1]}}:null;M.phase=a.ph;inp[0].ch=a.ch[0];inp[1].ch=a.ch[1];
   if(M.phase!==ph0&&['stop','goal','half','pen','end'].includes(M.phase))whistle();if(M.score[0]+M.score[1]>s0)cheer()}
  if(a.P){const q=a.P,ny=!P;if(ny)P={single:!!q[14],two:true,lv:1,sq:NET.sq,k:[[],[]],turn:q[0],ph:'aim',t:0,ring:0,au:0,av:.45,dv:null,res:'',u:0,v:.3,ku:0,kv:.36};if(ny){$('touch').hidden=true;if(P.single)$('pens').hidden=true;else $('pens').hidden=false}
   const nr=q[0]+'|'+q[10].flat().length;P.single=!!q[14];P.sh=NET.sq[q[0]][q[15]]||NET.sq[q[0]][10];P.gk=NET.sq[1-q[0]][q[16]]||NET.sq[1-q[0]][0];if(sk!==nr&&(ny||q[1]==='aim')){sk=nr;P.turn=q[0];P.k=q[10];const{sh,gk}=P;penTurn();P.sh=sh;P.gk=gk}
   const ph0=P.ph;P.turn=q[0];P.k=q[10];if(P.ph!==q[1]||Math.abs(P.t-q[2])>.12)P.t=q[2];else P.t+=dt;P.ph=q[1];if(Math.abs(P.ring-q[3])>.12)P.ring=q[3];else P.ring+=dt;P.u=q[4];P.v=q[5];P.ku=q[6];P.kv=q[7];P.dv=q[8]==null?null:{t:q[8]};P.res=String(q[9]);P.T=q[11];P.sv=!!q[12];P.out=!!q[13];
   if(P.ph==='aim'){if(myShot()){P.au=cl(P.au+(key('ArrowRight')-key('ArrowLeft'))*dt*1.5,-1.15,1.15);P.av=cl(P.av+(key('ArrowUp')-key('ArrowDown'))*dt*1.4,.03,1.15)}else{P.au=q[17];P.av=q[18]}}
   if(P.ph!==ph0){if(P.ph==='fly')kickS();if(P.ph==='done'){if(P.res==='MÅL!')cheer();else tone(200,.4,.1,'triangle',90)}}}
  else if(P&&NET.mode!=='pen'){P=null;sk=null;tip('');$('pens').hidden=true;showTouch()}}
 /* kaldes for hvert billede */
 function frame(dt){if(NET.væk)return;if(NET.g){if(M&&!M.demo&&!P&&!paused)readIn();sendInd(dt);billede(dt);return}tS+=dt;if(tS>=.04){tS=Math.min(tS-.04,.04);N.send(snap(),{let:true})}}
 /* ---- pause og slut ---- */
 function pauseSaet(v,hvem){if(!NET||NET.slut||NET.væk)return;paused=v;clearIn();if(N.vaert)N.send({k:'pa',v:v?String(hvem===true?N.navn:hvem):0});if(v){const n=typeof hvem==='string'?navnRen(hvem):N.navn;box('Pause',n+' har sat kampen på pause.',['Fortsæt',()=>pause()])}else{$('box').hidden=true;showTouch()}}
 function pause(){if(!NET||NET.slut||NET.væk)return;const v=!paused;if(N.vaert)pauseSaet(v,N.navn);else{N.send({k:'pa',v:v?N.navn:0});pauseSaet(v,N.navn)}}
 function slut(){const pen=P&&!P.single,d={k:'slut',pen:pen?1:0,s:pen?P.k.map(q=>q.filter(Boolean).length):[...M.score],gl:M.gl.map(g=>[g[0],g[1],g[2]]),sh:M.shots,on:M.on,po:M.poss.map(Math.round),co:M.corn};N.send(snap());N.send(d);visSlut(d)}
 function visSlut(d){if(!NET||NET.slut)return;NET.slut=true;const s=d.s,w=s[0]===s[1]?-1:s[0]>s[1]?0:1,vandt=w===NET.me,n=NET,tp=w<0?2:vandt?3:1;S.tp+=tp;if(vandt)cheer();const po=d.po[0]+d.po[1]||1,pc=Math.round(d.po[0]/po*100);
  const st=d.pen?'':(d.gl.length?'\n'+d.gl.map(g=>`${g[2]|0}' ${tx(g[1],14)}, ${abb(S.t[g[0]?1:0].name)}`).join('\n'):'')+`\nSkud: ${d.sh[0]|0} - ${d.sh[1]|0} (på mål ${d.on[0]|0} - ${d.on[1]|0})\nBoldbesiddelse: ${pc} % - ${100-pc} %\nHjørnespark: ${d.co[0]|0} - ${d.co[1]|0}`;
  const igen=m=>()=>{if(N.vaert)start(m);else{N.send({k:'igen',m});tip('Venter på den anden skærm …')}};
  setTimeout(()=>{if(NET!==n||n.væk)return;box(w<0?'Uafgjort':vandt?'Du vandt!':'Du tabte',`${S.t[0].name} ${s[0]|0} - ${s[1]|0} ${S.t[1].name}${st}\n\nDu fik ${tp} træningspoint.`,['Spil igen',igen(NET.mode)],w<0&&!d.pen?['Afgør på straffe',igen('pen')]:null)},900)}
 function hjem(){if(!NET)return;const g=NET.gem;NET=null;S.t=g;S.pl='3';N.forlad();andet=null;save()}
 const penTip=()=>P.turn===NET.me?P.sh.n+' skyder: peg i målet, og tryk, når ringen er lille.'+(touchOn?'':' Tasten '+S.keys.solo.shot.t+' skyder også.'):'Du er målmand: tryk, hvor du vil kaste dig, når bolden er på vej.'+(touchOn?'':' Eller brug retningstasterne.');
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&NET&&!paused&&!NET.slut)pause()});
 return{N,aabn,frame,pause,slut,hjem,penTip,skip(){if(NET&&NET.g)N.send({k:'sp'});else M.skip=true},skyd(){N.send({k:'sk',u:P.au,v:P.av,r:P.ring})},dyk(u,v){N.send({k:'dv',u,v})}}
})();
