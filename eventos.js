'use strict';
// ============================================================
//  EVENTOS: DESAFIO DO DIA, CORRIDA DE FORMIGAS E FIM DE SEMANA
//  >>> NÚMEROS AQUI EM CIMA <<<  (15 vitórias, 24 h, 10 pessoas e a meta da colônia ficam em supabase/etapa9.sql)
// ============================================================
const EVENTOS = {
  corrida: [['1º', 'bau2', 'moedas 300'], ['2º', 'bau1', 'moedas 150'], ['3º', 'bau0', 'moedas 75']],
  corridaSozinho: 'moedas 100',                                  // ninguém entrou e a pessoa fez as 15
  corridaMeta: 15,
  dia: 'moedas 100',
  diaSeguidos: [7, 30],                                          // a cada 7 dias vencidos em seguida, no próprio dia: 30 de mel
  mesPerfeito: 300,                                              // mel de quem ganhou os selos do mês sem falhar nenhum dia
  selos: [[10, 'bau0', 'moedas 150 + gancho 1'], [20, 'bau1', 'moedas 300 + gancho 1 + ima 1'], [30, 'bau3', 'moedas 1000 + gancho 2 + ima 2 + vaga 2']],   // o último vale o mês inteiro em fevereiro
  temas: ['Animais', 'Delícias', 'Jardim', 'Espaço', 'Natureza', 'Fundo do mar', 'Tesouros', 'Pássaros', 'Borboletas', 'Monstrinhos', 'Arte', 'Magia'],     // janeiro a dezembro (desenhos em dia.js)
  migalhas: [2, 3, 5, 8],                                        // fácil, normal, difícil, muito difícil
  migalhasBaus: [[20, 'bau0', 'moedas 30'], [50, 'bau0', 'moedas 60'], [80, 'bau1', 'moedas 120'], [120, 'bau2', 'moedas 300']],
  colonia: [['1 vitória', 'bau0', 'moedas 50'], ['10 vitórias', 'bau1', 'moedas 150'], ['30 vitórias', 'bau2', 'moedas 300']],
};

const Eventos = (() => {
  let G = null, ev = null, evAt = 0, busy = false, fim = null, won = null, vai = false, sel = 0;
  const $ = s => document.querySelector(s), OV = ['corfim', 'diaok', 'selos', 'dia', 'corrida', 'migas', 'meta', 'evts'];
  const mil = n => (+n).toLocaleString('pt-BR'), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const im = (n, c) => Loja.img(n, c), coin = im('moeda', 'co'), face = c => `<span class="fc">${Colony.face(c)}</span>`;
  const MES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const back = '<button class="bk" data-a="close" aria-label="Voltar">‹</button>';
  const bar = (t, w) => `<div class="bar">${back}<b>${t}</b>${w ? `<span class="wal">${w}</span>` : ''}</div>`;
  const br = (p, t) => `<div class="br"><i style="width:${Math.min(100, p)}%"></i><span>${t}</span></div>`;
  const chips = t => Loja.chips(Loja.parse(t));
  const prem = l => `<div class="g3 pr9">${l.map(([t, k, p]) => `<div class="cd"><b>${t}</b>${im(k, 'ch')}<span>${coin}${Loja.parse(p).coins}</span></div>`).join('')}</div>`;
  const MIG = '<svg class="mig" viewBox="0 0 32 32"><path d="M5 19C3 11 9 5 16 5s12 3 12 11-6 12-13 11S6 25 5 19Z" fill="#e8a94c" stroke="#8a5218" stroke-width="2"/><path d="M8 14c2-5 8-7 13-5" fill="none" stroke="#ffe1a0" stroke-width="2.5" stroke-linecap="round"/><g fill="#7a3f12"><circle cx="13" cy="17" r="2.3"/><circle cx="21" cy="14" r="2"/><circle cx="19" cy="22" r="2.2"/></g></svg>';
  const rpc = (f, a = {}) => Online.call(f, a), off = () => !Online.on || (G.save().noSync && !Online.logged);
  const tier = D => D < .3 ? 0 : D < .6 ? 1 : D < .85 ? 2 : 3;

  // ---------- datas (Brasília, hora conferida na internet) ----------
  const DAY = 86400e3, br3 = () => G.now() - 3 * 3600e3;
  const pad = n => String(n).padStart(2, '0'), iso = t => `${t.y}-${pad(t.mo + 1)}-${pad(t.day)}`;
  const fmt = ms => { const m = Math.max(1, Math.ceil(ms / 60000)); return m >= 2880 ? Math.ceil(m / 1440) + ' dias' : m >= 60 ? Math.floor(m / 60) + 'h' + (m % 60 ? pad(m % 60) : '') : m + ' min'; };
  const leftDay = () => DAY - (br3() % DAY);
  function week() {          // sexta-feira deste fim de semana, ou da próxima
    const d = Math.floor(br3() / DAY), dow = (d + 4) % 7, on = dow === 5 || dow === 6 || dow === 0, fri = on ? d - (dow + 2) % 7 : d + (5 - dow);
    return { on, id: fri, kind: Math.abs(((fri - 20819) / 7) % 2), left: (fri + 3) * DAY - br3() };       // 20819 = 2027-01-01, como no servidor
  }

  // ---------- desenhos ----------
  const cache = {};
  function src(n) {
    if (cache[n]) return cache[n];
    const g = levelConfig(n), r = g.rows; let a = 99, b = 0, t = 99, u = 0;
    r.forEach((s, y) => { for (let x = 0; x < s.length; x++) if (s[x] !== '.') { a = Math.min(a, x); b = Math.max(b, x); t = Math.min(t, y); u = Math.max(u, y); } });
    const z = 6, c = document.createElement('canvas'); c.width = (b - a + 1) * z; c.height = (u - t + 1) * z;
    const q = c.getContext('2d');
    for (let y = t; y <= u; y++) for (let x = a; x <= b; x++) if (r[y][x] !== '.') { q.fillStyle = g.pal[r[y][x]]; q.fillRect((x - a) * z, (y - t) * z, z, z); }
    return (cache[n] = { url: c.toDataURL(), name: g.name });
  }
  const art = (n, c = '') => `<img class="px ${c}" src="${src(n).url}" alt="">`;

  // ---------- desafio do dia ----------
  // mel de quem vence no próprio dia: a cada 7 dias seguidos e no mês sem falha (dia feito depois não conta)
  const premDia = x => { const r = Loja.parse(EVENTOS.dia); r.mel = x && x.m || 0; return r; };
  const dnum = i => Date.parse(i + 'T00:00:00Z') / 86400e3;
  function seguidos() { const q = G.save().ds; return q && dnum(iso(G.today())) - q.l <= 1 ? q.n : 0; }
  function melDia(o, q) {
    const s = G.save(), d = dnum(o.iso), a = s.ds; let mel = 0;
    s.ds = { l: d, n: a && a.l === d - 1 ? a.n + 1 : 1 };
    if (s.ds.n % EVENTOS.diaSeguidos[0] === 0) mel += EVENTOS.diaSeguidos[1];
    let n = 0; while (q.d[o.d - n] && q.d[o.d - n].h) n++;
    if (n >= need(2, q) && !q.mp) { q.mp = 1; mel += EVENTOS.mesPerfeito; }
    return mel;
  }
  function unpaid() {        // x.u = venceu mas fechou o jogo antes de pegar o prêmio: paga na volta
    const l = won ? [] : Object.values((G.save().dd || { d: {} }).d).filter(x => x.u);
    if (l.length) { l.forEach(x => delete x.u); payBack(Loja.sum(l.map(x => premDia(x))), 'Desafio do dia'); }
  }
  // desenhos dos desafios vencidos (Coleção e conquistas): ficam para sempre, mesmo quando o mês vira
  function guarda(L) { const s = G.save(); s.dw = s.dw || []; if (!s.dw.includes(L - DAY_BASE)) { s.dw.push(L - DAY_BASE); G.persist(); } }
  function dd() {            // selos do mês. Virou o mês: o que ficou para trás é pago sozinho
    const s = G.save(), k = G.today().key;
    if (!s.dd || s.dd.k !== k) {
      const old = s.dd && EVENTOS.selos.filter((x, i) => stamps(s.dd) >= need(i, s.dd) && !s.dd.got.includes(i)).map(x => Loja.parse(x[2]));
      if (old && old.length && !G.online()) return s.dd;       // só vira com a data conferida
      if (old && old.length) payBack(Loja.sum(old), 'Seus baús de selos do mês passado');
      const t = G.today(); s.dd = { k, n: t.days, d: {}, got: [] }; G.persist();
    }
    return s.dd;
  }
  const stamps = q => Object.values(q.d).filter(x => x.w).length, need = (i, q) => Math.min(EVENTOS.selos[i][0], q.n);
  const lvl = d => dayLevel(G.today().mo + 1, d);
  const dayOf = d => dd().d[d] || { t: 0, p: 0, w: 0 };
  function payBack(r, t) {
    Loja.put(r); G.save().coins += r.coins; G.persist(); Avisos.atrasado(r, t);
  }
  async function playDay(d) {
    if (busy) return; busy = true;
    try {
      if (!(await G.needOnline())) return;
      const t = G.today(); if (d > t.day) { paint('dia'); return; }       // virou o mês no meio
      const x = dayOf(d);      // hoje e os dias que já passaram são livres, quantas vezes quiser
      dd().d[d] = { ...x, t: x.t + 1 }; if (d === t.day) Hoje.add('c'); G.persist(); closeAll(); Social.closeAll();
      G.playDay({ n: lvl(d), d, key: t.key, iso: iso(t), hoje: d === t.day });
    } finally { busy = false; }
  }
  function dayEnd(o, pct, time) {       // time = venceu; null com ajuda
    const s = G.save(), first = pct >= 100, x = s.dd && s.dd.k === o.key ? (s.dd.d[o.d] = s.dd.d[o.d] || { t: 1, p: 0, w: 0 }) : null;
    let prize = false;
    if (x) { x.p = Math.max(x.p, Math.min(100, pct)); if (first && !x.w) { x.w = 1; x.u = 1; prize = true; if (o.hoje) { x.h = 1; x.m = melDia(o, s.dd); Loja.leaves(LOJA.folhas.desafio); } } G.persist(); }
    if (first) guarda(o.n);
    if (first) { won = { ...o, time, prize, mel: prize && x.m || 0, view: null }; }
    if (o.hoje && !off()) rpc('daily_put', { p_day: o.iso, p_pct: Math.min(99, pct), p_won: first, p_ms: first ? time : null }).then(v => { if (ev) ev.daily = v; if (won && first) { won.view = v; if (!$('#diaok').hidden) paint('diaok'); } }).catch(() => {});
    if (first) { show('diaok'); G.sfx('star'); }
  }
  const pctWin = v => v && v.n >= 10 ? Math.max(1, Math.round(v.won / v.n * 100)) : 0;

  // ---------- fim de semana ----------
  function mg() {
    const s = G.save(), w = week();
    if (s.mg && (s.mg.w !== w.id || !w.on) && G.online()) {
      const left = EVENTOS.migalhasBaus.filter((x, i) => s.mg.n >= x[0] && !s.mg.got.includes(i)).map(x => Loja.parse(x[2]));
      s.mg = null; if (left.length) payBack(Loja.sum(left), 'Baús da Caça às migalhas'); G.persist();
    }
    if (!s.mg && w.on && w.kind === 0) s.mg = { w: w.id, n: 0, got: [] };
    return s.mg;
  }
  function win(D) { const w = week(); if (!w.on || w.kind !== 0) return 0; const q = mg(), k = EVENTOS.migalhas[tier(D)]; if (!q) return 0; q.n += k; return k; }

  // ---------- servidor ----------
  async function sync(force) {
    if (off() || (!force && ev && Date.now() - evAt < 180000)) return;
    ev = await rpc('events'); evAt = Date.now();
    const me = ev.race && ev.race.rows.find(r => r.me);
    if (me && (ev.race.over || me.w >= EVENTOS.corridaMeta) && !fim) { const rows = ev.race.rows; fim = await rpc('race_claim'); if (fim) { fim.rows = rows; G.save().rf = fim; G.persist(); ev.race = null; tryFim(); } }
    G.refresh(); OV.forEach(id => { if (!$('#' + id).hidden && !['corfim', 'diaok'].includes(id)) paint(id); });
  }
  const load = force => sync(force).catch(() => {});
  function tryFim() { fim = G.save().rf || null; if (!fim || !$('#corfim').hidden) return; if (!G.free() && $('#evts').hidden && $('#corrida').hidden) { setTimeout(tryFim, 1200); return; } show('corfim'); G.sfx('win'); }
  const finPrize = () => fim.n === 1 ? (fim.w >= EVENTOS.corridaMeta ? EVENTOS.corridaSozinho : '') : fim.pos <= 3 && fim.w > 0 ? EVENTOS.corrida[fim.pos - 1][2] : '';

  // ---------- telas ----------
  const semNet = '<div class="vz"><b>Sem conexão</b><small>Os eventos precisam de internet.</small><button class="bt y" data-a="again">Tentar de novo</button></div>';
  function seq7() {      // 7 dias seguidos valem mel
    const [N, q] = EVENTOS.diaSeguidos, n = seguidos(), t = G.today(), ok = !!(dd().d[t.day] || {}).h, k = n % N || (n && ok ? N : 0);
    return `<div class="cd sq7"><div class="cqt"><b>7 dias seguidos</b><span>${Loja.mel}${q}</span></div><div class="d7">${Array.from({ length: N }, (_, i) => `<i class="${i < k ? 'on' : i === k && !ok ? 'hj' : ''}">${i < k ? '✓' : i + 1}</i>`).join('')}</div><small>Só conta o desafio vencido no próprio dia.</small></div>`;
  }
  const R = {
    evts() {
      const t = G.today(), x = dayOf(t.day), w = week(), r = ev && ev.race, i = r ? r.rows.findIndex(q => q.me) : -1, q = mg(), c = ev && ev.col, M = EVENTOS.corridaMeta;
      const we = kind => kind === 0 ? [MIG.replace('mig', 'mig gg'), 'Caça às migalhas', 'Junte migalhas e abra 4 baús', 'migas', 'la'] : [im('bau3', 'q1 t'), 'Meta da colônia', 'Todos os jogadores juntos', 'meta', 'ro9'];
      const a = we(w.kind), nx = w.on ? we(1 - w.kind) : null;
      const card = (a, em, extra, on) => `<${on ? `button data-a="ir:${a[3]}"` : 'div'} class="ev ${a[4]}${on ? '' : ' of9'}">${a[0]}<div class="fx"><em>${em}</em><b>${a[1]}</b><small>${a[2]}</small>${extra}</div></${on ? 'button' : 'div'}>`;
      return `<div class="in">${bar('Eventos')}
      <button class="ev az" data-a="ir:dia">${art(lvl(t.day), 'q1')}<div class="fx"><em>Termina em ${fmt(leftDay())}</em><b>Desafio do dia</b><small>Uma fase extrema, igual para todos</small>${x.w ? '<span class="bt y">Vencido ✓</span>' : x.t ? br(x.p, x.p + '%') : '<span class="bt g">Jogar</span>'}</div></button>
      <button class="ev ve" data-a="ir:corrida"><div class="trio">${face(1)}${face(0)}${face(2)}</div><div class="fx">${r ? `<em>Termina em ${fmt(r.left * 1000)}</em>` : ''}<b>Corrida de formigas</b>${r ? `<small>${r.rows.length > 1 ? `Você está em ${i + 1}º de ${r.rows.length}` : 'Você contra o relógio'}</small>${br(r.rows[i].w / M * 100, `${r.rows[i].w} / ${M} vitórias`)}` : ev && !ev.can ? '<small>A próxima abre amanhã</small>' : '<small>Contra jogadores de verdade</small><span class="bt g">Entrar</span>'}</div></button>
      ${w.on ? card(a, 'Só até domingo', w.kind === 0 ? br(q ? q.n / 1.2 : 0, `${q ? q.n : 0} / 120`) : c ? br(c.total / c.target * 100, `${mil(c.total)} / ${mil(c.target)}`) : '', true) : card(a, 'Começa na sexta', '', false)}
      ${nx ? card(nx, 'Próximo fim de semana', '', false) : ''}</div>`;
    },
    corrida() {
      const r = ev && ev.race, M = EVENTOS.corridaMeta;
      if (!ev) return `<div class="in">${bar('Corrida')}${vai ? '<div class="vz"><b>Carregando…</b></div>' : semNet}</div>`;
      if (!r) return `<i class="ray r2"></i><div class="in cen">${bar('')}<div class="ttl">Corrida de formigas</div><div class="sub">Você contra até 9 jogadores de verdade</div>${im('trofeu', 'xl tr9')}
        <div class="pan"><div class="ps9"><div><i>1</i>Entre na corrida</div><div><i>2</i>Vença fases normais</div><div><i>3</i>Chegue primeiro a ${M} vitórias</div></div>${prem(EVENTOS.corrida)}<div class="see2">Dura 24 horas. Uma corrida por dia.</div>${ev.can ? '<button class="bt g l" data-a="entrar">Entrar na corrida</button>' : '<button class="bt g l" disabled>A próxima abre amanhã</button>'}</div></div>`;
      const n = r.rows.length, solo = n === 1;
      return `<div class="in">${bar('Corrida', fmt(r.left * 1000))}<div class="cd av">${solo && !r.open ? `Ninguém entrou. Vença <b>${M} fases</b> a tempo e o baú é seu!` : `Quem vencer <b>${M} fases</b> primeiro ganha!`}</div>
        <div class="pista">${r.rows.map(q => `<button class="ra9${q.me ? ' me' : ''}" data-a="perfil:${q.t}"><div class="tk"><i style="width:${q.w / M * 100}%"></i><span class="cn" style="left:calc(${q.w / M} * (100% - 40u9))">${face(q.c)}</span></div><div class="nl"><b>${esc(q.me ? G.save().name || 'Você' : q.n)}</b><em>${q.w}</em></div></button>`.replace('40u9', '40 * var(--u)')).join('')}</div>
        ${r.open && n < 10 ? `<div class="see3 esp">${solo ? 'Outros jogadores podem entrar na primeira hora. Já pode correr!' : 'Ainda pode entrar mais gente'}</div>` : ''}
        ${solo && !r.open ? `<div class="cd av">${im('bau1', 'ch')}${coin}${Loja.parse(EVENTOS.corridaSozinho).coins}</div>` : prem(EVENTOS.corrida)}<button class="bt g l" data-a="jogar">Jogar fase ${G.save().level}</button></div>`;
    },
    corfim() {
      if (!fim) return ''; const p = finPrize(), l = fim.rows.slice(0, 3), solo = fim.n === 1;
      const pod = i => { const q = l[i]; return `<div class="po p${i}">${q ? `<div class="fa">${i === 0 ? im('trofeu', 'kc') : ''}${face(q.c)}</div><b>${esc(q.me ? G.save().name || 'Você' : q.n)}</b><small>${q.w} vitórias</small>` : ''}<div class="st2">${i + 1}</div></div>`; };
      return `<i class="ray r2"></i><div class="in cen"><div class="ttl">${solo ? (p ? 'Chegou a tempo!' : 'O tempo acabou') : fim.pos + 'º lugar!'}</div><div class="sub">${!solo && fim.w >= EVENTOS.corridaMeta ? 'Você cruzou a chegada!' : 'Corrida terminada'}</div>${solo ? im(p ? 'trofeu' : 'trofeu-bronze', 'xl tr9') : `<div class="pods p9w">${pod(1)}${pod(0)}${pod(2)}</div>`}
        <div class="pan">${p ? `<div class="its">${im(solo ? 'bau1a' : EVENTOS.corrida[fim.pos - 1][1] + 'a', 'bw9')}${chips(p)}</div>` : `<div class="pos">${fim.w} vitórias</div>`}<button class="bt g l" data-a="fim">${p ? 'Pegar prêmio' : 'Continuar'}</button><div class="see2">Tem corrida nova todo dia</div></div></div>`;
    },
    dia() {
      const t = G.today(), d = Math.min(sel || t.day, t.day), hoje = d === t.day, x = dayOf(d), n = lvl(d), v = hoje && ev && ev.daily, p = pctWin(v);
      return `<div class="in">${bar('Desafio do dia', hoje ? fmt(leftDay()) : `Dia ${d}`)}<div class="tema">${MES[t.mo]} · <b>Tema: ${EVENTOS.temas[t.mo]}</b></div><div class="qdw"><button class="set9" data-a="irdia:${d - 1}" aria-label="Dia anterior"${d > 1 ? '' : ' disabled'}>‹</button><div class="qd">${art(n)}</div><button class="set9" data-a="irdia:${d + 1}" aria-label="Próximo dia"${hoje ? ' disabled' : ''}>›</button></div><div class="nome9">${esc(src(n).name)} <i class="df v">Extrema</i></div>
        <div class="cd mt9"><div class="cqt"><b>${hoje ? 'Seu melhor hoje' : 'Seu melhor'}</b><span>${x.p}%</span></div>${br(x.p, '')}<small>${p ? `${p} de cada 100 pessoas conseguiram` : x.w ? 'Você conseguiu!' : hoje ? 'Será que você consegue?' : 'Este selo ainda dá para ganhar!'}</small></div>
        <div class="two tn"><button class="cd" data-a="ir:selos">${art(n, 'mini9')}<b>${x.w ? 'Selo ganho ✓' : 'Selo do dia'}</b></button><div class="cd">${im('moedas1', 'md')}<b>${x.w ? 'Prêmio pego ✓' : Loja.parse(EVENTOS.dia).coins + ' de ouro'}</b></div></div>
        ${seq7()}<button class="bt g l" data-a="jogardia:${d}">${x.w ? 'Jogar de novo' : x.t ? 'Tentar de novo' : hoje ? 'Jogar' : 'Jogar o dia ' + d}</button><div class="see3">${x.w ? 'Você já venceu. Jogue de novo quando quiser!' : 'Tente quantas vezes quiser. Não gasta vidas.'}</div></div>`;
    },
    diaok() {
      const o = won; if (!o) return ''; const v = o.view, p = pctWin(v);
      return `<i class="ray r2"></i><div class="in cen"><div class="ttl">Extrema vencida!</div><div class="sub">Desafio de ${o.d} de ${MES[G.today().mo].toLowerCase()}</div><div class="selo9">${art(o.n)}</div><div class="pan"><div class="pos">${p ? `Só <b>${p}%</b> conseguiram` : 'Selo do dia ganho!'}</div>
        <div class="nu9"><div><b>${o.time ? G.clock(o.time) : '✓'}</b><small>${o.time ? 'seu tempo' : 'venceu com ajuda'}</small></div>${v && v.pos && o.time ? `<div><b>${v.pos}º</b><small>mais rápido de hoje</small></div>` : ''}</div>${o.prize ? `<div class="its">${Loja.chips(premDia({ m: o.mel }))}${o.hoje ? Loja.folha(LOJA.folhas.desafio) : ''}</div>` : ''}<button class="bt g l" data-a="diafim">${o.prize ? 'Pegar prêmio' : 'Continuar'}</button><button class="bt y l s2" data-a="mostrar">Mostrar para os amigos</button></div></div>`;
    },
    selos() {
      const t = G.today(), q = dd(), k = stamps(q), top = need(2, q);
      return `<div class="in">${bar(MES[t.mo], k + (k === 1 ? ' selo' : ' selos'))}<div class="tema">Tema: ${EVENTOS.temas[t.mo]}</div><div class="cal9">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(d => `<u>${d}</u>`).join('')}${'<s></s>'.repeat(t.first)}${Array.from({ length: t.days }, (_, i) => i + 1).map(d => { const w = q.d[d] && q.d[d].w; return `<button data-a="dia:${d}"${d > t.day ? ' disabled' : ''} class="${w ? 'on' : d === t.day ? 'hj' : d < t.day ? 'pd' : ''}">${w ? art(lvl(d)) : d}</button>`; }).join('')}</div>
        <div class="leg9">Pode jogar qualquer dia que já passou. É só tocar nele!</div><div class="tt">Prêmios do mês</div><div class="cd pm9">${br(k / top * 100, `${k} de ${top} selos`)}<div class="passos">${EVENTOS.selos.map(([, b], i) => { const g = q.got.includes(i), c = !g && k >= need(i, q); return `<button data-a="bau:${i}" class="${g ? 'ok3 pg' : c ? 'ok3 pode' : 'ok3'}">${im(g ? b + 'a' : b)}<b>${g ? 'Aberto ✓' : c ? 'Abrir!' : need(i, q) + ' selos'}</b></button>`; }).join('')}</div></div>
        <div class="mini2">${im('trofeu', 'tf s9')}<div><b>Troféu ${EVENTOS.temas[t.mo]}</b><br>Com ${top} selos. Fica no seu perfil para sempre.</div></div><div class="mini2">${im('mel', 's9')}<div><b>Mês sem falhar: ${EVENTOS.mesPerfeito} de mel</b><br>Vença cada desafio no próprio dia.</div></div></div>`;
    },
    migas() {
      const q = mg() || { n: 0, got: [] }, w = week();
      return `<div class="in">${bar('Migalhas', fmt(w.left))}<div class="cd av mg9">${MIG}<div><b>${q.n} migalhas</b><small>Cada vitória deixa migalhas no chão</small></div></div>
        ${EVENTOS.migalhasBaus.map(([n, k, p], i) => { const g = q.got.includes(i), c = !g && q.n >= n; return `<div class="mk9 k${g ? 2 : c ? 1 : 0}">${im(g ? k + 'a' : k)}<div class="fx"><b>${n} migalhas</b><small>${coin}${Loja.parse(p).coins}</small></div>${g ? '<em>✓</em>' : c ? `<button class="bt g s" data-a="miga:${i}">Abrir</button>` : `<span class="fl9">faltam ${n - q.n}</span>`}</div>`; }).join('')}
        <div class="tt">Quanto cada fase deixa</div><div class="g4 mg3">${[['Fácil', 'e'], ['Normal', 'n'], ['Difícil', 'h'], ['Muito', 'v']].map(([t, c], i) => `<div class="cd"><i class="df ${c}">${t}</i><span>${MIG}${EVENTOS.migalhas[i]}</span></div>`).join('')}</div><button class="bt g l" data-a="jogar">Jogar fase ${G.save().level}</button></div>`;
    },
    meta() {
      const c = ev && ev.col, w = week(); if (!c) return `<div class="in">${bar('Meta da colônia')}${semNet}</div>`;
      const ok = c.total >= c.target, a = [1, 10, 30].filter(n => c.mine >= n).length, can = ok && a > c.got;
      return `<div class="in">${bar('Meta da colônia', fmt(w.left))}<div class="glb"><i class="ray r2"></i><div class="fila9">${[2, 0, 3, 1, 5].map(face).join('')}</div>${im(ok ? 'bau3a' : 'bau3', 'xl b9')}</div>
        <div class="cd mt9"><div class="cqt"><b>Vitórias de todo mundo</b><span>${Math.min(100, Math.floor(c.total / c.target * 100))}%</span></div>${br(c.total / c.target * 100, `${mil(c.total)} / ${mil(c.target)}`)}</div>
        <div class="nu9 es"><div><b>${mil(c.mine)}</b><small>${c.mine === 1 ? 'sua vitória' : 'suas vitórias'}</small></div><div><b>${mil(c.n)}</b><small>${c.n === 1 ? 'formiga ajudando' : 'formigas ajudando'}</small></div></div>
        <div class="tt">${ok ? 'A colônia conseguiu!' : 'Se todos chegarem lá'}</div>${prem(EVENTOS.colonia)}${can ? '<button class="bt g l" data-a="colonia">Abrir meus baús</button>' : '<button class="bt g l" data-a="jogar">Ajudar a colônia</button>'}<button class="bt y l s2" data-a="amigos">Chamar amigos</button></div>`;
    },
  };
  function paint(id) { const el = $('#' + id), y = el.scrollTop; el.innerHTML = R[id](); el.scrollTop = y; if (id === 'corrida') el.classList.toggle('fogo', !!(ev && !ev.race)); }
  function show(id, d) { const el = $('#' + id); if (id === 'dia') sel = d || 0; el.hidden = false; paint(id); el.scrollTop = 0; if (['evts', 'corrida', 'meta', 'dia'].includes(id)) { vai = true; sync(id !== 'evts').catch(() => {}).finally(() => { vai = false; if (!$('#' + id).hidden && !ev) paint(id); }); } }
  function closeAll() { OV.forEach(id => { $('#' + id).hidden = true; }); }
  async function act(f) { if (busy) return; busy = true; try { await f(); } catch (e) { G.toast(navigator.onLine === false ? 'Conecte-se à internet para isso' : 'Não deu certo. Tente de novo.', 1800); } busy = false; }
  const give = (r, el) => new Promise(ok => { G.sfx('win'); Loja.give(r, el, ok); });
  const ACT = {
    close(_, el) { el.closest('.lj').hidden = true; if (!$('#evts').hidden) paint('evts'); if (!$('#dia').hidden) paint('dia'); G.refresh(); },
    again() { load(true).then(() => OV.forEach(id => { if (!$('#' + id).hidden) paint(id); })); },
    ir: id => act(async () => { if (!(await G.needOnline())) return; if (off() && (id === 'corrida' || id === 'meta')) { Social.show('amigos'); return; } show(id); }),
    entrar: () => act(async () => { if (!(await G.sync()) && !Online.has) throw 0; ev.race = await rpc('race_join'); ev.can = false; G.sfx('star'); paint('corrida'); $('#corrida').scrollTop = 0; G.refresh(); }),
    jogar() { closeAll(); G.play(); },
    perfil: t => Social.openProfile(t),
    jogardia: d => playDay(+d),
    irdia(d) { sel = +d; paint('dia'); },
    dia(d) { sel = +d; $('#dia').hidden = false; paint('dia'); $('#selos').hidden = true; $('#dia').scrollTop = 0; },
    bau: (i, el) => act(async () => {
      const q = dd(), x = EVENTOS.selos[i]; if (q.got.includes(+i)) return;
      if (stamps(q) < need(+i, q)) { const b = document.createElement('div'); b.className = 'lj-mini'; b.innerHTML = `<div class="its">${chips(x[2])}</div>`; G.showModal({ title: `Baú de ${need(+i, q)} selos`, extra: b, cls: 'top', text: '', buttons: [{ label: 'Entendi', onClick: G.hideModal }] }); return; }
      q.got.push(+i); if (+i === 2) { const s = G.save(); (s.tm = s.tm || []).push(q.k); } G.persist(); G.soon(); await give(Loja.parse(x[2]), el); paint('selos');
    }),
    miga: (i, el) => act(async () => { const q = mg(), x = EVENTOS.migalhasBaus[i]; if (!q || q.got.includes(+i) || q.n < x[0]) return; q.got.push(+i); G.persist(); await give(Loja.parse(x[2]), el); if (!$('#migas').hidden) paint('migas'); }),
    colonia: (_, el) => act(async () => { const n = await rpc('colony_claim'), l = []; n.forEach((k, i) => { for (; k > 0; k--) l.push(Loja.parse(EVENTOS.colonia[i][2])); }); if (l.length) await give(Loja.sum(l), el); await sync(true); }),
    amigos: () => Social.show('convite'),
    fim: (_, el) => act(async () => { const p = finPrize(); delete G.save().rf; G.persist(); if (p) await give(Loja.parse(p), el); fim = null; $('#corfim').hidden = true; if (!$('#evts').hidden) paint('evts'); G.refresh(); }),
    diafim: (_, el) => act(async () => { const o = won; if (o && o.prize) { o.prize = false; const x = G.save().dd.d[o.d]; if (x) delete x.u; G.persist(); await give(premDia({ m: o.mel }), el); } won = null; $('#diaok').hidden = true; G.hubNow(); show('evts'); show('selos'); }),
    mostrar: () => act(async () => {
      const o = won, p = pctWin(o.view), url = location.origin + location.pathname + '#dia';
      const text = `Venci a fase extrema ${o.hoje ? 'de hoje' : `do dia ${o.d}`} no Formigueiro! 🐜${o.time ? ' Meu tempo: ' + G.clock(o.time) + '.' : ''}${p ? ` Só ${p}% conseguiram.` : ''} Duvido você passar:`;
      if (navigator.share) { try { await navigator.share({ text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      await G.copy(text + ' ' + url); G.toast('Copiado! Cole na conversa 🐜', 1900);
    }),
  };
  function init(api) {
    G = api;
    [...EVENTOS.corrida, ...EVENTOS.selos, ...EVENTOS.migalhasBaus, ...EVENTOS.colonia].forEach(x => Loja.parse(x[2]));
    OV.forEach(id => $('#' + id).addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const [a, x] = b.dataset.a.split(':'); G.sfx('tap'); ACT[a](x, b); }));
    setInterval(() => { if (document.hidden) return; if (!$('#corrida').hidden && ev && ev.race) load(true); else if (!$('#meta').hidden) load(true); }, 45000);
  }
  function openLink() { if (location.hash !== '#dia') return; history.replaceState(null, '', location.pathname + location.search); const go = () => { if (!G.free()) { setTimeout(go, 1000); return; } act(async () => { if (await G.needOnline()) { show('evts'); show('dia'); } }); }; go(); }
  return {
    init, show, closeAll, win, dayEnd, MIG,
    boot() { fim = G.save().rf || null; tryFim(); openLink(); window.addEventListener('hashchange', openLink); },
    after: async won => { await sync(won); if (ev && ev.colp && !(ev.col && $('#meta').hidden === false)) { if (!ev.col) { const n = await rpc('colony_claim'), l = []; n.forEach((k, i) => { for (; k > 0; k--) l.push(Loja.parse(EVENTOS.colonia[i][2])); }); if (l.length) payBack(Loja.sum(l), 'A Meta da colônia foi batida'); ev.colp = false; } } },
    start(id) { act(async () => { if (await G.needOnline()) show(id); }); },
    reset() { ev = null; evAt = 0; }, MES, tick() { unpaid(); const q = G.save().dd; if (q) Object.keys(q.d).forEach(d => { if (q.d[d].w) guarda(dayLevel(+q.k.split('-')[1], +d)); }); if (G.online()) { dd(); mg(); } },
    // pop-up de abertura: o evento que está valendo agora
    destaque() {
      if (!G.online() || off()) return null; const w = week(), falta = `Termina em ${fmt(w.left)}`;
      if (w.on && w.kind === 0) return { cor: 'lr', t: 'Caça às migalhas', falta, img: MIG, d: 'Vença fases, junte migalhas e abra 4 baús.', chips: Loja.chips(Loja.sum(EVENTOS.migalhasBaus.map(x => Loja.parse(x[2])))), bt: 'Participar', tela: 'migas' };
      if (w.on) return { cor: 'lr', t: 'Meta da colônia', falta, img: im('bau3'), d: 'Todos os jogadores juntos. Bateu a meta, todo mundo ganha!', chips: Loja.chips(Loja.sum(EVENTOS.colonia.map(x => Loja.parse(x[1 + 1])))), bt: 'Participar', tela: 'meta' };
      const t = G.today(), q = dayOf(t.day); if (q.w) return { cor: 'vr', t: 'Corrida de formigas', falta: '', img: im('trofeu'), d: 'Você contra até 9 jogadores de verdade. O 1º lugar ganha:', chips: Loja.chips(Loja.parse(EVENTOS.corrida[0][2])), bt: 'Quero correr', tela: 'corrida' };
      return { cor: 'vr', t: 'Desafio do dia', falta: `Tema: ${EVENTOS.temas[t.mo]}`, img: im('bau2'), d: 'Um desenho novo todo dia. Vença hoje e ganhe:', chips: Loja.chips(Loja.parse(EVENTOS.dia)), bt: 'Ver o desafio', tela: 'dia' };
    },
    isOpen: () => OV.some(id => !$('#' + id).hidden),
    dot() { if (!G.online()) return false; const t = G.today(), s = G.save(), q = s.dd && s.dd.k === t.key ? s.dd : null; return !(q && q.d[t.day]) || !!(q && EVENTOS.selos.some((x, i) => stamps(q) >= need(i, q) && !q.got.includes(i))) || !!(s.mg && EVENTOS.migalhasBaus.some((x, i) => s.mg.n >= x[0] && !s.mg.got.includes(i))) || !!(ev && ev.colp); },
  };
})();
