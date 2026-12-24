// Cena do "Seu Formigueiro": terra e salas em 3D (imagens de arte/formigueiro, feitas em prototipos/formigueiro-novo) e formigas andando.
// Só desenho; as regras ficam em salas.js. Medidas em pontos: a cena tem 390 × 1020.
const Colony=(()=>{
const NS='http://www.w3.org/2000/svg',B='arte/formigueiro/';let w=null,ants=[],esc=1;
const C=['#e5484d','#3e8ef7','#46a758','#f5b800','#a259e6','#f76b15'];
// formiga de frente, usada nos rostos pequenos
const cute=(x,y,c,s=1,o={})=>`<g transform="translate(${x} ${y}) scale(${s})"><g class="br"><path d="M-5-19Q-9-28-13-27M5-19Q9-28 13-27" stroke="#2b170a" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="-13" cy="-27" r="2.300" fill="${c}" stroke="#2b170a"/><circle cx="13" cy="-27" r="2.300" fill="${c}" stroke="#2b170a"/><ellipse cy="0" rx="9" ry="8" fill="${c}" stroke="#2b170a" stroke-width="1.500"/><circle cy="-12" r="11" fill="${c}" stroke="#2b170a" stroke-width="1.500"/>${o.sleep?'<path d="M-7-12q2.500 2.500 5 0M2-12q2.500 2.500 5 0" stroke="#2b170a" stroke-width="1.600" fill="none" stroke-linecap="round"/>':'<circle cx="-4.200" cy="-12" r="3.200" fill="#fff"/><circle cx="4.200" cy="-12" r="3.200" fill="#fff"/><circle cx="-3.800" cy="-11.600" r="1.800" fill="#2b170a"/><circle cx="3.800" cy="-11.600" r="1.800" fill="#2b170a"/>'}<path d="M-2.500-6.500q2.500 2.300 5 0" stroke="#2b170a" stroke-width="1.300" fill="none" stroke-linecap="round"/><circle cx="-7.500" cy="-8" r="1.700" fill="#ff9aa2" opacity=".8"/><circle cx="7.500" cy="-8" r="1.700" fill="#ff9aa2" opacity=".8"/>${o.crown?'<path d="M-8-21L-9-31L-4-26L0-33L4-26L9-31L8-21Z" fill="#ffd24a" stroke="#8a5a00" stroke-width="1.300" stroke-linejoin="round"/><circle cy="-25" r="1.700" fill="#e5484d"/>':''}</g>${o.sleep?'<text x="13" y="-20" font-size="10" fill="#fff" opacity=".85">z</text><text x="19" y="-28" font-size="7" fill="#fff" opacity=".6">z</text>':''}</g>`;
// salas: fase que abre, centro, tamanho, ligação com o túnel (k = altura no túnel), o que tem dentro: [imagem, x, chão, altura]
const R=[
{n:'Despensa',f:10,x:98,y:262,rx:76,ry:49,p:'M196 234Q176 262 140 264',k:.22,c:'#7c2208',o:[['comida',64,304,66],['comida',92,306,42],['formiga1',122,304,58]]},
{n:'Berçário',f:20,x:294,y:326,rx:76,ry:49,p:'M190 296Q212 330 246 328',k:.4,c:'#8a1650',o:[['ovos',262,369,66],['+rosa',312,367,60],['formiga3',345,366,36]]},
{n:'Horta',f:25,x:96,y:402,rx:76,ry:49,p:'M200 372Q172 404 140 404',k:.6,c:'#1c5a16',o:[['cogumelo',62,446,68],['cogumelo',146,442,36],['formiga2',118,444,56]]},
{n:'Dormitório',f:35,x:294,y:470,rx:76,ry:49,p:'M192 436Q214 470 246 472',k:.77,c:'#25258c',o:[['+dorme-amarela',258,512,54],['+dorme-roxa',294,514,58],['+dorme-azul',330,512,54]]},
{n:'Sala da rainha',f:70,x:186,y:592,rx:122,ry:68,p:'M190 510L186 560',k:1,c:'#4a1290',nx:166,o:[['geleia',118,650,82],['+rainha',190,654,98],['coroa',190,583,27],['formiga1',248,650,54],['formiga3',276,646,46]]}];
const SH='M198 146L201 188L200 215C196 240 188 262 187 280C190 300 203 340 200 372C194 400 186 415 191 436C200 470 196 500 190 530';
const LOCK='<svg viewBox="0 0 46 52"><path d="M12 24V15a11 11 0 0 1 22 0V24" fill="none" stroke="#fff3cf" stroke-width="6"/><rect x="4" y="22" width="38" height="28" rx="8" fill="#f5a81c"/><rect x="4" y="22" width="38" height="20" rx="8" fill="#ffd35a"/><circle cx="23" cy="34" r="4" fill="#7a3d00"/><path d="M21 35h4v8h-4z" fill="#7a3d00"/></svg>';
const src=n=>n[0]==='+'?B+n.slice(1)+'.webp':'arte/'+n+'.webp',u=v=>`calc(${v}*var(--p))`,at=(x,y)=>`left:${u(x)};top:${u(y)}`;
const mk=d=>{const p=document.createElementNS(NS,'path');p.setAttribute('d',d);return p};
function draw(f){
const open=R.filter(q=>f>=q.f),nx=R[open.length],pv=open.length?open[open.length-1]:{f:0,k:0},t=nx?(f-pv.f)/(nx.f-pv.f):1,k=nx?pv.k+(nx.k-pv.k)*t:1,g=f<1?.08:Math.max(.14,k),falta=R.slice(open.length,open.length+2);
// a terra cavada aparece só onde já abriu: túnel até a altura de agora e salas abertas
let h=`<svg class="esc" viewBox="0 0 390 1020"><defs><mask id="colM"><g fill="none" stroke="#fff" stroke-width="46" stroke-linecap="round"><path d="${SH}" pathLength="100" stroke-dasharray="${g*100} 300"/>${open.map(o=>`<path d="${o.p}"/>`).join('')}</g>${open.map(o=>`<ellipse cx="${o.x}" cy="${o.y}" rx="${o.rx+11}" ry="${o.ry+11}" fill="#fff"/>`).join('')}</mask></defs><image href="${B}terra1.webp" width="390" height="1020" mask="url(#colM)"/>${falta.map((q,i)=>`<g opacity="${i?.5:1}"><ellipse cx="${q.x}" cy="${q.y}" rx="${q.rx}" ry="${q.ry}" fill="#1a0630" opacity=".42"/><ellipse cx="${q.x}" cy="${q.y}" rx="${q.rx}" ry="${q.ry}" fill="none" stroke="#ffe3b0" stroke-width="3" stroke-dasharray="9 9" opacity=".75"/></g>`).join('')}</svg><div class="an"></div>`;
for(const q of open)h+=`<div class="sl3">${q.o.map(([n,x,y,a],i)=>`<img class="ob${/formiga|\+|coroa|geleia/.test(n)?' br':''}" src="${src(n)}" alt="" draggable="false" style="${at(x,y)};height:${u(a)};animation-delay:-${n==='coroa'?.8:i*.8}s">`).join('')}<span class="nm3" style="${at(q.nx||q.x,q.y-q.ry-3)};--k:${q.c}">${q.n}</span></div>`;
falta.forEach((q,i)=>{h+=`<span class="lk3${i?' lg':''}" style="${at(q.x,q.y)}">${LOCK}<b>${i?'Fase '+q.f:q.n}</b>${i?'':`<small>${q.rx>100?'Abre na fase':'Fase'} ${q.f} · ${q.f-f===1?'falta 1':'faltam '+(q.f-f)}</small>`}</span>`});
w.innerHTML=h;esc=w.clientWidth/390||1;
// formigas andando pelo túnel e pelas ligações abertas
const n=Math.min(12,f<1?0:f<4?f:3+Math.floor(f/5)),sh=mk(SH),br=open.filter(o=>o.k<1),an=w.querySelector('.an');ants=[];
for(let i=0;i<n;i++){const e=document.createElement('img');e.src=B+'anda'+i%4+'.webp';e.alt='';e.draggable=false;an.append(e);const q=br.length&&i%3?br[i%br.length]:null,p=q?mk(q.p):sh,L=q?p.getTotalLength():sh.getTotalLength()*Math.max(.1,g-.05);
ants.push({e,p,L,u:i/n*2,v:Math.min(.35,(q?22:26)/L)*(1+i%3*.15)})}
}
function step(d){for(const a of ants){a.u=(a.u+a.v*d)%2;const b=a.u>1,e=(b?2-a.u:a.u)*a.L,p=a.p.getPointAtLength(e),y=a.p.getPointAtLength(Math.max(0,e-1)),z=a.p.getPointAtLength(e+1),n=Math.atan2(z.y-y.y,z.x-y.x),o=b?6:-6;
a.e.style.transform=`translate(${((p.x+Math.cos(n+1.571)*o)*esc).toFixed(1)}px,${((p.y+Math.sin(n+1.571)*o)*esc).toFixed(1)}px) translate(-50%,-50%) rotate(${(n*57.3+(b?180:0)).toFixed(1)}deg)`}}
return{colors:C,face:i=>`<svg viewBox="-20 -35 40 45">${cute(0,0,C[i]||C[0]).replace('class="br"','')}</svg>`,rooms:R.map(q=>({name:q.n,at:q.f,y:q.y,b:q.y+q.ry+20})),mount(e){w=e},draw,step,mede(){if(w)esc=w.clientWidth/390||1},
// baixa as imagens da tela antes de a pessoa abrir
adianta(){['terra1',innerWidth>460?'terra2':'terra0','dorme-amarela','dorme-roxa','dorme-azul','rainha','rosa','anda0','anda1','anda2','anda3'].forEach(n=>{new Image().src=B+n+'.webp'});['comida','cogumelo','ovos','energia','geleia','formiga1','formiga2','formiga3','coroa'].forEach(n=>{new Image().src='arte/'+n+'.webp'})}};
})();
