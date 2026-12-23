'use strict';
// ============================================================
//  EQUIPES (até 10 pessoas) E MISSÃO DA SEMANA
//  >>> PRÊMIOS E TEXTOS AQUI <<<  (metas da equipe: função team_unit em supabase/etapa14.sql; aqui são só para mostrar)
// ============================================================
const EQUIPE = {
  fase: 15, max: 10, minimo: 3,                                  // abre na fase; pessoas; fases vencidas na semana para poder pegar baú
  baus: [['bau0', 'moedas 150'], ['bau1', 'moedas 300 + embaralhar 1'], ['bau2', 'moedas 500 + gancho 1'], ['bau3', 'mel 30 + moedas 800 + ima 1']],      // 25%, 50%, 75% e 100% da meta
  missoes: [
    { t: 'Carregar blocos', d: 'Blocos das fases que você vence', q: '150 mil', u: 'blocos', cor: ['#ff9a5c', '#d2392c', '#7c1510'] },
    { t: 'Vencer fases', d: 'Cada fase vencida vale 1', q: '200', u: 'fases', img: 'trofeu', cor: ['#ffd65c', '#ee8c12', '#8a4300'] },
    { t: 'Fases muito difíceis', d: 'Só vale vencer as muito difíceis', q: '40', u: 'fases', img: 'energia', cor: ['#c99bff', '#7a35da', '#3f1287'] },
    { t: 'Desafio do dia', d: 'Complete o desenho de cada dia', q: '30', u: 'desenhos', img: 'relogio', cor: ['#7cc9ff', '#2a6fdc', '#123c8a'] },
    { t: 'Cor da semana', d: 'Só contam as caixas da cor sorteada', q: '700 a 2.500', u: 'caixas', cor: ['#a6ec74', '#2f9a3c', '#125a20'] },
  ],
  cores: [['azuis', '#46a4ff'], ['verdes', '#5fcf4e'], ['amarelas', '#ffc93a'], ['laranja', '#ff9136'], ['roxas', '#a45cf0'], ['rosa', '#ff7fb6']],
  frases: ['Boa, equipe!', 'Falta pouco!', 'Obrigado!', 'Bora jogar?'],
  giro: [0, 45, 95, 145, 190, 235, 280, 320],                    // cores do escudo
};

// filtro de nomes: o mesmo de name_ok em supabase/etapa14.sql (quem manda é o servidor). Mude os dois juntos
const nomeOk = (() => {
  const W = / (c+u+|c+u+s|c+u+z+a+o+|p+u+t+[ao]+s?|p+u+t+i+n+h+a+s?|p+a+u+|r+o+l+a+s?|p+i+c+a+s?|b+o+s+t+a+s?|m+e+r+d+a+s?|c+o+r+n+o+s?|s+e+x+o+|s+e+x+y*|p+o+r+n+o*|n+a+z+i+s?|r+a+p+e+|b+u+n+d+a+s?|t+e+t+a+s?|p+e+n+i+s|v+a+g+i+n+a+|x+a+n+a+|g+o+z+[aoe]+i?|t+e+s+a+o+|f+d+p+|p+q+p+|v+s+f+|v+t+n+c+|t+n+c+|k+r+l+|c+r+l+|p+c+c+|c+v+|d+i+c+k+|c+o+c+k+|a+s+s+|c+u+n+t+|b+i+x+a+s?|b+i+c+h+a+s?|t+r+a+v+e+c+o+s?|s+a+p+a+t+a+o+) /;
  const J = /([ck]+a+r+a+l+h+|p+o+r+r+a+|b+u+[csz]+e+t+|v+i+a+d+[aeiou]+|f+o+d+[aeiou]+|f+u+d+e+r+|a+r+r+o+m+b+a+d|p+i+r+o+[ck]+|x+o+x+o+t+|x+e+r+e+[ck]+|e+s+t+u+p+r|h+i+t+l+e+r|n+a+z+i+s+t|n+i+g+g+|f+u+c+k|b+i+t+c+h|p+u+n+h+e+t|b+o+q+u+e+t|s+i+r+i+r+i+[ck]|p+e+d+o+f+i+l|p+u+t+a+r+i|p+u+t+a+|f+i+l+h+o+d+a+p|c+u+z+a+o|c+u+z+i+n+h|c+a+c+e+t+e|p+o+r+n+o+|p+r+o+s+t+i+t|v+a+g+a+b+u+n+d|d+e+s+g+r+a+[cs]+a+d|r+e+t+a+r+d+a+d|m+o+n+g+o+l+o+i+d|c+o+c+a+i+n|m+a+c+o+n+h|s+u+i+c+i+d|r+a+c+i+s+t|m+e+r+d+a+)/;
  const L = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i', '|': 'i' };
  return t => {
    t = String(t || ''); if (/\d{5,}/.test(t) || /(www|http|\.com|\.br)/i.test(t)) return false;
    const s = ' ' + t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[0134578@$!|]/g, c => L[c]).replace(/[^a-z]+/g, ' ').trim() + ' ';
    return !W.test(s) && !J.test(s.replace(/ /g, '').replace(/(deputad|computa|disputa|reputa|amputa|imputa|esmerald)/g, ''));
  };
})();

const Equipe = (() => {
  let G = null, d = null, at = 0, tela = 'time', busy = false, novo = { n: '', c: 0 };
  const $ = s => document.querySelector(s), mil = n => (+n).toLocaleString('pt-BR');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const im = (n, c) => Loja.img(n, c), rpc = (f, a = {}) => Online.call(f, a);
  const escudo = (c, k = '') => `<img class="esc ${k}" src="arte/escudo.webp" alt="" style="filter:hue-rotate(${EQUIPE.giro[c] || 0}deg)">`;
  const aberta = () => G.save().level >= EQUIPE.fase, off = () => !Online.on || (G.save().noSync && !Online.logged);
  const topo = (t, dir = '') => `<i class="eqr"></i><div class="bar"><button class="bk" data-a="volta" aria-label="Voltar">‹</button><strong>${t}</strong>${dir}</div>`;
  const falta = s => s >= 172800 ? Math.floor(s / 86400) + ' dias' : s >= 3600 ? Math.floor(s / 3600) + 'h' : Math.max(1, Math.floor(s / 60)) + ' min';
  const resta = () => Math.max(0, d.left - Math.floor((Date.now() - at) / 1000));
  const atras = s => s < 60 ? 'agora' : s < 3600 ? `há ${Math.floor(s / 60)} min` : s < 86400 ? `há ${Math.floor(s / 3600)}h` : s < 172800 ? 'ontem' : `há ${Math.floor(s / 86400)} dias`;
  const cubo = c => `<i class="cub" style="background:${c}"></i>`;
  const cubos = k => k === 4 ? cubo(EQUIPE.cores[d && d.cor || 0][1]).repeat(4) : ['#ff5b52', '#ffc93a', '#46a4ff', '#5fcf4e'].map(cubo).join('');
  const icone = k => EQUIPE.missoes[k].img ? im(EQUIPE.missoes[k].img, 'uni') : cubo(k === 4 ? EQUIPE.cores[d.cor][1] : '#e8483f');
  const nomeM = () => d.kind === 4 ? 'Caixas ' + EQUIPE.cores[d.cor][0] : EQUIPE.missoes[d.kind].t;
  const prontos = () => d && d.ready ? d.ready.reduce((a, b) => a + b, 0) : 0;
  const formigas = `<div class="fms">${[1, 2, 3, 0].map(i => im('formiga' + i, 'f' + i)).join('')}</div>`;

  const T = {
    espera: () => topo('Equipes') + formigas + '<div class="eqm">Carregando…</div>',
    erro: () => topo('Equipes') + formigas + '<div class="eqm">As equipes precisam de internet.</div><button class="eb g gr" data-a="tenta">Tentar de novo</button>',
    cedo: () => topo('Equipes') + formigas + `<div class="eqt">Abre na fase ${EQUIPE.fase}</div><div class="eqm">Jogue com mais 9 pessoas e ganhem baús juntos toda semana.</div>`,
    lista() {
      const l = d.list || [], v = p => EQUIPE.max - p;
      return topo('Equipes') + formigas + `<div class="eqt">Jogue em equipe!</div><div class="eqm">Todo mundo ajuda, todo mundo ganha</div>${bauAntigo()}` +
        (l.length ? `<button class="eb g gr" data-a="entra:${l[0].code}">Entrar agora</button><h4>Equipes com vaga</h4>` + l.map(e => `<div class="ecr eql">${escudo(e.c)}<p><b>${esc(e.n)}</b><small>${e.p} de ${EQUIPE.max} pessoas</small>${v(e.p) <= 3 ? `<em>${v(e.p) === 1 ? 'Última vaga!' : `Só ${v(e.p)} vagas`}</em>` : ''}</p><button class="eb g" data-a="entra:${e.code}">Entrar</button><button class="den" data-a="denun:${e.code}" aria-label="Denunciar">${im('bandeira')}</button></div>`).join('')
          : '<div class="ecr vzo"><b>Nenhuma equipe com vaga agora</b><small>Crie a sua e chame os amigos!</small></div>') +
        '<div class="dup"><button class="eb az" data-a="codigo">Tenho um código</button><button class="eb am" data-a="criar">Criar equipe</button></div>';
    },
    criar: () => topo('Criar equipe') + `<div class="escg">${escudo(novo.c, 'gde')}</div><div class="ecr crr"><b>Nome da equipe</b><input id="eqNome" maxlength="18" autocomplete="off" placeholder="Ex.: Formigas Unidas" value="${esc(novo.n)}"><small id="eqErro"></small><b>Cor do escudo</b><div class="esco">${EQUIPE.giro.map((_, i) => `<button class="${i === novo.c ? 'on' : ''}" data-a="cor:${i}" aria-label="Escudo ${i + 1}">${escudo(i)}</button>`).join('')}</div></div><button class="eb g gr" data-a="cria">Criar equipe</button><div class="eqm">Sem palavrão, ofensa, telefone ou site no nome.</div>`,
    time() {
      const e = d.team, p = Math.min(100, e.total / e.target * 100), pr = prontos();
      const bau = (b, i) => { const ab = i < e.hit, pego = i < e.got; return `<button data-a="bau:${i}" class="${ab ? (pego ? 'ok' : 'sim') : ''}">${im(b[0] + (ab ? 'a' : ''))}${pego ? '<u>✓</u>' : ''}<span>${curto(Math.ceil(e.target * (i + 1) / 4))}</span></button>`; };
      const falt = EQUIPE.minimo - e.wins, aviso = !e.ok ? 'Você entrou no meio da semana: já ajuda, e os baús valem a partir de segunda.' : falt > 0 ? `Vença mais ${falt} ${falt === 1 ? 'fase' : 'fases'} esta semana para poder pegar os baús.` : '';
      return topo('Minha equipe', `<span class="wal">${e.rows.length}/${EQUIPE.max}</span>`) + `<div class="eqh">${formigas}${escudo(e.c, 'gde')}</div><div class="eqt">${esc(e.n)}</div>
        ${destaque(e.last)}<div class="ecr mis"><button class="mst" data-a="missoes"><span><small>Missão da semana</small><b>${nomeM()} <i>?</i></b></span><em>${im('relogio')}${falta(resta())}</em></button><div class="epb"><i style="width:${p}%"></i><span>${mil(e.total)} / ${mil(e.target)}</span></div><div class="bas">${EQUIPE.baus.map(bau).join('')}</div>${aviso ? `<div class="avs">${aviso}</div>` : ''}</div>
        ${pr ? `<button class="eb g gr" data-a="pega">Pegar ${pr === 1 ? '1 baú' : pr + ' baús'}</button>` : ''}<h4>Quem mais ajudou</h4>
        <div class="ecr mbs">${e.rows.map((r, i) => `<button class="${r.me ? 'eu' : ''}" data-a="pessoa:${r.t}"><i>${i + 1}</i>${Visual.face(r.c, r.me ? 'me' : r.t)}<p><b>${esc(r.me ? G.save().name || 'Você' : r.n)}${r.own ? im('coroa', 'dono') : ''}</b>${!i && r.v > 0 && e.rows.length > 1 ? '<u>Carregando o time</u>' : `<small>${r.d <= 0 ? 'jogou hoje' : r.d === 1 ? 'jogou ontem' : r.d < 30 ? `dormindo há ${r.d} dias` : 'sumiu'}</small>`}</p><span><b>${mil(r.v)}${icone(d.kind)}</b>${r.v && e.total ? `<small>${Math.round(r.v / e.total * 100)}% do time</small>` : ''}</span></button>`).join('')}</div>
        ${e.rows.length < EQUIPE.max ? `<button class="eb az gr" data-a="chama">Chamar amigos</button>` : ''}<div class="dup"><button class="eb rs" data-a="vida">${im('vida')}Pedir vida</button><button class="eb am" data-a="recados">Recados${novos() ? `<u>${novos()}</u>` : ''}</button></div><button class="eb az gr" data-a="chat">Chat da equipe</button><button class="sai" data-a="sair">Sair da equipe</button>${e.own ? '' : '<button class="sai" data-a="denun">Denunciar equipe</button>'}`;
    },
    recados() {
      const e = d.team, tx = m => m.k > 10 ? `A equipe abriu o ${m.k - 10}º baú!` : m.k === 5 ? 'Entrou na equipe' : m.k === 4 ? 'Preciso de uma vida' : EQUIPE.frases[m.k];
      const vd = Social.vidas(), g = vd.n;
      return topo('Recados') + (g ? `<button class="eb ${vd.cheio ? 'cz' : 'g'} gr" data-a="pegavida"${vd.cheio ? ' disabled' : ''}>${im('vida')}${vd.cheio ? 'Vidas cheias' : `Pegar ${g === 1 ? '1 vida' : g + ' vidas'}`}</button><div class="eqm">${g === 1 ? 'Vida de amigo' : 'A primeira'} ${vd.some.toLowerCase()}</div>` : '') + `<h4>Mandar um recado</h4><div class="fzs">${EQUIPE.frases.map((f, i) => `<button class="eb ${['g', 'am', 'az', 'rx'][i]}" data-a="diz:${i}">${f}</button>`).join('')}</div><button class="eb rs gr" data-a="vida">${im('vida')}Pedir vida</button><h4>Na equipe</h4>` +
        e.msgs.map(m => m.k > 10 ? `<div class="rcb">${im('bau' + (m.k - 11) + 'a')}<b>${tx(m)}</b><small>${atras(m.s)}</small></div>` : `<div class="rcd${m.me ? ' eu' : ''}">${Visual.face(m.c, m.me ? 'me' : m.t)}<div><span><small>${esc(m.me ? 'Você' : m.n)} · ${atras(m.s)}</small>${tx(m)}</span>${m.give ? `<button class="eb g" data-a="da:${m.t}">${im('vida')}Dar</button>` : ''}</div></div>`).join('');
    },
    missoes: () => topo('Missões da semana') + '<div class="eqm">Uma por semana. A equipe toda soma junto!</div>' + EQUIPE.missoes.map((m, k) => `<div class="msc${d && d.kind === k ? ' on' : ''}" style="--a:${m.cor[0]};--b:${m.cor[1]};--k:${m.cor[2]}"><i class="eqr"></i><div class="ic">${m.img ? im(m.img) : `<div class="cx4">${cubos(k)}</div>`}</div><p><strong>${m.t}</strong>${m.d}<br><em>${d && d.kind === k && k === 4 ? mil(d.unit) : m.q} ${m.u}, a equipe toda</em></p>${d && d.kind === k ? '<u>Agora</u>' : ''}</div>`).join(''),
  };
  const destaque = l => l ? `<button class="dst" data-a="pessoa:${l.t}">${Visual.face(l.c, l.me ? 'me' : l.t)}<span><small>Destaque da semana passada</small><b>${l.me ? 'Você carregou' : esc(l.n) + ' carregou'} o time!</b></span><em>${l.p}%<small>da missão</small></em></button>` : '';
  const curto = n => n >= 10000 ? (Math.round(n / 100) / 10).toLocaleString('pt-BR') + ' mil' : mil(n);
  const bauAntigo = () => prontos() ? `<button class="eb am gr" data-a="pega">Pegar baús da última equipe</button>` : '';
  const novos = () => { const s = G.save(), l = d.team.msgs.filter(m => !m.me && m.id > (s.eqm || 0)).length; return l > 9 ? '9+' : l; };
  const COR = { time: 'z', lista: 'v', criar: 'v', espera: 'v', erro: 'v', cedo: 'v', recados: 'r', missoes: 'x' };
  function paint(topoo) {
    const el = $('#equipe'), y = el.scrollTop;
    const t = !aberta() ? 'cedo' : tela === 'missoes' ? tela : d === 'erro' ? 'erro' : !d ? 'espera' : d.team ? (tela === 'recados' ? tela : 'time') : (tela === 'criar' ? tela : 'lista');
    if (d === 'erro' && t !== 'erro') d = null;
    if (t === 'recados' && d.team.msgs.length) { G.save().eqm = d.team.msgs[0].id; G.persist(); }
    el.className = 'lj eq-' + COR[t]; el.innerHTML = `<div class="in">${T[t]()}</div>`; el.scrollTop = topoo ? 0 : y;
  }
  function conta(x) { if (!x) return; const s = G.save(), a = s.eqs || {}; s.eqs = Object.fromEntries(Object.keys(x).map(k => [k, Math.max(a[k] || 0, +x[k] || 0)])); G.persist(); }      // guarda para os títulos e as estatísticas
  const isOpen = () => !$('#equipe').hidden;
  async function load(force) {      // manda as vitórias que faltam e busca a equipe
    if (off() || !aberta()) { if (isOpen() && aberta()) { d = 'erro'; paint(); } return; }
    if (!force && d && d !== 'erro' && Date.now() - at < 30000) return;
    try { if (isOpen()) await G.sync(); const r = await rpc('team_home'); d = r; at = Date.now(); conta(r.st); } catch (e) { if (!d) d = 'erro'; }
    if (isOpen() && tela !== 'criar') paint(); G.refresh();
  }
  function show() { tela = 'time'; $('#equipe').hidden = false; paint(true); load(true); }
  function close() { $('#equipe').hidden = true; }
  async function act(f) {
    if (busy) return; busy = true;
    try { await f(); } catch (e) { G.toast(navigator.onLine === false ? 'Conecte-se à internet para isso' : 'Não deu certo. Tente de novo.', 1800); }
    busy = false;
  }
  const DIZ = { cheia: 'Essa equipe acabou de encher', nao: 'Código não encontrado', fora: 'Você foi tirado dessa equipe', ja: 'Você já está numa equipe', fase: `As equipes abrem na fase ${EQUIPE.fase}` };
  const entrar = c => act(async () => {
    await G.sync(); const r = await rpc('team_join', { p_code: c });
    if (r === 'ok') { G.sfx('win'); G.confetti(90); G.toast('Você entrou na equipe! 🎉', 2000); tela = 'time'; } else G.toast(DIZ[r] || 'Não deu certo', 2000);
    await load(true); $('#equipe').scrollTop = 0;
  });
  const link = () => location.origin + location.pathname + '#e=' + d.team.code;
  function lerConvite() {      // abriu o jogo pelo convite de uma equipe
    const m = /^#e=([A-Za-z0-9]{6})$/.exec(location.hash);
    if (m) { history.replaceState(null, '', location.pathname + location.search); localStorage.setItem('fmg_eq', m[1]); }
    tentaConvite();
  }
  function tentaConvite() {
    const c = localStorage.getItem('fmg_eq'); if (!c || off() || !aberta()) return;
    if (!G.free() || isOpen()) { setTimeout(tentaConvite, 1500); return; }
    localStorage.removeItem('fmg_eq');
    G.showModal({ title: 'Convite de equipe', text: 'Um amigo chamou você para a equipe dele. Quer entrar?', buttons: [{ label: 'Entrar', onClick: () => { G.hideModal(); show(); entrar(c); } }, { label: 'Agora não', cls: 'ghost', onClick: G.hideModal }] });
  }
  const ACT = {
    volta() { if (['criar', 'recados', 'missoes'].includes(tela)) { tela = 'time'; paint(true); } else { close(); G.refresh(); } },
    tenta() { d = null; paint(); load(true); }, missoes() { tela = 'missoes'; paint(true); }, recados() { tela = 'recados'; paint(true); load(true); },
    entra: c => entrar(c), chat() { Chat.show('t'); }, denun(c) { const e = c ? d.list.find(x => x.code === c) : d.team; Central.denuncia(e.n, null, e.code); },
    codigo() {
      const i = document.createElement('input'); i.className = 'nm-in'; i.maxLength = 6; i.placeholder = 'Código da equipe'; i.autocomplete = 'off'; i.setAttribute('autocapitalize', 'characters');
      G.showModal({ title: 'Código da equipe', extra: i, cls: 'top', text: '', buttons: [{ label: 'Entrar', onClick: () => { const c = i.value.trim(); if (c.length !== 6) { G.sfx('err'); i.focus(); return; } G.hideModal(); entrar(c); } }, { label: 'Voltar', cls: 'ghost', onClick: G.hideModal }] });
      setTimeout(() => i.focus(), 100);
    },
    criar() { novo = { n: '', c: Math.floor(Math.random() * 8) }; tela = 'criar'; paint(true); }, cor(c) { novo.c = +c; paint(); },
    cria: () => act(async () => {
      const erro = t => { $('#eqErro').textContent = t; G.sfx('err'); }, n = novo.n.replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim();
      if (n.length < 3) return erro('Use pelo menos 3 letras.'); if (!/\p{L}/u.test(n) || !nomeOk(novo.n)) return erro('Esse nome não pode. Escolha outro.');
      await G.sync(); const r = await rpc('team_make', { p_name: n, p_crest: novo.c });
      if (r !== 'ok') return erro({ usado: 'Já existe uma equipe com esse nome.', nome: 'Esse nome não pode. Escolha outro.', curto: 'Use pelo menos 3 letras.', limite: 'Você já criou várias equipes hoje. Tente amanhã.' }[r] || DIZ[r] || 'Não deu certo.');
      G.sfx('win'); G.confetti(120); tela = 'time'; await load(true); $('#equipe').scrollTop = 0;
    }),
    bau(i) {
      const b = EQUIPE.baus[i], e = d.team, box = document.createElement('div'); box.className = 'lj-mini'; box.innerHTML = `<div class="its">${Loja.chips(Loja.parse(b[1]))}</div>`;
      const meta = Math.ceil(e.target * (+i + 1) / 4);
      G.showModal({ title: `${+i + 1}º baú`, extra: box, cls: 'top', text: i < e.got ? 'Você já pegou este baú.' : i < e.hit ? 'A equipe já abriu este baú!' : `Abre quando a equipe chegar a ${mil(meta)}. Faltam ${mil(meta - e.total)}.`, buttons: [{ label: 'Entendi', onClick: G.hideModal }] });
    },
    pega: (_, el) => act(async () => {
      const n = await rpc('team_claim'), l = []; n.forEach((k, i) => { for (; k > 0; k--) l.push(Loja.parse(EQUIPE.baus[i][1])); });
      if (l.length) { d.ready = [0, 0, 0, 0]; G.sfx('win'); await new Promise(ok => Loja.give(Loja.sum(l), el, ok)); }
      await load(true);
    }),
    pessoa(t) {
      const r = d.team.rows.find(x => x.t === t); if (!r) { Social.openProfile(t); return; } if (r.me) { Social.openProfile(null); return; }
      if (!d.team.own) { Social.openProfile(t); return; }
      G.showModal({ title: r.n, text: r.d > 1 ? `Não joga há ${r.d} dias.` : '', buttons: [{ label: 'Ver perfil', onClick: () => { G.hideModal(); Social.openProfile(t); } }, { label: 'Tirar da equipe', cls: 'danger', onClick: () => { G.showModal({ title: `Tirar ${r.n}?`, text: 'Essa pessoa não vai poder voltar para esta equipe.', buttons: [{ label: 'Tirar', cls: 'danger', onClick: () => { G.hideModal(); act(async () => { await rpc('team_kick', { p_tag: t }); await load(true); }); } }, { label: 'Voltar', cls: 'ghost', onClick: G.hideModal }] }); } }, { label: 'Voltar', cls: 'ghost', onClick: G.hideModal }] });
    },
    chama: () => act(async () => {
      const text = `Entra na minha equipe no Formigueiro! 🐜 ${d.team.n}, código ${d.team.code}:`, url = link();
      if (navigator.share) { try { await navigator.share({ text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      await G.copy(text + ' ' + url); G.toast('Convite copiado! Cole na conversa 🐜', 2000);
    }),
    vida: () => act(async () => {
      if (Loja.infLives() || G.lives() >= G.maxLives) { G.toast('Suas vidas já estão cheias ❤️', 1700); return; }
      G.toast(await rpc('team_say', { p_kind: 4 }) ? 'A equipe vai ver o pedido ❤️' : 'Espere um pouquinho', 1700); await load(true);
    }),
    diz: k => act(async () => { if (await rpc('team_say', { p_kind: +k })) { G.sfx('star'); await load(true); $('#equipe').scrollTop = 0; } else G.toast('Espere um pouquinho para mandar outro', 1700); }),
    da: t => act(async () => {
      const m = d.team.msgs.find(x => x.t === t), r = await rpc('send_life', { p_tag: t }), n = m ? m.n : 'Seu colega'; if (r === 'ok') { Social.add('lv'); G.persist(); G.sfx('star'); }
      G.toast({ ok: `Vida enviada para ${n} ❤️`, ja: 'Você já mandou hoje', limite: `Você já mandou ${SOCIAL.vidasDia} vidas hoje`, cheio: n + ' já recebeu o máximo por hoje', nao: 'Essa pessoa saiu da equipe' }[r], 1900); await load(true);
    }),
    pegavida: (_, el) => act(async () => { await Social.pegarVidas(el); paint(); }),
    sair() { G.showModal({ title: 'Sair da equipe?', text: 'Se entrar em outra, os baús de lá só valem na semana que vem.', buttons: [{ label: 'Sair', cls: 'danger', onClick: () => { G.hideModal(); act(async () => { await rpc('team_leave'); tela = 'time'; d = null; paint(true); await load(true); }); } }, { label: 'Ficar', cls: 'ghost', onClick: G.hideModal }] }); },
  };
  return {
    // estatísticas: tela de números (minha) e perfil (de qualquer um)
    numeros: (x, sec) => sec('Equipe', [[mil(x.eq1 || 0), 'vezes em 1º na equipe'], [mil(x.eqs || 0), 'semanas seguidas em 1º'], [mil(x.eqc || 0), 'vezes fez metade da missão'], [(x.eqp || 0) + '%', 'maior parte da missão'], [mil(x.eqf || 0), 'missões completas'], [mil(x.eqb || 0), 'baús da equipe']]),
    perfil: x => !x || !(x.eqn || x.eqw) ? '' : `<div class="tt">Equipe${x.eqn ? ': ' + esc(x.eqn) : ''}</div><div class="tops eqp"><div>${im('escudo')}<span><b>${mil(x.eq1)}</b><small>${x.eq1 === 1 ? 'vez' : 'vezes'} em 1º, carregando o time</small></span></div><div>${im('bau3')}<span><b>${mil(x.eqf)}</b><small>${x.eqf === 1 ? 'missão completa' : 'missões completas'}</small></span></div></div>`,
    show, close, isOpen, load, lerConvite, tentaConvite,
    init(api) {
      G = api;
      $('#equipe').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const [a, x] = b.dataset.a.split(':'); G.sfx('tap'); ACT[a](x, b); });
      $('#equipe').addEventListener('input', e => { if (e.target.id === 'eqNome') { novo.n = e.target.value; $('#eqErro').textContent = ''; } });
      window.addEventListener('hashchange', lerConvite);
    },
    tick: () => aberta() && Date.now() - at > 180000 ? load(true) : null,
    reset() { d = null; at = 0; },
    dot: () => aberta() && prontos() > 0,
    resumo: () => !aberta() ? `Abre na fase ${EQUIPE.fase}` : prontos() ? 'Tem baú para pegar!' : d && d.team ? `${d.team.n} · ${Math.floor(Math.min(100, d.team.total / d.team.target * 100))}% da missão` : 'Entre numa e ganhe baús',
  };
})();
