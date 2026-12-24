'use strict';
// Seu Formigueiro: cada sala produz um recurso com as formigas que a pessoa mandar para lá. Quem está livre busca ouro.
// Cada produção tem o próprio relógio e para quando completa as horas de trabalho (melhoria Depósito grande), até recolher.
// Guarda em save.sl: k = relógios {t começo, m contado até, p já produzido}, a = formigas por sala, c = tamanho da sala, r = recursos, b = formigas nascidas, ov = ninhada.
const SALAS = {
  ouro: 1,                                   // ouro por hora = ouro × raiz(formigas livres)
  salas: {      // por = quanto cada formiga faz por hora; lug = lugares por tamanho; x, y = lugar na cena (390 pontos de largura)
    com: { nome: 'Despensa', fase: 10, rec: 'comida', de: 'de comida', img: 'comida', por: 0.3, lug: [10, 25, 50, 75, 100, 150, 200], x: 98, y: 313, bx: 38, by: 238, cor: ['#ff9d6b', '#d3452f', '#6b1612'] },
    cog: { nome: 'Horta', fase: 25, rec: 'cogumelo', de: 'de cogumelo', img: 'cogumelo', por: 0.25, lug: [10, 25, 50, 75, 100, 150, 200], x: 96, y: 453, bx: 38, by: 378, cor: ['#b9ee7a', '#3f9e3a', '#14481c'] },
    ene: { nome: 'Dormitório', o: 1, fase: 35, rec: 'energia', de: 'de energia', img: 'energia', por: 0.25, lug: [10, 25, 50, 75, 100, 150, 200], x: 294, y: 521, bx: 354, by: 446, cor: ['#8fb4ff', '#4a55d8', '#1f1c74'] },
    gel: { nome: 'Sala da rainha', fase: 70, rec: 'geleia real', de: 'de geleia real', img: 'geleia', por: 0.022, lug: [10, 15, 20, 30, 40, 50, 60], x: 186, y: 662, bx: 78, by: 566, cor: ['#d9a6ff', '#8338d8', '#35106e'] },
  },
  aumentar: [100, 250, 500, 900, 1500, 2500],      // ouro para passar ao próximo tamanho
  ber: { nome: 'Berçário', fase: 20, x: 294, y: 377, cor: ['#ffb3dc', '#d6479b', '#6a1450'], max: 500 },      // max = quantas podem nascer ao todo
  ninhadas: [{ n: 1, min: 15, com: 10 }, { n: 5, min: 120, com: 40 }, { n: 15, min: 480, com: 100 }],
  videoMin: 30, melMin: 5,                   // vídeo adianta 30 min; 1 mel adianta 5 min
};
const Salas = (() => {
  let G = null, busy = false, timer = 0, last = 0, aba = null, hold = 0;
  const $ = q => document.querySelector(q), H = 3600e3, KS = Object.keys(SALAS.salas), D = SALAS.salas;
  const mil = n => n.toLocaleString('pt-BR'), im = (n, c = '') => `<img class="${c}" src="arte/${n}.webp" alt="" draggable="false">`;
  const vit = () => Math.max(0, G.save().level - 1), aberta = k => vit() >= (k === 'ber' ? SALAS.ber : D[k]).fase;
  function sl() {
    const s = G.save(), now = G.now();
    if (!s.sl) s.sl = { k: { ouro: { t: (s.col && s.col.t) || now, m: (s.col && s.col.t) || now, p: 0 } }, a: {}, c: {}, r: {}, b: 0, ov: null };
    for (const k of ['ouro', ...KS]) { const q = s.sl.k[k] = s.sl.k[k] || { t: now, m: now, p: 0 }; if (q.t > now + 60000 || q.m > now + 60000 || (k === 'ouro' && !total())) q.t = q.m = now; }      // relógio mexido
    let sobra = total(); for (const k of KS) { const v = Math.max(0, Math.min(s.sl.a[k] || 0, sobra)); if (v !== (s.sl.a[k] || 0)) s.sl.a[k] = v; sobra -= v; }
    return s.sl;
  }
  const total = () => vit() + ((G.save().sl || {}).b || 0);
  const em = k => (((G.save().sl || {}).a || {})[k]) || 0;
  const livres = () => total() - KS.reduce((n, k) => n + em(k), 0);
  const lug = k => D[k].lug[sl().c[k] || 0];
  const rate = k => k === 'ouro' ? SALAS.ouro * Math.sqrt(Math.max(0, livres())) * (1 + Melhora.val('mina') / 100) : em(k) * D[k].por;      // por hora
  const horas = () => Melhora.val('dep') * H;
  const ate = q => Math.max(q.m, Math.min(G.now(), q.t + horas()));
  const tem = k => { const q = sl().k[k]; return q.p + rate(k) * (ate(q) - q.m) / H; };
  const cheia = k => (k === 'ouro' ? livres() : em(k)) > 0 && G.now() >= sl().k[k].t + horas();
  const inteiro = k => Math.floor(tem(k) + 1e-6);
  function conta(k) { const q = sl().k[k], p = tem(k), m = ate(q); q.p = p; q.m = m; }      // fecha a conta até agora (antes de mudar formigas ou melhorias)
  const contaTudo = () => ['ouro', ...KS].forEach(conta);
  function pega(k) { conta(k); const q = sl().k[k], n = Math.floor(q.p + 1e-6); q.p = Math.max(0, q.p - n); q.t = q.m = G.now(); return n; }
  const rec = k => sl().r[k] || 0;
  const ov = () => sl().ov, nasceu = () => !!ov() && G.now() >= ov().f;
  const abertas = () => KS.filter(aberta);
  const dot = () => !!G && vit() > 0 && (cheia('ouro') || nasceu() || abertas().some(cheia));
  // quanto falta (ms) para o primeiro trabalho terminar; 0 = já terminou ou ninguém trabalhando
  function quando() { if (!G || !vit() || dot()) return 0; const l = ['ouro', ...abertas()].filter(k => (k === 'ouro' ? livres() : em(k)) > 0).map(k => sl().k[k].t + horas()); if (ov()) l.push(ov().f); return l.length ? Math.max(0, Math.min(...l) - G.now()) : 0; }
  const fmt = ms => { const m = Math.max(1, Math.ceil(ms / 60000)); return m >= 60 ? Math.floor(m / 60) + 'h' + String(m % 60).padStart(2, '0') : m + ' min'; };

  // ---------- cena ----------
  function paint() {
    if ($('#col').hidden) return;
    const o = inteiro('ouro'), L = livres(), T = total(), ab = abertas(), pct = (x, y) => `left:calc(${x}*var(--p));top:calc(${y}*var(--p))`;
    $('#colCoins b').textContent = mil(G.save().coins - G.hold());
    const rs = ab.map(k => `<div data-s="${k}">${im(D[k].img)}<span>${mil(rec(k))}</span></div>`).join(''), pin = [], bol = [];
    for (const k of ab) {
      const n = em(k), g = inteiro(k), d = D[k];
      pin.push(`<button class="pin${n ? '' : ' vaz'}" data-s="${k}" style="${pct(d.x, d.y)};--a:${d.cor[0]};--b:${d.cor[1]}">${im('formiga0')}${n || 'Mandar'}</button>`);
      if (g > 0) bol.push(`<button class="bol${cheia(k) ? ' ch' : ''}" data-r="${k}" style="${pct(d.bx, d.by)}" aria-label="Recolher ${g} ${d.de}">${im(d.img)}<span>+${mil(g)}</span></button>`);
    }
    if (aberta('ber')) pin.push(`<button class="pin${ov() && !nasceu() ? '' : ' vaz'}" data-s="ber" style="${pct(SALAS.ber.x, SALAS.ber.y)};--a:${SALAS.ber.cor[0]};--b:${SALAS.ber.cor[1]}">${im('ovos')}${!ov() ? 'Chocar' : nasceu() ? 'Nasceu!' : fmt(ov().f - G.now())}</button>`);
    troca('#colRs', rs); { const c = Loja.cofre(); pin.push(`<button class="pote${c.cheia ? ' ch' : ''}" data-pote style="${pct(338, 188)}" aria-label="Formiga-pote">${im(c.img)}<span>${c.cheia ? 'Cheia!' : c.m}</span></button>`); }
    troca('#colPins', pin.join('') + bol.join(''));
    const q = sl().k.ouro, fim = cheia('ouro');
    troca('#colTxt', !T ? '<b>Seu formigueiro está vazio</b><small>Vença a primeira fase para ganhar uma formiga</small>' : `<b>${mil(L)} ${L === 1 ? 'formiga livre' : 'formigas livres'}</b><small>${!L ? 'Ninguém está buscando ouro' : fim ? 'Cheio! Recolha para voltarem ao trabalho' : 'Buscando ouro · param em ' + fmt(q.t + horas() - G.now())}</small><span class="brr"><i style="width:${!L ? 0 : fim ? 100 : Math.max(3, Math.round((G.now() - q.t) / horas() * 100))}%"></i></span>`);
    troca('#colGot', im('moeda') + mil(o));
    $('#colGo').disabled = $('#colDbl').disabled = busy || !(o > 0 || ab.some(k => inteiro(k) > 0));
    $('#col').classList.toggle('stop', fim);
    $('#colMh .dot').hidden = !Melhora.dot();
  }
  const troca = (q, h) => { const e = $(q); if (e._h !== h) { e._h = h; e.innerHTML = h; } };      // só mexe quando mudou (o toque não se perde)
  function open() {
    G.sfx('tap'); $('#col').hidden = false; busy = false;
    Colony.mount($('#colScene')); Colony.draw(vit()); Colony.step(0);
    const r = Colony.rooms.filter(x => vit() >= x.at).pop(), sc = $('#colScroll');      // já abre na sala mais funda que a pessoa tem
    sc.scrollTop = 0; paint(); if (r) sc.scrollTop = Math.max(0, $('#colScene').getBoundingClientRect().top + r.b * $('#colScene').clientWidth / 390 + 12 - $('#col .coc').getBoundingClientRect().top);
    paint(); G.refresh(); G.sync().then(paint);
    clearInterval(timer); timer = setInterval(() => { if (!busy) paint(); tempo(); }, 1000);
    last = performance.now(); requestAnimationFrame(tick);
  }
  function tick(t) {
    if ($('#col').hidden) return;
    const d = Math.min(0.05, Math.max(0, (t - last) / 1000)); last = t;
    if (!$('#col').classList.contains('stop')) Colony.step(d);
    requestAnimationFrame(tick);
  }
  function close() { if (busy) return; $('#sala').hidden = true; $('#col').hidden = true; clearInterval(timer); G.refresh(); }
  const voa = (el, k, n) => G.floatPlus(el, `${im(D[k].img, 'fv')}+${mil(n)}`, 60);
  async function recolhe(k, dbl) {      // k = uma sala; sem k = tudo
    if (busy) return; busy = true; paint();
    const end = () => { busy = false; paint(); G.refresh(); };
    try {
      if (!(await G.needOnline())) { end(); return; }
      if (dbl && !(await G.ad('dobrar_formigueiro'))) { end(); return; }
      const m = dbl ? 2 : 1, s = sl();
      for (const x of k ? [k] : abertas()) {
        const n = pega(x) * m; if (!n) continue;
        s.r[x] = rec(x) + n; const b = $(`#colPins [data-r="${x}"]`); if (b) { G.sparks(b); voa(b, x, n); }
      }
      if (k) { G.persist(); G.soon(); G.sfx('star'); end(); return; }
      const f = Math.min(1, (G.now() - s.k.ouro.t) / horas()), rw = { coins: pega('ouro') * m }, pw = G.poderes();
      if (rw.coins && pw.length && Math.random() < Melhora.val('faro') / 100 * f) rw.b = [pw[Math.floor(Math.random() * pw.length)]];
      G.persist(); G.soon(); paint(); G.sfx(rw.b ? 'win' : 'star'); G.sparks($('#colGot'));
      if (rw.b) G.toast('As formigas acharam 1 ' + G.names[rw.b[0]] + '!', 2200);
      G.give(rw, $('#colGot'), end);
    } catch (e) { end(); }
  }

  // ---------- tela da sala ----------
  const topo = (c, dir) => `<div class="bar"><button class="bk" data-a="x" aria-label="Voltar">‹</button><strong>${c.nome}</strong><span class="wal">${dir}</span></div>`;
  function sala(k) { if (k !== 'ber' && !D[k]) return; aba = k; const e = $('#sala'); e.hidden = false; pinta(); e.scrollTop = 0; }
  function pinta() {
    const e = $('#sala'), c = aba === 'ber' ? SALAS.ber : D[aba];
    e.style.setProperty('--k', c.cor[2]); e.style.background = `radial-gradient(100% 50% at 50% 14%, ${c.cor[0]}, ${c.cor[1]} 45%, ${c.cor[2]})`;
    e.innerHTML = '<i class="slr"></i><div class="in">' + (aba === 'ber' ? berco() : quarto(aba)) + '</div>';
  }
  function quarto(k) {
    const d = D[k], t = sl().c[k] || 0, c = SALAS.aumentar[t], us = MELHORA.itens.filter(x => x.rec === k);
    const li = k === 'gel' ? `<button class="li" data-a="mh">${im('coroa')}<p>Todas as melhorias<small>Níveis 8, 9 e 10</small></p><i>›</i></button>` :
      us.map(x => `<button class="li" data-a="mh">${im(x.img)}<p>${x.nome}<small>${x.d}</small></p><i>Nv ${Melhora.nv(x.k)}</i></button>`).join('') + (k === 'com' ? `<button class="li" data-a="ber">${im('ovos')}<p>Chocar ovos<small>${aberta('ber') ? 'No Berçário' : 'O Berçário abre na fase ' + SALAS.ber.fase}</small></p><i>›</i></button>` : '');
    return topo(d, im(d.img) + mil(rec(k))) + im(d.img, 'gd') + `<div class="slt" id="slT"></div>` +
      `<div class="fr ct"><strong>Quantas formigas trabalham aqui?</strong><div class="st"><button data-p="-1" aria-label="Tirar">−</button><div>${im('formiga0')}<b id="slN"></b></div><button data-p="1" aria-label="Mandar">+</button></div><small id="slL"></small></div>` +
      `<button class="sb az" data-a="div">Dividir sozinho</button>` +
      `<h4>${d.rec[0].toUpperCase() + d.rec.slice(1)} serve para</h4><div class="fr lis">${li}</div>` +
      (c ? `<button class="sb g gr${G.save().coins < c ? ' fr0' : ''}" data-a="cap">Aumentar para ${d.lug[t + 1]} lugares ${im('moeda')}${mil(c)}</button>` : '');
  }
  const taxa = k => { const v = rate(k), h = Melhora.val('dep'); return !em(k) ? 'Ninguém trabalhando' : v >= 1 ? `${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${D[k].de} por hora` : `${(v * h).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${D[k].de} em ${Melhora.txt('dep')}`; };
  function passo() { if (aba === 'ber' || !$('#slN')) return; $('#slN').textContent = em(aba); $('#slT').textContent = taxa(aba); $('#slL').textContent = `Cabem ${lug(aba)} · ${mil(livres())} ${livres() === 1 ? 'livre' : 'livres'}`; }
  function manda(k, n) {      // muda a quantidade de formigas da sala
    const v = Math.max(0, Math.min(n, lug(k), em(k) + livres())); if (v === em(k)) return false;
    contaTudo(); const s = sl(), zera = x => { if (s.k[x].p < 1) s.k[x].t = s.k[x].m = G.now(); };
    if (!em(k)) zera(k); if (!livres()) zera('ouro');      // estava parado: o turno começa agora
    s.a[k] = v; return true;
  }
  function divide() {      // deixa cerca de um terço buscando ouro e reparte o resto
    const ab = abertas(); ab.forEach(k => manda(k, 0)); const cada = Math.floor(total() * 0.67 / ab.length); ab.forEach(k => manda(k, cada));
    G.persist(); G.soon(); G.sfx('star'); passo(); G.toast('Formigas divididas entre as salas', 1500);
  }
  function berco() {
    const o = ov(), lot = SALAS.ber.max - (sl().b || 0), ok = nasceu();
    const cab = topo(SALAS.ber, im('comida') + mil(rec('com'))) + im('ovos', 'gd' + (ok ? ' treme' : ''));
    const np = n => n === 1 ? '1 formiga' : n + ' formigas';
    const meio = !o ? '<div class="slt">Escolha uma ninhada</div>' : ok ? `<div class="slt">${np(o.n)} para nascer!</div><button class="sb g gr" data-a="nasce">Abrir os ovos</button>` :
      `<div class="slt">${o.n === 1 ? 'Nasce' : 'Nascem'} ${np(o.n)}</div><div class="slp"><i id="ovB"></i><span id="ovT"></span></div><div class="dois"><button class="sb az" data-a="video">${im('video')}−${SALAS.videoMin} min</button><button class="sb rx" data-a="mel">Nascer já ${im('mel')}<b id="ovM"></b></button></div>`;
    return cab + meio + (o ? '' : `<div class="nis">${SALAS.ninhadas.map((x, i) => `<div class="fr li">${im('ovos')}<p>${np(x.n)}<small>${im('relogio')}${x.min < 60 ? x.min + ' min' : x.min / 60 + ' horas'}</small></p><button class="sb g${rec('com') < x.com || x.n > lot ? ' fr0' : ''}" data-a="choca:${i}">${im('comida')}${x.com}</button></div>`).join('')}</div>`) +
      `<div class="fr ct"><strong>${mil(total())} formigas no total</strong><small>${mil(vit())} de fases vencidas · ${mil(sl().b || 0)} nascidas aqui</small></div>`;
  }
  const custoMel = () => Math.max(1, Math.ceil((ov().f - G.now()) / 60000 / SALAS.melMin));
  let eraNasceu = false;
  function tempo() {
    if ($('#sala').hidden || aba !== 'ber' || !ov()) return;
    if (nasceu()) { if (!eraNasceu) { eraNasceu = true; G.sfx('win'); pinta(); } return; }
    eraNasceu = false; const o = ov(), t = $('#ovT'); if (!t) return;
    t.textContent = fmt(o.f - G.now()); $('#ovB').style.width = Math.max(4, Math.min(100, (G.now() - o.i) / (o.f - o.i) * 100)) + '%'; $('#ovM').textContent = custoMel();
  }
  const pop = (tit, img, text, buttons) => { const x = document.createElement('div'); x.innerHTML = `<img src="arte/${img}.webp" alt="" style="display:block;height:104px;margin:0 auto">`; G.showModal({ title: tit, extra: x, text, buttons: [...buttons, { label: 'Agora não', cls: 'ghost', onClick: G.hideModal }] }); };
  // falta recurso: diz de onde ele vem
  function falta(k, n) {
    G.sfx('err'); const d = D[k];
    if (!aberta(k)) pop(`Faltam ${mil(n)} ${d.de}`, d.img, `${d.o ? 'O' : 'A'} ${d.nome} abre na fase ${d.fase}.`, []);
    else pop(`Faltam ${mil(n)} ${d.de}`, d.img, `As formigas fazem ${d.rec} n${d.o ? 'o' : 'a'} ${d.nome}. Mande mais formigas para lá.`, [{ label: 'Mandar formigas', onClick: () => { G.hideModal(); $('#melhoria').hidden = true; if ($('#col').hidden) open(); sala(k); passo(); } }]);
  }
  const ouroFalta = n => { G.sfx('err'); pop(`Faltam ${mil(n)} de ouro`, 'moedas2', 'Vença fases, recolha o ouro do formigueiro ou pegue mais na loja.', [{ label: 'Ir para a loja', onClick: () => { G.hideModal(); $('#sala').hidden = true; $('#melhoria').hidden = true; close(); G.loja(); } }]); };
  const ACT = {
    x() { G.sfx('tap'); $('#sala').hidden = true; paint(); },
    mh() { G.sfx('tap'); $('#sala').hidden = true; Melhora.show(); },
    ber() { if (aberta('ber')) { G.sfx('tap'); sala('ber'); tempo(); } else { G.sfx('err'); G.toast('O Berçário abre na fase ' + SALAS.ber.fase, 1500); } },
    div: divide,
    cap() {
      const s = G.save(), t = sl().c[aba] || 0, c = SALAS.aumentar[t]; if (!c) return;
      if (s.coins < c) { ouroFalta(c - s.coins); return; }
      s.coins -= c; sl().c[aba] = t + 1; G.persist(); G.soon(); G.sfx('win'); pinta(); passo(); G.sparks($('#slL')); G.toast('Sala maior: cabem ' + lug(aba) + ' formigas', 1700);
    },
    async choca(i) {
      const x = SALAS.ninhadas[i]; if (ov() || busy) return;
      if (x.n > SALAS.ber.max - (sl().b || 0)) { G.sfx('err'); G.toast('O Berçário já chegou ao máximo de formigas', 1800); return; }
      if (rec('com') < x.com) { falta('com', x.com - rec('com')); return; }
      busy = true; const on = await G.needOnline(); busy = false; if (!on || ov()) return;
      const s = sl(); s.r.com -= x.com; s.ov = { n: x.n, i: G.now(), f: G.now() + x.min * 60000 }; eraNasceu = false; G.persist(); G.soon(); G.sfx('star'); pinta(); tempo();
    },
    async video() { if (busy || !ov() || nasceu()) return; busy = true; const ok = await G.ad('acelerar_ninhada'); busy = false; if (!ok || !ov()) return; ov().f -= SALAS.videoMin * 60000; ov().i -= SALAS.videoMin * 60000; G.persist(); G.sfx('star'); tempo(); },
    mel() { if (busy || !ov() || nasceu()) return; Loja.confirma('Nascer agora?', `As ${ov().n} formigas nascem na hora.`.replace('As 1 formigas nascem', 'A formiga nasce'), custoMel(), () => { if (!ov()) return; ov().f = G.now(); G.persist(); G.soon(); tempo(); }); },
    async nasce() {
      if (busy || !nasceu()) return; busy = true; const on = await G.needOnline(); busy = false; if (!on || !nasceu()) return;
      contaTudo(); const s = sl(), n = s.ov.n; s.b = (s.b || 0) + n; s.ov = null; eraNasceu = false; G.persist(); G.soon(); G.sfx('win'); G.confetti(90); pinta();
      pop(n === 1 ? 'Nasceu 1 formiga!' : `Nasceram ${n} formigas!`, 'formiga0', 'Ela' + (n === 1 ? ' já está buscando ouro' : 's já estão buscando ouro') + '. Mande para uma sala quando quiser.', []);
      const b = $('#modal .btns button'); if (b) b.textContent = 'Legal!';
    },
  };
  function init(g) {
    G = g; setTimeout(Colony.adianta, 4000); window.addEventListener('resize', () => { if (!$('#col').hidden) Colony.mede(); });
    $('#btnFormigueiro').addEventListener('click', open);
    $('#colClose').addEventListener('click', close);
    $('#colGo').addEventListener('click', () => recolhe(null, false));
    $('#colDbl').addEventListener('click', () => recolhe(null, true));
    $('#colMh').addEventListener('click', () => { if (busy) return; G.sfx('tap'); Melhora.show(); });
    $('#col').addEventListener('click', e => {
      const b = e.target.closest('[data-r],[data-s],[data-pote]'); if (!b || busy) return; if ('pote' in b.dataset) { G.sfx('tap'); Loja.show('cofre'); return; }
      if (b.dataset.r) recolhe(b.dataset.r); else { G.sfx('tap'); sala(b.dataset.s); passo(); eraNasceu = nasceu(); tempo(); }
    });
    $('#sala').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) { const [a, x] = b.dataset.a.split(':'); ACT[a](x); } });
    // − e +: toque muda 1; segurando, acelera
    const solta = () => { if (!hold) return; clearTimeout(hold); hold = 0; G.persist(); G.soon(); };
    const mexe = (v, i) => { const n = em(aba); if (manda(aba, n + v * (i > 24 ? 5 : i > 10 ? 2 : 1))) { if (i % 2 === 0) G.sfx('tap'); passo(); hold = setTimeout(() => mexe(v, i + 1), i ? 70 : 380); } else { if (!i) { G.sfx('err'); if (v > 0) G.toast(livres() ? 'Sala cheia: aumente os lugares' : 'Não há formigas livres', 1500); } hold = hold || 1; } };
    $('#sala').addEventListener('pointerdown', e => { const b = e.target.closest('[data-p]'); if (!b) return; solta(); mexe(+b.dataset.p, 0); });
    $('#sala').addEventListener('keydown', e => { const b = e.target.closest('[data-p]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (manda(aba, em(aba) + +b.dataset.p)) { passo(); G.persist(); } } });
    ['pointerup', 'pointercancel', 'blur'].forEach(v => window.addEventListener(v, solta));
  }
  return { init, paint, open, close, dot, quando, rec, falta, ouroFalta, aberta, contaTudo, total, gasta: (k, n) => { sl().r[k] = rec(k) - n; }, isOpen: () => !$('#col').hidden };
})();
