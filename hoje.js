'use strict';
// ============================================================
//  BAÚ DO DIA, BAÚ DA SEMANA, TEMPO JOGADO E VÍDEOS DO DIA
//  >>> NÚMEROS AQUI EM CIMA <<<  Tudo zera à meia-noite de Brasília; a semana vai de segunda a domingo.
// ============================================================
const HOJE = {
  tarefas: [                                     // [o que conta, imagem, texto, quanto] — a pessoa pega cada uma clicando
    ['ck', 'bau0', 'Pegar o check-in', 1],
    ['w', 'trofeu', 'Vencer 5 fases', 5],
    ['t', 'relogio', 'Jogar 30 minutos', 30],
    ['c', 'bau1', 'Tentar o desafio', 1],
    ['v', 'video', 'Assistir 5 vídeos', 5],
  ],
  tarefa: 'moedas 20',                           // prêmio de cada tarefa ao clicar em Pegar
  bau: 'moedas 300 + gancho 1 + mel 5',
  semana: { baus: 5, premio: 'moedas 1000 + embaralhar 1 + vaga 1 + gancho 1 + mel 20' },
  tempo: [[1, 'moedas 5'], [5, 'moedas 15'], [15, 'moedas 30'], [30, 'moedas 60'], [60, 'moedas 150 + embaralhar 1']],     // minutos
  graca: 10,                                     // o tempo só conta com formiga andando, mais estes segundos para pensar
  bolinhaVideo: true,                            // bolinha vermelha fica acesa até a pessoa ver o último vídeo do dia
  videos: [[2, 'moedas 20'], [5, 'moedas 60 + embaralhar 1'], [10, 'moedas 150 + gancho 1']],
};

const Hoje = (() => {
  let G = null, busy = false, solta = 0;
  const $ = s => document.querySelector(s), OV = ['tempo', 'videos', 'hoje'], DAY = 86400e3;
  const im = (n, c) => Loja.img(n, c), chips = t => Loja.chips(Loja.parse(t));
  const br3 = () => G.now() - 3 * 3600e3, dnum = () => Math.floor(br3() / DAY), wnum = d => d - (d + 3) % 7;      // 1970-01-01 foi quinta: segunda = 0
  const falta = () => { const m = Math.ceil((DAY - br3() % DAY) / 60000); return m >= 60 ? Math.floor(m / 60) + 'h' + String(m % 60).padStart(2, '0') : m + ' min'; };
  const min = q => Math.floor(q.t / 60);

  // ---------- estado: hj = dia, sm = semana. As tarefas e o baú do dia só valem clicando:
  // virou o dia, o que não foi pego se perde. Tempo, vídeos e baú da semana ainda são pagos sozinhos na virada ----------
  function st() {
    const s = G.save(), d = dnum();
    if (!s.hj || s.hj.d !== d) {
      if (s.hj && !G.online()) return s.hj;                        // só vira com a hora conferida na internet
      const q = s.hj, l = [];
      if (q) {
        HOJE.tempo.forEach((x, i) => { if (min(q) >= x[0] && !q.tg.includes(i)) l.push(x[1]); });
        HOJE.videos.forEach((x, i) => { if (q.v >= x[0] && !q.vg.includes(i)) l.push(x[1]); });
      }
      s.hj = { d, t: 0, v: 0, w: 0, c: 0, ck: 0, tg: [], vg: [], k: [], b: false };
      paga(l, 'Prêmios de ontem'); G.persist();
    }
    return s.hj;
  }
  function semana(d = dnum()) {
    const s = G.save(), w = wnum(d);
    if (!s.sm || s.sm.w !== w) {
      if (s.sm && !G.online()) return s.sm;
      const q = s.sm; s.sm = { w, n: 0, got: false };
      if (q && q.n >= HOJE.semana.baus && !q.got) paga([HOJE.semana.premio], 'Baú da semana');
      G.persist();
    }
    return s.sm;
  }
  function paga(l, t) {
    if (!l.length) return;
    const r = Loja.sum(l.map(Loja.parse)); Loja.put(r); G.save().coins += r.coins;
    Avisos.atrasado(r, t);
  }
  function tem(q, k) {      // quanto já fez de cada tarefa
    if (k === 't') return min(q);
    if (k === 'ck') { const c = G.save().ck, t = G.today(); return q.ck || (q.d === dnum() && c && c.m === t.key && c.got.includes(t.day)) ? 1 : 0; }
    return q[k] || 0;
  }
  const feitas = q => HOJE.tarefas.filter(x => tem(q, x[0]) >= x[3]).length;
  const feita = (q, x) => tem(q, x[0]) >= x[3], pega = (q, x) => q.b || (q.k || []).includes(x[0]);
  const pegas = q => HOJE.tarefas.filter(x => pega(q, x)).length, pK = q => HOJE.tarefas.some(x => feita(q, x) && !pega(q, x));
  const podeBau = q => !q.b && pegas(q) === HOJE.tarefas.length, podeSem = m => !m.got && m.n >= HOJE.semana.baus;
  const pT = q => HOJE.tempo.some((x, i) => min(q) >= x[0] && !q.tg.includes(i)), pV = q => HOJE.videos.some((x, i) => q.v >= x[0] && !q.vg.includes(i));

  // ainda tem vídeo com prêmio para ver hoje? A bolinha marca o PRÊMIO, nunca o botão de assistir (regra do AdMob: botão neutro)
  const faltaV = q => HOJE.bolinhaVideo && q.v < HOJE.videos[HOJE.videos.length - 1][0];

  // ---------- o que o jogo avisa ----------
  function add(k) { const q = st(), a = feitas(q); q[k] = (q[k] || 0) + 1; aviso(q, a); }
  function aviso(q, a) { if (!q.b && feitas(q) > a) G.note(im('bau2'), 'Baú do dia', 'Tarefa feita'); }
  function video() {
    const q = st(), a = feitas(q); q.v++; aviso(q, a);
    if (HOJE.videos.some(x => x[0] === q.v)) G.note(im('video'), 'Vídeos do dia', 'Prêmio liberado');
    G.persist();
  }
  // chamado a cada quadro da fase: formiga andando conta; parou, conta só mais alguns segundos
  function tempo(dt, S) {
    if (S.ants.length) S.folga = HOJE.graca; else if (!(S.folga > 0)) return; else S.folga -= dt;
    const q = st(), m = min(q), a = feitas(q); q.t += dt; solta += dt;
    if (min(q) !== m) { aviso(q, a); if (HOJE.tempo.some(x => x[0] === min(q))) G.note(im('relogio'), 'Tempo jogado', min(q) === 60 ? '1 hora de jogo' : `${min(q)} minutos de jogo`); }
    if (solta > 15) { solta = 0; G.persist(); }
  }

  // ---------- telas ----------
  const ck = '<em class="okk">✓</em>';
  const bar = t => `<div class="bar"><button class="bk" data-a="close" aria-label="Voltar">‹</button><b>${t}</b><span class="wal" data-f>${falta()}</span></div>`;
  const br = (p, t) => `<div class="br"><i style="width:${Math.min(100, p)}%"></i><span>${t}</span></div>`;
  const passos = (l, v, got, a, un) => {
    const nx = l.findIndex(x => v < x[0]);
    return `<div class="lin">${l.map((x, i) => { const g = got.includes(i), c = !g && v >= x[0]; return `<div class="sp9${v >= x[0] ? ' d' : i === nx ? ' nx9' : ''}"><span class="bl9">${un(x[0])}</span><div class="cd ln9"><div class="its">${chips(x[1])}</div>${g ? ck : c ? `<button class="bt g s" data-a="${a}:${i}">Pegar</button>` : ''}</div></div>`; }).join('')}</div>`;
  };
  const R = {
    hoje() {
      const q = st(), m = semana(), n = pegas(q), N = HOJE.tarefas.length, B = HOJE.semana.baus;
      return `<div class="in">${bar('Baú do dia')}<div class="top9${podeBau(q) ? ' pr' : ''}"><i class="ray"></i>${im(q.b ? 'bau2a' : 'bau2', 'bg9')}<div class="its cl">${chips(HOJE.bau)}${Loja.folha(LOJA.folhas.bauDia)}</div></div>
      ${podeBau(q) ? '<button class="bt g l abr" data-a="bau">Abrir o Baú do dia</button>' : `<div class="big9">${br(n / N * 100, q.b ? 'Aberto! Amanhã tem outro' : `${n} de ${N} tarefas`)}</div>`}
      ${HOJE.tarefas.map(([k, i, t, of]) => { const v = tem(q, k), d = v >= of, g = pega(q, [k]); return `<div class="tk9${g ? ' d' : d ? ' pg' : ''}">${im(i, 'ti')}<div class="fx"><b>${t}</b>${g ? '' : `<span class="tp9">${chips(HOJE.tarefa)}</span>`}${br(v / of * 100, `${Math.min(v, of)} de ${of}`)}</div>${g ? ck : d ? `<button class="bt y s" data-a="tk:${k}">Pegar</button>` : `<button class="bt g s" data-a="go:${k}">${{ ck: 'Ir', v: 'Ver', c: 'Ir' }[k] || 'Jogar'}</button>`}</div>`; }).join('')}
      <div class="two dois"><button class="cd ro" data-a="ir:tempo">${im('relogio', 'ti')}<b>Prêmios por tempo</b><i class="dot"${pT(q) ? '' : ' hidden'}></i></button><button class="cd ro" data-a="ir:videos">${im('video', 'ti')}<b>Prêmios por vídeo</b><i class="dot"${pV(q) || faltaV(q) ? '' : ' hidden'}></i></button></div>
      <div class="sem"><div class="fx"><b>Baú da semana</b><small>${m.got ? 'Aberto! Segunda tem outro' : `Abra ${B} baús do dia`}</small><div class="bols">${Array.from({ length: B }, (_, i) => `<i class="${i < m.n ? 'on' : ''}">${i < m.n ? '✓' : ''}</i>`).join('')}</div><div class="its cl sm">${chips(HOJE.semana.premio)}</div></div><div class="sb9">${im(m.got ? 'bau3a' : 'bau3')}${podeSem(m) ? '<button class="bt g s" data-a="sem">Abrir</button>' : ''}</div></div></div>`;
    },
    tempo() {
      const q = st(), m = min(q);
      return `<div class="in">${bar('Tempo jogado')}<div class="hd9">${im('relogio')}<div><b>${m >= 60 ? Math.floor(m / 60) + 'h' + String(m % 60).padStart(2, '0') : m + ' min'}</b><small>jogados hoje</small></div></div>${passos(HOJE.tempo, m, q.tg, 'pt', n => n === 60 ? '1 hora' : n + ' min')}<div class="dk2"><b>Só conta com formiga andando.</b> Fase parada não soma tempo.</div><button class="bt g l" data-a="go:w">Jogar fase ${G.save().level}</button></div>`;
    },
    videos() {
      const q = st(), l = Loja.giftLeft();
      return `<div class="in">${bar('Vídeos do dia')}<div class="hd9 az9">${im('video')}<div><b>${q.v} ${q.v === 1 ? 'vídeo' : 'vídeos'}</b><small>${q.v === 1 ? 'visto' : 'vistos'} hoje</small></div></div>${passos(HOJE.videos, q.v, q.vg, 'pv', n => n + ' vídeos')}<button class="bt y l" data-a="ver"${l ? '' : ' disabled'}>${l ? `Ver vídeo e ganhar ${Loja.coin}${Loja.giftRw()}` : 'Volte amanhã para ver mais'}</button><div class="dk2"><b>Ganha duas vezes:</b> o prêmio do vídeo e mais este. Contam todos os vídeos com prêmio do jogo.</div></div>`;
    },
  };
  function paint(id) { const el = $('#' + id), y = el.scrollTop; el.innerHTML = R[id](); el.scrollTop = y; }
  function repaint() { OV.forEach(id => { if (!$('#' + id).hidden) paint(id); }); G.refresh(); }
  function show(id) { const el = $('#' + id); el.hidden = false; paint(id); el.scrollTop = 0; }
  function closeAll() { OV.forEach(id => { $('#' + id).hidden = true; }); }
  // confere a internet (e se o dia ainda é o mesmo) antes de pagar
  async function pegar(el, pode, marca, premio) {
    if (busy) return; busy = true;
    try {
      const d = st().d;
      if (!(await G.needOnline())) return;
      if (st().d !== d || !pode()) { repaint(); return; }
      marca(); G.persist(); G.sfx('win'); G.sync();
      await new Promise(ok => Loja.give(Loja.parse(premio), el, ok));
    } finally { busy = false; repaint(); }
  }
  const ACT = {
    close(_, el) { el.closest('.lj').hidden = true; repaint(); },
    ir: id => show(id),
    async go(k) {
      if (k === 'v') { show('videos'); return; }
      closeAll();
      if (k === 'ck') G.checkin(); else if (k === 'c') { if (await G.needOnline()) { Eventos.show('evts'); Eventos.show('dia'); } } else G.play();
    },
    pt: (i, el) => pegar(el, () => min(st()) >= HOJE.tempo[i][0] && !st().tg.includes(+i), () => st().tg.push(+i), HOJE.tempo[i][1]),
    pv: (i, el) => pegar(el, () => st().v >= HOJE.videos[i][0] && !st().vg.includes(+i), () => st().vg.push(+i), HOJE.videos[i][1]),
    tk: (k, el) => { const x = HOJE.tarefas.find(y => y[0] === k); return pegar(el, () => feita(st(), x) && !pega(st(), x), () => { const q = st(); (q.k = q.k || []).push(k); }, HOJE.tarefa); },
    bau: (_, el) => pegar(el, () => podeBau(st()), () => { st().b = true; Social.add('bx'); Social.add('bh'); semana().n++; Loja.leaves(LOJA.folhas.bauDia); }, HOJE.bau),
    sem: (_, el) => pegar(el, () => podeSem(semana()), () => { semana().got = true; Social.add('bx'); }, HOJE.semana.premio),
    ver: (_, el) => Loja.giftVideo(el, repaint).then(repaint),
  };
  function init(api) {
    G = api;
    [HOJE.tarefa, HOJE.bau, HOJE.semana.premio, ...HOJE.tempo.map(x => x[1]), ...HOJE.videos.map(x => x[1])].forEach(Loja.parse);      // erro de digitação aparece logo
    OV.forEach(id => $('#' + id).addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const [a, x] = b.dataset.a.split(':'); G.sfx('tap'); ACT[a](x, b); }));
    setInterval(() => { if (!document.hidden && isOpen()) { const t = falta(); OV.forEach(id => { const f = $('#' + id + ' [data-f]'); if (f) f.textContent = t; }); } }, 20000);
  }
  const isOpen = () => OV.some(id => !$('#' + id).hidden);
  return {
    init, add, video, tempo, isOpen, show, closeAll,
    async start() { if (await G.needOnline()) show('hoje'); },
    tick() { if (G.online()) { st(); semana(); } },
    dot() { if (!G.online()) return false; const q = st(), m = semana(); return podeBau(q) || pK(q) || podeSem(m) || pT(q) || pV(q) || faltaV(q); },
    resumo() { const q = st(); return q.b ? 'Aberto! Amanhã tem outro' : podeBau(q) ? 'Pronto para abrir!' : pK(q) ? 'Tem prêmio para pegar!' : `${pegas(q)} de ${HOJE.tarefas.length} tarefas`; },
    // quantos prêmios dá para pegar agora
    prontos() { if (!G.online()) return 0; const q = st(); return HOJE.tarefas.filter(x => feita(q, x) && !pega(q, x)).length + (podeBau(q) ? 1 : 0) + (podeSem(semana()) ? 1 : 0) + HOJE.tempo.filter((x, i) => min(q) >= x[0] && !q.tg.includes(i)).length + HOJE.videos.filter((x, i) => q.v >= x[0] && !q.vg.includes(i)).length; },
    pronto() { return this.prontos() > 0; },
    faltaVideo: () => G.online() && faltaV(st()),
    wallet: () => (isOpen() ? $('#hubCoins') : null),
  };
})();
