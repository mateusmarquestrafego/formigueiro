'use strict';
// ============================================================
//  LOJA, PASSES, BAÚS DAS FASES
//  >>> TODOS OS NÚMEROS FICAM AQUI EM CIMA <<<  É só trocar e subir a versão.
//  Prêmios se escrevem assim: 'moedas 100 + gancho 2 + vidas 1 + mel 20'
//  (moedas = ouro, mel = moeda VIP; mel vira ouro, ouro NUNCA vira mel;
//    gancho, ima, vaga, embaralhar, vidas = horas de vida infinita)
// ============================================================
const LOJA = {
  // preços em reais (só valem de verdade com o app na Play Store)
  precos: { pacote: 4.90, noob: 9.90, pro: 24.90, lenda: 49.90, semads: 19.90, premium: 14.90, rainha: 39.90, subir: 25.00, p0: 4.90, p1: 9.90, p2: 24.90, p3: 49.90, p4: 99.90, cofre: 9.90 },
  // packs: a pessoa sempre vê tudo o que vem dentro. O Starter (pacote) é 1 vez só
  packs: {
    pacote: { nome: 'Starter Pack', cor: 'c0', img: 'bau0a', selo: '1 vez só', tem: 'mel 100 + moedas 1000 + embaralhar 1 + vaga 1 + gancho 1 + ima 1' },
    noob: { nome: 'Noob Pack', cor: 'c1', img: 'bau1a', tem: 'mel 150 + moedas 2000 + embaralhar 2 + vaga 1 + gancho 1 + vidas 1' },
    pro: { nome: 'Pro Pack', cor: 'c2', img: 'bau2a', selo: 'Recomendado', tem: 'mel 400 + moedas 6000 + vaga 2 + gancho 3 + ima 2 + vidas 3' },
    lenda: { nome: 'Lenda Pack', cor: 'c3', img: 'bau3a', selo: 'Mais mel', tem: 'mel 900 + moedas 14000 + vaga 5 + gancho 5 + ima 5 + vidas 12' },
  },
  potes: { p0: 100, p1: 210, p2: 580, p3: 1250, p4: 2800 },
  cofre: { cabe: 300, fase: 3, igual: 'p1' },               // Formiga-pote: quanto mel cabe, quanto guarda por fase vencida e com qual pote comparar (mesmo preço)
  selo: { p1: '+4%', p2: '+14%', p3: '+22%', p4: '+37%' },   // quanto vem a mais por real que no p0: confira a conta ao mudar preço ou quantidade
  poder: { shuffle: 200, slot: 500, grab: 800, vacuum: 1200 },   // preço dos poderes em ouro
  melOuro: 20,                                             // 1 mel = 20 de ouro (só nesta direção)
  trocas: [10, 50, 150],                                   // botões de troca, em mel
  encherVidas: 20, vidaHora: 30, continuar: 15,            // preços em mel
  pacoteFase: 12,                                          // oferta aparece sozinha 1 vez, depois desta fase
  presente: { moedas: 30, porDia: 3, depois: 10, total: 10 },     // vídeo na loja: os 3 primeiros dão 30; do 4º ao 10º, 10
  folhas: { vitoria: 10, muitoDificil: 20, missao: 15, checkin: 20, desafio: 30, bauDia: 40 },     // desafio: só no próprio dia
  // folhas que cada nível pede: os primeiros são rápidos e vai apertando (15, 25, 40, 45, 50, 55, 60... até 300 no 50; soma 8.175)
  nivelFolhas: n => n < 4 ? [15, 25, 40][n - 1] : Math.round((40 + (n - 3) * 5.5) / 5) * 5,
  // prêmios que só saem no passe daquele mês (ano-mês), ALÉM do prêmio normal do nível. 'nível:trilha' (0 grátis, 1 Premium, 2 Rainha). Não repetir mês antigo!
  // mês que não estiver aqui usa o passe comum
  passeMes: {
    '2027-1': { tema: 'Animais', cor: ['#a9dc6a', '#4f9a3a', '#22561f'], borda: '#1f4a18', itens: { '1:1': 'a.raposa', '1:2': 'a.leao', '25:0': 't.fera', '25:1': 'f.patas', '25:2': 't.reidaselva', '50:2': 'f.juba' } },
    '2027-2': { tema: 'Delícias', cor: ['#ffb8d6', '#e2579a', '#8c1f55'], borda: '#7a1848', itens: { '1:1': 'a.cupcake', '1:2': 'a.reibolo', '25:0': 't.bocadoce', '25:1': 'f.sorvete', '25:2': 't.docelenda', '50:2': 'f.bolo' } },
  },
  passeExtra: { cada: 300, premio: 'moedas 100' },         // terminou o passe: a cada tantas folhas, um baú extra
  pularNivel: 40,                                          // mel para subir 1 nível do passe
  rainhaDia: 'gancho 1',                           // todo dia, para quem é Rainha
  vidaViraMoedas: 100,                                     // Rainha já tem vida infinita: cada hora de prêmio vira moedas
  ligaPronta: true,                                        // vira true na etapa do ranking (libera a venda do Passe Rainha)
  baus: { cada: 10, grande: 50, prenda: ['embaralhar', 'vaga', 'gancho', 'ima'], moedas: 50, premioGrande: 'moedas 200 + gancho 1 + ima 1' },
  // passe: [ grátis, Premium, Rainha ] para cada nível
  passe: [
    ['moedas 20', 'moedas 160', 'mel 20'],
    ['embaralhar 1', 'mel 10', 'gancho 1'],
    ['moedas 20', 'embaralhar 1', 'moedas 400'],
    ['moedas 20', 'vidas 1', 'vaga 1'],
    ['moedas 20', 'gancho 1', 'moedas 400'],
    ['moedas 20', 'moedas 160', 'ima 1'],
    ['vaga 1', 'moedas 160', 'moedas 400'],
    ['moedas 20', 'vaga 1', 'mel 30'],
    ['moedas 20', 'moedas 160', 'gancho 1'],
    ['moedas 50 + mel 10', 'moedas 400', 'mel 50 + moedas 600'],      // 10
    ['moedas 20', 'moedas 160', 'vaga 1'],
    ['embaralhar 1', 'mel 15', 'moedas 400'],
    ['moedas 20', 'moedas 160', 'moedas 400'],
    ['moedas 20', 'vidas 1', 'ima 1'],
    ['moedas 20', 'moedas 160', 'moedas 400'],
    ['moedas 20', 'moedas 160', 'gancho 1'],
    ['gancho 1', 'moedas 160', 'moedas 400'],
    ['moedas 20', 'embaralhar 1', 'vaga 1'],
    ['moedas 20', 'moedas 160', 'moedas 400'],
    ['moedas 50 + mel 10', 'moedas 400 + gancho 1', 'moedas 800 + ima 1'],      // 20
    ['moedas 20', 'moedas 200', 'mel 40'],
    ['embaralhar 1', 'mel 20', 'moedas 400'],
    ['moedas 20', 'vaga 1', 'gancho 1'],
    ['moedas 20', 'moedas 200', 'moedas 400'],
    ['moedas 20', 'moedas 200', 'vaga 1'],
    ['moedas 20', 'vidas 2', 'moedas 400'],
    ['vaga 1', 'moedas 200', 'moedas 400'],
    ['moedas 20', 'ima 1', 'ima 1'],
    ['moedas 20', 'moedas 200', 'moedas 600'],
    ['moedas 50', 'moedas 400', 'mel 60 + moedas 800'],      // 30
    ['moedas 30', 'moedas 240', 'gancho 1'],
    ['embaralhar 1', 'mel 25', 'moedas 600'],
    ['moedas 30', 'embaralhar 1', 'vaga 1'],
    ['moedas 30', 'moedas 240', 'moedas 600'],
    ['moedas 30', 'gancho 1', 'moedas 600'],
    ['moedas 30', 'moedas 240', 'ima 1'],
    ['vaga 1', 'moedas 240', 'moedas 600'],
    ['moedas 30', 'vaga 1', 'gancho 1'],
    ['moedas 30', 'moedas 240', 'vaga 1'],
    ['moedas 50', 'moedas 600', 'mel 60 + moedas 1000'],      // 40
    ['moedas 30', 'vidas 3', 'moedas 600'],
    ['embaralhar 1', 'moedas 240', 'moedas 600'],
    ['moedas 30', 'embaralhar 1', 'vaga 1'],
    ['moedas 30', 'moedas 240', 'moedas 600'],
    ['moedas 30', 'mel 30', 'moedas 600'],
    ['moedas 30', 'vaga 1', 'gancho 1'],
    ['embaralhar 1', 'moedas 240', 'mel 60'],
    ['moedas 30', 'moedas 240', 'vaga 1'],
    ['moedas 30', 'moedas 240', 'moedas 600'],
    ['moedas 150 + mel 20', 'moedas 1200 + mel 50 + gancho 1 + ima 1', 'moedas 2000 + mel 80 + gancho 1 + ima 1'],      // 50
  ],
};

const Loja = (() => {
  let G = null, busy = false, sel = 0, aba = 'd';
  const $ = s => document.querySelector(s);
  const TESTE = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);     // compra de mentira só no computador do dono
  const WORD = { gancho: 'grab', ima: 'vacuum', vaga: 'slot', embaralhar: 'shuffle' };
  const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const TR = ['f', 'p', 'q'];
  const reais = v => 'R$ ' + v.toFixed(2).replace('.', ',');
  const mil = n => n.toLocaleString('pt-BR');
  const im = (n, c = '') => `<img class="${c}" src="arte/${n}.webp" alt="" draggable="false">`;
  const coin = im('moeda', 'co'), MEL = im('mel', 'co');
  const LEAF = '<svg class="lf" viewBox="0 0 32 32"><path d="M5 27C3 12 14 4 28 4c0 15-8 25-20 21" fill="#6fce4c" stroke="#226b28" stroke-width="2"/><path d="M5 28C10 19 16 13 23 9" fill="none" stroke="#226b28" stroke-width="2"/></svg>';
  const LOCK = '<svg class="lk" viewBox="0 0 24 24"><path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="#fff" stroke-width="3"/><rect x="4" y="10" width="16" height="12" rx="3.500" fill="#fff"/></svg>';
  const INF = c => `<span class="inf ${c || ''}">${im('vida')}<i>∞</i></span>`;

  // ---------- prêmios ----------
  function parse(t) {
    const r = { coins: 0, b: [], inf: 0, mel: 0 };
    for (const p of t.split('+')) {
      const [w, q] = p.trim().split(/\s+/), n = +q || 1;
      if (w === 'moedas') r.coins += n; else if (w === 'mel') r.mel += n; else if (w === 'vidas') r.inf += n;
      else if (WORD[w]) for (let i = 0; i < n; i++) r.b.push(WORD[w]);
      else throw new Error('Prêmio desconhecido na LOJA: ' + p);
    }
    return r;
  }
  const sum = l => l.reduce((a, r) => ({ coins: a.coins + r.coins, b: a.b.concat(r.b), inf: a.inf + r.inf, mel: a.mel + (r.mel || 0), v: a.v.concat(r.v || []) }), { coins: 0, b: [], inf: 0, mel: 0, v: [] });
  // quem já é Rainha tem vida infinita: as horas viram moedas
  const real = r => (isQueen() && r.inf ? { ...r, coins: r.coins + r.inf * LOJA.vidaViraMoedas, inf: 0 } : r);
  const count = b => b.reduce((o, k) => (o[k] = (o[k] || 0) + 1, o), {});
  const it = (ic, q) => `<span class="it">${ic}<b>${q}</b></span>`;
  function chips(r) {
    const c = count(r.b);
    return (r.v || []).map(Visual.mini).join('') + (r.mel ? it(MEL, mil(r.mel)) : '') + (r.coins ? it(coin, mil(r.coins)) : '') + (r.inf ? it(INF(), r.inf + 'h') : '') + Object.keys(c).map(k => it(G.svg(k), '×' + c[k])).join('');
  }
  function put(r) {     // só guarda no progresso
    const s = G.save();
    r.b.forEach(k => s.boosters[k]++);
    if (r.mel) s.mel = (s.mel || 0) + r.mel;
    if (r.v && r.v.length) Visual.dar(r.v);
    if (r.inf) s.infUntil = Math.max(G.now(), s.infUntil || 0) + r.inf * 3600e3;
  }
  function give(r, el, done) {
    r = real(r); put(r); G.save().coins += r.coins || 0; G.persist();
    if (el && el.isConnected) G.sparks(el);
    Avisos.premio(r, el, done);
  }

  // ---------- estado ----------
  const novo = m => ({ m, pts: 0, prem: false, queen: false, got: { f: [], p: [], q: [] }, day: '' });
  function pass() {
    const s = G.save(), key = G.today().key;
    if (!s.pass) s.pass = novo(key);
    // só troca de mês com a data conferida na internet (relógio errado não apaga passe comprado)
    else if (s.pass.m !== key && G.online()) {
      const old = s.pass, left = pending(old).map(x => x.rw);
      for (let i = extras(old); i > 0; i--) left.push(parse(LOJA.passeExtra.premio));
      if (left.length) {
        const r = sum(left); put(r); s.coins += r.coins;
        s.passMsg = r;
      }
      s.pass = novo(key); G.persist();
    }
    return s.pass;
  }
  const isQueen = () => { const s = G.save(); return !!(s.pass && s.pass.queen); };
  const infLives = () => isQueen() || (G.save().infUntil || 0) > G.now();
  const noAds = () => !!G.save().noAds || isQueen();
  const MAX = LOJA.passe.length;
  const SOMA = [0]; for (let n = 1; n <= MAX; n++) SOMA.push(SOMA[n - 1] + LOJA.nivelFolhas(n));      // folhas somadas até cada nível
  const lvOf = p => { let l = 0; while (l < MAX && p.pts >= SOMA[l + 1]) l++; return l; };
  // baús extras já alcançados e ainda não abertos (p.ex = quantos já abriu)
  const sobra = p => Math.max(0, p.pts - SOMA[MAX]);
  const extras = p => Math.max(0, Math.floor(sobra(p) / LOJA.passeExtra.cada) - (p.ex || 0));
  const has = (p, t) => t === 0 || (t === 1 ? p.prem || p.queen : p.queen);
  const doMes = p => LOJA.passeMes[p.m] || null, exc = (p, n, t) => (doMes(p) || { itens: {} }).itens[n + ':' + t];
  const rwOf = (p, n, t) => ({ ...parse(LOJA.passe[n - 1][t]), v: exc(p, n, t) ? [exc(p, n, t)] : [] });
  const excDe = (p, ts) => Object.entries((doMes(p) || { itens: {} }).itens).filter(([k]) => ts.includes(+k.split(':')[1])).map(x => x[1]);
  const mesNome = p => MES[p.m.split('-')[1] - 1];
  function pending(p) {
    const out = [], lv = lvOf(p);
    for (let n = 1; n <= lv; n++) for (let t = 0; t < 3; t++) if (has(p, t) && !p.got[TR[t]].includes(n)) out.push({ n, t, rw: rwOf(p, n, t) });
    return out;
  }
  function leaves(q) {
    const p = pass(), a = lvOf(p), e = extras(p); p.pts += q; G.persist();
    if (extras(p) > e) G.note(LEAF, 'Passe do mês', 'Baú extra');
    if (lvOf(p) > a) G.note(LEAF, 'Passe do mês', 'Nível ' + lvOf(p));
  }
  const bausProntos = () => Math.floor((G.save().level - 1) / LOJA.baus.cada) - (G.save().fb || 0);
  const bauGrande = k => (k * LOJA.baus.cada) % LOJA.baus.grande === 0;
  const bauRw = k => parse(bauGrande(k) ? LOJA.baus.premioGrande : `moedas ${LOJA.baus.moedas} + ${LOJA.baus.prenda[(k - 1) % LOJA.baus.prenda.length]} 1`);
  function gift() {
    const s = G.save(), t = G.today(), d = t.key + '-' + t.day;
    if (!s.gift || s.gift.d !== d) s.gift = { d, n: 0 };
    return s.gift;
  }
  const hoje = () => { const t = G.today(); return t.key + '-' + t.day; };
  const dailyReady = () => isQueen() && pass().day !== hoje();
  const dias = () => { const t = G.today(); return t.days - t.day + 1; };
  const faltaTx = () => dias() === 1 ? 'Último dia!' : 'Faltam ' + dias() + ' dias';
  const fim = () => { const t = G.today(); return `${t.days} de ${MES[t.mo]}`; };

  // ---------- compras ----------
  const PROD = {
    pacote: { t: LOJA.packs.pacote.nome, rw: () => parse(LOJA.packs.pacote.tem), ok: () => !G.save().starter, go: () => { G.save().starter = true; } },
    semads: { t: 'Sem anúncios', tx: 'Tira para sempre os anúncios que aparecem sozinhos. Os vídeos que dão prêmio continuam, só se você quiser.', ok: () => !G.save().noAds, go: () => { G.save().noAds = true; } },
    premium: { t: 'Passe Premium', passe: true, ok: () => !pass().prem && !isQueen(), go: () => { pass().prem = true; } },
    rainha: { t: 'Passe Rainha', passe: true, ok: () => !isQueen(), go: () => { const p = pass(); p.queen = true; } },
  };
  PROD.subir = { ...PROD.rainha };
  for (const k in LOJA.packs) PROD[k] = PROD[k] || { t: LOJA.packs[k].nome, rw: () => parse(LOJA.packs[k].tem), ok: () => true, go: () => {} };
  // Formiga-pote: save.pc = { m: mel guardado, v: já avisou que encheu }
  const pc = () => { const s = G.save(); return s.pc = s.pc || { m: 0, v: 0 }; };
  const cheia = () => pc().m >= LOJA.cofre.cabe;
  function guarda() { const p = pc(), a = p.m; p.m = Math.min(LOJA.cofre.cabe, a + LOJA.cofre.fase); return p.m - a; }      // chamado a cada fase vencida; quem grava é o jogo
  PROD.cofre = { t: 'Formiga-pote', rw: () => parse('mel ' + LOJA.cofre.cabe), ok: cheia, go: () => { G.save().pc = { m: 0, v: 0 }; } };
  for (const k in LOJA.potes) PROD[k] = { t: mil(LOJA.potes[k]) + ' de mel', rw: () => parse('mel ' + LOJA.potes[k]), ok: () => true, go: () => {} };
  const queenId = () => pass().prem ? 'subir' : 'rainha';
  async function buy(id, el, back) {      // back: para onde voltar (a tela de derrota, por exemplo)
    const p = PROD[id]; if (busy || !p || !p.ok()) { if (back) back(); return; }
    if (!TESTE) {      // aqui entra a cobrança da Play Store
      G.toast((id === 'rainha' || id === 'subir') && !LOJA.ligaPronta ? 'O Passe Rainha chega junto com a Liga da Rainha 👑' : 'Disponível na versão da Play Store 🐜', 2200); if (back) back(); return;
    }
    if (p.passe && !(await G.needOnline())) return;
    const box = document.createElement('div'); box.className = 'lj-mini';
    if (p.rw) box.innerHTML = `<div class="its">${chips(real(p.rw()))}</div>`;
    const ex = p.passe ? excDe(pass(), id === 'premium' ? [1] : id === 'subir' ? [2] : [1, 2]) : [];
    if (ex.length) box.innerHTML = `<div class="vex"><b>Só em ${mesNome(pass())}</b><div class="its">${ex.map(Visual.mini).join('')}</div></div>`;
    G.showModal({ title: p.t, extra: box, cls: 'top',
      text: (p.tx ? p.tx + ' ' : '') + (p.passe ? `${faltaTx()}: vale até ${fim()}. Os prêmios dos níveis que você já passou entram na hora. Não renova sozinho. ` : '') + 'TESTE: nada será cobrado.',
      buttons: [
        { label: 'Comprar por ' + reais(LOJA.precos[id]), onClick: () => {
          G.hideModal(); if (!p.ok()) return;
          p.go(); G.persist(); G.sfx('win');
          if (id === 'pacote') $('#pacote').hidden = true;
          const src = document.body.contains(el) ? el : document.body;
          if (p.rw) give(p.rw(), src, () => { refresh(); if (back) back(); });
          else { G.sparks(src); G.toast(p.t + ' ativado! 🎉', 2200); }
          if (id === 'rainha' || id === 'subir') Social.queen();
          if (p.passe) { $('#rainha').hidden = true; show('passe'); }
          refresh();
        } },
        { label: 'Agora não', cls: 'ghost', onClick: () => { G.hideModal(); if (back) back(); } } ] });
  }
  // ---------- mel ----------
  const temMel = () => G.save().mel || 0;
  function falta(n, back) {
    G.showModal({ title: 'Falta mel', text: `Você tem ${mil(temMel())} de mel e precisa de ${mil(n)}.`, buttons: [
      { html: `${MEL}${mil(LOJA.potes.p0)} de mel · ${reais(LOJA.precos.p0)}`, onClick: () => { G.hideModal(); buy('p0', document.body, back); } },
      { label: 'Agora não', cls: 'ghost', onClick: () => { G.hideModal(); if (back) back(); } } ] });
  }
  function pagar(n, ok, back) {      // gasta mel e faz ok(); sem mel suficiente, oferece o pote
    const s = G.save(); if (temMel() < n) { falta(n, back); return; }
    s.mel -= n; G.persist(); ok();
  }
  function confirma(title, text, n, ok) {
    if (temMel() < n) { falta(n); return; }
    G.showModal({ title, text, buttons: [{ html: `Usar ${MEL}${mil(n)}`, onClick: () => { G.hideModal(); pagar(n, ok); } }, { label: 'Agora não', cls: 'ghost', onClick: G.hideModal }] });
  }
  // vidas com mel: 0 = encher, 1 = infinitas por 1 hora. fim: chamado quando deu certo
  function buyLives(i, direto, fim, back) {
    if (isQueen()) { G.toast('Você já tem vidas infinitas 👑', 1600); return; }
    if (!i && (infLives() || G.livesFull())) { G.toast(infLives() ? 'Suas vidas estão infinitas' : 'Suas vidas já estão cheias ❤️', 1600); return; }
    const n = i ? LOJA.vidaHora : LOJA.encherVidas;
    const ok = () => { if (i) put({ b: [], inf: 1 }); else G.fillLives(); G.persist(); G.sfx('win'); if (i) Avisos.premio({ inf: 1 }); else G.toast('Vidas cheias!', 1800); refresh(); if (fim) fim(); };
    if (direto) pagar(n, ok, back); else confirma(i ? 'Vidas infinitas' : 'Encher vidas', i ? 'Jogue 1 hora sem perder vidas.' : 'Suas 5 vidas voltam na hora.', n, ok);
  }
  function trocar(n, el) { const q = n * LOJA.melOuro; confirma('Trocar mel por ouro', `${mil(n)} de mel viram ${mil(q)} de ouro. Ouro não vira mel.`, n, () => { G.sfx('win'); give(parse('moedas ' + q), el, refresh); refresh(); }); }
  function comprarPoder(k, el) {
    const s = G.save(), c = LOJA.poder[k], ok = () => { if (s.coins < c) return; s.coins -= c; s.boosters[k]++; G.persist(); G.sfx('star'); Avisos.premio({ b: [k] }, el); refresh(); };
    if (s.coins < c) { G.toast(`Faltam ${mil(c - s.coins)} de ouro`, 1600); return; }
    G.showModal({ title: G.names[k], text: `Você tem ${s.boosters[k]}. Comprar mais 1?`, buttons: [{ html: `Usar ${coin}${mil(c)}`, onClick: () => { G.hideModal(); ok(); } }, { label: 'Agora não', cls: 'ghost', onClick: G.hideModal }] });
  }
  const giftRw = () => gift().n < LOJA.presente.porDia ? LOJA.presente.moedas : LOJA.presente.depois;
  const giftLeft = () => Math.max(0, LOJA.presente.total - gift().n);
  async function giftVideo(el, done) {
    if (busy || !giftLeft()) return;
    busy = true;
    try {
      if (await G.needOnline() && giftLeft() && await G.ad('presente_loja')) { const q = giftRw(); gift().n++; give(parse('moedas ' + q), el, () => { refresh(); if (done) done(); }); }
    } finally { busy = false; refresh(); }
  }

  // ---------- telas ----------
  const wal = () => `<span class="wal" data-c>${coin}<b>${mil(G.shown())}</b></span>`;
  const wal2 = () => `<span class="ws">${wal()}<button class="wal me" data-a="aba:m" data-m>${MEL}<b>${mil(temMel())}</b><i>+</i></button></span>`;
  const pack = k => { const p = LOJA.packs[k]; return `<div class="pk ${p.cor}">${p.selo ? `<u>${p.selo}</u>` : ''}<div class="pb">${im(p.img)}</div><div class="pi3"><h3>${p.nome}</h3><div class="its">${chips(real(parse(p.tem)))}</div><button class="bt g" data-a="buy:${k}"${PROD[k].ok() ? '' : ' disabled'}>${PROD[k].ok() ? reais(LOJA.precos[k]) : 'Comprado ✓'}</button></div></div>`; };
  const pote = (k, i) => `<button class="cd po2" data-a="buy:${k}">${LOJA.selo[k] ? `<u>${LOJA.selo[k]}</u>` : ''}${im(i, 'pt')}<b>${MEL}${mil(LOJA.potes[k])}</b><span class="bt g">${reais(LOJA.precos[k])}</span></button>`;
  const back = '<button class="bk" data-a="close" aria-label="Voltar">‹</button>';
  const cofCard = () => `<button class="cd cfc" data-a="cofre">${im(cofImg())}<span class="fx"><b>Formiga-pote</b><small>${cheia() ? 'Ela encheu!' : 'Guarda mel quando você vence'}</small><span class="cfm"><i style="width:${Math.round(pc().m / LOJA.cofre.cabe * 100)}%"></i><q>${pc().m} / ${LOJA.cofre.cabe}</q></span></span></button>`;
  const cofImg = () => 'cofrinho' + (cheia() ? 2 : pc().m >= LOJA.cofre.cabe / 3 ? 1 : 0);
  const R = {
    cofre() {
      const c = LOJA.cofre, m = pc().m, ch = cheia(), n = Math.ceil((c.cabe - m) / c.fase), loja = LOJA.potes[c.igual], mais = Math.round((c.cabe / loja - 1) * 100);
      return `<i class="cfr"></i><div class="in"><div class="bar"><button class="bk" data-a="close" aria-label="Voltar">‹</button><strong></strong><span class="wal me" data-m>${MEL}<b>${mil(temMel())}</b></span></div>
        <strong class="cft">Formiga-pote</strong><p class="cfs">Ela guarda mel a cada fase que você vence</p>${im(cofImg(), 'cfi' + (ch ? ' cheia' : ''))}
        <div class="cfb">${im('mel')}<div><i style="width:${Math.round(m / c.cabe * 100)}%"></i><span>${mil(m)} / ${mil(c.cabe)}</span></div></div>
        <p class="cfn">${ch ? 'Ela encheu! Já dá para abrir.' : n === 1 ? 'Falta só 1 fase para encher!' : `Faltam ${n} fases para encher!`}</p>
        <div class="cfx"><div>${im('pote0')}<s>${mil(loja)}</s><small>na loja</small></div><i>›</i><div class="on">${im('mel3')}<em>${mil(c.cabe)}</em><small>na Formiga-pote</small></div><u>+${mais}%</u></div>
        <button class="cfg${ch ? ' on' : ''}" data-a="cofrePega">Pegar tudo · ${reais(LOJA.precos.cofre)}</button><p class="cfo">${ch ? 'Depois ela recomeça a guardar do zero.' : 'O botão fica verde quando ela encher. O mel nunca some.'}</p></div>`;
    },
    shop() {
      const s = G.save(), P = LOJA.precos, st = parse(LOJA.packs.pacote.tem), left = giftLeft();
      const top = `<div class="bar"><b>${{ d: 'Loja', p: 'Packs', m: 'Mel' }[aba]}</b>${wal2()}</div><div class="tabs">${[['d', 'Destaques'], ['p', 'Packs'], ['m', 'Mel']].map(([k, t]) => `<button class="${k === aba ? 'on' : ''}" data-a="aba:${k}">${t}</button>`).join('')}</div>`;
      if (aba === 'p') return `<div class="in">${top}<div class="pks">${Object.keys(LOJA.packs).map(pack).join('')}</div><div class="obs">O que aparece é exatamente o que vem dentro.</div></div>`;
      if (aba === 'm') return `<div class="in">${top}${cofCard()}<div class="gm">${pote('p0', 'mel3')}${pote('p1', 'pote0')}${pote('p2', 'pote1')}${pote('p3', 'pote2')}</div>
        <button class="cd big1" data-a="buy:p4"><u>${LOJA.selo.p4}</u><i class="ray r4"></i>${im('pote3')}<span class="fx"><b>${MEL}${mil(LOJA.potes.p4)}</b><small>O maior pote</small><span class="bt g">${reais(P.p4)}</span></span></button>
        <div class="tt">Usar o mel</div><div class="two"><button class="cd ro uv" data-a="vidas:0">${im('vida', 'vd2')}<span class="fx"><b>Encher vidas</b><span class="bt y s">${MEL}${LOJA.encherVidas}</span></span></button><button class="cd ro uv" data-a="vidas:1">${INF('vd3')}<span class="fx"><b>1 hora</b><span class="bt y s">${MEL}${LOJA.vidaHora}</span></span></button></div>
        <div class="tt">Trocar mel por ouro</div><div class="g3 tr2">${LOJA.trocas.map(n => `<button class="cd" data-a="trocar:${n}"><b>${MEL}${mil(n)}</b><i class="sd">▼</i><b>${coin}${mil(n * LOJA.melOuro)}</b></button>`).join('')}</div><div class="obs">O mel vira ouro, mas ouro não vira mel.</div></div>`;
      return `<div class="in">${top}
      ${s.starter ? '' : `<button class="hero" data-a="pacote"><i class="ray"></i>${im('bau2a', 'hi')}<span class="ht"><em>SÓ UMA VEZ</em><b>Starter Pack</b><small>${mil(st.mel)} mel + ${mil(st.coins)} ouro + ${st.b.length} poderes</small><span class="bt g">${reais(P.pacote)}</span></span></button>`}
      <div class="two"><button class="cd vi" data-a="passe">${im('coroa', 'md')}<b>Passes do mês</b><small class="wh">a partir de ${reais(P.premium)}</small><span class="bt p">Ver passes</span></button>
      <button class="cd bl" data-a="buy:semads"${s.noAds ? ' disabled' : ''}>${im('semads', 'md')}<b>Sem anúncios</b><small class="wh">para sempre</small><span class="bt g">${s.noAds ? 'Ativo ✓' : reais(P.semads)}</span></button></div>
      <div class="tt">Recomendados</div><div class="two"><button class="cd" data-a="aba:p">${im('bau2', 'md')}<b>Pro Pack</b><span class="bt g">${reais(P.pro)}</span></button><button class="cd" data-a="buy:p2">${im('pote1', 'md')}<b>${mil(LOJA.potes.p2)} de mel</b><span class="bt g">${reais(P.p2)}</span></button></div>
      <div class="tt">Poderes</div><div class="g4">${Object.keys(LOJA.poder).map(k => `<button class="cd go pw" data-a="poder:${k}">${G.svg(k)}<b>${G.names[k].replace(' extra', '')}</b><span class="bt y s">${coin}${mil(LOJA.poder[k])}</span></button>`).join('')}</div>
      <div class="tt">Grátis</div><button class="cd ro gf" data-a="gift"${left > 0 ? '' : ' disabled'}>${im('moedas1', 'md')}<span class="fx"><b>${left > 0 ? giftRw() + ' de ouro' : 'Volte amanhã'}</b><small>${left > 0 ? (left === 1 ? 'resta 1 vídeo' : `restam ${left} vídeos`) + ' hoje' : 'Você já viu todos'}</small></span><span class="bt y">${left > 0 ? 'Ver vídeo' : '✓'}</span></button></div>`;
    },
    pacote() {
      return `<i class="ray r2"></i><div class="in"><div class="ttl">Starter Pack</div><div class="sub">Oferta única para começar bem</div>${im('bau2a', 'xl')}<div class="pan"><div class="its">${chips(real(parse(LOJA.packs.pacote.tem)))}</div><button class="bt g l" data-a="buy:pacote">Comprar por ${reais(LOJA.precos.pacote)}</button><button class="no" data-a="close">Agora não</button></div></div>`;
    },
    passe() {
      const p = pass(), lv = lvOf(p), per = LOJA.nivelFolhas(Math.min(MAX, lv + 1)), inn = p.pts - SOMA[lv], n = pending(p).length;
      const fimP = lv >= MAX, EX = LOJA.passeExtra.cada, nx = extras(p), inx = sobra(p) - (p.ex || 0) * EX;
      const cell = (l, t) => {
        const got = p.got[TR[t]].includes(l), own = has(p, t), can = own && l <= lv && !got;
        const ex = exc(p, l, t), R0 = real(parse(LOJA.passe[l - 1][t]));
        if (ex) return `<button class="ce ex${['', ' pm', ' ra'][t]}${got ? ' got' : ''}${can ? ' can' : ''}" data-a="cel:${l}:${t}"><u>Só em ${MES[p.m.split('-')[1] - 1]}</u>${Visual.mini(ex)}${l === MAX ? '<small>+ baú</small>' : `<small>+ ${chips(R0)}</small>`}${got ? '<em>✓</em>' : own ? '' : LOCK}</button>`;
        const big = l === MAX && !got ? im(['bau0', 'bau2', 'bau3'][t], 'ch') : '';
        return `<button class="ce${['', ' pm', ' ra'][t]}${got ? ' got' : ''}${can ? ' can' : ''}" data-a="cel:${l}:${t}">${big || (r => (r.coins ? 1 : 0) + (r.mel ? 1 : 0) + (r.b.length ? 1 : 0) > 1 ? '<span class="dup">' + chips(r) + '</span>' : chips(r))(real(parse(LOJA.passe[l - 1][t])))}${got ? '<em>✓</em>' : own ? '' : LOCK}</button>`;
      };
      const me = doMes(p), vit = (t, ks, tt, a) => `<button class="${['g0', 'p0x', 'q0'][t]}"${has(p, t) || !t ? ' disabled' : ` data-a="${a}"`}>${ks}<b>${tt}</b><small>${['Grátis', 'Passe Premium', 'Passe Rainha'][t]}</small></button>`;
      let vitrine = '';
      if (me) {
        const d = t => excDe(p, [t]), par = l => Visual.par(l), q1 = d(1), q2 = d(2), q0 = d(0);
        vitrine = `<div class="vit"><b>Só neste mês. Depois não volta!</b><div>${vit(0, q0.map(Visual.mini).join(''), 'Título', '')}${vit(1, par(q1), Visual.curto(q1[0]), 'buy:premium')}${vit(2, par(q2), Visual.curto(q2[0]), 'rainha')}</div></div>`;
      }
      let foot;
      if (p.queen) foot = `<button class="bt ${dailyReady() ? 'g' : 'x'}" data-a="dia">${dailyReady() ? 'Pegar prêmio de hoje' : 'Prêmio de hoje ✓'}</button><button class="bt p" data-a="rainha">Rainha 👑</button>`;
      else foot = (p.prem ? '' : `<button class="bt y st" data-a="buy:premium">Premium<small>${reais(LOJA.precos.premium)}</small></button>`) + `<button class="bt p st" data-a="rainha">${p.prem ? 'Subir para Rainha' : 'Rainha'}<small>${reais(LOJA.precos[queenId()])}</small></button>`;
      return `<div class="in fixo"><div class="bar">${back}<b>Passe de ${mesNome(p)}</b>${wal()}</div>
      <div class="prog">${LEAF}<div class="br"><i style="width:${fimP ? 100 : inn / per * 100}%"></i><span>${fimP ? 'Completo!' : inn + ' / ' + per}</span></div><b>${lv}</b>${fimP ? '' : `<button class="bt me9" data-a="pular">+1 nível<small>${MEL}${LOJA.pularNivel}</small></button>`}</div>
      <button class="dd cf" data-a="folhas"><span class="fal${dias() <= 3 ? ' ja' : ''}">${im('relogio')}${faltaTx()}</span><u>Como ganho folhas?</u></button>
      <div class="ln hd"><i></i><div>Grátis</div><div class="hp">Premium</div><div class="hr">${im('coroa')}Rainha</div></div>
      <div class="lista">${vitrine}${LOJA.passe.map((_, i) => `<div class="ln s${i + 1 <= lv ? 1 : 0}" data-l="${i + 1}"><i>${i + 1}</i>${[0, 1, 2].map(t => cell(i + 1, t)).join('')}</div>`).join('')}<div class="cd ro ext">${im(nx ? 'bau1a' : 'bau1', 'md')}<span class="fx"><b>Baú extra${nx > 1 ? 's: ' + nx : ''}</b>${fimP ? `<span class="br"><i style="width:${Math.min(100, inx / EX * 100)}%"></i><span>${Math.min(inx, EX)} / ${EX}</span></span>` : `<small>Depois do nível ${MAX}: ${parse(LOJA.passeExtra.premio).coins} de ouro a cada ${EX} folhas</small>`}</span>${nx ? '<button class="bt g s" data-a="extra">Abrir</button>' : ''}</div></div>
      <div class="pe">${n > 1 ? `<button class="bt g all" data-a="tudo">Pegar tudo (${n})</button>` : ''}<div class="two">${foot}</div></div></div>`;
    },
    rainha() {
      const q = isQueen(), soon = LOJA.ligaPronta ? '' : '<u>em breve</u>';
      const d = parse(LOJA.rainhaDia), on = G.save().queenSlot !== false;
      const van = [[im('bau3'), 'Os 3 prêmios de cada nível: Grátis, Premium e Rainha'], [im('vida'), 'Vidas infinitas até o fim do mês'], [G.svg('slot'), '+1 vaga em toda fase'],
        [G.svg('grab'), Object.entries(count(d.b)).map(([k, n]) => n + ' ' + G.names[k]).join(' e ') + ' por dia'], [im('semads'), 'Sem anúncios forçados'], [im('coroa'), '<b>Pontos em dobro</b> no ranking' + soon]];
      const ex = excDe(pass(), [2]);
      return `<i class="ray r3"></i><div class="in"><div class="bar">${back}<span></span></div>${im('coroa', 'cr')}<div class="ttl q">Passe Rainha</div><div class="sub">${q ? 'Ativo até ' + fim() : 'Para quem quer mandar no formigueiro'}</div>
      <div class="pan dk">${ex.length ? `<div class="va hl"><span class="vra">${Visual.par(ex)}</span><div><b>${Visual.curto(ex[0])}</b><small>Avatar, moldura e título que só saem em ${mesNome(pass())}</small></div></div>` : ''}${van.map(([i, t]) => `<div class="va"><span>${i}</span><div>${t}</div></div>`).join('')}<div class="va hl"><span>${im('bau3a')}</span><div><b>Entrada na Liga da Rainha</b>${soon}<small>Ranking só de quem tem o passe</small></div></div>
      ${q ? `<button class="bt ${on ? 'g' : 'x'} l" data-a="slot">Vaga da Rainha: ${on ? 'ligada' : 'desligada'}</button><div class="obs">Desligue para tentar o recorde de tempo: recorde só vale sem ajuda.</div>`
        : `<button class="bt p l" data-a="buy:${queenId()}">${pass().prem ? 'Subir' : 'Ser Rainha'} · ${reais(LOJA.precos[queenId()])}</button><div class="obs"><b>${faltaTx()}</b>: vale até ${fim()}. Não renova sozinho.</div>`}</div></div>`;
    },
    baus() {
      const s = G.save(), fb = s.fb || 0, first = Math.max(1, fb - 1), done = s.level - 1, C = LOJA.baus.cada;
      if (!sel || sel < first || sel > first + 4) sel = fb + 1;
      const st = k => k <= fb ? 2 : k * C <= done ? 1 : 0, S = st(sel), miss = sel * C - done;
      const path = 'M75 360C75 320 195 325 195 285S75 245 75 200 195 160 195 120 75 85 75 40';
      return `<div class="in fixo"><div class="bar">${back}<b>Baú das fases</b>${wal()}</div><div class="pa"><svg class="tr" viewBox="0 0 270 400" preserveAspectRatio="none"><path d="${path}" fill="none" stroke="#7a4a22" stroke-width="22" stroke-linecap="round"/><path d="${path}" fill="none" stroke="#eac68c" stroke-width="13" stroke-linecap="round" stroke-dasharray="1 20"/></svg>
      ${[4, 3, 2, 1, 0].map((d, i) => { const k = first + d; return `<button class="nd n${i % 2} s${st(k)}${k === sel ? ' sel' : ''}" style="top:${i * 20}%" data-a="bau:${k}">${st(k) === 1 ? '<i class="ray r4"></i>' : ''}${im((bauGrande(k) ? 'bau1' : 'bau0') + (st(k) === 2 ? 'a' : ''))}<b>${st(k) === 2 ? '✓ ' : ''}Fase ${k * C}</b></button>`; }).join('')}</div>
      <div class="pan sm"><div class="its">${chips(real(bauRw(sel)))}</div>${S === 1 ? `<button class="bt g l" data-a="abrir">${sel === fb + 1 ? 'Abrir baú da fase ' + sel * C : 'Abra primeiro o baú da fase ' + (fb + 1) * C}</button>`
        : `<div class="br"><i style="width:${S === 2 ? 100 : Math.max(0, 100 - miss / C * 100)}%"></i><span>${S === 2 ? 'Já aberto ✓' : miss === 1 ? 'falta 1 fase para abrir' : `faltam ${miss} fases para abrir`}</span></div>`}</div></div>`;
    },
  };
  const OV = ['cofre', 'pacote', 'rainha', 'passe', 'baus', 'shop'];      // de cima para baixo
  function paint(id) { const el = $('#' + id), l = el.querySelector('.lista'), y = l ? l.scrollTop : el.scrollTop; el.innerHTML = R[id](); if (id === 'passe') { const m = doMes(pass()); el.classList.toggle('mes', !!m); el.style.background = m ? `radial-gradient(120% 60% at 50% 0, ${m.cor[0]}, ${m.cor[1]} 60%, ${m.cor[2]})` : ''; el.style.setProperty('--bd', m ? m.borda : ''); } const n = el.querySelector('.lista'); if (n) n.scrollTop = y; else el.scrollTop = y; }
  function refresh() { OV.forEach(id => { if (!$('#' + id).hidden) paint(id); }); G.refresh(); }
  function show(id, tab) {
    if (id === 'shop') aba = tab || 'd';
    const el = $('#' + id), was = el.hidden; el.hidden = false; if (id === 'baus') sel = 0; paint(id);
    if (id === 'passe' && was && doMes(pass()) && lvOf(pass()) < 3) el.querySelector('.lista').scrollTop = 0;
    else if (id === 'passe' && was) { const l = el.querySelector('.lista'), r = l.querySelector(`[data-l="${Math.max(1, Math.min(MAX, lvOf(pass())))}"]`); l.scrollTop = r.offsetTop - l.offsetTop - l.clientHeight / 2 + r.clientHeight / 2; }
    G.sync();
  }
  const isOpen = () => OV.some(id => !$('#' + id).hidden);

  // ---------- toques ----------
  async function claim(list, el) {
    if (busy || !list.length) return;
    busy = true;
    if (!(await G.needOnline())) { busy = false; return; }
    const p = pass(); list = list.filter(x => has(p, x.t) && x.n <= lvOf(p) && !p.got[TR[x.t]].includes(x.n));
    if (!list.length) { busy = false; refresh(); return; }
    list.forEach(x => p.got[TR[x.t]].push(x.n));
    G.sfx(list.length > 1 ? 'win' : 'star');
    const tot = sum(list.map(x => x.rw)); give(tot, el, () => { busy = false; refresh(); if (tot.v.length) Visual.oferta(tot.v); }); paint('passe');
  }
  const ACT = {
    close(_, el) { el.closest('.lj').hidden = true; G.refresh(); },
    buy: (id, el) => buy(id, el), cofre: () => show('cofre'), cofrePega: (_, el) => cheia() ? buy('cofre', el) : G.toast('Ela abre quando encher 🍯', 1600), pacote: () => show('pacote'), passe: () => show('passe'), rainha: () => show('rainha'),
    vidas: i => buyLives(+i), poder: (k, el) => comprarPoder(k, el), trocar: (n, el) => trocar(+n, el),
    aba(k) { if ($('#shop').hidden) return; aba = k; paint('shop'); $('#shop').scrollTop = 0; }, gift: (_, el) => giftVideo(el),
    cel(l, el, t) {
      l = +l; t = +t; const p = pass();
      if (l === MAX && !p.got[TR[t]].includes(l) && (!has(p, t) || l > lvOf(p))) {      // baú final: sempre dá para ver o que tem dentro
        const box = document.createElement('div'); box.className = 'lj-mini'; box.innerHTML = `<div class="its">${chips(real(rwOf(p, l, t)))}</div>`;
        G.showModal({ title: 'Prêmio final: ' + ['Grátis', 'Premium', 'Rainha'][t], extra: box, cls: 'top', text: `No nível ${MAX} do passe.`, buttons: [{ label: 'Entendi', onClick: G.hideModal }] }); return;
      }
      if (!has(p, t)) { if (t === 2) show('rainha'); else buy('premium', el); return; }
      if (p.got[TR[t]].includes(l)) return;
      if (l > lvOf(p)) { G.toast('Chegue ao nível ' + l + ' para pegar', 1400); return; }
      claim([{ n: l, t, rw: rwOf(p, l, t) }], el);
    },
    folhas() {
      const F = LOJA.folhas, box = document.createElement('div'); box.className = 'lj-fo';
      box.innerHTML = [['trofeu', 'Vencer uma fase', F.vitoria], ['trofeu', 'Vencer uma muito difícil', F.muitoDificil], ['bau2', 'Pegar prêmio de missão', F.missao], ['bau0', 'Pegar o check-in do dia', F.checkin], ['bau1', 'Vencer o Desafio do dia, no dia', F.desafio], ['bau2', 'Abrir o Baú do dia', F.bauDia]].map(([i, t, n]) => `<div>${im(i)}<span>${t}</span><b>${LEAF}${n}</b></div>`).join('');
      G.showModal({ title: 'Como ganhar folhas', extra: box, cls: 'top', text: lvOf(pass()) < MAX ? `O nível ${lvOf(pass()) + 1} pede ${LOJA.nivelFolhas(lvOf(pass()) + 1)} folhas. Cada nível pede um pouco mais.` : `A cada ${LOJA.passeExtra.cada} folhas, um baú extra.`, buttons: [{ label: 'Entendi', onClick: G.hideModal }] });
    },
    async pular() {
      if (busy) return; busy = true;
      const on = await G.needOnline(); busy = false;
      const p = pass(), lv = lvOf(p); if (!on || lv >= MAX) { refresh(); return; }
      confirma('Subir 1 nível', `Você vai para o nível ${lv + 1} do passe. ${dias() === 1 ? 'Hoje é o último dia do passe.' : faltaTx() + ' para o passe acabar.'}`, LOJA.pularNivel, () => { if (lvOf(pass()) < MAX) leaves(LOJA.nivelFolhas(lvOf(pass()) + 1)); G.sfx('win'); refresh(); });
    },
    async extra(_, el) {
      if (busy || !extras(pass())) return; busy = true;
      if (!(await G.needOnline()) || !extras(pass())) { busy = false; refresh(); return; }
      const p = pass(); p.ex = (p.ex || 0) + 1; G.persist(); G.sfx('win');
      give(parse(LOJA.passeExtra.premio), el, () => { busy = false; refresh(); });
    },
    tudo: (_, el) => claim(pending(pass()), el),
    async dia(_, el) {
      if (busy || !dailyReady()) return;
      busy = true;
      if (!(await G.needOnline()) || !dailyReady()) { busy = false; return; }
      pass().day = hoje(); G.sfx('star');
      give(parse(LOJA.rainhaDia), el, () => { busy = false; refresh(); }); paint('passe');
    },
    slot() { const s = G.save(); s.queenSlot = s.queenSlot === false; G.persist(); paint('rainha'); },
    bau(k) { sel = +k; paint('baus'); },
    abrir(_, el) {
      const s = G.save(), k = (s.fb || 0) + 1;
      if (busy || bausProntos() < 1) return;
      if (sel !== k) { sel = k; paint('baus'); return; }
      busy = true; s.fb = k; G.persist();
      const n = el.closest('.lj').querySelector('.nd.sel'); n.classList.add('shake'); G.sfx('tap');
      setTimeout(() => {
        n.querySelector('img').src = `arte/${bauGrande(k) ? 'bau1' : 'bau0'}a.webp`; n.classList.replace('shake', 'pop'); G.sfx('win');
        give(bauRw(k), n, () => setTimeout(() => { busy = false; sel = 0; refresh(); }, 500));
      }, 700);
    },
  };
  function init(api) {
    G = api;
    OV.forEach(id => $('#' + id).addEventListener('click', e => {
      const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
      const [a, x, y] = b.dataset.a.split(':'); if (a !== 'abrir' && a !== 'cel') G.sfx('tap'); ACT[a](x, b, y);
    }));
    LOJA.passe.forEach(l => l.forEach(parse)); for (const k in LOJA.packs) parse(LOJA.packs[k].tem); parse(LOJA.rainhaDia); parse(LOJA.passeExtra.premio);     // erro de digitação aparece logo
  }
  // chamado quando a tela inicial aparece
  function hub(afterWin) {
    const s = G.save(); pass();
    if (s.passMsg) {
      const box = document.createElement('div'); box.className = 'lj-mini'; box.innerHTML = `<div class="its">${chips(s.passMsg)}</div>`;
      delete s.passMsg; G.persist();
      G.showModal({ title: 'Passe novo!', extra: box, cls: 'top', text: 'O passe anterior acabou. Os prêmios que você não tinha pegado já entraram.', buttons: [{ label: 'Legal!', onClick: G.hideModal }] });
      return true;
    }
    if (cheia() && !pc().v) { pc().v = 1; G.persist(); show('cofre'); return true; }      // avisa só 1 vez cada vez que enche
    if (afterWin && TESTE && !s.starter && !s.starterShown && s.level > LOJA.pacoteFase) { s.starterShown = true; G.persist(); show('pacote'); return true; }
    return false;
  }
  return {
    guarda, cofre: () => ({ m: pc().m, cheia: cheia(), img: cofImg() }), init, show, hub, refresh, leaves, infLives, noAds, isQueen, isOpen, buyLives, pagar, confirma, temMel, put, giftVideo, giftRw, giftLeft, mel: MEL, coin, parse, chips, chipsDe: t => chips(real(parse(t))), sum, give,
    queenSlot: () => isQueen() && G.save().queenSlot !== false,
    infLeft: () => isQueen() ? Infinity : Math.max(0, (G.save().infUntil || 0) - G.now()),
    wallet() { const id = OV.find(i => !$('#' + i).hidden); return id ? $('#' + id + ' [data-c]') : null; },
    dots: () => ({ passe: pending(pass()).length > 0 || extras(pass()) > 0 || dailyReady(), baus: bausProntos() > 0, shop: giftLeft() > 0 && Hoje.faltaVideo() }),
    // pop-up de abertura: oferece o passe que a pessoa ainda não tem (null para quem já é Rainha)
    vitrine() {
      const p = pass(); if (isQueen()) return null; const t = p.prem ? 2 : 1;
      return { t: t === 1 ? 'Passe Premium' : 'Passe Rainha', falta: faltaTx(), tela: t === 1 ? 'passe' : 'rainha', d: `Suba os ${MAX} níveis do passe e ganhe tudo isto a mais:`, chips: chips(sum(LOJA.passe.map(l => parse(l[t])))) };
    },
    bausProntos, leaf: LEAF, passeDias: dias, img: im, folha: n => it(LEAF, n),
  };
})();
