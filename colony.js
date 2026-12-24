// Cena do "Seu Formigueiro": terra e salas em 3D (imagens de arte/formigueiro, feitas em prototipos/formigueiro-novo) e formigas andando.
// Só desenho; as regras ficam em salas.js. Medidas em pontos: a cena tem 390 × 1020.
const Colony=(()=>{
const NS='http://www.w3.org/2000/svg',B='arte/formigueiro/';let w=null,ants=[],esc=1;
const C=['#e5484d','#3e8ef7','#46a758','#f5b800','#a259e6','#f76b15'];
// formiga de frente, usada nos rostos pequenos
const cute=(x,y,c,s=1,o={})=>`<g transform="translate(${x} ${y}) scale(${s})"><g class="br"><path d="M-5-19Q-9-28-13-27M5-19Q9-28 13-27" stroke="#2b170a" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="-13" cy="-27" r="2.300" fill="${c}" stroke="#2b170a"/><circle cx="13" cy="-27" r="2.300" fill="${c}" stroke="#2b170a"/><ellipse cy="0" rx="9" ry="8" fill="${c}" stroke="#2b170a" stroke-width="1.500"/><circle cy="-12" r="11" fill="${c}" stroke="#2b170a" stroke-width="1.500"/>${o.sleep?'<path d="M-7-12q2.500 2.500 5 0M2-12q2.500 2.500 5 0" stroke="#2b170a" stroke-width="1.600" fill="none" stroke-linecap="round"/>':'<circle cx="-4.200" cy="-12" r="3.200" fill="#fff"/><circle cx="4.200" cy="-12" r="3.200" fill="#fff"/><circle cx="-3.800" cy="-11.600" r="1.800" fill="#2b170a"/><circle cx="3.800" cy="-11.600" r="1.800" fill="#2b170a"/>'}<path d="M-2.500-6.500q2.500 2.300 5 0" stroke="#2b170a" stroke-width="1.300" fill="none" stroke-linecap="round"/><circle cx="-7.500" cy="-8" r="1.700" fill="#ff9aa2" opacity=".8"/><circle cx="7.500" cy="-8" r="1.700" fill="#ff9aa2" opacity=".8"/>${o.crown?'<path d="M-8-21L-9-31L-4-26L0-33L4-26L9-31L8-21Z" fill="#ffd24a" stroke="#8a5a00" stroke-width="1.300" stroke-linejoin="round"/><circle cy="-25" r="1.700" fill="#e5484d"/>':''}</g>${o.sleep?'<text x="13" y="-20" font-size="10" fill="#fff" opacity=".85">z</text><text x="19" y="-28" font-size="7" fill="#fff" opacity=".6">z</text>':''}</g>`;
// salas: fase que abre, centro, tamanho, ligação com o túnel (k = altura no túnel), o que tem dentro: [imagem, x, chão, altura]
const R=[
{n:'Despensa',f:10,x:98,y:262,rx:76,ry:49,p:'M196 234Q176 262 140 264',k:.22,c:'#7c2208',o:[['comida',64,304,66],['comida',92,306,42],['+f1',122,306,40]]},
{n:'Berçário',f:20,x:294,y:326,rx:76,ry:49,p:'M190 296Q212 330 246 328',k:.4,c:'#8a1650',o:[['ovos',262,369,66],['+rosa',318,370,42]]},
{n:'Horta',f:25,x:96,y:402,rx:76,ry:49,p:'M200 372Q172 404 140 404',k:.6,c:'#1c5a16',o:[['cogumelo',62,446,68],['cogumelo',146,442,36],['+f2',114,447,40]]},
{n:'Dormitório',f:35,x:294,y:470,rx:76,ry:49,p:'M192 436Q214 470 246 472',k:.77,c:'#25258c',o:[['+dorme-roxa',306,494,30],['+dorme-amarela',268,512,34],['+dorme-azul',324,514,34]]},
{n:'Sala da rainha',f:70,x:186,y:592,rx:122,ry:68,p:'M190 510L186 560',k:1,c:'#4a1290',nx:166,o:[['geleia',118,650,82],['+rainha',190,652,84],['coroa',216,598,25],['+f3',270,634,32],['+f1',256,654,40]]}];
const SH='M198 146L201 188L200 215C196 240 188 262 187 280C190 300 203 340 200 372C194 400 186 415 191 436C200 470 196 500 190 530';
const LOCK='<svg viewBox="0 0 46 52"><path d="M12 24V15a11 11 0 0 1 22 0V24" fill="none" stroke="#fff3cf" stroke-width="6"/><rect x="4" y="22" width="38" height="28" rx="8" fill="#f5a81c"/><rect x="4" y="22" width="38" height="20" rx="8" fill="#ffd35a"/><circle cx="23" cy="34" r="4" fill="#7a3d00"/><path d="M21 35h4v8h-4z" fill="#7a3d00"/></svg>';
const src=n=>n[0]==='+'?B+n.slice(1)+'.webp':'arte/'+n+'.webp',u=v=>`calc(${v}*var(--p))`,at=(x,y)=>`left:${u(x)};top:${u(y)}`;
const mk=d=>{const p=document.createElementNS(NS,'path');p.setAttribute('d',d);return p};
function draw(f){
const open=R.filter(q=>f>=q.f),nx=R[open.length],pv=open.length?open[open.length-1]:{f:0,k:0},t=nx?(f-pv.f)/(nx.f-pv.f):1,k=nx?pv.k+(nx.k-pv.k)*t:1,g=!open.length&&k<.2?.01:Math.max(.14,k),falta=R.slice(open.length,open.length+2);
// a terra cavada aparece só onde já abriu: túnel até a altura de agora e salas abertas
let h=`<svg class="esc" viewBox="0 0 390 1020"><defs><mask id="colM"><g fill="none" stroke="#fff" stroke-width="46" stroke-linecap="round"><path d="${SH}" pathLength="100" stroke-dasharray="${g*100} 300"/>${open.map(o=>`<path d="${o.p}"/>`).join('')}</g>${open.map(o=>`<ellipse cx="${o.x}" cy="${o.y}" rx="${o.rx+11}" ry="${o.ry+11}" fill="#fff"/>`).join('')}</mask></defs><image href="${B}terra1.webp" width="390" height="1020" mask="url(#colM)"/>${falta.map((q,i)=>`<g opacity="${i?.5:1}"><ellipse cx="${q.x}" cy="${q.y}" rx="${q.rx}" ry="${q.ry}" fill="#1a0630" opacity=".42"/><ellipse cx="${q.x}" cy="${q.y}" rx="${q.rx}" ry="${q.ry}" fill="none" stroke="#ffe3b0" stroke-width="3" stroke-dasharray="9 9" opacity=".75"/></g>`).join('')}</svg><div class="an"></div>`;
for(const q of open)h+=`<div class="sl3">${q.o.map(([n,x,y,a],i)=>`<img class="ob${/formiga|\+|coroa|geleia/.test(n)?' br':''}" src="${src(n)}" alt="" draggable="false" style="${at(x,y)};height:${u(a)};animation-delay:-${n==='coroa'?.8:i*.8}s">`).join('')}<span class="nm3" style="${at(q.nx||q.x,q.y-q.ry-3)};--k:${q.c}">${q.n}</span></div>`;
falta.forEach((q,i)=>{h+=`<span class="lk3${i?' lg':''}" style="${at(q.x,q.y)}">${LOCK}<b>${i?'Fase '+q.f:q.n}</b>${i?'':`<small>${q.rx>100?'Abre na fase':'Fase'} ${q.f} · ${q.f-f===1?'falta 1':'faltam '+(q.f-f)}</small>`}</span>`});
w.innerHTML=h;esc=w.clientWidth/390||1;
// Formigas andando em dois circuitos, sempre em fila e com o mesmo espaço entre elas:
// fora (sai do buraco pela esquerda, volta pela direita com moeda) e dentro (desce do monte até uma sala, some lá e sobe).
const an=w.querySelector('.an'),VEL=27;ants=[];
const pts=(d,a=0,b=1e9)=>{const p=mk(d),L=Math.min(b,p.getTotalLength()),r=[];for(let s=a;s<=L;s+=2){const q=p.getPointAtLength(s);r.push([q.x,q.y])}return r};
const novo=(i,o)=>{const e=document.createElement('i'),m=document.createElement('img');e.style.backgroundImage=`url(${B}passo${i%4}.webp)`;m.src='arte/moeda.webp';m.alt='';e.append(m);an.append(e);ants.push({e,m,...o})};
const sai=pts('M194 146C186 156 170 162 154 156C138 149 130 143 112 143C76 144 30 140 -18 141'),vem=pts('M408 149C366 151 318 149 280 150C262 150 250 158 232 160C214 161 202 156 194 146');
const nf=f<1?0:Math.min(6,2+Math.floor(f/4)),VF=(sai.length+vem.length)*2;
for(let i=0;i<nf;i++)novo(i,{t:i/nf*VF/VEL,T:VF/VEL,vai:sai,volta:vem,moeda:2});
// dentro: o túnel começa escondido atrás do monte
const sh=mk(SH),SL=sh.getTotalLength();let top=0;while(top<SL&&sh.getPointAtLength(top).y<204)top+=2;
const rota=q=>{const p=pts(q.p),[x,y]=p[0];let m=1e9,k=top;for(let s=top;s<=SL;s+=2){const a=sh.getPointAtLength(s),d=Math.hypot(a.x-x,a.y-y);if(d<m){m=d;k=s}}
let r=[...pts(SH,top,k),...p];for(let v=0;v<6;v++)r=r.map((a,i)=>i&&i<r.length-1?[(r[i-1][0]+a[0]*2+r[i+1][0])/4,(r[i-1][1]+a[1]*2+r[i+1][1])/4]:a);return r};
const rs=open.length?open.map(rota):SL*g-top>40?[pts(SH,top,SL*g)]:[];
if(rs.length){const T=Math.max(...rs.map(r=>r.length))*4/VEL+2,nd=Math.max(2,Math.min(11,Math.round(T*VEL/82)));for(let i=0;i<nd;i++){const r=rs[i*(rs.length>3?2:1)%rs.length];novo(i+1,{t:i/nd*T,T,vai:r,moeda:1,lado:9})}}
step(0)}
function step(d){for(const a of ants){a.t=(a.t+d)%a.T;let s=a.t*27/2,c=a.vai,i=s,vir=0,vis=1;
if(s>=c.length){if(a.volta){c=a.volta;i=s-a.vai.length;vir=2}else{i=(a.T-a.t)*27/2;vir=1}}   // volta: outro caminho, ou o mesmo ao contrário
const n=c.length-1;if(i<0||i>n){vis=0;i=Math.max(0,Math.min(n,i))}
const j=Math.floor(i),k=Math.min(n,j+1),z=i-j,A=c[Math.max(0,j-3)],D=c[Math.min(n,j+4)],r=Math.atan2(D[1]-A[1],D[0]-A[0]),l=(a.lado||0)*(vir===1?-1:1)*Math.min(1,i/8);
const x=c[j][0]+(c[k][0]-c[j][0])*z+Math.sin(r)*l,y=c[j][1]+(c[k][1]-c[j][1])*z-Math.cos(r)*l,b=Math.min(i,n-i)*2,o=vis*Math.min(1,b/14),e=a.volta?Math.min(1,.45+(vir?n-i:i)*2/50):1;   // saindo do buraco ela cresce
a.e.style.opacity=o.toFixed(2);a.m.style.opacity=(a.moeda===2?vir===2:!vir)?1:0;
a.e.style.backgroundPosition=(Math.floor(a.t*27/2.1)%8)/7*100+'% 0';
a.e.style.transform=`translate(${(x*esc).toFixed(1)}px,${(y*esc).toFixed(1)}px) translate(-50%,-50%) rotate(${(r*57.3+(vir===1?180:0)).toFixed(1)}deg) scale(${e.toFixed(2)})`}}
return{colors:C,face:i=>`<img src="arte/rosto${C[i]?i:0}.webp" alt="">`,rooms:R.map(q=>({name:q.n,at:q.f,y:q.y,b:q.y+q.ry+20})),mount(e){w=e},draw,step,mede(){if(w)esc=w.clientWidth/390||1},
// baixa as imagens da tela antes de a pessoa abrir
adianta(){['terra1',innerWidth>460?'terra2':'terra0','dorme-amarela','dorme-roxa','dorme-azul','f1','f2','f3','rainha','rosa','passo0','passo1','passo2','passo3'].forEach(n=>{new Image().src=B+n+'.webp'});['comida','cogumelo','ovos','energia','geleia','formiga1','formiga2','formiga3','coroa'].forEach(n=>{new Image().src='arte/'+n+'.webp'})}};
})();
