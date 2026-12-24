'use strict';
// Melhorias: gasta ouro e fica melhor para sempre. Guarda em save.mh = { veloz: 3, ... }.
// Formiga veloz não vale em desafio, Desafio do dia e x1; no recorde de tempo ela não dá vantagem (o relógio da fase acompanha).
const MELHORA = {
  max: 10,
  preco: [150, 250, 400, 600, 900, 1300, 1800, 5000, 8000, 12000],      // ouro de cada nível, igual para todas
  recurso: [5, 10, 15, 20, 40, 60, 90, 130, 180, 250],      // recurso da sala de cada melhoria (rec: ver salas.js); a melhoria abre junto com a sala
  geleia: [0, 0, 0, 0, 0, 0, 0, 2, 4, 6],                  // níveis 8, 9 e 10: geleia real
  itens: [
    { k: 'veloz', rec: 'com', nome: 'Formiga veloz', d: 'Andam mais rápido', img: 'veloz', cor: ['#ff8a70', '#d02a3c', '#7c1020'], passo: 3 },            // % por nível
    { k: 'bolso', rec: 'com', nome: 'Bolso cheio', d: 'Ouro por fase vencida', img: 'bolsa', cor: ['#ffd65c', '#ee8c12', '#8a4300'], passo: 5 },         // %
    { k: 'mina', rec: 'ene', nome: 'Mina rica', d: 'Ouro com o jogo fechado', img: 'picareta', cor: ['#7cc9ff', '#2a6fdc', '#123c8a'], passo: 5 },       // %
    { k: 'dep', rec: 'ene', nome: 'Depósito grande', d: 'Trabalham mais tempo', img: 'bau0a', cor: ['#c99bff', '#7a35da', '#3f1287'], passo: 0.5, base: 3 },      // horas
    { k: 'faro', rec: 'cog', nome: 'Faro fino', d: 'Chance de achar poder', img: 'trevo', cor: ['#a6ec74', '#2f9a3c', '#125a20'], passo: 1, base: 3 },    // %
    { k: 'vida', rec: 'cog', nome: 'Coração forte', d: 'Vida volta mais rápido', img: 'vida', cor: ['#ffa3c4', '#d63a7c', '#7d123f'], passo: -45, base: 1800 },      // segundos
  ],
};
const Melhora = (() => {
  let G = null, busy = false;
  const $ = q => document.querySelector(q), I = {};
  MELHORA.itens.forEach(x => { I[x.k] = x; });
  const nv = k => Math.max(0, Math.min(MELHORA.max, ((G && G.save().mh) || {})[k] || 0));
  const val = (k, n = nv(k)) => (I[k].base || 0) + I[k].passo * n;      // quanto vale no nível n
  const txt = (k, n) => {
    const v = val(k, n);
    if (k === 'dep') return Math.floor(v) + 'h' + (v % 1 ? '30' : '');
    if (k === 'vida') return Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0');
    return (k === 'faro' ? '' : '+') + v + '%';
  };
  const mil = n => n.toLocaleString('pt-BR');
  const aberta = x => Salas.aberta(x.rec);
  const custo = x => { const n = nv(x.k); return { ouro: MELHORA.preco[n], rec: MELHORA.recurso[n], gel: MELHORA.geleia[n] }; };
  const pode = x => { if (!aberta(x) || nv(x.k) >= MELHORA.max) return false; const c = custo(x); return G.save().coins >= c.ouro && Salas.rec(x.rec) >= c.rec && Salas.rec('gel') >= c.gel; };
  const dot = () => !!G && MELHORA.itens.some(pode);
  function cartao(x) {
    const n = nv(x.k), fim = n >= MELHORA.max, ab = aberta(x), c = fim ? null : custo(x), ped = (img, v, ok) => v ? `<span class="mhp${ok ? '' : ' nao'}"><img src="arte/${img}.webp" alt="">${mil(v)}</span>` : '';
    const bt = !ab ? `<span class="bt mhx">Abre na fase ${SALAS.salas[x.rec].fase}</span>` : fim ? '<span class="bt y">No máximo!</span>' :
      `<button class="bt g${pode(x) ? '' : ' mhs'}" data-m="${x.k}" aria-label="Melhorar ${x.nome}">${ped('moeda', c.ouro, G.save().coins >= c.ouro)}${ped(SALAS.salas[x.rec].img, c.rec, Salas.rec(x.rec) >= c.rec)}${ped('geleia', c.gel, Salas.rec('gel') >= c.gel)}</button>`;
    return `<div class="mhc${ab ? '' : ' mhl'}${fim ? ' fim' : ''}" data-c="${x.k}" style="--a:${x.cor[0]};--b:${x.cor[1]};--k:${x.cor[2]}"><i class="mhr"></i><span class="nv">Nv ${n}</span><img class="im" src="arte/${x.img}.webp" alt="" draggable="false">` +
      `<strong class="nm">${x.nome}</strong><small>${x.d}</small><div class="ef">${txt(x.k, n)}${fim ? '' : ` <span>›</span> <strong>${txt(x.k, n + 1)}</strong>`}</div>` +
      `<div class="pp">${Array.from({ length: MELHORA.max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>${bt}</div>`;
  }
  function paint() {
    $('#melhoria').innerHTML = `<div class="in"><div class="bar"><button class="bk" data-m="x" aria-label="Voltar">‹</button><b>Melhorias</b><span class="wal"><img class="co" src="arte/moeda.webp" alt=""><b>${mil(G.save().coins)}</b></span></div><div class="mhg">${MELHORA.itens.map(cartao).join('')}</div></div>`;
  }
  function show() { busy = false; $('#melhoria').hidden = false; paint(); $('#melhoria').scrollTop = 0; }
  function close() { const e = $('#melhoria'); if (e.hidden) return; e.hidden = true; G.voltou(); }
  function compra(k) {
    const x = I[k], n = nv(k), s = G.save();
    if (busy || !aberta(x) || n >= MELHORA.max) return;
    const c = custo(x);
    if (s.coins < c.ouro) { Salas.ouroFalta(c.ouro - s.coins); return; }
    if (Salas.rec(x.rec) < c.rec) { Salas.falta(x.rec, c.rec - Salas.rec(x.rec)); return; }
    if (Salas.rec('gel') < c.gel) { Salas.falta('gel', c.gel - Salas.rec('gel')); return; }
    busy = true;
    Salas.contaTudo();      // o que já foi produzido fica com o valor antigo
    s.coins -= c.ouro; if (c.rec) Salas.gasta(x.rec, c.rec); if (c.gel) Salas.gasta('gel', c.gel); s.mh = { ...(s.mh || {}), [k]: n + 1 }; G.persist(); G.soon();
    paint(); G.sfx(n + 1 >= MELHORA.max ? 'win' : 'star');
    const el = $(`#melhoria [data-c="${k}"]`); el.classList.add('up'); G.sparks(el.querySelector('.im'));
    setTimeout(() => { busy = false; }, 250);
  }
  function init(g) {
    G = g;
    $('#melhoria').addEventListener('click', e => {
      const b = e.target.closest('[data-m]'); if (!b) return;
      if (b.dataset.m === 'x') { G.sfx('tap'); close(); } else compra(b.dataset.m);
    });
  }
  return { init, show, close, nv, val, txt: k => txt(k, nv(k)), dot, isOpen: () => !$('#melhoria').hidden };
})();
