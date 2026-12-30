/* Målstorm: hold, kampmotor og straffespark */
const $=i=>document.getElementById(i),R=Math.random,cl=(v,a,b)=>Math.max(a,Math.min(b,v)),hyp=Math.hypot;
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
/* ---------- Bane, opstillinger og hold ---------- */
const L=1700,B=1100,MID=B/2,GH=78,BAR=50,BOX=230,BOXW=290;
const PATS=['Ensfarvet','Striber','Halveret','Bånd'];
const BK=[[.2,.13],[.14,.37],[.14,.63],[.2,.87]];
const FORM={'4-3-3':[...BK,[.4,.5],[.5,.28],[.5,.72],[.8,.15],[.86,.5],[.8,.85]],'4-4-2':[...BK,[.52,.13],[.43,.38],[.43,.62],[.52,.87],[.84,.38],[.84,.62]],'4-2-3-1':[...BK,[.36,.37],[.36,.63],[.66,.15],[.64,.5],[.66,.85],[.87,.5]],'3-5-2':[[.15,.27],[.13,.5],[.15,.73],[.46,.1],[.38,.5],[.54,.34],[.54,.66],[.46,.9],[.84,.38],[.84,.62]],'5-3-2':[[.21,.1],[.14,.3],[.12,.5],[.14,.7],[.21,.9],[.48,.27],[.4,.5],[.48,.73],[.83,.38],[.83,.62]]};
const RIVALS=[['Fjordens Lyn','#1b4fd8','#ffffff',0],['Bakkens Bisser','#7a1fa2','#ffd93b',1],['Skovens Ulve','#1d1d1d','#9be15d',3],['Havnens Hajer','#00a6b4','#ffffff',2],['Månens Stjerner','#f4f4f4','#d6249f',3],['Klitby Boldklub','#ffd021','#17191c',1],['Åens Oddere','#2e7d4f','#ffffff',0],['Mosens Hejrer','#8fc1ea','#1c2f5c',3],['Stenhøj IF','#8a1c2b','#f3e3c3',2],['Nordvinden','#0f2a52','#ff7a2f',3],['Vestens Vikinger','#c8102e','#17191c',1],['Søby Svaner','#ffffff','#1b4fd8',0],['Tordenby FC','#4a2bbf','#ffffff',1],['Engens Harer','#6fbf3a','#ffffff',2],['Kobberkøbing','#b4622d','#ffffff',0],['Isbjergets IK','#d9f3ff','#1b4fd8',1]];
const SKILL=['Fart','Skud','Aflevering','Dribling','Forsvar','Redning'];
const TYPES={'Allround':[62,62,62,62,62,20],'Lynhurtig':[85,60,50,70,45,20],'Skarpskytte':[65,88,52,65,40,20],'Playmaker':[58,58,88,66,40,20],'Mur':[62,38,60,50,90,30],'Målmand':[52,35,58,35,65,85]};
const SKIN=['#f6d3b3','#e3ae84','#bd8053','#8a5634','#5a3720'],HAIRC=['#17120f','#4a2c17','#8a4a1f','#d8a748','#b5371f','#d9d9d9','#2f6fe0','#e04fa0'],HAIRS=['Kort','Krøller','Langt','Skaldet','Hestehale','Hanekam'],BOOT=['#f4f4f4','#17191c','#e8361c','#ffd93b','#19b7ff','#e04fa0'];
const ri=(a,b)=>a+Math.floor(R()*(b-a+1)),pick=a=>a[R()*a.length|0];
const RN=['Bo','Rask','Knud','Gorm','Skjold','Ulf','Sejr','Eske','Frej','Balder','Ask','Hroar','Ravn','Lynge','Holger','Troels','Vidar','Sten','Malthe','Emil','Noah','Oskar','Karlo','Elias','August','Victor','Anton','Theo','Arthur','Magnus','Silas','Valdemar','Konrad','Tobias','Sylvester','Hjalte','Birk','Mikkel'],EN=['Lund','Bæk','Krogh','Dahl','Holm','Skov','Vang','Friis','Toft','Bjerg','Kjær','Lind','Møller','Brandt','Juhl','Høj','Winther','Ager','Damgaard','Ravn'];
let nid=Date.now()%1e9;
const mk=(n,no,ty,skin,hs,hc,boot,h=1)=>({id:nid++,n,no,ty,a:[...TYPES[ty]],cap:330,skin,hs,hc,boot,h,g:0,as:0,ap:0,age:20,pot:92,fit:100,inj:0,own:true});
function gen(ty,f,age){const p=mk(pick(RN)[0]+'. '+pick(EN),ri(2,40),ty,R()*5|0,R()*6|0,R()*6|0,R()*6|0,.95+R()*.12);p.own=false;p.age=age||ri(18,33);p.a=p.a.map(v=>cl(Math.round(v*f+R()*10-5),12,99));p.cap=p.a.reduce((a,b)=>a+b,0);const o=natOvr(p);p.pot=cl(Math.round(o+Math.max(0,(27-p.age)*(1+R()*1.6))),o,97);return p}
const natG=ty=>ty==='Målmand'?'Målmand':ty==='Mur'?'Forsvar':ty==='Playmaker'||ty==='Allround'?'Midtbane':'Angreb';
const posOf=i=>{if(i===0)return'Målmand';if(i>10)return'Bænk';const x=FORM[S.tac.f][i-1][0];return x<.3?'Forsvar':x<.72?'Midtbane':'Angreb'};
const OW={'Målmand':[.1,0,.15,0,.05,.7],'Forsvar':[.2,.05,.2,.1,.45,0],'Midtbane':[.15,.1,.4,.25,.1,0],'Angreb':[.25,.4,.1,.25,0,0]};
const wOvr=(p,g)=>Math.round(p.a.reduce((s,v,k)=>s+v*OW[g][k],0)),natOvr=p=>wOvr(p,natG(p.ty)),ovr=(p,i)=>wOvr(p,OW[posOf(i)]?posOf(i):natG(p.ty));
const START=()=>[mk('Viggo',1,'Målmand',0,0,1,1),mk('Bjørn',4,'Mur',1,2,3,1,1.05),mk('Storm',5,'Mur',3,0,0,0),mk('Aksel',10,'Playmaker',0,1,2,3),mk('Loke',7,'Lynhurtig',2,5,0,4,.95),mk('Falk',19,'Skarpskytte',1,0,3,2)];
const FILL=['Målmand','Mur','Mur','Mur','Mur','Playmaker','Allround','Allround','Playmaker','Lynhurtig','Skarpskytte','Lynhurtig'];
let S={at:0,v:4,t:[{name:'Tigerne',a:'#e8361c',b:'#ffffff',p:1},{name:'Fjordens Lyn',a:'#1b4fd8',b:'#ffffff',p:0}],who:'own',own:null,ownX:null,slots:[null,null,null,null,null],sat:[0,0,0,0,0],slot:0,wx:'0',tac:{f:'4-3-3',f2:'4-4-2',s:'0',p:'0',w:'1',d:'1',ro:{}},mode:'karriere',pl:'1',lv:'0',len:'4',feel:'0',help:'3',ctl:'0',snd:true,sq:START(),tp:5,rec:[0,0,0],car:null};
/* holdet skal have 18 spillere, gamle hold på ni bliver fyldt op */
/* fem gemte karrierer. Trøje, taktik og træningspoint hører til det spil, man er i */
const getX=()=>({t:S.t[0],tac:S.tac,tp:S.tp}),putX=x=>{if(x){S.t=[x.t,S.t[1]];S.tac=x.tac;S.tp=x.tp}};
function syncSq(){if(S.who==='car'&&S.car){S.car.sq=S.sq;S.car.x=getX();S.slots[S.slot]=S.car}else if(S.who==='own'){S.own=S.sq;S.ownX=getX()}}
function fixS(){if(S.own)S.sq=S.own;S.who='own';putX(S.ownX);if(!Array.isArray(S.slots)||S.slots.length!==5)S.slots=[null,null,null,null,null];if(!Array.isArray(S.sat))S.sat=[0,0,0,0,0];S.slots=S.slots.map(c=>c&&c.v===2?c:null);S.car=S.slots[S.slot]||null;S.tac={f2:'4-4-2',w:'1',d:'1',ro:{},...S.tac};if(!FORM[S.tac.f])S.tac={...S.tac,f:'4-3-3'};if(!Array.isArray(S.sq)||S.sq.length<6)S.sq=START();S.sq.forEach(p=>{p.id=p.id||nid++;for(const[k,v]of[['age',20],['pot',92],['fit',100],['inj',0],['as',0],['ap',0]])if(p[k]==null)p[k]=v;if(p.own==null)p.own=true});
 if(S.sq.length<14){const have={};S.sq.forEach(p=>have[p.ty]=(have[p.ty]||0)+1);for(const ty of FILL){if(S.sq.length>=18)break;if(have[ty]>0&&ty!=='Mur'){have[ty]--;continue}if(ty==='Mur'&&have.Mur>0){have.Mur--;continue}S.sq.push(gen(ty,.84,ri(18,27)))}while(S.sq.length<18)S.sq.push(gen(pick(FILL),.8,ri(17,24)));const us=new Set();S.sq.forEach(p=>{while(us.has(p.no))p.no=ri(2,60);us.add(p.no)});autoPick()}
 S.own=S.sq;if(S.v!==4){S.v=4;S.lv='0';S.mode='karriere';S.len='4';S.help='3'}}
function autoPick(){const pool=[...S.sq],out=[],ok=p=>p.inj>0?-60:0;for(let i=0;i<11;i++){const g=posOf(i);let b=null,bs=-1e9;for(const p of pool){const s=wOvr(p,g)+ok(p)-(100-p.fit)*.25+(natG(p.ty)===g?11:0)-(p.ty==='Målmand'&&g!=='Målmand'?30:0);if(s>bs)bs=s,b=p}pool.splice(pool.indexOf(b),1);out.push(b)}pool.sort((a,b)=>(b.ty==='Målmand')-(a.ty==='Målmand')||natOvr(b)-natOvr(a));S.sq=[...out,...pool]}
let hadLocal=false,cloud=null,cloudT=0;
const fit=o=>{if(!o||!o.t)return;const v=o.v;S={...S,...o};S.v=v;fixS()};
const pack=()=>JSON.stringify({...S,sq:undefined,car:undefined}),packM=()=>JSON.stringify({...S,sq:undefined,car:undefined,slots:undefined,sat:undefined,slot:undefined});
function save(){if(NET)return;syncSq();S.at=Date.now();if(S.who==='car')touchSlot(S.slot);try{localStorage.setItem('maalstorm',pack())}catch(e){}if(cloud){clearTimeout(cloudT);cloudT=setTimeout(push,1200)}}
/* på kontoen ligger holdet i ét dokument og hvert gemt spil i sit eget */
const dirty=new Set();function touchSlot(i){S.sat[i]=Date.now();dirty.add(i)}
let pushing=false;async function push(){if(pushing){cloudT=setTimeout(push,800);return}pushing=true;const d=[...dirty];dirty.clear();try{await cloud.main.set({at:S.at,json:packM()});for(const i of d)await cloud.slot(i).set({at:S.sat[i],json:S.slots[i]?JSON.stringify(S.slots[i]):''})}catch(e){for(const i of d)dirty.add(i)}pushing=false}
async function openCloud(){try{if(!window.claude||!claude.use)return;const[db,us]=await Promise.all([claude.use('db'),claude.use('user')]);if(!db||!us)return;const id=await us.id();if(!id)return;const main=db.doc('data/users/'+id+'/hold'),slot=i=>db.doc('data/users/'+id+'/spil'+i),all=await Promise.all([main.get(),...[0,1,2,3,4].map(i=>slot(i).get())]);if(all.some(s=>s.metadata&&s.metadata.fromCache))return;let ch=false;const busy=S.who==='car'?S.slot:-1;
 if(all[0].exists){const r=all[0].data();if(!hadLocal||r.at>S.at&&busy<0){const k={slots:S.slots,sat:S.sat,slot:S.slot};fit({...JSON.parse(r.json),...k});S.at=r.at;ch=true}}
 for(let i=0;i<5;i++){const s=all[i+1],r=s.exists?s.data():null;if(r&&r.at>(S.sat[i]||0)&&i!==busy){let c=null;try{c=r.json?JSON.parse(r.json):null}catch(e){continue}S.slots[i]=c&&c.v===2?c:null;S.sat[i]=r.at;ch=true}else if(S.sat[i]&&(!r||r.at<S.sat[i]))dirty.add(i)}
 if(busy<0)S.car=S.slots[S.slot]||null;cloud={main,slot};if(ch){try{localStorage.setItem('maalstorm',pack())}catch(e){}if(onCloud)onCloud()}if(S.at)push()}catch(e){}}
let onCloud=null;
try{const o=JSON.parse(localStorage.getItem('maalstorm'));if(o&&o.t){hadLocal=true;fit(o)}}catch(e){}fixS();
const mySquad=()=>S.sq.slice(0,11),hs=(p,k)=>!!(p.who.sp&&p.who.sp.includes(k));
function rivalSquad(f,stars){const ty=['Målmand','Mur','Mur','Mur','Mur','Playmaker','Allround','Playmaker','Lynhurtig','Skarpskytte','Lynhurtig'];return ty.map((t,i)=>{const p=gen(t,f);p.no=i+1;if(stars&&i>7)p.n=stars[i-8]||p.n;return p})}
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),far=(a,b)=>{a=rgb(a);b=rgb(b);return hyp(a[0]-b[0],a[1]-b[1],a[2]-b[2])};
let KIT;
function kits(u=S.t[1]){const h=S.t[0];KIT=[h,far(h.a,u.a)<110?{...u,a:u.b,b:u.a}:u];if(far(KIT[1].a,h.a)<110)KIT[1]={...u,a:far(h.a,'#ffffff')<200?'#1b4fd8':'#ffffff'}}
const abb=n=>(n.replace(/\s/g,'')||'HOLD').slice(0,3).toUpperCase();
/* ---------- Lyd ---------- */
let AC,crowd;
function audio(){if(!S.snd)return;try{if(!AC){AC=new (window.AudioContext||webkitAudioContext)();const b=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate),d=b.getChannelData(0);let l=0;for(let i=0;i<d.length;i++)d[i]=l=l*.96+(R()*2-1)*.04;const s=AC.createBufferSource();s.buffer=b;s.loop=true;crowd=AC.createGain();crowd.gain.value=.25;s.connect(crowd).connect(AC.destination);s.start()}AC.resume()}catch(e){AC=null}}
function tone(f,t,v=.15,type='sine',to=f){if(!AC||!S.snd||(M&&M.demo&&!P))return;const o=AC.createOscillator(),g=AC.createGain(),n=AC.currentTime;o.type=type;o.frequency.setValueAtTime(f,n);o.frequency.exponentialRampToValueAtTime(to,n+t);g.gain.setValueAtTime(v,n);g.gain.exponentialRampToValueAtTime(.001,n+t);o.connect(g).connect(AC.destination);o.start();o.stop(n+t)}
const kickS=()=>tone(170,.12,.4,'sine',60),whistle=()=>{tone(2300,.35,.06,'square',2150)};
function cheer(){if(crowd&&S.snd&&!(M&&M.demo&&!P)){const g=crowd.gain,n=AC.currentTime;g.cancelScheduledValues(n);g.setValueAtTime(1.6,n);g.linearRampToValueAtTime(.25,n+3)}}

/* ---------- Kampmotor ---------- */
let M=null,P=null,paused=false,speed=1;
const inp=[0,1].map(()=>({x:0,y:0,run:false,hold:'',pass:false,shot:'',thr:false,lob:false,skill:false,smart:false,ch:0,m:null}));
const mkP=(t,i,who)=>({t,i,who,q:who.a.map(v=>(v-60)/100),gk:i===0,kt:0,num:who.no,x:0,y:0,vx:0,vy:0,dx:t?-1:1,dy:0,cd:0,th:0,st:1,en:cl((who.fit??100)/100,.4,1),run:0,rec:0,lun:0,safe:0,hold:0,sk:0,skc:0,thr:0,rt:0,sd:1,slow:0,burst:0,yel:0});
function newMatch(o){
 o={sq:[mySquad(),rivalSquad(.8)],...o};
 M={demo:false,coach:false,hum:[false,false],k:[1,1],ez:1,ts:1,help:0,easy:false,kb:false,swT:0,offs:false,cards:false,tac:[S.tac,{f:'4-4-2',s:'0',p:'0'}],score:[0,0],shots:[0,0],on:[0,0],fouls:[0,0],corn:[0,0],poss:[1,1],t:0,len:120,half:1,phase:'play',ph:0,act:[null,null],lock:[0,0],tgt:[null,null],msg:'',sub:'',gl:[],cd:[],subs:0,sh:null,rec:[],set:null,done:{},...o};
 M.pl=[];for(let t=0;t<2;t++)for(let i=0;i<11;i++)if(!(M.prac&&t===1&&i))M.pl.push(mkP(t,i,M.sq[t][i]));
 M.ball={x:L/2,y:MID,z:0,vx:0,vy:0,vz:0,own:null,last:null,spin:0,cv:0,off:null};kickoff(0);sceneTeams()}
const fw=t=>t?-1:1,prog=(t,x)=>t?1-x/L:x/L,px=(t,p)=>t?L*(1-p):L*p,F=(p,has=true)=>{const T=M.tac[p.t];return FORM[!has&&T.f2||T.f][p.i-1]||[.5,.5]};
function rl(p){if(p.rl)return p.rl;const T=M.tac[p.t],x=(FORM[T.f][p.i-1]||[.5])[0],g=p.gk?'Målmand':x<.3?'Forsvar':x<.72?'Midtbane':'Angreb';return p.rl=ROLES[g][(T.ro&&T.ro[p.i])||0]||ROLES[g][0]}
function kickoff(t){const b=M.ball;M.set=null;b.off=null;for(const p of M.pl){const h=p.gk?[.02,.5]:F(p);p.x=px(p.t,p.gk?.02:h[0]*.5+.02);p.y=h[1]*B;p.vx=p.vy=0;p.cd=0;p.hold=0;p.dx=fw(p.t);p.dy=0;p.rec=0}
 const own=M.pl.filter(p=>p.t===t&&!p.gk).sort((a,c)=>F(c)[0]-F(a)[0]),s=own[0]||M.pl.find(p=>p.t===t);s.x=L/2-fw(t)*12;s.y=MID;if(own[1]){own[1].x=L/2-fw(t)*50;own[1].y=MID+60}for(const p of M.pl)if(p.t!==t&&hyp(p.x-L/2,p.y-MID)<140)p.x=L/2+fw(t)*145;
 Object.assign(b,{x:L/2,y:MID,z:0,vx:0,vy:0,vz:0,cv:0});take(s);s.safe=1;s.th=.5;M.phase='play'}
function take(p){const b=M.ball;if(b.off&&b.off.includes(p)){b.off=null;restart(1-p.t,p.x,p.y,'Offside','fk');return}b.off=null;if(b.last&&b.last.t!==p.t){b.last.rt-=.04;b.pass=null}else if(b.pass&&b.pass!==p&&b.last!==p)b.pass.rt+=.04;b.own=p;b.last=p;b.z=0;b.vx=b.vy=b.vz=b.cv=0;p.hold=0;p.rec=0;p.th=.15+R()*.2;for(const q of M.pl)q.rec=0;if(M.hum[p.t])p.safe=Math.max(p.safe,M.easy?1.3:[.1,.35,.7][M.help])}
function kick(p,vx,vy,vz){const b=M.ball;M.set=null;b.own=null;b.last=b.kicker=p;p.kt=.35;b.vx=vx;b.vy=vy;b.vz=vz;b.cv=0;b.z=Math.max(1,b.z);p.cd=.35;p.hold=0;kickS()}
function restart(t,x,y,txt,kind){M.phase='stop';M.ph=M.demo?.4:1.1;M.msg=txt;M.re={t,x:cl(x,3,L-3),y:cl(y,3,B-3),kind};M.set=null;whistle()}
function doRestart(){const {t,x,y,kind}=M.re;let s;if(kind==='goal')s=M.pl.find(p=>p.t===t&&p.gk);else{let d=1e9;for(const p of M.pl)if(p.t===t&&!p.gk){const q=hyp(p.x-x,p.y-y)-(kind==='fk'&&prog(t,x)>.72?p.q[1]*250:0);if(q<d)d=q,s=p}}if(!s)s=M.pl.find(p=>p.t===t);
 s.x=x;s.y=y;s.vx=s.vy=0;const a0=Math.atan2(MID-y,px(t,1)-x);s.dx=Math.cos(a0);s.dy=Math.sin(a0);if(kind==='ind'){s.dx=fw(t)*.5;s.dy=y<MID?.85:-.85}
 for(const p of M.pl)if(p.t!==t&&!p.gk){const d=hyp(p.x-x,p.y-y)||1;if(d<125){const a=Math.atan2(MID-y+.1,px(p.t,0)-x)+(p.i-5)*.16;p.x=cl(x+Math.cos(a)*130,10,L-10);p.y=cl(y+Math.sin(a)*130,10,B-10)}}
 /* spillerne når på plads, mens bolden hentes */
 const y1=y<MID?1:-1;if(kind==='hj')for(const p of M.pl)if(p!==s&&!p.gk&&F(p)[0]>(p.t===t?.3:.1)){const X=px(t,1)-fw(t)*(45+(p.i%4)*42-(p.t===t?0:14)),Y=MID+((p.i*67)%230-115);p.x+=(X-p.x)*.8;p.y+=(Y-p.y)*.8;p.vx=p.vy=0}
 if(kind==='ind')M.pl.filter(p=>p.t===t&&!p.gk&&p!==s).sort((a,b)=>hyp(a.x-x,a.y-y)-hyp(b.x-x,b.y-y)).slice(0,4).forEach((p,i)=>{const a=[[90,60],[150,60],[60,150],[-70,110]][i];p.x+=(cl(x+fw(t)*a[0],20,L-20)-p.x)*.7;p.y+=(cl(y+y1*a[1],20,B-20)-p.y)*.7});
 M.ball.x=x;M.ball.y=y;take(s);M.phase='play';M.msg='';if(kind!=='goal')M.set={p:s,kind,t:0};s.safe=1}
const nearOpp=p=>{let d=1e9,o=null;for(const q of M.pl)if(q.t!==p.t){const e=hyp(q.x-p.x,q.y-p.y);if(e<d)d=e,o=q}return[d,o]};
const offLine=t=>{const a=M.pl.filter(p=>p.t!==t).map(p=>prog(t,p.x)).sort((x,y)=>y-x);return Math.max(.5,a[1]??1)};
function markOff(p){const b=M.ball;b.off=null;if(!M.offs||M.set&&M.set.kind!=='fk'||p.gk)return;const l=Math.max(offLine(p.t),prog(p.t,b.x))+.008,o=M.pl.filter(q=>q.t===p.t&&q!==p&&prog(p.t,q.x)>l);if(o.length)b.off=o}
function bestPass(p,ax,ay,fwd){let bs=-1e9,m=null;const al=hyp(ax,ay);for(const q of M.pl){if(q.t!==p.t||q===p||q.gk)continue;const dx=q.x-p.x,dy=q.y-p.y,d=hyp(dx,dy)||1;let s;
  if(al){const c=(dx*ax+dy*ay)/d/al;s=c*420-Math.abs(d-190)*.42+Math.min(nearOpp(q)[0],90)*.7-(c<.35?400:0)+(fwd?dx*fw(p.t)*.3:0)}
  else if(p.gk)s=Math.min(nearOpp(q)[0],150)*1.6-d*.42-Math.abs(q.y-MID)*.12+R()*40;
  else{s=dx*fw(p.t)*.5+Math.min(nearOpp(q)[0],120)*1.3-Math.abs(d-[160,210,300][+(M.tac[p.t].d??1)])*.36+R()*60+(rl(q)[0]==='Playmaker'||rl(q)[0]==='Falsk nier'?45:0);for(const o of M.pl)if(o.t!==p.t){const u=cl(((o.x-p.x)*dx+(o.y-p.y)*dy)/d/d,0,1);if(hyp(p.x+dx*u-o.x,p.y+dy*u-o.y)<30)s-=110}if(M.offs&&prog(p.t,q.x)>offLine(p.t)+.01)s-=300}
  if(s>bs)bs=s,m=q}return m}
const cnt=(t,k)=>{if(M.prac&&M.hum[t])M.done[k]=1};
function loft(p,m,tx,ty){const d=hyp(tx-p.x,ty-p.y)||1,vz=cl(105+d*.2,125,225),T=2*vz/400,v=d/T*(1+.12*T),a=Math.atan2(ty-p.y,tx-p.x)+(R()-.5)*.14*Math.max(.15,1-1.6*p.q[2]);kick(p,Math.cos(a)*v,Math.sin(a)*v,vz);if(m)m.rec=T+.8}
function passTo(p,m){if(M.hum[p.t]&&m){M.act[p.t]=m;M.lock[p.t]=1.2}M.ball.pass=p}
function pass(p,ax,ay,type=''){const m=bestPass(p,ax,ay,type==='thr');if(!m)return;markOff(p);const hand=M.set&&M.set.kind==='ind';if(hand)p.thr=.45;const d0=hyp(m.x-p.x,m.y-p.y),f=fw(p.t);
 if(type==='lob'||p.gk&&d0>330){loft(p,m,cl(m.x+m.vx*.7,40,L-40),cl(m.y+m.vy*.7,40,B-40));cnt(p.t,'lob')}
 else{let tx,ty;if(type==='thr'){const go=cl(d0*.45,70,170);tx=cl(m.x+f*go,30,L-60);ty=cl(m.y+(MID-m.y)*.12,30,B-30);cnt(p.t,'thr')}else{const tt=d0/400;tx=cl(m.x+m.vx*tt,25,L-25);ty=cl(m.y+m.vy*tt,25,B-25);cnt(p.t,'pass')}
  if(hs(p,'Præcis fod'))tx+=0;const d=hyp(tx-p.x,ty-p.y)||1,v=Math.min(640,d*.95+(type==='thr'?150:205)),e=(R()-.5)*.15*Math.max(.08,1-1.6*p.q[2])*(M.hum[p.t]&&M.help===2?.35:1)*(hs(p,'Præcis fod')?.45:1)*(M.sh&&p.t===0&&M.sh.k==='ro'?.5:1),a=Math.atan2(ty-p.y,tx-p.x)+e;kick(p,Math.cos(a)*v,Math.sin(a)*v,hand?70:12);if(hand){M.ball.z=46;M.ball.vz=70;const q=Math.min(1,430/v);M.ball.vx*=q;M.ball.vy*=q}m.rec=d/v+1.3}
 passTo(p,m)}
/* hjørnespark: indlæg med skru til den medspiller i feltet, man peger på */
function cross(s,out,ax,ay){const t=s.t,l=out.filter(p=>p!==s&&hyp(p.x-px(t,.95),p.y-MID)<230);const m=ay&&Math.abs(ay)>.3?l.sort((a,b)=>(b.y-a.y)*Math.sign(ay))[0]:l.sort((a,b)=>nearOpp(b)[0]+b.q[1]*40-nearOpp(a)[0]-a.q[1]*40)[0];if(!m)return pass(s,0,0);const h=M.set?M.set.t:0;loft(s,m,m.x+m.vx*.5,m.y+m.vy*.5);const b=M.ball,v=hyp(b.vx,b.vy),T=2*b.vz/400,c=(s.y<MID?1:-1)*fw(t)*.16,a=Math.atan2(b.vy,b.vx)+c;b.vx=Math.cos(a)*v;b.vy=Math.sin(a)*v;b.cv=-2*c*v/T;passTo(s,m)}
function shoot(p,pow,ty,err,curl){const gx=p.t?0:L,d=hyp(gx-p.x,ty-p.y),v=(430+pow*350)*(1+.3*p.q[1])*(curl?.86:1)*(hs(p,'Kanonskud')?1.1:1);let a=Math.atan2(ty-p.y,gx-p.x)+(R()-.5)*err*Math.max(.15,1-1.6*p.q[1])*(curl?hs(p,'Skruekonge')?.35:.7:1);p.rt+=.03;const c=curl?(ty>MID?-1:1)*fw(p.t)*.17:0;kick(p,Math.cos(a+c)*v,Math.sin(a+c)*v,38+pow*(d>300?165:115)+(curl?22:0));if(curl)M.ball.cv=-2*c*v*v/d;M.ball.off=null;M.shots[p.t]++;M.ball.sh=p.t;cnt(p.t,curl?'curl':'shot')}
function goalFor(g,k,as){for(const p of M.pl)if(p.t!==g)p.rt-=p.gk?.22:.08;M.score[g]++;M.on[g]++;const ok=k&&k.t===g;M.scorer=ok?k:null;as=ok&&as&&as!==k&&as.t===g?as:null;M.sub=ok?k.who.n+' ('+k.who.no+')'+(as?', oplæg '+as.who.n:''):'Selvmål';if(ok)k.rt+=1;if(as)as.rt+=.6;M.gl.push([g,ok?k.who.n:'Selvmål',Math.min(90,Math.ceil(M.t/M.len*90)),ok?k.who.id:0,as?as.who.id:0]);cheer()}
function foul(p,o){const t=o.t;M.fouls[p.t]++;let tx='Frispark';if(M.cards&&R()<(p.lun>0?.45:.18)){p.yel++;const red=p.yel>1||p.lun>0&&R()<.06;tx=red?'Rødt kort':'Gult kort';M.sub=p.who.n+' ('+p.who.no+')';M.cd.push([p.t,p.who.n,red]);if(red&&!p.gk){M.pl.splice(M.pl.indexOf(p),1);if(M.act[p.t]===p)M.act[p.t]=null}}
 if(prog(t,o.x)>1-BOX/L&&Math.abs(o.y-MID)<BOXW){M.phase='pen';M.ph=1.7;M.penT=t;M.msg='Straffespark!';M.ball.own=null;M.ball.vx=M.ball.vy=0;M.set=null;whistle()}else restart(t,o.x,o.y,tx,'fk')}
function swap(out,who){const p=M.pl.find(q=>q.who===out);if(!p)return;const n=mkP(p.t,p.i,who);for(const k of['x','y','dx','dy'])n[k]=p[k];M.pl[M.pl.indexOf(p)]=n;if(M.ball.own===p)M.ball.own=M.ball.last=n;if(M.act[p.t]===p)M.act[p.t]=n;if(M.set&&M.set.p===p)M.set.p=n;M.subs++;sceneTeams()}
function step(rt){
 if(P||M.phase==='end')return;const b=M.ball,dt=rt*M.ts;
 if(M.phase!=='play'){M.ph-=rt;if(M.phase==='goal'){b.x+=b.vx*dt;b.vx*=.88;b.y+=b.vy*dt;b.vy*=.88;b.z=Math.max(0,b.z-60*dt);for(const p of M.pl)p.run+=dt*(p.t===M.gt?14:3)}
  if(M.phase==='rep'){const r=M.rp;r.i+=rt*(r.i>r.f.length*.5?16:30);const fr=r.f[Math.min(r.f.length-1,r.i|0)];if(fr){[b.x,b.y,b.z]=fr.b;for(const[p,...a]of fr.p){p.vx=(a[0]-p.x)*8;p.vy=(a[1]-p.y)*8;[p.x,p.y,p.dx,p.dy,p.run,p.kt,p.lun]=a;p.spd=a[7]}}if(r.i>=r.f.length+6||M.skip){M.skip=false;M.phase='goal';M.ph=0;M.rp=null;M.rec=[]}else return}
  if(M.ph<=0){if(M.phase==='stop'){M.sub='';doRestart()}else if(M.phase==='pen'){M.sub='';matchPen()}else if(M.phase==='goal'&&!M.demo&&!M.prac&&M.rec.length>40){M.msg='';M.sub='';M.phase='rep';M.ph=99;M.skip=false;M.rp={f:M.rec.slice(-95),i:0};M.rec=[]}
   else if(M.phase==='goal'){M.rec=[];M.msg=M.sub='';kickoff(M.prac?0:1-M.gt)}else if(M.phase==='half'){M.msg='';M.half=2;for(const p of M.pl)p.en=Math.min(1,p.en+.08);kickoff(1)}}return}
 if(!M.demo&&!M.prac){M.fr=(M.fr||0)+1;if(M.fr%2===0){M.rec.push({b:[b.x,b.y,b.z],p:M.pl.map(p=>[p,p.x,p.y,p.dx,p.dy,p.run,p.kt,p.lun,hyp(p.vx,p.vy)])});if(M.rec.length>130)M.rec.shift()}}
 if(M.sh&&(M.sh.t-=rt)<=0)M.sh=null;
 if(!M.prac)M.t+=rt;
 if(M.half===1&&M.t>=M.len/2&&!M.set){M.phase='half';M.ph=2;M.msg='Pause';whistle();return}
 if(M.t>=M.len&&!M.set){if(M.demo){M.t=0;M.half=1;M.score=[0,0];kickoff(0);return}M.phase='end';M.msg='';whistle();finish();return}
 if(b.own)M.poss[b.own.t]+=dt;else if(b.last)M.poss[b.last.t]+=dt;
 const bp=[prog(0,b.x),prog(1,b.x)],air=b.z>20||b.vz>60,tl=air?Math.max(0,(b.vz+Math.sqrt(b.vz*b.vz+800*b.z))/400):.28,lead={x:cl(b.x+b.vx*tl,0,L),y:cl(b.y+b.vy*tl,0,B)};
 if(M.set){M.set.t+=dt;if(b.own!==M.set.p)M.set=null}
 for(let t=0;t<2;t++){
  const mine=M.pl.filter(p=>p.t===t),out=mine.filter(p=>!p.gk).sort((p,q)=>hyp(p.x-lead.x,p.y-lead.y)-hyp(q.x-lead.x,q.y-lead.y));
  const has=b.own&&b.own.t===t,sh=t===0&&M.sh?M.sh.k:'',T=sh==='pres'?{...M.tac[t],p:'1'}:sh==='ned'?{...M.tac[t],s:'-1',p:'0'}:M.tac[t],style=+T.s,I=inp[t],hu=M.hum[t],vsH=M.hum[1-t]&&!hu;M.lock[t]-=rt;let act=null;M.tgt[t]=null;
  if(hu){
   if(has&&!b.own.gk)M.act[t]=b.own;
   else if(out.length){const c=M.act[t],rc=out.find(p=>p.rec>0);if(!c||c.t!==t||c.gk||!M.pl.includes(c)){M.act[t]=rc||out[0];M.lock[t]=.8}else if(M.lock[t]<=0&&!(b.last&&b.last.t===t&&c.rec>0)&&hyp(c.x-lead.x,c.y-lead.y)>hyp(out[0].x-lead.x,out[0].y-lead.y)+(M.kb?(b.own?190:110):85)){M.act[t]=out[0];M.lock[t]=M.kb?2.2:.9}
    if(I.pass&&!has){M.act[t]=out.find(p=>p!==M.act[t])||out[0];M.lock[t]=1.6;I.pass=false}}
   act=M.act[t];if(act!==I.la){I.la=act;I.hx=I.x;I.hy=I.y;I.wait=M.kb&&!(b.own===act&&hyp(I.x,I.y)<.15)?.4:0}if(I.wait>0){I.wait-=rt;if(I.x!==I.hx||I.y!==I.hy)I.wait=0}
   if(I.smart){I.smart=false;if(has){const o=b.own,dg=hyp(px(t,1)-o.x,MID-o.y);if(M.set&&M.set.kind==='hj')I.lob=true;else if(!o.gk&&!(M.set&&M.set.kind==='ind')&&(dg<370&&Math.abs(o.y-MID)<300||I.m&&Math.abs(I.m.x-px(t,1))<130&&Math.abs(I.m.y-MID)<GH+70)){I.shot='shot';I.ch=.6}else I.pass=true}else if(act&&hyp(act.x-b.x,act.y-b.y)<85)I.skill=true;else I.pass=true;
    if(!has&&I.pass){M.act[t]=out.find(p=>p!==M.act[t])||out[0];M.lock[t]=1.6;I.pass=false;act=M.act[t]}}
   if(b.own===act||has&&b.own.gk){const o=b.own,ax=I.x||(o.gk?fw(t):o.dx),ay=I.x||I.y?I.y:o.gk?0:o.dy;M.tgt[t]=bestPass(o,ax,ay,false);
    if(I.hold)I.ch=Math.min(1,I.ch+rt/.8);
    if(I.pass)pass(o,ax,ay);else if(I.thr)pass(o,ax,ay,'thr');else if(I.lob){if(M.set&&M.set.kind==='hj')cross(o,out,I.x,I.y);else pass(o,ax,ay,'lob')}
    else if(I.skill&&!M.set&&!o.gk&&o.skc<=0){o.sk=.38;o.skc=2;o.burst=.8;o.safe=Math.max(o.safe,.75+o.q[3]*.5);const[d,q]=nearOpp(o);o.sd=q&&(o.dx*(q.y-o.y)-o.dy*(q.x-o.x))>0?-1:1;if(q&&d<75&&R()<.75+o.q[3]*.5)q.slow=.9;cnt(t,'skill')}
    else if(I.shot&&M.set&&M.set.kind==='hj'){I.shot='';I.ch=0;cross(o,out,ax,ay)}
    else if(I.shot&&!(M.set&&M.set.kind==='ind')){const g=M.pl.find(p=>p.t!==t&&p.gk),cu=I.shot==='curl',h=M.help,dg=hyp(px(t,1)-o.x,MID-o.y);let sg=Math.abs(I.y)>.3?Math.sign(I.y):h&&g?(g.y>MID+3?-1:g.y<MID-3?1:o.y>MID?-1:1):0,pw=h===2?cl(I.ch,.45,.8):Math.max(.2,I.ch);if(h===2&&dg<180)pw=Math.min(pw,.6);
     shoot(o,pw,h===0?MID+cl(I.y,-1,1)*GH*.88:MID+sg*GH*(cu?.86:.76),h===2?.05:pw>.92?.17:.08,cu);I.ch=0}}
   else{I.ch=0;if((I.shot||I.skill)&&act&&act.lun<=-.8){act.lun=.3;cnt(t,'tack')}}
   if(!I.hold&&!I.shot)I.ch=0;I.pass=I.thr=I.lob=I.skill=false;I.shot=''}
  /* dødbold: computeren sparker selv, og mennesket får god tid */
  if(M.set&&M.set.p.t===t&&M.set.t>(hu?12:1.2)){const s=M.set.p,k=M.set.kind,dg=hyp(px(t,1)-s.x,MID-s.y);if(k==='hj')cross(s,out,0,R()-.5);else if(k==='fk'&&dg<430&&!hu)shoot(s,.5+R()*.25,MID+(R()<.5?-1:1)*GH*.8,.2,true);else pass(s,0,0)}
  const offL=has&&M.offs?offLine(t):1,chase=has?0:+T.p?2:1,corner=M.set&&M.set.kind==='hj',foes=has?null:M.pl.filter(p=>p.t!==t&&!p.gk);
  for(const p of mine){let wx=0,wy=0;const sf=(sh==='kom'?1.05:1)*(1+.36*p.q[0])*(1-.2*(1-p.en))*(p.slow>0?.45:1);let v=142*sf*M.k[t];p.cd-=dt;p.safe-=dt;p.rec-=dt;p.lun-=dt;p.sk-=dt;p.skc-=dt;p.slow-=dt;p.burst-=dt;p.thr-=dt;p.st=Math.min(1,p.st+dt*.13);p.en=Math.max(.35,p.en-rt/M.len*(.22+(+T.p?.1:0))*(M.demo?0:1)*(hs(p,'Udholdende')?.6:1));
   const go=(x,y)=>{const dx=x-p.x,dy=y-p.y,d=hyp(dx,dy);if(d>4){const s=Math.min(1,d/25);wx=dx/d*s;wy=dy/d*s}},setMe=M.set&&M.set.p===p,h=p.gk?null:F(p,has),r=out.indexOf(p);
   if(M.drill&&t===0&&p!==act&&!(p.rec>0&&!b.own)){v=0}
   else if(setMe){if(p===act&&hyp(I.x,I.y)>.3){const n=hyp(I.x,I.y);p.dx+=(I.x/n-p.dx)*.15;p.dy+=(I.y/n-p.dy)*.15}v=0}
   else if(p===act){const free=I.wait>0&&b.own!==p,m=free?0:hyp(I.x,I.y),help=M.help;if(m>.15){wx=I.x/Math.max(1,m);wy=I.y/Math.max(1,m);if(M.prac)M.done.move=1}
    else if(M.easy&&!M.kb&&b.own===p){const gx=px(t,1),d=hyp(gx-p.x,MID-p.y);if(d>210){let ax=(gx-p.x)/d,ay=(MID-p.y)/d*(d<500?1:.3);const[od,o]=nearOpp(p);if(o&&od<110){const s=(ax*(o.y-p.y)-ay*(o.x-p.x))>0?-1:1,ox=ax;ax+=-ay*s*.9;ay+=ox*s*.9}const n=hyp(ax,ay)||1;wx=ax/n*.8;wy=ay/n*.8}}
    v=(M.easy?(M.kb?168/M.ts*.93:176):150)*sf;if(I.run&&p.st>.05&&m>.15){v=200*sf;p.st-=dt*(help===2?.2:.3);if(M.prac)M.done.run=1}
    if(p.lun>0){v=290;if(m<=.15){wx=p.dx;wy=p.dy}}
    else if(p.rec>0&&!b.own&&(help===2&&!M.kb||m<=.15)){go(lead.x,lead.y);v=195*sf}
    else if(m<=.15&&help&&!has&&!M.drill){if(b.own&&(b.own.safe>0||M.set)){const a=Math.atan2(p.y-b.y,p.x-b.x);go(b.x+Math.cos(a)*(M.set?130:45),b.y+Math.sin(a)*(M.set?130:45))}else go(lead.x,lead.y);v=165*sf}
    if(p.burst>0)v*=hs(p,'Lynstart')?1.42:1.25;if(p.sk>0&&b.own===p){const s=p.sd;wx+=-p.dy*s*.8;wy+=p.dx*s*.8}}
   else if(p.gk){const gx=px(t,.014),bd=hyp(b.x-px(t,0),b.y-MID);
    if(b.own===p){p.hold+=dt;const w=hu&&!M.coach?(M.help===2?2.2:4):1.1;if(p.hold>w)pass(p,0,0);else go(px(t,.05),MID)}
    else if(!b.own&&bd<230&&hyp(b.vx,b.vy)<270&&b.z<40&&hyp(p.x-b.x,p.y-b.y)<150){go(b.x,b.y);v=180}
    else if(b.own&&b.own.t!==t&&bd<150&&hyp(p.x-b.x,p.y-b.y)<110){go(gx+(b.x-gx)*.55,MID+(b.y-MID)*.6);v=165}
    else{let y=MID+(b.y-MID)*.3;const s=b.vx*fw(t)<-200&&!b.own;if(s){const tt=(gx-b.x)/b.vx;y=b.y+b.vy*tt+.5*(b.cv?b.cv*tt*tt*.6:0)}go(gx+fw(t)*(s?0:Math.max(0,34-bd*.05)),cl(y,MID-GH-6,MID+GH+6));v=s?(M.coach?112:150)*(vsH?M.k[t]*(.8+.2*M.ez):1)*(1+.5*p.q[5]):130}}
   else if(b.own===p){p.th-=dt;const gx=px(t,1),dg=hyp(gx-p.x,MID-p.y),[od,o]=nearOpp(p);let ax=gx-p.x,ay=(MID-p.y)*(dg<480?1:.25);const m=hyp(ax,ay)||1;ax/=m;ay/=m;
    if(o&&od<95&&(o.x-p.x)*ax+(o.y-p.y)*ay>-10){const s=(ax*(o.y-p.y)-ay*(o.x-p.x))>0?-1:1;ax+=-ay*s*.9;ay+=ax*s*.9}
    wx=ax;wy=ay;const n=hyp(wx,wy)||1;wx/=n;wy/=n;v*=.97;
    if(p.th<=0&&p.safe<.7){p.th=.16+R()*.16;const soft=vsH?M.ez:1,pr=prog(t,p.x);
     if(dg<285+style*35&&Math.abs(p.y-MID)<230&&R()<(dg<165?.75:.26)*(.4+.6*soft))shoot(p,.4+R()*.4,MID+(R()<.5?-1:1)*GH*(.35+R()*.6),vsH?.3-.12*M.ez:.19,R()<.25);
     else if(pr>.78&&Math.abs(p.y-MID)>200&&R()<.4){const m=out.find(q=>q!==p&&prog(t,q.x)>.84);if(m){markOff(p);loft(p,m,m.x,m.y);passTo(p,m)}else pass(p,0,0)}
     else if(pr>.4&&od>45&&R()<.05+.03*style)pass(p,fw(t),(R()-.5)*.8,'thr');
     else if(od<60&&R()<.5||R()<.1)pass(p,0,0)}}
   else{
    if(p.rec>0&&!b.own){go(lead.x,lead.y);v*=1.18}
    else if(!has&&!corner&&r<chase&&!(act&&r===0&&chase===1)){const o=b.own;if(o&&(o.gk||o.safe>0||M.set)){const a=Math.atan2(p.y-b.y,p.x-b.x),k=M.set||o.gk?135:42;go(b.x+Math.cos(a)*k,b.y+Math.sin(a)*k)}
      else if(o&&vsH&&(M.t*.45+p.i*.37)%1>M.ez){go(b.x-fw(1-t)*-46,b.y+(MID-b.y)*.1);v*=.96}
      else if(r===0||!o)go(lead.x,lead.y);else go(b.x-fw(t)*80,b.y+(MID-b.y)*.15);v*=1.1}
    else if(M.set&&M.set.kind==='ind'&&r>0&&r<(has?5:4)){const s=M.set.p,a=[[90,60],[150,-60],[60,150],[-70,110]][r-1],y=s.y<MID?1:-1;go(cl(s.x+fw(s.t)*a[0]+(has?0:-fw(s.t)*30),20,L-20),cl(s.y+y*(Math.abs(a[1])+(has?0:18)),20,B-20));v*=1.05}
    else if(corner&&h[0]>.3){go(px(M.set.p.t,1)-fw(M.set.p.t)*(50+(p.i%4)*42)-fw(M.set.p.t)*(has?0:-14),MID+((p.i*67)%230-115))}
    else{const ro=rl(p);let q=h[0]*.6+bp[t]*.42-.09+style*.05+(has?.05+ro[2]:-.02+ro[3]);if(has&&M.offs)q=Math.min(q,Math.max(offL,bp[t])-.012);let X=px(t,cl(q,.06,.93)),Y=cl(MID+(h[1]*B-MID)*[.84,1,1.13][+(T.w??1)]*(ro[0]==='Kant'?1.14:ro[0]==='Målræver'?.8:1)+(b.y-MID)*(has?.16:.34),35,B-35);
     if(foes&&q<.62){let d=135,o=null;for(const f of foes){const e=hyp(f.x-X,f.y-Y);if(e<d)d=e,o=f}if(o){X+=(o.x-fw(t)*22-X)*.6;Y+=(o.y+(MID-o.y)*.06-Y)*.6}}
     go(X,Y);v*=hyp(X-p.x,Y-p.y)>160?1.12:.93}}
   if(b.own===p&&!p.gk)v*=M.hum[t]?.96:.92;const f=Math.min(1,(p===act&&M.kb?rt*24:dt*(p===act?(M.ts<1&&M.help<2?8:13):8)));p.vx+=(wx*v-p.vx)*f;p.vy+=(wy*v-p.vy)*f}}
 for(const p of M.pl){for(const q of M.pl)if(q!==p){const dx=p.x-q.x,dy=p.y-q.y;if(dx<17&&dx>-17&&dy<17&&dy>-17){const d=hyp(dx,dy);if(d<17&&d>.01){p.x+=dx/d*(17-d)*.3;p.y+=dy/d*(17-d)*.3}}}
  p.x=cl(p.x+p.vx*dt,-8,L+8);p.y=cl(p.y+p.vy*dt,-8,B+8);if(M.set&&M.set.p===p){p.x=M.re.x;p.y=M.re.y;continue}const s=hyp(p.vx,p.vy);p.run+=s*dt*.075;if(s>25){const f=Math.min(1,M.kb&&M.hum[p.t]&&M.act[p.t]===p?rt*26:dt*13);p.dx+=(p.vx/s-p.dx)*f;p.dy+=(p.vy/s-p.dy)*f}}
 const o=b.own;
 if(o){const f=Math.min(1,dt*(M.kb&&M.hum[o.t]?32:18));b.x+=(o.x+o.dx*13-b.x)*f;b.y+=(o.y+o.dy*13-b.y)*f;b.z=o.gk?14:M.set&&M.set.kind==='ind'?46:0;b.spin+=1;
  if(!M.set&&!o.gk&&(b.x<-3||b.x>L+3||b.y<-3||b.y>B+3)&&o.safe<.5){outBall(o);return}
  if(!o.gk&&o.safe<=0&&!M.set)for(const p of M.pl)if(p.t!==o.t&&p.cd<=0&&hyp(p.x-b.x,p.y-b.y)<(M.hum[p.t]&&M.act[p.t]===p?25:20)){const h=M.hum[p.t]&&M.act[p.t]===p;const rate=(p.lun>0?9:h?[2.2,3,4.2][M.help]:1.6)*(M.hum[o.t]&&!M.hum[p.t]?M.ez*[1,.8,.55][M.help]*(M.easy?.6:1):1)*Math.max(.25,1+1.3*p.q[4])*Math.max(.25,1-1.2*o.q[3])*(hs(p,'Støvsuger')?1.35:1)*(hs(o,'Finteekspert')?.6:1);
   if(R()<rate*dt){const beh=(p.x-o.x)*o.dx+(p.y-o.y)*o.dy<-4;if(!M.prac&&R()<(p.lun>0?(beh?.5:.16):.05)*(h&&M.help===2?.4:1)){foul(p,o);return}o.cd=.7;p.rt+=.12;o.rt-=.05;take(p);if(M.phase!=='play')return;p.safe=Math.max(p.safe,.3);break}}}
 else{if(M.kb&&M.help===2&&b.last&&M.hum[b.last.t]){const q=M.act[b.last.t];if(q&&q!==b.last&&q.rec>0&&b.z<30){const s=hyp(b.vx,b.vy),x=q.x+q.vx*.12-b.x,y=q.y+q.vy*.12-b.y,d=hyp(x,y)||1,k=Math.min(1,dt*5),w=Math.max(s,190);b.vx+=(x/d*w-b.vx)*k;b.vy+=(y/d*w-b.vy)*k}}
  b.x+=b.vx*dt;b.y+=b.vy*dt;if(b.cv){const s=hyp(b.vx,b.vy)||1,nx=-b.vy/s,ny=b.vx/s;b.vx+=nx*b.cv*dt;b.vy+=ny*b.cv*dt}b.z+=b.vz*dt;b.vz-=400*dt;if(b.z<0){b.z=0;b.vz=b.vz<-60?-b.vz*.48:0;b.cv*=.3}const fr=Math.exp(-(b.z>2?.25:.95)*dt);b.vx*=fr;b.vy*=fr;
  const sp=hyp(b.vx,b.vy);let near=null,nd=1e9;for(const p of M.pl){const d=hyp(p.x-b.x,p.y-b.y);if(p.cd<=0&&d<nd&&d<(p.gk?25+9*p.q[5]:M.hum[p.t]&&M.act[p.t]===p?(M.kb&&p.rec>0?30:22):19)&&b.z<(p.gk?46:58))nd=d,near=p}
  if(near){const p=near;if(b.off&&b.off.includes(p)&&b.last.t===p.t){b.off=null;restart(1-p.t,p.x,p.y,'Offside','fk');return}if(b.last.t!==p.t){b.off=null}
   if(!p.gk&&b.z>27){const dg=hyp(px(p.t,1)-p.x,MID-p.y);if(dg<(hs(p,'Luftspecialist')?300:250)&&Math.abs(p.y-MID)<170){const as=b.pass;b.vx=b.vy=0;shoot(p,.3,MID+(R()<.5?-1:1)*GH*(.3+R()*.55),.3);b.z=36;b.vz=-20;b.pass=as}else if(b.last.t!==p.t&&prog(p.t,p.x)<.35){kick(p,fw(p.t)*330,(R()-.5)*260,120);b.z=36}else take(p)}
   else if(sp<340||p.gk&&R()<(M.coach||M.demo?.2:.44)+.55*p.q[5]||p.t===b.last.t&&!p.gk&&sp<650){if(p.gk&&b.sh!==p.t&&sp>330){M.on[1-p.t]++;b.sh=null;p.rt+=.2}take(p)}
   else{p.cd=.4;if(p.gk||R()<.42){const a=Math.atan2(b.y-p.y,b.x-p.x)+(R()-.5);b.vx=Math.cos(a)*sp*.35;b.vy=Math.sin(a)*sp*.35;b.vz=60;b.cv=0;b.last=p;if(p.gk&&R()<.5){b.vx=-fw(p.t)*sp*.32;b.vy=Math.sign(b.y-MID||1)*sp*.55;p.cd=1}}}if(M.phase!=='play')return}
  if(b.x<0||b.x>L){const g=b.x<0?1:0;if(Math.abs(b.y-MID)<GH&&b.z<BAR){M.gt=g;M.phase='goal';M.ph=M.demo?1.6:3;M.msg='MÅL!';goalFor(g,b.kicker,b.pass);b.vx=cl(b.vx,-300,300);b.cv=0;whistle();return}outBall(b.last)}
  else if(b.y<0||b.y>B)outBall(b.last)}
}
function outBall(l){const b=M.ball;if(M.prac){restart(0,L*.5,MID,'Ny bold','fk');return}if(b.x<0||b.x>L){const g=b.x<0?1:0;if(l.t===g)restart(1-g,px(1-g,.045),MID,'Målspark','goal');else{M.corn[g]++;restart(g,b.x<0?5:L-5,b.y<MID?5:B-5,'Hjørnespark','hj')}}else restart(1-l.t,cl(b.x,20,L-20),b.y<0?3:B-3,'Indkast','ind')}
/* ---------- Straffespark ---------- */
function newPen(two,lv,sq){P={two,lv,sq,k:[[],[]],turn:0,ph:'aim',t:0,au:0,av:.45,ring:0,u:0,v:.3,ku:0,kv:.36,dv:null,res:''};$('pens').hidden=false;penTurn()}
const shooterHuman=()=>P.single?M.hum[P.turn]:P.two||P.turn===0,keeperHuman=()=>P.single?M.hum[1-P.turn]:P.two||P.turn===1;
function matchPen(){const t=M.penT,me=M.pl.filter(p=>p.t===t&&!p.gk).sort((a,b)=>b.who.a[1]-a.who.a[1])[0],k=M.pl.find(p=>p.t!==t&&p.gk);P={single:true,two:M.hum[0]&&M.hum[1],lv:lv(),shp:me,k:[[],[]],turn:t,ph:'aim',t:0,ring:0,sh:me.who,gk:k.who};$('pens').hidden=true;$('touch').hidden=true;penTurn()}
function endMatchPen(){const t=P.turn,g=P.k[t][0],sp=P.shp;P=null;tip('');M.phase='play';M.msg='';if(g){goalFor(t,sp,null);kickoff(1-t)}else restart(1-t,px(1-t,.045),MID,'Målspark','goal');showTouch()}
function penTurn(){if(!P.single)Object.assign(P,{sh:P.sq[P.turn][10-P.k[P.turn].length%11],gk:P.sq[1-P.turn][0]});Object.assign(P,{ph:'aim',t:0,dv:null,ku:0,kv:.36,au:0,av:.45,res:''});const n=S.t[P.turn].name,k=S.t[1-P.turn].name;
 tip(!shooterHuman()&&!keeperHuman()?'Straffespark':NET?OL.penTip():P.two?`${P.sh.n} skyder for ${n}. ${k} redder: tryk, hvor du vil kaste dig, når bolden er på vej.`:shooterHuman()?P.sh.n+' skyder: peg i målet, og tryk, når ringen er lille. Eller brug tasterne: '+S.keys.solo.shot.t+' skyder.':'Du er målmand: tryk hurtigt, hvor du vil kaste dig. Eller brug retningstasterne.');
 $('pens').innerHTML='';if(!P.single)for(let t=0;t<2;t++){const d=document.createElement('div'),b=document.createElement('b');b.textContent=abb(S.t[t].name);d.append(b);for(let i=0;i<Math.max(5,P.k[0].length,P.k[1].length+(P.k[t].length>4?1:0));i++){const u=document.createElement('u');if(i<P.k[t].length)u.className=P.k[t][i]?'g':'m';d.append(u)}$('pens').append(d)}hud()}
const ringR=()=>(.05+.2*(.5+.5*Math.sin(P.ring*4.2)))*(1.5-P.sh.a[1]/120);
function penShoot(x){if(P.ph!=='aim'||!x&&!myShot())return;if(NET&&NET.g)return OL.skyd();const r=ringR(),a=R()*6.28,q=Math.sqrt(R())*r;P.u=P.au+Math.cos(a)*q;P.v=Math.max(.04,P.av+Math.sin(a)*q*1.3);P.ph='run';P.t=0}
function penDive(u,v,x){if(P.dv||!x&&!myKeep()||(P.ph!=='fly'&&!(P.ph==='run'&&!P.two)))return;if(NET&&NET.g)return OL.dyk(u,v);P.dv={u:cl(u,-1,1),v:cl(v,.15,.95),t:0}}
function stepPen(dt){if(P.hold)return;P.t+=dt;P.ring+=dt;
 if(P.ph==='aim'){if(shooterHuman()){const mi=+myShot(),x=mi*(key('ArrowRight','KeyD')-key('ArrowLeft','KeyA')),y=mi*(key('ArrowUp','KeyW')-key('ArrowDown','KeyS'));P.au=cl(P.au+x*dt*1.5,-1.15,1.15);P.av=cl(P.av+y*dt*1.4,.03,1.15)}
  else if(P.t>1.1){const e=.3-P.sh.a[1]/500;P.u=(R()<.5?-1:1)*(.25+R()*.65)+(R()-.5)*e;P.v=.1+R()*.75+(R()-.5)*e;P.ph='run';P.t=0}}
 else if(P.ph==='run'&&P.t>.5){P.ph='fly';P.t=0;kickS();if(!keeperHuman()){const good=R()<[.3,.42,.55][P.lv]+(P.gk.a[5]-60)/200;P.dv={u:good?cl(P.u+(R()-.5)*.42,-.9,.9):(R()*1.8-.9),v:good?cl(P.v+(R()-.5)*.4,.2,.9):.2+R()*.6,t:-.12}}}
 if(P.dv){P.dv.t+=dt;const q=1-(1-cl(P.dv.t/.42,0,1))**2;P.ku=P.dv.u*q;P.kv=.36+(P.dv.v-.36)*q}
 const T=keeperHuman()?[1.15,.95,.8][P.two?1:P.lv]:.7;P.T=T;
 if(P.ph==='fly'&&P.t>=T){const out=Math.abs(P.u)>1||P.v>1,sv=!out&&!P.noGk&&hyp((P.u-P.ku)/.31,(P.v-P.kv)/.45)<.75+P.gk.a[5]/320+((P.gk.sp||[]).includes("Straffedræber")?.2:0);P.res=out?'Forbi!':sv?'Reddet!':'MÅL!';P.k[P.turn].push(!out&&!sv);P.sv=sv;P.out=out;const dr0=!!P.dr;if(P.res==='MÅL!')cheer();else tone(200,.4,.1,'triangle',90);P.ph='done';P.t=0;if(dr0)drillPts()}
 if(P.ph==='done'&&P.t>1.7){if(P.dr)return drillShot();if(P.single)return endMatchPen();const [a,b]=P.k,s=[a,b].map(q=>q.filter(Boolean).length),n0=a.length,n1=b.length;let end;if(n0<=5&&n1<=5)end=s[0]>s[1]+5-n1||s[1]>s[0]+5-n0;else end=n0===n1&&s[0]!==s[1];
  if(n0===5&&n1===5)end=s[0]!==s[1];P.turn=1-P.turn;if(end){P.turn=0;penTurn();P.ph='end';tip('');finish()}else penTurn()}}
