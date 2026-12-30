// Lyd og musik: alt spilles med toner lavet i browseren, ingen lydfiler
const Lyd=(()=>{
let ac=null,mm,mus,fxb,amb={},rev,nb,vol={m:55,e:70},mood='dag',next=0,bar=0,timer=0,seed=1,mot=[];
try{Object.assign(vol,JSON.parse(localStorage.getItem('snetoppen-lyd')||'{}'))}catch{}
vol.on={snak:0,fugle:1,lift:1,ski:1,vind:1,heli:1,klokke:1,knap:1,lavine:1,...vol.on};const on=k=>!!vol.on[k],HVAD={byg:'knap',køb:'knap',riv:'knap',alarm:'heli',klokke:'klokke',sus:'ski',pust:'ski',stav:'ski',lavine:'lavine'};
const F=m=>440*Math.pow(2,(m-69)/12),R=()=>{seed=(seed*16807)%2147483647;return seed/2147483647},cl=(v,a,b)=>v<a?a:v>b?b:v;
function init(){if(ac){if(ac.state!=='running')ac.resume?.().catch(()=>{});return}
 try{ac=new(window.AudioContext||window.webkitAudioContext)}catch{return}
 const out=ac.createDynamicsCompressor();out.threshold.value=-16;out.ratio.value=5;out.connect(ac.destination);
 mm=ac.createGain();mus=ac.createGain();fxb=ac.createGain();mus.connect(mm);mm.connect(out);fxb.connect(out);
 const L=ac.sampleRate*2,ir=ac.createBuffer(2,L,ac.sampleRate);for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<L;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/L,3.2)}
 rev=ac.createConvolver();rev.buffer=ir;const rg=ac.createGain();rg.gain.value=.22;rev.connect(rg);rg.connect(mus);
 nb=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate);{const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
 {const s=ac.createBufferSource(),b=ac.createBiquadFilter(),b2=ac.createBiquadFilter(),g=ac.createGain();s.buffer=nb;s.loop=true;b.type=b2.type='bandpass';b.frequency.value=b2.frequency.value=380;b.Q.value=9;b2.Q.value=5;g.gain.value=0;s.connect(b);b.connect(b2);b2.connect(g);g.connect(fxb);s.start();amb.wind={g,b,b2}}
 {const g=ac.createGain();g.gain.value=0;for(const f of[98,147.3]){const o=ac.createOscillator();o.type='sine';o.frequency.value=f;o.connect(g);o.start()}g.connect(fxb);amb.lift={g}}
 setVol();next=ac.currentTime+.3;timer=setInterval(pump,120)}
function setVol(k,v){if(k){vol[k]=v;try{localStorage.setItem('snetoppen-lyd',JSON.stringify(vol))}catch{}}if(!ac)return;const t=ac.currentTime;mm.gain.setTargetAtTime(Math.pow(vol.m/100,1.6)*2.4,t,.08);fxb.gain.setTargetAtTime(Math.pow(vol.e/100,1.6)*1.4,t,.08)}
// --- Instrumenter
function osc(t,f,d,g,type='sine',a=.005,to=mus,wet=true){const o=ac.createOscillator(),e=ac.createGain();o.type=type;o.frequency.value=f;e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(g,t+a);e.gain.exponentialRampToValueAtTime(.0004,t+d);o.connect(e);e.connect(to);if(wet&&to===mus)e.connect(rev);o.start(t);o.stop(t+d+.05);return o}
const pluck=(t,m,g)=>{osc(t,F(m),1.3,g,'triangle');osc(t,F(m+12),.6,g*.35)};
const bell=(t,m,g,to)=>{osc(t,F(m),1.9,g,'sine',.003,to);osc(t,F(m)*2.76,.7,g*.35,'sine',.003,to);osc(t,F(m)*5.4,.25,g*.15,'sine',.002,to)};
const bass=(t,m,d,g)=>{osc(t,F(m),d,g,'triangle',.01,mus,false);osc(t,F(m-12),d,g*.6,'sine',.01,mus,false)};
const reed=(t,m,d,g)=>{const b=ac.createBiquadFilter(),e=ac.createGain();b.type='lowpass';b.frequency.value=1500;e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(g,t+.03);e.gain.setValueAtTime(g,t+d*.75);e.gain.linearRampToValueAtTime(0,t+d);for(const q of[-6,6]){const o=ac.createOscillator();o.type='sawtooth';o.frequency.value=F(m);o.detune.value=q;o.connect(b);o.start(t);o.stop(t+d+.05)}b.connect(e);e.connect(mus);e.connect(rev)};
const pad=(t,ms,d,g)=>{const b=ac.createBiquadFilter(),e=ac.createGain();b.type='lowpass';b.frequency.value=750;e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(g,t+d*.35);e.gain.linearRampToValueAtTime(0,t+d*1.15);for(const m of ms)for(const q of[-5,5]){const o=ac.createOscillator();o.type='sawtooth';o.frequency.value=F(m);o.detune.value=q;o.connect(b);o.start(t);o.stop(t+d*1.15+.05)}b.connect(e);e.connect(mus);e.connect(rev)};
function hiss(t,d,g,f,type='highpass',to=mus,q=.7,sweep){const s=ac.createBufferSource(),b=ac.createBiquadFilter(),e=ac.createGain();s.buffer=nb;b.type=type;b.frequency.setValueAtTime(f,t);if(sweep)b.frequency.exponentialRampToValueAtTime(sweep,t+d);b.Q.value=q;e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(g,t+Math.min(.01,d*.2));e.gain.exponentialRampToValueAtTime(.0004,t+d);s.connect(b);b.connect(e);e.connect(to);s.start(t,Math.random()*2);s.stop(t+d+.05)}
// --- Musik
const CH={C:[60,64,67],Am:[57,60,64],F:[53,57,60],G:[55,59,62],Em:[52,55,59],Dm:[50,53,57],D:[50,54,57]},PEN=[67,69,72,74,76,79,81,84];
function newMotif(n){mot=[];let i=3;for(let k=0;k<n;k++){i=cl(i+Math.round((R()-.5)*3.4),0,7);mot.push(R()<.22?null:PEN[i])}}
const near=(m,c)=>{if(m===null)return null;let b=m,d=9;for(const x of c)for(const o of[0,12,24])if(Math.abs(x+o-m)<d){d=Math.abs(x+o-m);b=x+o}return b};
const JB=[[76,1],[76,1],[76,2],[76,1],[76,1],[76,2],[76,1],[79,1],[72,1.5],[74,.5],[76,4],[77,1],[77,1],[77,1.5],[77,.5],[77,1],[76,1],[76,1],[76,.5],[76,.5],[76,1],[74,1],[74,1],[76,1],[74,2],[79,2],[76,1],[76,1],[76,2],[76,1],[76,1],[76,2],[76,1],[79,1],[72,1.5],[74,.5],[76,4],[77,1],[77,1],[77,1.5],[77,.5],[77,1],[76,1],[76,1],[76,.5],[76,.5],[79,1],[79,1],[77,1],[74,1],[72,4]];
const g1=[[67,1.5],[69,.5],[67,1]],e3=[[64,3]],a2=[[69,2],[69,1]],c2=[[72,1.5],[71,.5],[69,1]];
const SN=[g1,e3,g1,e3,[[74,2],[74,1]],[[71,3]],[[72,2],[72,1]],[[67,3]],a2,c2,g1,e3,a2,c2,g1,e3,[[74,2],[74,1]],[[77,1.5],[74,.5],[71,1]],[[72,3]],[[76,3]],[[72,1],[67,1],[64,1]],[[67,1.5],[65,.5],[62,1]],[[60,3]],[[null,3]]].flat();
const TUNE=[{n:JB,q:.33,b:4,ch:'C C C C F C D G C C C C F C G C'.split(' '),bells:true},{n:SN,q:.62,b:3,ch:'C C C C G G C C F F C C F F C C G G C C C G C C'.split(' ')}];let tune=0,tb=0;
function gen(t,mood,n){
 if(mood==='jb'||mood==='sn'){const T=TUNE[mood==='jb'?0:1],q=T.q,tb=n%T.ch.length;const c=CH[T.ch[tb]];let p=0;const t0=tb*T.b;for(const[m,d]of T.n){if(p>=t0&&p<t0+T.b&&m)bell(t+(p-t0)*q,m,.12);p+=d}
  bass(t,c[0]-12,q*T.b*.9,.13);for(let k=1;k<T.b;k++)c.forEach(m=>pluck(t+k*q,m,.028));if(T.bells)for(let k=0;k<T.b*2;k++)hiss(t+k*q/2,.07,k%2?.018:.03,7500);else pad(t,c,q*T.b,.012);return q*T.b}
 if(mood==='aften'){const q=.72,p=[[48,55,59,64],[45,55,60,64],[50,53,57,60],[43,53,59,62]][n%4];if(n%8===0)newMotif(8);bass(t,p[0]-(p[0]>47?12:0),q*3.4,.12);bass(t+q*2.5,p[0]-5+(p[0]<46?12:0)-12,q,.06);for(const k of[0,1.5,3])p.slice(1).forEach((m,i)=>osc(t+k*q+i*.012,F(m),1.6,k?.03:.045,'sine',.01));for(let k=0;k<4;k++)hiss(t+k*q,.12,k%2?.012:.006,6000);const a=mot[n%4*2],b=mot[n%4*2+1];if(n%16>3){if(a)osc(t+q*.5,F(near(a,p)),1.4,.055,'triangle',.02);if(b)osc(t+q*2.5,F(near(b,p)),1.4,.045,'triangle',.02)}return q*4}
 if(mood==='fest'){const q=.235,p=CH[['C','C','G','G','G','G','C','C','F','F','C','C','G','G','C','C'][n%16]];if(n%16===0)newMotif(8);bass(t,p[n%2]-12,q*1.6,.16);p.forEach(m=>reed(t+q*2,m+12,q*.9,.014));hiss(t+q*2,.05,.02,5000);const v=mot[n%8];if(v){reed(t,near(v,p),q*1.8,.035);if(n%2)reed(t+q*2,near(v+2,p),q*1.7,.03)}return q*4}
 const pk=mood==='påske',q=pk?.5:.58,p=CH[(pk?['C','F','C','G','Am','F','G','C']:['C','Am','F','G','C','Em','F','G'])[n%8]],ph=(n>>3)%4;if(n%16===0)newMotif(16);
 bass(t,p[0]-12,q*2.6,.13);p.forEach((m,i)=>{pluck(t+q+i*.015,m,.035);pluck(t+q*2+i*.015,m+(i===0?12:0),.03)});if(ph!==2)pad(t,p,q*3,.009);
 if(ph!==0||n>8){const a=mot[(n%8)*2],b=mot[(n%8)*2+1];if(a)(ph===2?bell:pluck)(t,near(a,p),.085);if(b)(ph===2?bell:pluck)(t+q*1.5,near(b,p),.06);if(a&&ph===3)pluck(t+q*2.5,near(a+2,p),.045)}
 if(pk&&R()<.4)for(let k=0;k<3+R()*3;k++){const o=osc(t+k*.11+R()*.03,2600+R()*900,.09,.018,'sine',.01);o.frequency.exponentialRampToValueAtTime(3600,t+k*.11+.07)}
 return q*3}
// --- Klangbank: guitar, klaver, elklaver, marimba, vibrafon og fløjte regnes ud én gang pr. tone og genbruges
const BANK={},SR=()=>24000,part=(d,w,a,k)=>{const c=2*Math.cos(w);let y1=0,y2=-Math.sin(w),e=a;for(let i=0;i<d.length;i++){d[i]+=y1*e;const y=c*y1-y2;y2=y1;y1=y;e*=k}};
function tone(k,m){const id=k+m;if(BANK[id])return BANK[id];const sr=SR(),f=F(m),D={gtr:1.8,bas:1.4,pno:2.4,ep:2,mar:.8,vib:2.6,flu:1.6}[k],N=sr*D|0,bf=ac.createBuffer(1,N,sr),d=bf.getChannelData(0),w=2*Math.PI*f/sr;
 if(k==='gtr'||k==='bas'){const P=Math.max(2,Math.round(sr/f)),b=new Float32Array(P);let y=0;const sm=k==='bas'?.18:.45;for(let i=0;i<P;i++){y+=((Math.random()*2-1)-y)*sm;b[i]=y}const c=k==='bas'?.4975:.4985-Math.max(0,m-72)*.00012;for(let i=0;i<N;i++){const j=i%P,v=b[j];d[i]=v;b[j]=(v+b[(j+1)%P])*c}}
 else if(k==='pno'){for(let h=1;h<8&&f*h<9000;h++)part(d,w*h*(1+h*h*.00018),1/Math.pow(h,1.35),Math.exp(-(1.3+h*.75)/sr))}
 else if(k==='mar'){part(d,w,1,Math.exp(-6/sr));if(f*4<11000)part(d,w*4,.3,Math.exp(-20/sr));if(f*9.6<11000)part(d,w*9.6,.08,Math.exp(-45/sr))}
 else for(let i=0;i<N;i++){const t=i/sr;let v=0;
  if(k==='ep')v=Math.sin(w*i+Math.sin(w*i)*.9*Math.exp(-t*3)+Math.sin(w*14*i)*.18*Math.exp(-t*14))*Math.exp(-t*2)*(1+.12*Math.sin(t*31));
  else if(k==='vib')v=(Math.sin(w*i)*Math.exp(-t*1.5)+Math.sin(w*4*i)*.16*Math.exp(-t*4))*(1+.25*Math.sin(t*34));
  else if(k==='flu'){const vb=Math.sin(t*33)*.05*Math.min(1,t*3);v=(Math.sin(w*i+vb*f/60)+.28*Math.sin(2*w*i+vb*f/30)+.08*Math.sin(3*w*i))*Math.min(1,t*18)*.7}
  d[i]=v}
 let pk=0;for(let i=0;i<N;i++)pk=Math.max(pk,Math.abs(d[i]));const e=Math.min(N,sr*.06|0);for(let i=0;i<N;i++)d[i]*=.9/pk*(i>N-e?(N-i)/e:1);bf.stem=k==='gtr'||k==='bas'?f*(Math.max(2,Math.round(sr/f))-.5)/sr:1;return BANK[id]=bf}
function smp(k,t,m,v,d,wet=true){const s=ac.createBufferSource(),e=ac.createGain();const m3=Math.round(m/3)*3;s.buffer=tone(k,m3);s.playbackRate.value=Math.pow(2,(m-m3)/12)*s.buffer.stem;s.start(t);e.gain.setValueAtTime(v,t);if(d){e.gain.setValueAtTime(v,t+d);e.gain.exponentialRampToValueAtTime(.0004,t+d+.14);s.stop(t+d+.18)}s.connect(e);e.connect(mus);if(wet)e.connect(rev)}
function syn(t,m,d,v,type='square',cut=1600,vb=5){const o=ac.createOscillator(),b=ac.createBiquadFilter(),e=ac.createGain();o.type=type;o.frequency.value=F(m);b.type='lowpass';b.frequency.setValueAtTime(cut*1.6,t);b.frequency.exponentialRampToValueAtTime(cut,t+.15);if(vb&&d>.3){const L=ac.createOscillator(),G=ac.createGain();L.frequency.value=5.4;G.gain.setValueAtTime(0,t);G.gain.linearRampToValueAtTime(vb,t+.35);L.connect(G);G.connect(o.detune);L.start(t);L.stop(t+d+.1)}e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(v,t+.012);e.gain.setValueAtTime(v,t+d*.8);e.gain.linearRampToValueAtTime(0,t+d);o.connect(b);b.connect(e);e.connect(mus);e.connect(rev);o.start(t);o.stop(t+d+.05)}
const kick=(t,v)=>{osc(t,130,.2,v,'sine',.002,mus,false).frequency.exponentialRampToValueAtTime(44,t+.11)},snare=(t,v)=>{osc(t,195,.1,v*.7,'triangle',.001,mus,false);hiss(t,.11,v*.7,2100,'bandpass',mus,.7)},hat=(t,v,o)=>hiss(t,o?.13:.035,v,8200),shak=(t,v)=>hiss(t,.05,v,5600),clap=(t,v)=>{for(const k of[0,.012,.024])hiss(t+k,.07,v*.6,1500,'bandpass',mus,1.2)};
const LD={gtr:(t,m,d,v)=>smp('gtr',t,m,v*1.5,Math.max(d,.5)),pno:(t,m,d,v)=>smp('pno',t,m,v*1.25,Math.max(d,.35)),ep:(t,m,d,v)=>smp('ep',t,m,v*1.05,Math.max(d,.3)),mar:(t,m,d,v)=>smp('mar',t,m,v*1.3),vib:(t,m,d,v)=>smp('vib',t,m,v,Math.max(d,.6)),flu:(t,m,d,v)=>smp('flu',t,m,v*.85,Math.min(1.45,d*.92)),cla:(t,m,d,v)=>syn(t,m,Math.max(.09,d*.9),v*.42,'square',1300),led:(t,m,d,v)=>syn(t,m,Math.max(.1,d*.92),v*.42,'sawtooth',2100,9),chp:(t,m,d,v)=>syn(t,m,Math.max(.07,d*.8),v*.32,'square',6000,0),har:(t,m,d,v)=>reed(t,m,Math.max(.1,d*.92),v*.42),klo:(t,m,d,v)=>bell(t,m,v*.95)};
// --- Akkompagnement i forskellige stilarter. c: akkordens toner, q: længden af en ottendedel, x: hvor meget der er på
const lo=(c,k=0)=>{let m=c[k]-12;while(m>50)m-=12;while(m<36)m+=12;return m};
const ST={
 pop(t,c,q,x,n){for(const[s,k]of[[0,0],[3,0],[4,2],[6,0]])smp('bas',t+s*q,lo(c,k),.34,q*1.5,false);for(const s of[1,3,5,7])c.forEach((m,i)=>smp('gtr',t+s*q+i*.008,m,.075,q*.7));if(x){kick(t,.32);kick(t+4*q,.3);snare(t+2*q,.1);snare(t+6*q,.1);for(let s=0;s<8;s++)hat(t+s*q,s%2?.018:.01)}},
 bossa(t,c,q,x){smp('bas',t,lo(c),.34,q*2.6,false);smp('bas',t+3*q,lo(c,2),.26,q,false);smp('bas',t+4*q,lo(c,2),.34,q*2.6,false);smp('bas',t+7*q,lo(c),.24,q,false);for(const s of[0,3,6])c.forEach((m,i)=>smp('gtr',t+s*q+i*.01,m,.085,q*1.6));for(let s=0;s<8;s++)shak(t+s*q,s%2?.012:.022);if(x)for(const s of[1,4,6])knk(t+s*q,.05)},
 pick(t,c,q,x){smp('bas',t,lo(c),.3,q*5,false);[0,1,2,1,2,1].forEach((k,s)=>smp('gtr',t+s*q,c[k]+(s===4?12:0),.13));if(x)pad(t,c,q*6,.007)},
 polka(t,c,q,x,n){for(const s of[0,4])bass(t+s*q,lo(c,s?2:0),q*1.5,.2);for(const s of[2,6])c.forEach(m=>reed(t+s*q,m,q*.8,.016));if(x)for(const s of[0,4]){kick(t+s*q,.22);snare(t+(s+2)*q,.05)}},
 piano(t,c,q,x){smp('pno',t,lo(c),.2,q*7.5);[0,1,2,3,2,1,2].forEach((k,i)=>smp('pno',t+(i+1)*q,k>2?c[0]+12:c[k],.07+.02*(i%2),q*3));if(x)pad(t,c,q*8,.006)},
 synth(t,c,q,x,n){for(let s=0;s<8;s++)syn(t+s*q,lo(c)+(s%2?12:0),q*.7,.075,'sawtooth',420,0);for(let s=0;s<16;s++)syn(t+s*q/2,c[[0,1,2,1][s%4]]+(s%8>3?12:0),q*.4,.013,'square',2200,0);pad(t,c,q*8,.012);if(x){kick(t,.36);kick(t+4*q,.36);snare(t+2*q,.16);snare(t+6*q,.16);for(let s=0;s<8;s++)hat(t+s*q,.013)}},
 jazz(t,c,q,x,n){const w=[0,1,2,1],sw=q*.33;for(let b=0;b<4;b++)smp('bas',t+b*2*q,lo(c,w[(b+n)%4%3])+(b===3?-1:0),.36,q*1.7,false);for(const s of[1,4])c.forEach((m,i)=>smp('pno',t+s*q+(s%2?sw:0),m,.075,q*.8));for(let b=0;b<4;b++){hiss(t+b*2*q,.16,.013,7000);if(b%2)hiss(t+b*2*q+q+sw,.05,.011,7000);if(x&&b%2)hiss(t+b*2*q,.09,.02,2600,'bandpass')}},
 luft(t,c,q,x,n){pad(t,c,q*8,.017);osc(t,F(lo(c)),q*8,.09,'sine',.5);[0,2,1,2].forEach((k,i)=>smp('vib',t+(i*2+1)*q,c[k]+12,.05))},
 funk(t,c,q,x,n){for(const[s,k,d]of[[0,0,.8],[1.5,0,.4],[3,2,.6],[4,0,.4],[5.5,1,.5],[6.5,2,.5],[7,0,.5]])smp('bas',t+s*q,lo(c,k),.38,q*d,false);for(const s of[1,2.5,3.5,5,6])c.forEach(m=>smp('ep',t+s*q,m+12,.035,q*.35));kick(t,.34);kick(t+2.5*q,.24);kick(t+5*q,.28);snare(t+2*q,.14);snare(t+6*q,.14);if(x)for(let s=0;s<16;s++)hat(t+s*q/2,s%4===2?.02:.008)},
 land(t,c,q,x,n){for(const s of[0,4])smp('bas',t+s*q,lo(c,s?2:0),.36,q*1.8,false);for(const s of[2,6]){c.forEach((m,i)=>smp('gtr',t+s*q+i*.012,m+(i?0:12),.1,q*1.2));if(x)snare(t+s*q,.05)}[1,3,5,7].forEach((s,i)=>smp('gtr',t+s*q,c[i%3]+12,.06));if(x)for(let s=0;s<8;s++)shak(t+s*q,s%2?.016:.008)},
 dans(t,c,q,x,n){for(let b=0;b<4;b++){kick(t+b*2*q,.42);hat(t+(b*2+1)*q,.028,1);syn(t+(b*2+1)*q,lo(c),q*.8,.1,'sawtooth',600,0);if(b%2)clap(t+b*2*q,.13)}for(const s of[0,3,6])for(const m of c)syn(t+s*q,m,q*1.2,.016,'sawtooth',2600,0);if(x)for(let s=0;s<16;s++)hat(t+s*q/2,.007)},
 chip(t,c,q,x,n){for(let s=0;s<8;s++)syn(t+s*q,lo(c)+(s%4===2?12:0),q*.6,.05,'triangle',3000,0);for(let s=0;s<16;s++)syn(t+s*q/2,c[s%3]+12,q*.3,.011,'square',5000,0);if(x){for(const s of[0,4])kick(t+s*q,.24);for(const s of[2,6])hiss(t+s*q,.05,.05,3000,'bandpass')}},
 rag(t,c,q,x,n){for(const s of[0,4]){smp('pno',t+s*q,lo(c,s?2:0),.2,q);smp('pno',t+s*q,lo(c,s?2:0)-12,.12,q)}for(const s of[2,6])c.forEach(m=>smp('pno',t+s*q,m,.085,q*.7))},
 vals(t,c,q,x,n){bass(t,lo(c),q*2,.17);for(const s of[2,4])c.forEach(m=>x?reed(t+s*q,m,q*1.1,.016):smp('gtr',t+s*q,m,.08,q))}};
const knk=(t,v)=>osc(t,820,.05,v,'triangle',.001);
// --- Numrene. Akkorder som trin i skalaen, melodi i ottendedele: tal er trin, ' er op, , er ned, - holder tonen, . er pause
const SK={dur:[0,2,4,5,7,9,11],mol:[0,2,3,5,7,8,10],mix:[0,2,4,5,7,9,10]};
const NR={
 sol:{n:'Solskin på pisten',m:'dag',bpm:116,k:0,st:'pop',ld:['mar','flu'],f:'AABA',A:['1 5 6 4 1 5 4 5',"3.5.6.5-|2.5.6.5-|1.3.5.3-|4.6.1'.6-|5.3.5.1'-|7.5.2'.7-|6.4.6.1'6|5---2.3."],B:['6 4 1 5 6 4 5 5',"1'-6.5.3.|4-6.1'---|5-3.1.3.|2-5,.2---|1'-6.5.3.|4-6.1'.2'.|7-5.6.7.|2'-7-5---"]},
 gon:{n:'I gondolen',m:'dag aften',bpm:128,k:5,st:'bossa',ld:['vib','flu'],f:'ABAB',A:['1 6 2 5 3 6 2 1',"..5-3-5-|6---..3-|..4-2-4-|5-------|..7-5-3-|1'---..6-|6-5-4-2-|3-------"],B:['4 5 3 6 2 5 1 1',"6---1'---|7---5-2-|5---7---|6-------|4---6-5-|4-3-2---|1---3---|5-------"]},
 hyt:{n:'Hyttehygge',m:'dag aften',bpm:150,g:6,k:7,st:'pick',ld:['flu','gtr'],f:'ABAB',A:['1 4 1 5 6 4 5 1',"3-51'-5|6-1'6--|5-31-3|2-----|3-65-3|4-61'--|7-65-2|1-----"],B:['4 1 4 1 2 5 4 5',"6--1'--|5--3--|4-56-4|5-----|4-32-4|5-72'--|1'-64-6|5-----"]},
 bob:{n:'Bobslædepolka',m:'dag fest',bpm:138,k:5,st:'polka',ld:['cla','har'],f:'AABB',A:['1 1 5 5 5 5 1 1',"1.3.5.3.|1'.5.3-..|2.4.7.4.|6.5.2-..|2.4.5.7.|2'.7.5-..|3'.1'.5.3.|1---...."],B:['4 4 1 1 5 5 1 1',"6.6.4.6.|1'---6.4.|5.5.3.5.|1'---5.3.|2.3.4.6.|5.4.2.7,.|1.3.5.1'.|1'---...."]},
 mor:{n:'Morgensne',m:'dag aften',bpm:76,k:2,st:'piano',ld:['pno','vib'],f:'ABA',A:['1 3 4 1 6 3 4 5',"5-------|7---5---|6---4-6-|5-------|3---1---|3---5-7-|6---1'---|7---5---"],B:['4 5 1 6 2 4 5 5',"1'---6---|2'---7---|5-6-5-3-|1-------|4---2-4-|6---1'---|7-6-5---|2-------"]},
 nat:{n:'Natløb 1986',m:'aften fest',bpm:112,k:-3,sk:'mol',st:'synth',ld:['led','vib'],f:'ABAB',A:['1 6 3 7 1 6 4 5',"5-5-3-1-|6---5-3-|7-7-5-3-|2-------|5-5-3-1'-|1'---6---|4-5-6-4-|5-------"],B:['6 7 1 1 6 7 5 5',"1'---6---|2'---7---|3'-2'-1'-5-|1'-------|1'---6---|2'---7---|7-5-2-5-|7-------"]},
 pej:{n:'Jazz i pejsestuen',m:'dag aften',bpm:112,k:-2,sw:1,st:'jazz',ld:['vib','pno'],f:'AABA',A:['1 6 2 5 1 6 2 5',"..5.6.5.|3-1-..3.|4-..6.4.|5-7-5---|..5.6.1'.|6-5-3-1-|2-4.3.2.|2-----.."],B:['4 4 3 6 2 5 1 5',"6-..1'.6.|4-6-1'---|5-..7.5.|1'-6-3---|4.6.1'.6.|7-5-4-2-|3-1---..|..2.3.4."]},
 lys:{n:'Nordlys',m:'aften',bpm:68,k:4,sk:'mol',st:'luft',ld:['klo','flu'],f:'AB',A:['1 6 3 7 4 1 6 7',"5-------|--3---1-|7---5---|2-------|6---4---|5---3---|1'-------|7---2---"],B:['6 3 4 1 6 3 7 1',"3---1'---|7---5---|6---4---|5---1---|6---1'---|5---7---|2'---7---|1'-------"]},
 pul:{n:'Pulversne',m:'dag fest',bpm:102,k:7,sk:'mix',st:'funk',ld:['cla','ep'],f:'ABAB',A:['1 1 4 4 1 1 7 4',"1..3.5.6|5.3.1...|6..5.4.6|1'.6.4...|1..3.5.6|1'.6.5...|2'.7.4.2.|4.3.1..."],B:['4 4 1 1 2 2 5 5',"4.6.1'.6.|4---6---|3.5.1'.5.|3---5---|2.4.6.4.|6---4---|5.7.2'.7.|5---...."]},
 cow:{n:'Cowboy i sneen',m:'dag fest',bpm:104,k:2,st:'land',ld:['gtr','har'],f:'AABA',A:['1 1 4 4 5 5 1 1',"1.2.3.5.|6.5.3---|6.6.1'.6.|5.4.6---|2.3.5.7.|6.5.2---|3.5.3.2.|1-------"],B:['4 4 1 1 2 2 5 5',"6-6.5.4.|6---1'---|5-5.3.1.|3---5---|4-4.3.2.|4---6---|5.6.7.2'.|7---5---"]},
 dis:{n:'Afterski Nonstop',m:'fest',bpm:128,k:5,st:'dans',ld:['led','har'],f:'ABAB',A:['6 4 1 5 6 4 5 5',"3.3.3.5.|6-5-4-1-|5.5.5.3.|2---5,---|3.3.3.5.|6-1'-6-4-|5.5.6.7.|2'---7---"],B:['1 5 6 4 1 5 4 5',"5-3-5-1'-|7-5-2---|1'-6-3-6-|4---6---|5-3-5-1'-|2'-7-5---|6-6-5-4-|5-------"]},
 pix:{n:'Pixelbakken',m:'dag fest',bpm:140,k:0,st:'chip',ld:['chp','mar'],f:'ABAB',A:['1 4 5 1 6 4 5 5',"1.3.5.1'.|6.4.6.1'.|7.5.2.5.|3.1.5---|6.1'.3'.1'.|6.1'.4.6.|5.7.2'.7.|5-------"],B:['4 5 3 6 4 5 1 1',"1'-6.4.6.|7-5.2.5.|7-5.3.5.|6-3.1.3.|4.5.6.1'.|7.6.5.2.|3.5.1'.5.|1'-------"]},
 rag:{n:'Kælkebakke-rag',m:'dag fest',bpm:104,k:5,st:'rag',ld:['pno','mar'],f:'AABA',A:['1 1 5 5 1 4 5 1',"5.35.3.1|3.5.1'...|4.24.2.7,|2.4.7...|5.35.3.1|6.46.1'..|7.5.4.2.|1---...."],B:['4 1 5 1 4 1 2 5',"6.46.1'.6|5.35.1'..|7.57.2'.7|5.35.3..|6.46.1'.6|5.35.1'..|4.24.6.4|5.6.7..."]},
 vaa:{n:'Tøbrud',m:'dag',bpm:92,k:9,st:'pick',g:6,bpm2:1,ld:['mar','ep'],f:'ABA',A:['1 6 4 5 1 6 2 5',"5.31.3|6.31'--|4.6 1'.6|5-7--.|5.31.3|3'-1'6--|4.24.6|5----."],B:['6 3 4 1 6 3 4 5',"1'--6--|7--5--|6-41-4|5-----|1'--3'--|2'-75--|6-1'6-4|5-----"]},
 aug:{n:'O du lieber Augustin',m:'dag fest',bpm:172,g:6,k:0,st:'vals',ld:['har','cla'],f:'ABAB',A:['1 1 5 1 1 1 5 1',"5--654|3-1-1-|2-5,-5,-|3-1-1-|5--654|3-1-1-|2-5,---|1-----"],B:['5 1 5 1 1 1 5 1',"2-5,-5,-|3-1-1-|2-5,-5,-|3-1-1-|5--654|3-1-1-|2-5,---|1-----"]},
 gri:{n:'Morgenstemning (Grieg)',m:'dag',bpm:118,g:6,k:4,st:'pick',ld:['flu','vib'],f:'AA',A:['1 1 1 1 6 6 4 1',"532123|532123|535636|532123|532123|532323|6-46-4|5-----"]},
 dek:{n:'Deck the Halls',m:'jul',bpm:120,k:5,st:'land',ld:['klo','flu'],f:'AABA',A:['1 1 5 1',"5--43-2-|1-2-3-1-|23423--2|1-7,-1---"],B:['5 1 1 5',"2--34-2-|3--45-2-|345-671'-|7-6-5---"]},
 god:{n:'God Rest Ye Merry',m:'jul',bpm:126,k:4,sk:'mol',st:'pick8',ld:['gtr','klo'],f:'AAB',A:['1 1 6 5',"1-5-5-4-|3-2-1-7,-|1-2-3-4-|5-----1-"],B:['4 3 6 5 1 4 5 1',"6-4-5-6-|7-1'-5-4-|3-1-2-3-|4---3-4-|5-6-5-4-|3-2-1---|3-2---4-|1-------"]},
 tan:{n:'O Tannenbaum',m:'jul',bpm:112,g:6,k:5,st:'vals',ld:['klo','har'],f:'AAA',A:['1 1 5 1 1 1 5 1',"111-2-|333-3-|234-7,-|2-1-5,-|111-2-|333-3-|234-7,-|2-1-.."]},
 jb:{n:'Jingle Bells',m:'jul',gen:'jb',bars:32},sn:{n:'Glade jul',m:'jul',gen:'sn',bars:24},
 vls:{n:'Alpevalsen',m:'dag',gen:'dag',bars:48},bla:{n:'Blå time',m:'aften',gen:'aften',bars:32},dal:{n:'Dalens polka',m:'fest',gen:'fest',bars:48}};
ST.pick8=(t,c,q,x)=>{smp('bas',t,lo(c),.3,q*7,false);[0,1,2,1,0,1,2,1].forEach((k,s)=>smp('gtr',t+s*q,c[k]+(s===4?12:0),.12));if(x)pad(t,c,q*8,.007)};
for(const k in NR){const s=NR[k];if(s.gen)continue;s.g=s.g||8;for(const S of['A','B'])if(s[S]){const v=[];let o=null;for(const e of s[S][1].matchAll(/([1-7])([',]?)|-|\./g)){if(e[1]){o={s:v.length,d:1,g:+e[1]-1+(e[2]==="'"?7:e[2]===','?-7:0)};v.push(o)}else if(e[0]==='-'){if(o)o.d++;v.push(0)}else{o=null;v.push(0)}}s[S+'v']=v.filter(Boolean);s[S+'n']=v.length/s.g;s[S+'c']=s[S][0].split(' ').map(Number)}}
const deg=(s,d)=>{const a=SK[s.sk||'dur'];return 60+s.k+a[((d%7)+7)%7]+12*Math.floor(d/7)},akk=(s,d)=>[0,2,4].map(i=>{let m=deg(s,d-1+i);while(m>69)m-=12;while(m<55)m+=12;return m}).sort((a,b)=>a-b);
const GN={sol:.65,gon:.62,hyt:.7,bob:1.3,mor:1.4,nat:1.15,pej:.62,lys:.9,pul:.75,cow:.9,dis:.9,pix:1.5,rag:.75,vaa:1.05,aug:1.35,gri:.75,dek:.7,god:.9,tan:.9,sn:1.1,vls:1.8,bla:1.9,dal:1.9};vol.ej=vol.ej||{};let nu=null,hist=[],skip=false;
const passer=(s,md)=>md==='jul'?s.m==='jul':s.m!=='jul'&&(md==='fest'?!/^aften$/.test(s.m):s.m.includes(md==='aften'?'aften':'dag'));
function vaelg(){let md=mood;if(md==='jul'&&hist.length&&NR[hist[hist.length-1]]?.m==='jul'&&Math.random()<.45)md='dag';let L=Object.keys(NR).filter(k=>!vol.ej[k]&&passer(NR[k],md));if(!L.length)L=Object.keys(NR).filter(k=>!vol.ej[k]);if(!L.length)return null;const ny=L.filter(k=>!hist.slice(-Math.min(9,L.length-1)).includes(k)),k=(ny.length?ny:L)[Math.floor(Math.random()*(ny.length||L.length))];hist.push(k);hist=hist.slice(-20);return{id:k,s:NR[k],b:0,md:mood}}
function play(t){if(skip||nu&&nu.b%8===0&&nu.b&&nu.md!==mood&&(mood==='jul'||nu.md==='jul'||!passer(nu.s,mood))){nu=null;skip=false}
 if(nu&&nu.b>=nu.max){nu=null;return 2.2}if(!nu){nu=vaelg();if(!nu)return 1;nu.max=nu.s.gen?nu.s.bars:[...nu.s.f].reduce((a,c)=>a+nu.s[c+'n'],0)+1}
 const s=nu.s,n=nu.b++;if(!n)mus.gain.setValueAtTime(GN[nu.id]||1,t);if(s.gen){if(s.gen==='aften'||s.gen==='fest'||s.gen==='dag'){if(n===0)seed=1+Math.floor(Math.random()*1e6)}return gen(t,s.gen,n)}
 let b=n,i=0;while(i<s.f.length&&b>=s[s.f[i]+'n']){b-=s[s.f[i]+'n'];i++}const q=30/s.bpm*(s.g===6&&!s.bpm2?1:1);
 if(i>=s.f.length){const c=akk(s,1);smp('bas',t,lo(c),.34,0,false);c.forEach((m,k)=>LD[s.ld[0]==='chp'?'mar':'pno'](t+k*.05,m,2,.12));LD[s.ld[0]](t+.15,deg(s,7),q*4,.13);return q*s.g}
 const S=s.f[i],c=akk(s,s[S+'c'][b%s[S+'c'].length]),x=i>0?1:n>3?1:0,ld=LD[s.ld[S==='B'?1:i===2&&s.f.length>3?1:0]];ST[s.st](t,c,q,x,n);
 for(const e of s[S+'v']){if((e.s/s.g|0)!==b)continue;const st=e.s%s.g,sw=s.sw&&st%2?q*.33:0;let m=deg(s,e.g)+(m0(s));if(e.d>1&&(st===0||st===s.g/2)){const p=m%12;if(!c.some(a=>a%12===p)){let bd=9,bm=m;for(const a of c)for(let o=-36;o<37;o+=12){const d=Math.abs(a+o-m);if(d<bd){bd=d;bm=a+o}}if(bd<2)m=bm}}
  ld(t+st*q+sw,m,e.d*q,.13);if(i>1&&S==='A'&&e.d>1)ld(t+st*q+sw,deg(s,e.g-2)+m0(s),e.d*q,.05)}
 return q*s.g}
const m0=s=>s.k>4?0:12*(s.ld[0]==='gtr'||s.ld[0]==='led'?0:s.k<0?1:0);
function pump(){if(!ac||ac.state!=='running')return;ambience();if(next<ac.currentTime-.5)next=ac.currentTime+.1;if(vol.m<=0){next=ac.currentTime+.2;return}while(next<ac.currentTime+.7){try{next+=play(next)}catch(e){console.error(e);nu=null;next+=1}}}
// --- Effekter
const knock=(t,f,g)=>{osc(t,f,.1,g,'sine',.002,fxb).frequency.exponentialRampToValueAtTime(f*.6,t+.09);osc(t,f*2.7,.035,g*.4,'triangle',.001,fxb)};
const clank=(t,f,g)=>{osc(t,f,.28,g,'triangle',.002,fxb);osc(t,f*1.52,.18,g*.5,'sine',.002,fxb);osc(t,f*2.63,.09,g*.25,'sine',.001,fxb)};
// En lille stemme: en tone gennem to vokalfiltre, så den lyder som nogen, der snakker eller råber
const VOW=[[750,1200],[480,1900],[330,2300],[500,900],[340,750]];
function voice(t,f,d,g,v,to=f){const o=ac.createOscillator(),e=ac.createGain(),k=ac.createGain();o.type='sawtooth';o.frequency.setValueAtTime(f,t);o.frequency.linearRampToValueAtTime(to,t+d);e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(g,t+Math.min(.04,d*.3));e.gain.setValueAtTime(g,t+d*.6);e.gain.linearRampToValueAtTime(0,t+d);VOW[v].forEach((q,i)=>{const b=ac.createBiquadFilter(),a=ac.createGain();b.type='bandpass';b.frequency.value=q;b.Q.value=7;a.gain.value=i?.6:1.6;o.connect(b);b.connect(a);a.connect(k)});k.connect(e);e.connect(fxb);o.start(t);o.stop(t+d+.05)}
const rn=(a,b)=>a+Math.random()*(b-a);
function chat(t,g){const f=rn(1,2)>1.5?rn(125,165):rn(200,270),n=2+Math.random()*5|0;for(let k=0,p=t;k<n;k++){const d=rn(.09,.17);voice(p,f*rn(.88,1.15),d,g,Math.random()*5|0,f*rn(.85,1.1));p+=d+rn(.01,.06)}}
const juhu=(t,g)=>{const f=rn(300,430);voice(t,f,.16,g,4,f*1.05);voice(t+.17,f*1.5,.5,g,4,f*1.12)},hej=(t,g)=>{const f=rn(210,340);voice(t,f,.34,g,1,f*1.3)};
const bird=(t,g)=>{const f=rn(2300,3300),n=2+Math.random()*4|0;for(let k=0;k<n;k++)osc(t+k*.13,f,.09,g,'sine',.012,fxb).frequency.exponentialRampToValueAtTime(f*rn(1.12,1.35),t+k*.13+.07)};
const swish=(t,g)=>{const s=ac.createBufferSource(),b=ac.createBiquadFilter(),b2=ac.createBiquadFilter(),e=ac.createGain(),d=.42;s.buffer=nb;b.type='bandpass';b.Q.value=1.6;b.frequency.setValueAtTime(420,t);b.frequency.linearRampToValueAtTime(950,t+d*.4);b.frequency.linearRampToValueAtTime(380,t+d);b2.type='lowpass';b2.frequency.value=1300;e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(g,t+d*.4);e.gain.linearRampToValueAtTime(0,t+d);s.connect(b);b.connect(b2);b2.connect(e);e.connect(fxb);s.start(t,Math.random()*2);s.stop(t+d+.05)};
let lastFx={};
function fx(n,g=1){if(!ac||ac.state!=='running'||vol.e<=0||HVAD[n]&&!on(HVAD[n]))return;const t=ac.currentTime+.01;if(lastFx[n]>t-.09)return;lastFx[n]=t;
 if(n==='byg'){for(let k=0;k<3;k++)knock(t+k*.12,[330,300,350][k],.3);osc(t+.4,F(76),.35,.12,'triangle',.005,fxb);osc(t+.5,F(83),.5,.12,'triangle',.005,fxb)}
 if(n==='køb'){bell(t,84,.13,fxb);bell(t+.08,91,.13,fxb)}
 if(n==='riv')for(let k=0;k<6;k++)knock(t+k*.07+Math.random()*.03,280-k*34,.26-k*.03);
 if(n==='alarm')for(let k=0;k<4;k++)osc(t+k*.2,k%2?660:880,.19,.06,'triangle',.01,fxb);
 if(n==='klokke')for(let k=0;k<Math.min(6,g);k++){osc(t+k*1.5,F(55),2.6,.2,'sine',.004,fxb);osc(t+k*1.5,F(55)*2.4,1.6,.08,'sine',.004,fxb);osc(t+k*1.5,F(55)*3.9,.8,.05,'sine',.003,fxb)}
 if(n==='bom'){osc(t,120,.8,.5*g,'sine',.004,fxb).frequency.exponentialRampToValueAtTime(38,t+.5);for(let k=0;k<10;k++)osc(t+.3+Math.random()*.9,rn(2200,4800),.06,.03*g,'triangle',.002,fxb)}
 if(n==='sus')swish(t,.16*g);
 if(n==='lavine'){for(const f of[41,55,73]){const o=ac.createOscillator(),e=ac.createGain(),L=ac.createOscillator(),D=ac.createGain();o.type='triangle';o.frequency.setValueAtTime(f*.8,t);o.frequency.linearRampToValueAtTime(f*1.25,t+1.8);o.frequency.linearRampToValueAtTime(f*.7,t+4.4);L.frequency.value=7+f/12;D.gain.value=f*.16;L.connect(D);D.connect(o.frequency);e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(.2*g,t+1.3);e.gain.linearRampToValueAtTime(0,t+4.6);o.connect(e);e.connect(fxb);o.start(t);L.start(t);o.stop(t+4.7);L.stop(t+4.7)}for(let k=0;k<16;k++)knock(t+.3+Math.random()*3.2,rn(70,150),.09*g)}
 if(n==='stav')knock(t,g>1?210:240,.07);
 if(n==='bip')osc(t,g>1?1046:523,g>1?.5:.18,.16,'triangle',.004,fxb);
 if(n==='pust'){voice(t,130,.22,.1,3,105);voice(t+.3,125,.24,.08,3,100)}
 if(n==='heja'){if(on('snak'))for(let k=0;k<9;k++)(k%3?hej:juhu)(t+Math.random()*1.3,.07);for(let k=0;k<14;k++)clank(t+k*.11+Math.random()*.03,k%2?610:690,.05)}
 if(n==='sejr'){[60,64,67,72,76,79,84].forEach((m,i)=>{reed(t+i*.13,m,i>5?1.3:.2,.09);bell(t+i*.13,m+12,.07)});[60,64,67,72].forEach(m=>reed(t+.95,m,1.6,.05));if(on('snak'))for(let k=0;k<8;k++)(k%2?hej:juhu)(t+.9+Math.random()*1.2,.05)}}
// stemning: enkelte lyde fra det, man kigger på. Stemmer ved gæsterne, klonk fra liftens master, fugle i skoven og helikopterens rotor
let now={wind:0,lift:0,crowd:0,heli:0,bird:0},hn=0,cn=0;
function ambience(){const t=ac.currentTime;if(vol.e<=0)return;const s=now;
 if(s.heli>.02&&on('heli')){if(hn<t)hn=t+.02;while(hn<t+.3){osc(hn,92,.075,.34*s.heli,'triangle',.006,fxb).frequency.exponentialRampToValueAtTime(48,hn+.07);osc(hn+.012,190,.03,.1*s.heli,'triangle',.003,fxb);hn+=.092}}
 if(s.lift>.05&&on('lift')&&cn<t+.2){if(cn<t-3)cn=t;const u=Math.max(cn,t+.02);clank(u,205,.05*s.lift);clank(u+.13,188,.04*s.lift);cn=u+rn(1.7,2.6)}
 if(on('snak')&&Math.random()<s.crowd*.17){const k=Math.random(),v=.035+.08*s.crowd;(k<.72?chat:k<.88?hej:juhu)(t+.03,v)}
 if(on('fugle')&&Math.random()<s.bird*.02)bird(t+.03,.032)}
function set(s){mood=s.mood;now=s;if(!ac)return;const t=ac.currentTime,g=(n,v,k=.8)=>n.gain.setTargetAtTime(v,t,k);const f=300+Math.random()*(140+s.wind*420);g(amb.wind.g,(on('vind')?s.wind:0)*(.4+Math.random()*.6),1.4);amb.wind.b.frequency.setTargetAtTime(f,t,1.2);amb.wind.b2.frequency.setTargetAtTime(f*1.04,t,1.2);g(amb.lift.g,on('lift')?s.lift*.012:0)}
for(const e of['pointerdown','pointerup','touchend','click','keydown'])addEventListener(e,init,{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>{if(!ac)return;document.hidden?ac.suspend().catch(()=>{}):ac.resume().catch(()=>{})});
return{fx,set,setVol,on,NR,_play:play,_ton:tone,get nu(){return nu?.s.n||''},get nuId(){return nu?.id},naeste(){skip=true;if(ac){const t=ac.currentTime;next=t+.6;mm.gain.cancelScheduledValues(t);mm.gain.setTargetAtTime(0,t,.08);setTimeout(()=>setVol(),560)}},valg(k){setVol('ej',{...vol.ej,[k]:vol.ej[k]?0:1});if(vol.ej[k]&&nu?.id===k)this.naeste()},spil(k){hist.push(k);nu={id:k,s:NR[k],b:0,md:mood};nu.max=nu.s.gen?nu.s.bars:[...nu.s.f].reduce((a,c)=>a+nu.s[c+'n'],0)+1;if(ac)next=ac.currentTime+.1},flip(k){setVol('on',{...vol.on,[k]:on(k)?0:1});set(now)},vol,get ac(){return ac},get mus(){return mus},get fxb(){return fxb},get mood(){return mood}}})();
