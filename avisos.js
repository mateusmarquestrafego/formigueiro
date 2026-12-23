'use strict';
// ============================================================
//  AVISOS: cartão no meio da fase, prêmio voando até o contador
//  e os pop-ups que aparecem quando a pessoa abre o jogo
// ============================================================
const AVISOS = {
  tempo: 3000,               // quanto o cartão do meio fica na tela (some antes se a pessoa tocar)
  abreFase: 6,               // os pop-ups de abertura começam nesta fase (quem está aprendendo não vê anúncio)
  voltouMin: 10,             // minutos longe do jogo para contar como "abriu de novo"
  // presente de quem ficou 7 ou 30 dias sem jogar (quem mede é o servidor: etapa20.sql)
  volta: { 7: 'moedas 300 + vidas 1 + gancho 1 + embaralhar 1', 30: 'moedas 1000 + vidas 3 + mel 20 + gancho 2 + embaralhar 2' },
  novidadeDias: 14,          // notícia mais velha que isso não vira pop-up
};

const Avisos = (() => {
  let G = null;
  const $ = s => document.querySelector(s), im = (n, c) => Loja.img(n, c), mil = n => Math.max(0, Math.round(n)).toLocaleString('pt-BR');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const div = (c, h = '') => { const e = document.createElement('div'); e.className = c; e.innerHTML = h; return e; };

  // ---------- cartão no meio ----------
  let itens = [], aberto = '', abriu = 0, fecha = 0, junta = 0, depoisDe = [];
  function some() {
    if (!aberto) return; aberto = ''; itens = []; clearTimeout(fecha); $('#avMeio').classList.remove('show');
    const l = depoisDe; depoisDe = []; l.forEach(f => f());
  }
  function cartao(tipo, img, t, meio, pe) {
    const e = $('#avMeio'); e.className = tipo; e.style.top = G.meio() + 'px';
    e.innerHTML = `<div class="cx"><i class="r"></i><div class="im">${img}</div><h2>${t}</h2>${meio}${pe ? `<p>${pe}</p>` : ''}</div>`;
    void e.offsetWidth; e.classList.add('show'); aberto = tipo; abriu = performance.now();
    clearTimeout(fecha); fecha = setTimeout(some, AVISOS.tempo);
  }
  // prêmio pronto: vários juntos viram um cartão só. k = { ic, small, t }; missão vem sem small
  function nota(k) {
    if (itens.some(x => x.t === k.t && x.small === k.small)) return;
    itens.push(k); clearTimeout(junta); junta = setTimeout(pinta, aberto === 'ok' ? 0 : G.venceu() ? 700 : 60);
  }
  function pinta() {
    junta = 0; if (!itens.length) return;
    const n = itens.length, a = itens[0], so = n === 1, l = itens.slice(0, 3);
    G.sfx('star');
    cartao('ok', so && a.small ? a.ic : im('bau1a'), so ? a.small || 'Missão pronta!' : 'Prêmios prontos!',
      l.map(x => `<div class="q"><i>✓</i><span>${so || !x.small ? x.t : x.small + ': ' + x.t}</span></div>`).join('') + (n > 3 ? `<div class="q"><span>e mais ${n - 3}</span></div>` : ''),
      itens.every(x => x.small === 'Passe do mês') ? 'Pegue no Passe' : G.inGame() ? 'Pegue no fim da fase' : 'Pegue seu prêmio!');
  }
  function nao(t, d) { if (G.seco() || aberto === 'ok' || junta) return; cartao('nao', im('alerta'), t, '', d); }
  // roda agora, ou quando o cartão sair da tela (o fim da fase espera por ele)
  function depois(f) { if (junta && !aberto) { setTimeout(() => depois(f), 120); return; } if (aberto === 'ok') depoisDe.push(f); else f(); }

  // ---------- prêmio voando ----------
  const segura = { m: 0, v: 0, b: {} };      // o que já entrou no progresso, mas ainda está voando
  const NOME = { c: 'moeda', m: 'mel', v: 'vida', i: 'vida' };
  const vale = k => { const s = G.save(); return k === 'c' ? mil(G.ouro()) : k === 'm' ? mil((s.mel || 0) - segura.m) : k === 'v' ? Math.max(0, s.lives - segura.v) : k === 'i' ? '∞ ' + G.infTx() : Math.max(0, s.boosters[k] - (segura.b[k] || 0)); };
  function visto(e) {      // está na tela e nada por cima?
    if (!e) return false; const r = e.getBoundingClientRect(); if (r.width < 4 || r.top < 0 || r.top > innerHeight) return false;
    const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!t && (t === e || e.contains(t) || (t !== document.body && t !== document.documentElement && t.contains(e)));
  }
  const ALVOS = { c: '.lj [data-c], #colCoins, #coins, #hubCoins', m: '.lj [data-m], #hubMel', v: '#hubLives', i: '#hubLives' };
  let sai = 0;
  function alvo(k) {
    clearTimeout(sai);
    if (ALVOS[k]) {
      const e = [...document.querySelectorAll(ALVOS[k])].find(visto); if (e) return e;
      let p = $(`#avTopo [data-k="${k}"]`); if (!p) { p = div('pl', im(NOME[k]) + '<b></b>'); p.dataset.k = k; $('#avTopo').append(p); }
      p.querySelector('b').textContent = vale(k); $('#avTopo').classList.add('show'); return p;
    }
    const e = $(`#boosters [data-b="${k}"]`); if (visto(e)) return e;
    const cx = $('#avBolsa'); if (!cx.classList.contains('show')) cx.innerHTML = Object.keys(G.names).map(b => `<div data-k="${b}">${G.svg(b)}<b>${vale(b)}</b></div>`).join('');
    cx.classList.add('show'); return cx.querySelector(`[data-k="${k}"]`);
  }
  function solta(k, q) { if (k === 'c') G.solta(q); else if (k === 'm') segura.m = Math.max(0, segura.m - q); else if (k === 'v') segura.v = Math.max(0, segura.v - q); else if (k !== 'i') segura.b[k] = Math.max(0, (segura.b[k] || 0) - q); }
  // joga n figuras de `de` até o contador de k, somando `total` aos poucos; devolve quanto demora
  function joga(de, k, total, n, espera) {
    const a = de && de.isConnected ? de.getBoundingClientRect() : null, ok = a && a.width > 0;
    const x0 = ok ? a.left + a.width / 2 : innerWidth / 2, y0 = ok ? a.top + a.height / 2 : innerHeight * .45;
    const t = alvo(k), b = t.getBoundingClientRect(), x1 = b.left + (ALVOS[k] ? Math.min(20, b.width / 2) : b.width / 2), y1 = b.top + b.height / 2, tam = ALVOS[k] ? 34 : 52;
    let foi = 0;
    for (let i = 0; i < n; i++) {
      const e = div('avVoa', NOME[k] ? im(NOME[k]) : G.svg(k)), q = i === n - 1 ? total - foi : Math.floor(total / n); foi += q;
      const at = espera + i * 60, ex = x0 + (n > 1 ? (Math.random() - .5) * 90 : 0), ey = y0 - 20 - Math.random() * 40;
      e.style.cssText = `left:${-tam / 2}px;top:${-tam / 2}px;width:${tam}px;height:${tam}px`; document.body.append(e);
      if (e.animate) e.animate([{ transform: `translate(${x0}px,${y0}px) scale(.2)`, opacity: 0 }, { transform: `translate(${ex}px,${ey}px) scale(1.15)`, opacity: 1, offset: .3, easing: 'cubic-bezier(.6,0,.8,.6)' }, { transform: `translate(${x1}px,${y1}px) scale(.75)`, opacity: 1 }], { duration: 760, delay: at, fill: 'both', easing: 'ease-out' });
      setTimeout(() => {
        e.remove(); solta(k, q); G.refresh(); G.sfx('coin');
        const c = t.isConnected ? t : null; if (!c) return;
        if (c.dataset.k) c.querySelector('b').textContent = vale(k);
        c.classList.remove('avHit'); void c.offsetWidth; c.classList.add('avHit');
      }, at + 760);
    }
    return espera + (n - 1) * 60 + 760;
  }
  function limpa(ms) { clearTimeout(sai); sai = setTimeout(() => { $('#avTopo').classList.remove('show'); $('#avBolsa').classList.remove('show'); sai = setTimeout(() => { $('#avTopo').innerHTML = ''; }, 300); }, ms); }
  const quantas = c => Math.max(1, Math.min(10, Math.round(c / 15)));
  // o prêmio JÁ está somado no progresso; aqui é só a festa. r = { coins, mel, inf, v (vidas), b: [poderes] }
  function premio(r, de, fim) {
    const l = [], c = {}; [].concat(r.b || []).forEach(k => { c[k] = (c[k] || 0) + 1; });
    if (r.coins) { G.solta(-r.coins); l.push(['c', r.coins, quantas(r.coins)]); }
    if (r.mel) { segura.m += r.mel; l.push(['m', r.mel, Math.max(1, Math.min(7, Math.round(r.mel / 10)))]); }
    if (r.v) { segura.v += r.v; l.push(['v', r.v, r.v]); }
    if (r.inf) l.push(['i', r.inf, 1]);
    for (const k in c) { segura.b[k] = (segura.b[k] || 0) + c[k]; l.push([k, c[k], Math.min(4, c[k])]); }
    G.refresh(); let t = 0;
    l.forEach(([k, q, n], i) => { t = Math.max(t, joga(de, k, q, Math.min(n, q), i * 240)); });
    limpa(t + 1300); setTimeout(() => { if (fim) fim(); }, l.length ? t + 250 : 60);
  }
  // moedas que já estavam seguras (fim da fase)
  function moedas(de, q, n, fim) { const t = joga(de, 'c', q, Math.max(1, Math.min(n, q)), 0); limpa(t + 1300); setTimeout(fim, t + 60); }
  // prêmio antigo que entrou sozinho: espera a tela inicial ficar livre para mostrar
  function atrasado(r, t) { premioFila.push([r, t]); if (premioFila.length === 1) setTimeout(roda, 1500); }
  const premioFila = [];
  function roda() { if (!premioFila.length) return; if (!G.livre() || isOpen()) { setTimeout(roda, 900); return; } const [r, t] = premioFila.shift(); G.toast(t, 2600); premio(r, null, () => setTimeout(roda, 1200)); }

  // ---------- pop-ups de abertura ----------
  let fase = '', lista = [], n = 0, visto2 = new Set(), carregou = null, longe = 0, dias = 0;
  const isOpen = () => fase !== '';
  const pop = (cor, dentro, x = 'x') => { const e = $('#avPop'); e.innerHTML = `<div class="pc ${cor}"><i class="r"></i><button class="fx" data-v="${x}" aria-label="Fechar">✕</button>${dentro}</div>`; e.hidden = false; };
  function anuncios() {
    const l = [], nw = Central.ultima(), s = G.save();
    if (nw && nw.s < AVISOS.novidadeDias * 86400) l.push(['az', `<h2>Novidade!</h2>${im('megafone', 'big')}<div class="cr"><b>${esc(nw.t)}</b><span>${esc(nw.x).replace(/\n/g, '<br>')}</span></div>`, 'Ver notícias', () => Central.show('noticias')]);
    const p = Loja.vitrine(); if (p) l.push(['rx', `<h2>${p.t}</h2><u>${p.falta}</u>${im('coroa', 'big')}<p>${p.d}</p><div class="cr its">${p.chips}</div>`, 'Ver o passe', () => Loja.show(p.tela)]);
    const e = Eventos.destaque(); if (e) l.push([e.cor, `<h2>${e.t}</h2>${e.falta ? `<u>${e.falta}</u>` : ''}<div class="big">${e.img}</div><p>${e.d}</p><div class="cr its">${e.chips}</div>`, e.bt, () => Eventos.start(e.tela)]);
    return l;
  }
  // presente de volta: vem antes de tudo e só sai no botão
  const temVolta = () => !!AVISOS.volta[dias];
  function saudade() {
    fase = 'saudade'; G.sfx('win');
    pop(dias === 30 ? 'rx sd' : 'lr sd', `<h2>Que saudade!</h2><p>${dias === 30 ? 'Você ficou um tempão fora. Olha só:' : 'Guardamos isto para você:'}</p><div class="ce3">${im('formiga1')}${im('bau2a')}${im('formiga3')}</div><div class="cr its">${Loja.chipsDe(AVISOS.volta[dias])}</div><button class="vd" data-v="volta">Pegar presente</button>`);
  }
  async function pegaVolta(el) {
    ocupado = true; el.disabled = true; let d = 0;
    try { d = await Online.call('back_gift', { p_take: true }); } catch (e) { ocupado = false; el.disabled = false; G.toast('Precisa de internet. Tente de novo.', 2000); return; }
    const vai = () => { ocupado = false; dias = 0; $('#avPop').hidden = true; if (G.save().level < AVISOS.abreFase) acaba(); else { fase = 'anuncios'; lista = anuncios(); n = 0; mostra(); } };
    if (AVISOS.volta[d]) { Loja.give(Loja.parse(AVISOS.volta[d]), $('#avPop .ce3'), () => setTimeout(vai, 700)); G.sync(); } else vai();      // já pegou em outro celular
  }
  function mostra() {
    if (n >= lista.length) { fase = 'volta'; $('#avPop').hidden = true; Promise.race([carregou, new Promise(ok => setTimeout(ok, 2500))]).then(() => { if (fase === 'volta') volta(); }); return; }
    const [cor, h, bt] = lista[n]; G.sfx('star');
    pop(cor, h + `<button class="vd" data-v="ir">${bt}</button>${lista.length > 1 ? `<div class="pts">${lista.map((_, i) => `<i${i === n ? ' class="on"' : ''}></i>`).join('')}</div>` : ''}`);
  }
  // tudo o que está esperando a pessoa, numa janela só
  function linhas() {
    const l = [], pr = Central.presentes(), pd = Central.perdidas(), g = Social.vidas();
    if (pd.length) l.push(['perdi' + pd[0].l, 'trofeu', esc(pd[0].n) + ' passou você', `Fase ${pd[0].l}: era o seu 1º lugar`, 'Ver', () => Central.perdeu(pd[0].l)]);
    if (G.checkin()) l.push(['ck', 'bau0', 'Prêmio de hoje', 'Está esperando você', 'Pegar', () => G.abreCheckin()]);
    if (g.n) l.push(['vidas', 'vida', g.n === 1 ? esc(g.de) + ' mandou uma vida' : g.n + ' vidas de amigos', g.some, g.cheio ? 'Cheio' : 'Pegar', g.cheio ? null : 'vidas']);
    if (pr) l.push(['carta', 'carta', pr === 1 ? 'Presente no correio' : pr + ' presentes no correio', 'Abra a carta para pegar', 'Abrir', () => Central.show('correio')]);
    if (Salas.dot()) l.push(['form', 'formiga1', 'Formigas prontas', 'Terminaram o trabalho', 'Pegar', () => G.formigueiro()]);
    if (Equipe.dot()) l.push(['eq', 'escudo', 'Baú da equipe', 'Sua equipe conseguiu!', 'Pegar', () => Equipe.show()]);
    if (G.missoes()) l.push(['ms', 'bau1a', 'Missão pronta', 'Tem prêmio para pegar', 'Pegar', () => G.abreMissoes()]);
    if (Hoje.pronto()) l.push(['hj', 'bau2', 'Baú do dia', 'Tem prêmio para pegar', 'Pegar', () => Hoje.start()]);
    return l.filter(x => !visto2.has(x[0]));
  }
  let atual = [];
  function volta() {
    if (G.inGame()) { fase = ''; visto2.clear(); return; } if (!G.livre()) { espera(); return; }
    atual = linhas().slice(0, 4); if (!atual.some(x => x[5])) { acaba(); return; }
    fase = 'volta'; if (atual.some(x => x[0] === 'ck')) G.viuCheckin();
    pop('az vt', `<h2>Que bom que voltou!</h2><p>Olha o que está esperando você:</p>${atual.map((x, i) => `<div class="li">${im(x[1])}<span>${x[2]}<small>${x[3]}</small></span><button data-v="l${i}"${x[5] ? '' : ' disabled'}>${x[4]}</button></div>`).join('')}<button class="vd" data-v="jogar">Jogar</button>`, 'fim');
  }
  function acaba() { fase = ''; $('#avPop').hidden = true; visto2.clear(); G.acabou(); }
  // saiu para pegar uma coisa: quando a tela inicial ficar livre, mostra o que falta
  function espera() { fase = ''; $('#avPop').hidden = true; setTimeout(function ve() { if (fase) return; if (G.inGame()) { visto2.clear(); return; } if (!G.livre()) { setTimeout(ve, 500); return; } fase = 'volta'; volta(); }, 700); }
  function abrir() {
    const s = G.save(); if (isOpen() || !s.tutorialDone) return; const cedo = s.level < AVISOS.abreFase; if (cedo && !(Online.on && Online.has)) return;
    fase = 'espera'; visto2.clear();
    carregou = Online.on && Online.has ? Promise.all([Online.call('back_gift', { p_take: false }).then(d => { dias = d; }).catch(() => { dias = 0; }), Central.tick(), Social.news()]).catch(() => {}) : Promise.resolve();
    const t0 = Date.now(); let pronto = !(Online.on && Online.has); carregou.then(() => { pronto = true; });
    (function tenta() {
      if (fase !== 'espera') return; if (G.inGame()) { fase = ''; return; }
      if ((!G.online() || !pronto) && Date.now() - t0 < 2500) { setTimeout(tenta, 200); return; }      // notícia e evento chegam da internet
      if (!G.livre() || document.hidden || Push.temIr()) { setTimeout(tenta, 500); return; }
      if (temVolta()) { saudade(); return; } if (cedo) { acaba(); return; }
      fase = 'anuncios'; lista = anuncios(); n = 0; mostra();
    })();
  }
  let ocupado = false;
  async function toca(v, el) {
    if (ocupado) return; G.sfx('tap');
    if (v === 'volta') pegaVolta(el); else if (v === 'x') { n++; mostra(); } else if (v === 'fim') acaba();
    else if (v === 'jogar') { fase = ''; $('#avPop').hidden = true; visto2.clear(); G.play(); }
    else if (v === 'ir') { const f = lista[n][3]; n = lista.length; f(); espera(); }
    else {
      const x = atual[+v.slice(1)]; if (!x || !x[5]) return;
      if (x[5] === 'vidas') { ocupado = true; try { await Social.pegarVidas(el); } catch (e) { G.toast('Não deu certo. Tente de novo.', 1800); } visto2.add('vidas'); setTimeout(() => { ocupado = false; if (fase === 'volta') volta(); }, 1300); return; }
      visto2.add(x[0]); x[5](); espera();
    }
  }
  function init(api) {
    G = api;
    window.addEventListener('pointerdown', () => { if (aberto && performance.now() - abriu > 350) some(); }, true);
    $('#avPop').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b && !b.disabled) toca(b.dataset.v, b); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) longe = Date.now(); else if (longe && Date.now() - longe > AVISOS.voltouMin * 60000 && !G.inGame()) abrir(); });
  }
  // a pessoa entrou tocando num aviso do celular: vai direto ao lugar e os pop-ups vêm depois
  function some2() { fase = ''; $('#avPop').hidden = true; visto2.clear(); setTimeout(abrir, 1500); }
  return { init, some2, nota, nao, some, depois, premio, moedas, atrasado, abrir, isOpen, segura };
})();
