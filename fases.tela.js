'use strict';
// ============================================================
//  TELA FASES: fases já vencidas, pódios e jogar de novo   (servidor: supabase/etapa17.sql)
//  Jogar de novo não gasta vida, não usa poder e não dá ouro: só vale o tempo.
// ============================================================
const Fases = (() => {
  let G = null, aba = 'todas', quem = null, n = 0, pos = null, estado = '', top = null, vez = 0, olho = null, festa = false, y = 0;
  const $ = s => document.querySelector(s), rpc = (f, a = {}) => Online.call(f, a), MAX = 1000;      // depois da 1000 não há ranking de tempo
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const off = () => !Online.on || navigator.onLine === false || (G.save().noSync && !Online.logged), isOpen = () => !$('#fases').hidden;
  const ate = () => Math.min(MAX, G.save().level - 1), tempo = L => (G.save().best || {})[L];
  const topo = t => `<i class="eqr"></i><div class="bar"><button class="bk" data-a="volta" aria-label="Voltar">‹</button><strong>${t}</strong></div>`;
  const selo = p => p ? `<em class="p${p < 4 ? p : 'n'}">${p > 99 ? '99+' : p + 'º'}</em>` : '';
  const thumb = (L, px) => {
    const cfg = levelConfig(L), rows = cfg.rows.slice(LEVEL_PAD, -LEVEL_PAD).map(r => r.slice(LEVEL_PAD, -LEVEL_PAD)), cv = document.createElement('canvas');
    cv.width = rows[0].length * px; cv.height = rows.length * px; const c = cv.getContext('2d');
    rows.forEach((r, j) => { for (let x = 0; x < r.length; x++) if (r[x] !== '.') { c.fillStyle = cfg.pal[r[x]] || COLORS[r[x]]; c.fillRect(x * px, j * px, px * .93, px * .93); } });
    return cv;
  };
  function lista() {
    if (quem) return (pos ? [...pos] : []).map(([L, [ms, p]]) => [L, ms, p]).sort((a, b) => a[2] - b[2] || b[0] - a[0]);
    if (aba === 'pod') return (pos ? [...pos] : []).filter(([, v]) => v[1] < 4).map(([L, v]) => [L, v[0], v[1]]).sort((a, b) => a[2] - b[2] || b[0] - a[0]);
    const l = []; for (let L = ate(); L >= 1; L--) { const t = tempo(L); if (aba === 'todas' || !t) l.push([L, t, t && pos && pos.has(L) ? pos.get(L)[1] : 0]); } return l;
  }
  const vazio = () => estado === 'espera' && (quem || aba === 'pod') ? 'Carregando…' : quem || aba === 'pod' ? (estado === 'erro' ? 'Os pódios precisam de internet.' : quem ? 'Nenhum pódio agora.' : 'Você ainda não está em nenhum pódio. Jogue uma fase de novo sem ajuda e tente entrar!') : aba === 'sem' ? 'Todas as suas fases já têm tempo!' : 'Vença a fase 1 para ela aparecer aqui.';
  function pintaLista(manter) {
    const el = $('#fases'), l = lista(); n = 0;
    el.innerHTML = `<div class="in">${topo(quem ? 'Pódios' : 'Fases')}${quem ? `<div class="eqm">Fases em que ${esc(quem.n)} está entre os 3 mais rápidos</div>` : `<div class="fzt">${[['todas', 'Todas'], ['pod', 'Meus pódios'], ['sem', 'Sem tempo']].map(([k, t]) => `<button class="${k === aba ? 'on' : ''}" data-a="aba:${k}">${t}</button>`).join('')}</div>`}
      ${l.length ? `<div class="fzg">${l.map(([L, t, p]) => `<button class="fzc${p === 1 ? ' o1' : ''}" data-a="abre:${L}" data-n="${L}">${selo(p)}<span class="th"></span><b>Fase ${L}</b><small>${t ? G.clock(t) : 'Sem tempo'}</small></button>`).join('')}</div>` : `<div class="eqm fzv">${vazio()}</div>`}</div>`;
    el.scrollTop = manter ? y : 0;
    // os desenhos entram conforme aparecem na tela (são até 1000)
    if (olho) olho.disconnect();
    olho = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; olho.unobserve(e.target); const L = +e.target.dataset.n; e.target.querySelector('.th').append(quem && L > ate() ? '?' : thumb(L, 5)); }), { root: el, rootMargin: '250px' });
    el.querySelectorAll('.fzc').forEach(c => olho.observe(c));
  }
  async function busca() {
    const id = ++vez, q = quem; estado = 'espera'; pos = null; if (!n) pintaLista(true);
    try {
      if (off()) throw 0; if (!q) await G.records();
      const r = await rpc('my_levels', { p_tag: q ? q.t : null }); if (id !== vez) return;
      pos = new Map(r.map(x => [x[0], [x[1], x[2]]])); estado = '';
    } catch (e) { if (id !== vez) return; estado = 'erro'; }
    if (isOpen() && !n) { y = $('#fases').scrollTop; pintaLista(true); }
  }
  // ---------- uma fase aberta ----------
  function linhas() {
    if (top === 'erro') return '<div class="eqm esc">Sem internet para ver os mais rápidos.</div>';
    if (!top) return '<div class="eqm esc">Buscando os mais rápidos…</div>';
    const ln = (p, r) => `<button class="fzl${r.me ? ' me' : ''}" data-a="pessoa:${r.t || ''}"><b>${p}</b>${Visual.face(r.c, r.me ? 'me' : r.t)}<span>${esc(r.me ? G.save().name || 'Você' : r.n)}</span>${G.clock(r.ms)}</button>`;
    const h = top.top.map((r, i) => ln(i + 1, r)).join('') + (top.me && top.me.pos > 3 ? ln(top.me.pos, { me: true, c: G.save().color, ms: top.me.ms }) : '');
    return h || '<div class="eqm esc">Ninguém marcou tempo ainda. Seja o primeiro!</div>';
  }
  function pintaFase() {
    const L = n, t = tempo(L), pode = L < G.save().level;
    $('#fases').innerHTML = `<div class="in">${topo('Fase ' + L)}<div class="fzd"><div class="fzq"></div><div id="fzL">${linhas()}</div>${t ? '' : `<p class="fzp">${pode ? 'Você ainda não tem tempo aqui: vale só sem ajuda.' : 'Você ainda não chegou nesta fase.'}</p>`}</div>
      ${pode ? `<button class="eb g gr" data-a="joga">${t ? 'Jogar de novo' : 'Marcar meu tempo'}</button>${t ? '<button class="eb az gr" data-a="desafia">Desafiar um amigo</button>' : ''}<p class="fzn">Não gasta vida, não usa poder e não dá ouro.</p>` : ''}</div>`;
    $('#fases').scrollTop = 0; $('.fzq').append(pode ? thumb(L, 12) : '?');
  }
  async function abre(L, volta) {
    if (!n && isOpen()) y = $('#fases').scrollTop;
    n = +L; top = null; festa = !!volta; $('#fases').hidden = false; pintaFase(); const id = n;
    try { if (off()) throw 0; await G.records(); const r = await rpc('top_records', { p_level: id }); if (n !== id) return; top = r; } catch (e) { if (n !== id) return; top = 'erro'; }
    if (!isOpen()) return; $('#fzL').innerHTML = linhas();
    if (volta) { vez++; estado = 'velho'; if (festa && volta.novo && top.me && top.me.pos < 4) { G.sfx('star'); G.toast(top.me.pos === 1 ? `Você é o mais rápido da fase ${id}! 🏆` : `${top.me.pos}º lugar na fase ${id}!`, 2400); } }
  }
  const frente = () => { const p = $('#perfil'); if (!p.hidden) p.style.zIndex = 23; };      // aberta a partir do perfil: ele fica por baixo
  function show(k, q) { frente(); aba = k || 'todas'; quem = q || null; n = 0; y = 0; $('#fases').hidden = false; busca(); }
  function close() { $('#fases').hidden = true; vez++; n = 0; if (olho) olho.disconnect(); }
  let direto = false;
  const ACT = {
    volta() { if (n && !direto) { n = 0; if (estado === 'velho' || (!pos && estado !== 'erro')) busca(); else pintaLista(true); } else { direto = false; close(); G.refresh(); } },
    aba(k) { aba = k; y = 0; if (estado === 'erro') busca(); else pintaLista(); },
    abre: L => abre(L), joga() { const L = n; G.challenge({ n: L, solo: true, volta: { aba, quem, direto } }); }, desafia: () => G.share(n, tempo(n)),
    pessoa(t) { const eu = !t || $(`#fases [data-a="pessoa:${t}"]`).classList.contains('me'); Social.openProfile(eu ? null : t, 25); },
  };
  return {
    show, close, isOpen, thumb,
    // abre uma fase direto (Coleção, carta): voltar sai da tela
    fase(L) { frente(); aba = 'todas'; quem = null; pos = null; estado = ''; direto = true; n = 0; abre(L); },
    // voltou de "jogar de novo"
    voltou(L, v, novo) { aba = v.aba; quem = v.quem; direto = v.direto; pos = null; n = 0; abre(L, { novo }); },
    reset() { pos = null; top = null; },
    init(api) {
      G = api;
      $('#fases').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const [a, x] = b.dataset.a.split(':'); G.sfx('tap'); ACT[a](x); });
      $('#btnFases').addEventListener('click', () => { G.save().fzv = 1; G.persist(); G.refresh(); direto = false; show('todas'); });
    },
  };
})();
