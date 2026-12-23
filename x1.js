'use strict';
// ============================================================
//  X1 AO VIVO: rank, busca, partida e ranking
//  >>> NÚMEROS AQUI EM CIMA <<<  (pontos, busca e regras da partida ficam no servidor: supabase/etapa10.sql)
// ============================================================
const X1C = {
  fase: 20,                                  // libera nesta fase (mudar também em x1_cfg('level') no servidor)
  vitoria: 15, vitoriasPagas: 10,            // ouro por vitória e quantas por dia
  bau: { vitorias: 3, premio: 'moedas 100' },
  ranks: [['Bronze', 'moedas 300'], ['Prata', 'mel 10 + moedas 800'], ['Ouro', 'mel 30 + moedas 1500'], ['Diamante', 'mel 60 + moedas 3000'], ['Lenda', 'mel 100 + moedas 5000']],
  top: [500, 300, 200, 100, 100, 100, 100, 100, 100, 100],      // mel do 1º ao 10º do mês
  primeiro: [[1, '0 ou 1 vitória', 0], [3, '2 ou 3', 200], [5, '4 ou 5', 500], [7, '6 ou 7', 700], [9, '8 ou 9', 1000], [10, '10 de 10', 1200]],
  emotes: ['👏', '😂', '😱', '🔥'],
  aviso: 2500,                               // de quanto em quanto tempo o celular conversa com o servidor (ms)
};

const X1 = (() => {
  let G = null, me = null, M = null, kind = 'g', board = {}, find = null, busy = false, ghostTick = 0;
  const $ = s => document.querySelector(s);
  let log = null;
  const OV = ['x1', 'x1b', 'x1v', 'x1f', 'x1r', 'x1k', 'x1p', 'x1l'];
  const mil = n => (+n).toLocaleString('pt-BR');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const rpc = (f, a = {}) => Online.call('x1_' + f, a);
  const off = () => G.save().noSync && !Online.logged;
  const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

  // ---------- rank ----------
  const rk = p => Math.min(4, Math.floor(p / 500));
  const div = p => p >= 2000 ? 0 : Math.floor(p % 500 / 100) + 1;
  const nome = p => p == null ? 'Sem rank' : X1C.ranks[rk(p)][0] + (div(p) ? ' ' + div(p) : '');
  const dentro = p => p >= 2000 ? p - 2000 : p % 100;
  const COR = [['#ffd2a0', '#c9742f', '#6f3510', '#f3b077'], ['#ffffff', '#a9b7c9', '#4f5d74', '#dfe8f3'], ['#fff3a8', '#f3a712', '#8a4c00', '#ffd84d'], ['#e4feff', '#35c4ee', '#0b5488', '#8debff'], ['#f7c9ff', '#9a3df0', '#3c0f86', '#d58bff'], ['#cfc4ee', '#8b7cc0', '#4a3b86', '#b3a6dc']];
  let uid = 0;
  function emb(p, w, semNum) {      // brasão do rank; p null = ainda sem rank
    const n = p == null ? 5 : rk(p), d = p == null || semNum ? 0 : div(p), [a, b, c, m] = COR[n], i = 'x1g' + (++uid);
    const asa = n >= 2 && n < 5 ? [[-1, 26], [1, 94]].map(([s, x]) => [[78, 20, 8], [62, 25, 15], [46, 28, 23]].map(([y, l, h]) => `<path d="M${x} ${y} q${s * 18} -6 ${s * l} ${-h} q${-s * 2} ${h / 2 + 4} ${-s * (l - 2)} ${h + 17} z" fill="url(#${i}m)" stroke="${c}" stroke-width="2.5" stroke-linejoin="round"/>`).join('')).join('') : '';
    const cor = n === 3 || n === 4 ? `<path d="M38 24 L34 2 L48 13 L60 -4 L72 13 L86 2 L82 24 Z" fill="url(#${i}o)" stroke="#8a4c00" stroke-width="2.5" stroke-linejoin="round"/><circle cx="60" cy="14" r="4" fill="#ff4b6b" stroke="#8a4c00" stroke-width="1.5"/>` : '';
    const mio = n === 5 ? `<text x="60" y="82" text-anchor="middle" font-size="56" font-weight="900" fill="${c}" font-family="Nunito,Segoe UI">?</text>` :
      `<g fill="${c}" stroke="${c}" stroke-linecap="round"><g fill="none" stroke-width="3.4"><path d="M52 58L40 50M52 63H37M52 68L41 78M68 58L80 50M68 63H83M68 68L79 78M56 42L49 33M64 42L71 33"/></g><ellipse cx="60" cy="79" rx="11" ry="13"/><ellipse cx="60" cy="61" rx="7.5" ry="8"/><circle cx="60" cy="47" r="8.5"/></g><ellipse cx="56" cy="74" rx="3.5" ry="5" fill="#fff" opacity=".35"/><circle cx="57" cy="45" r="2.6" fill="#fff" opacity=".45"/>`;
    const fita = d ? `<path d="M28 98 L14 100 L20 109 L14 119 L32 117z M92 98 L106 100 L100 109 L106 119 L88 117z" fill="#8f1330"/><path d="M26 95 Q60 105 94 95 V117 Q60 127 26 117Z" fill="#e5304f" stroke="#7d0d28" stroke-width="2.5"/><text x="60" y="119" text-anchor="middle" font-size="19" font-weight="900" fill="#fff" font-family="Nunito,Segoe UI">${d}</text>` : '';
    return `<svg class="emb" style="width:calc(${w}*var(--u))" viewBox="-10 -8 140 138"><defs><linearGradient id="${i}m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${m}"/><stop offset="1" stop-color="${b}"/></linearGradient><linearGradient id="${i}i" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${m}"/><stop offset="1" stop-color="${b}"/></linearGradient><linearGradient id="${i}o" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3a8"/><stop offset="1" stop-color="#f09a12"/></linearGradient></defs>${asa}${cor}<path d="M60 14 L100 26 V62 C100 88 82 104 60 114 C38 104 20 88 20 62 V26 Z" fill="url(#${i}m)" stroke="${c}" stroke-width="4" stroke-linejoin="round"/><path d="M60 25 L90 34 V62 C90 82 77 94 60 102 C43 94 30 82 30 62 V34 Z" fill="url(#${i}i)" stroke="${c}" stroke-opacity=".55" stroke-width="2"/><path d="M60 25 L90 34 V46 Q62 44 30 62 V34Z" fill="#fff" opacity=".28"/>${mio}${fita}</svg>`;
  }
  const LOCK = '<svg class="cad" viewBox="0 0 40 46"><path d="M10 21V14a10 10 0 0 1 20 0v7" fill="none" stroke="#5a4a20" stroke-width="9"/><path d="M10 21V14a10 10 0 0 1 20 0v7" fill="none" stroke="#e8edf5" stroke-width="5"/><rect x="4" y="19" width="32" height="25" rx="6" fill="#ffc233" stroke="#7a4b00" stroke-width="2.5"/><rect x="7" y="22" width="26" height="6" rx="3" fill="#fff" opacity=".5"/><circle cx="20" cy="31" r="3.6" fill="#7a4b00"/><path d="M20 31v7" stroke="#7a4b00" stroke-width="3.4" stroke-linecap="round"/></svg>';
  const av = (c, s, cls, tag = cls === 'faz1' ? 'me' : '') => tag ? Visual.face(c, tag, 'av1 vq', `width:calc(${Math.round(s * 1.1)}*var(--u));height:calc(${Math.round(s * 1.1 * 1.078)}*var(--u))`) : `<span class="av1 ${cls}" style="width:calc(${s}*var(--u));height:calc(${s}*var(--u))">${Colony.face(c || 0)}</span>`;
  const eu = () => G.save().name || 'Você', cor = () => G.save().color || 0;
  const im = (n, c) => Loja.img(n, c);
  const prem = s => { const r = Loja.parse(s); return (r.mel ? `<span class="it1">${im('mel')}<b>${mil(r.mel)}</b></span>` : '') + (r.coins ? `<span class="it1">${im('moeda')}<b>${mil(r.coins)}</b></span>` : ''); };
  const dias = () => { const t = G.today(), d = t.days - t.day + 1; return `<span class="fal1">${im('relogio')}${d === 1 ? 'Último dia' : `Faltam ${d} dias`}</span>`; };
  const bar = (t, r = '', a = 'close') => `<div class="bar1"><button class="bk1" data-a="${a}" aria-label="Voltar">‹</button><b>${t}</b>${r}</div>`;
  const barra = (pc, t, s = '', nv = '') => `<div class="br1 ${s}"><i style="width:${pc}%"></i>${nv}<span>${t}</span></div>`;
  const bt = (t, c, a, x) => `<button class="bt1 ${c}" data-a="${a}">${t}${x ? `<small>${x}</small>` : ''}</button>`;
  const carteira = () => `<span class="fal1 car" data-c>${im('moeda')}<b>${mil(G.shown())}</b></span>`;

  // ---------- números do dia ----------
  function day() {
    const s = G.save(), t = G.today(), k = t.key + '-' + t.day;
    if (!s.x1 || s.x1.k !== k) s.x1 = { k, w: 0, pg: 0, bau: false, last: s.x1 ? s.x1.last : 0, pts: s.x1 ? s.x1.pts : null, on: !!(s.x1 && s.x1.on), pz: (s.x1 && s.x1.pz) || [] };
    return s.x1;
  }
  const aberto = () => G.save().level >= X1C.fase;
  const bauOk = () => { const d = day(); return d.w >= X1C.bau.vitorias && !d.bau; };
  const vit = h => h.split('v').length - 1;

  // ---------- telas ----------
  const wait = '<div class="vz1"><i class="gira"></i></div>', nonet = `<div class="vz1"><b>Sem conexão</b><small>O x1 precisa de internet</small>${bt('Tentar de novo', 'a', 'again')}</div>`;
  const R = {
    x1() {
      const topo = bar('x1 ao vivo', dias());
      if (off()) return `<div class="in">${topo}<div class="vz1"><b>Você apagou seus dados do servidor</b><small>Para jogar o x1, ative de novo em Amigos.</small></div></div>`;
      if (me === 'erro') return `<div class="in">${topo}${nonet}</div>`;
      if (!me) return `<div class="in">${topo}${wait}</div>`;
      const d = day(), p = me.pts, h = me.hist || '';
      let mio;
      if (p == null) mio = `${emb(null, 128)}<h1>Descubra seu rank</h1><div class="dez1">${Array.from({ length: 10 }, (_, i) => `<i class="${h[i] ? 'kq1' + h[i] : ''}">${h[i] === 'v' ? '✓' : h[i] === 'd' ? '✗' : ''}</i>`).join('')}</div><p>${h.length ? `Faltam <b>${10 - h.length}</b> ${h.length === 9 ? 'partida' : 'partidas'}` : 'Jogue <b>10 partidas</b> para ganhar seu rank'}</p>`;
      else if (p >= 2000) mio = `${emb(p, 134)}<h1>Lenda</h1><div class="len1">${mil(p - 2000)} pontos</div><p>Você está entre os melhores do jogo</p>`;
      else { const f = Math.ceil((100 - p % 100) / 30); mio = `${emb(p, 134)}<h1>${nome(p)}</h1>${barra(p % 100, `${p % 100} / 100`)}<p>${f === 1 ? 'Falta <b>1 vitória</b>' : `Faltam <b>${f} vitórias</b>`} para o ${nome(p - p % 100 + 100)}</p>`; }
      const b = X1C.bau, w = Math.min(b.vitorias, d.w);
      const pz = d.pz.length ? bt(`Pegar prêmio de ${MES[+d.pz[0].m.split('-')[1] - 1]}`, 'y pula', 'premio') : '';
      return `<div class="in">${topo}${pz}<button class="palco1" data-a="ranks"><i class="ray1"></i>${mio}</button>
        <button class="nus1" data-a="partidas"><div><b>${mil(me.g)}</b>${me.g === 1 ? 'partida' : 'partidas'}</div><div><b>${mil(me.w)}</b>${me.w === 1 ? 'vitória' : 'vitórias'}</div><div><b>${me.g ? Math.round(me.w / me.g * 100) : 0}%</b>vence</div><em>Ver minhas partidas ›</em></button>
        <div class="tk1">${im(d.bau ? 'bau1a' : 'bau1', 'tb1' + (bauOk() ? ' treme' : ''))}<div class="fx1"><b>Baú do x1</b>${d.bau ? '<small>Amanhã tem outro!</small>' : barra(w / b.vitorias * 100, `${w} de ${b.vitorias} vitórias hoje`, 's')}</div>${d.bau ? '<em>✓</em>' : bauOk() ? bt('Abrir', 'g p', 'bau') : prem(b.premio)}</div>
        <div class="sp1"></div>${bt('Procurar partida', 'g xl1', 'procurar', 'não gasta vida')}<div class="dois1">${bt('Chamar amigo', 'a', 'amigo', 'não vale rank')}${bt('Ranking', 'y', 'ranking', 'top 10 ganha mel')}</div></div>`;
    },
    x1l() {
      const ha = s => s < 3600 ? `há ${Math.max(1, Math.floor(s / 60))} min` : s < 86400 ? `há ${Math.floor(s / 3600)}h` : s < 172800 ? 'ontem' : `há ${Math.floor(s / 86400)} dias`, fez = (ms, p) => ms ? G.clock(ms) : (p || 0) + '%';
      return `<div class="in">${bar('Minhas partidas')}${log === 'erro' ? nonet : !log ? wait : !log.length ? '<div class="vz1"><b>Nenhuma partida ainda</b><small>Jogue o x1 e ela aparece aqui</small></div>' : log.map(r => `<${r.t ? `button data-a="perfil:${r.t}"` : 'div'} class="ln1 pt11 ${r.res === 1 ? 'g' : r.res ? 'd' : ''}"><strong>${r.res === 1 ? 'Ganhou' : r.res ? 'Perdeu' : 'Empate'}</strong>${r.n ? av(r.c || 0, 38, 'fam1', r.t || 'x') : im('relogio', 'rl1')}<b class="fx1">${esc(r.n || 'Relógio')}<small>${fez(r.ms, r.pct)}${r.n ? ' x ' + fez(r.oms, r.opct) : ''} · ${ha(r.s)}</small></b>${r.k === 'f' ? '<span class="vt1"><small>amigo</small></span>' : r.d ? `<span class="vt1 kq1${r.d > 0 ? 'v' : 'd'}">${r.d > 0 ? '+' : '−'}${Math.abs(r.d)}</span>` : ''}</${r.t ? 'button' : 'div'}>`).join('')}</div>`;
    },
    x1b() {
      const f = find && find.room;
      return `<div class="in">${bar(f ? 'Chamar amigo' : 'Procurando…', '', 'cancelar')}<div class="radar1"><i></i><i></i><i></i>${av(cor(), 82, 'faz1')}${[1, 2, 3].map(n => `<span class="f${n}">${av((cor() + n * 2) % Colony.colors.length, [0, 38, 33, 30][n], ['', 'fvm1', 'fam1', 'fvd1'][n])}</span>`).join('')}</div>
        <h1 class="ct1 tempo1">0:00</h1><p class="ct1">${f ? 'Esperando seu amigo entrar' : 'Procurando alguém do seu nível'}</p><div class="sp1"></div>${f ? bt('Mandar o convite', 'g xl1', 'convidar') + '<div class="esp1"></div>' : ''}${bt('Cancelar', 'x', 'cancelar')}</div>`;
    },
    x1v() {
      if (M.solo) return `<div class="lado1 a1">${av(cor(), 76, 'faz1')}<div><h1>${esc(eu())}</h1><small>${nome(me && me.pts !== undefined ? me.pts : null)}</small></div></div><div class="vs1">VS</div>
        <div class="lado1 a2">${im('relogio', 'rel1')}<div><h1>Relógio</h1><small>3 minutos</small></div></div><div class="cta1"></div><div class="fx21">Ninguém livre agora: limpe o pano antes do tempo. Não vale rank, mas, se terminar, vira uma <b>gravação</b> para outros jogadores enfrentarem.</div>`;
      const o = M.op, ot = 'x' + M.id, l = (n, g, w) => g ? `<small>${mil(w)} ${w === 1 ? 'vitória' : 'vitórias'} em ${mil(g)}</small>` : '<small>Primeira partida</small>';
      const mp = me && me.pts !== undefined ? me.pts : null, a = (me && me.tg) || 0;
      return `<div class="lado1 a1">${av(cor(), 76, 'faz1')}<div><h1>${esc(eu())}</h1>${Visual.titulo('me')}${a ? `<small>${nome(mp)}</small>` : l(0, 0)}</div>${emb(mp, 80)}</div><div class="vs1">VS</div>
        <div class="lado1 a2">${emb(o.pts, 80)}<div><h1>${esc(o.n)}</h1>${Visual.titulo(ot)}<small>${nome(o.pts)}</small></div>${av(o.c, 76, 'fvm1', ot)}</div>
        <div class="cta1"></div><div class="fx21">${M.gh ? 'Ninguém livre agora: é uma <b>gravação</b> de um jogador real. Vale metade dos pontos.' : M.k === 'f' ? 'Partida de amigos: não vale rank' : 'Mesma fase para os dois'}</div>`;
    },
    x1f() {
      if (M.solo) { const v = M.v, w = v.res === 1;
        return `<div class="in cen1">${w ? '<i class="ray1"></i>' : ''}<div class="cant1"></div><h1 class="tt1 m ${w ? '' : 'de1'}">${w ? 'Conseguiu!' : v.t >= v.lim ? 'Acabou o tempo' : 'Você saiu'}</h1><div class="duo1"><div class="${w ? 'ga1' : ''}">${av(cor(), 80, 'faz1')}<b>${esc(eu())}</b><strong>${w ? 100 : v.pct}%</strong><small>${w ? G.clock(v.ms) : 'não terminou'}</small></div></div>
          <div class="cx1"><p class="nv1">${w ? '<b>Sua partida foi gravada!</b><br>Outros jogadores vão poder enfrentar você.' : 'Só quem termina vira gravação. Tente de novo!'}</p><p class="nv1">Contra o relógio não muda o rank.</p>${bt('Continuar', 'g', 'continuar')}</div></div>`; }
      const v = M.v, o = v.op, w = v.res === 1, e = v.res === 0, pm = v.ms != null ? 100 : v.pct, po = o.ms != null ? 100 : o.pct;
      const sub = (ms, gone) => ms != null ? G.clock(ms) : gone ? 'saiu' : 'não terminou';
      const p = v.p1, sobe = v.p0 != null && p != null && Math.floor(p / 100) > Math.floor(v.p0 / 100) && p < 2100, cai = v.p0 != null && p != null && p < 2000 && Math.floor(p / 100) < Math.floor(v.p0 / 100);
      let mio = '';
      if (v.k === 'f') mio = '<p class="nv1">Partida de amigos não muda o rank.</p>';
      else if (p == null || v.p0 == null) { const h = (me && me.hist) || ''; mio = `<div class="dez1 es1">${Array.from({ length: 10 }, (_, i) => `<i class="${h[i] ? 'kq1' + h[i] : ''}">${h[i] === 'v' ? '✓' : h[i] === 'd' ? '✗' : ''}</i>`).join('')}</div><p class="nv1">${h.length >= 10 ? 'Seu rank saiu!' : e ? 'Empate não conta na classificação.' : `${h.length} de 10 partidas para sair seu rank`}</p>`; }
      else { const a = p >= 2000 ? 100 : p % 100, b = sobe || cai || p >= 2000 ? null : dentro(v.p0);
        mio = `<div class="lin1">${emb(p, 58)}<div class="fx1"><b>${sobe ? 'Subiu! ' : cai ? 'Caiu para ' : ''}${nome(p)}</b>${barra(b != null && v.d < 0 ? a : b != null ? b : a, p >= 2000 ? mil(p - 2000) + ' pontos' : `${a} / 100`, '', b != null && v.d > 0 ? `<i class="nv" style="left:${b}%;width:${a - b}%"></i>` : '')}</div><em class="${v.d < 0 ? 'm' : ''}">${v.d > 0 ? '+' : v.d < 0 ? '−' : ''}${Math.abs(v.d)}</em></div>`; }
      const ouro = M.ouro ? `<div class="its1"><span class="it1 gr">${im('moeda')}<b>+${M.ouro * (M.dobrou ? 2 : 1)}</b></span></div>` : w && v.k === 'r' ? `<p class="nv1">Você já ganhou o ouro de ${X1C.vitoriasPagas} vitórias hoje.</p>` : '';
      return `<div class="in cen1">${w ? '<i class="ray1"></i>' : ''}<div class="cant1">${carteira()}</div><h1 class="tt1 ${w ? '' : 'de1'}">${w ? 'Vitória!' : e ? 'Empate!' : 'Derrota'}</h1>
        <div class="duo1"><div class="${w ? 'ga1' : ''}">${av(cor(), w || e ? 70 : 56, 'faz1')}<b>${esc(eu())}</b><strong>${pm}%</strong><small>${sub(v.ms, false)}</small></div><div class="${v.res === -1 ? 'ga1' : ''}">${av(o.c, w || e ? 56 : 70, 'fvm1', 'x' + M.id)}<b>${esc(o.n)}</b><strong>${po}%</strong><small>${v.gh ? 'gravação' : sub(o.ms, o.gone)}</small></div></div>
        <div class="cx1">${mio}${ouro}${M.ouro && !M.dobrou ? bt(im('video') + 'Dobrar com vídeo', 'y', 'dobrar') : ''}${bt('Continuar', 'g', 'continuar')}</div></div>`;
    },
    x1p() {
      const q = day().pz[0];
      if (M && M.saiu) { const n = vit(me.hist), p = me.pts, i = X1C.primeiro.findIndex(x => n <= x[0]);
        return `<div class="in cen1"><i class="ray1"></i><h1 class="tt1 m">Seu rank saiu!</h1><div class="dez1">${[...me.hist].map(c => `<i class="kq1${c}">${c === 'v' ? '✓' : '✗'}</i>`).join('')}</div><p class="ct1">${n} ${n === 1 ? 'vitória' : 'vitórias'} em 10 partidas</p><div class="bg11">${emb(p, 158)}</div><h1 class="ct1 gg1">${nome(p)}</h1>
          <div class="cx1 tb01"><h4>Como sai o primeiro rank</h4>${X1C.primeiro.map((x, k) => `<div class="${k === i ? 'on' : ''}"><span>${x[1]}</span><b>${nome(x[2])}</b></div>`).join('')}</div>${bt('Continuar', 'g', 'fecharank')}</div>`; }
      if (!q) return '';
      return `<div class="in cen1"><i class="ray1"></i><div class="cant1">${carteira()}</div><h1 class="tt1 m">Fim de ${MES[+q.m.split('-')[1] - 1]}!</h1><div class="bg11">${emb(q.p, 158)}</div><h1 class="ct1 gg1">${nome(q.p)}</h1><p class="ct1">${q.pos <= 1000 ? `${mil(q.pos)}º do Brasil, ` : ''}${mil(q.w)} ${q.w === 1 ? 'vitória' : 'vitórias'}</p>
        <div class="cx1"><div class="its1">${prem(premioMes(q))}</div>${bt('Receber', 'g', 'receber')}</div><p class="ct1 pq">Mês novo: todos descem 1 rank e recomeça.</p></div>`;
    },
    x1r() {
      const p = me && me !== 'erro' ? me.pts : null, k = p == null ? -1 : rk(p), T = ['Todos começam perto', '5 divisões', '5 divisões', '5 divisões', 'Os melhores do jogo'];
      return `<div class="in">${bar('Ranks', dias())}<div class="dk1">Cada rank vai do <b>1 ao 5</b>. Fechou 100 pontos, sobe. Quanto maior o rank, <b>mais difíceis</b> os mapas.</div>${[4, 3, 2, 1, 0].map(i => `<div class="rk1 rr${4 - i}${i === k ? ' eu' : ''}">${emb(i * 500, 58, true)}<div class="fx1"><h3>${X1C.ranks[i][0]}</h3><small>${i === k ? 'Você está aqui' : T[i]}</small></div><div class="mi1">${prem(X1C.ranks[i][1])}</div></div>`).join('')}
        <div class="sp1"></div><div class="pts1"><div><b class="kq1v">+30</b>vitória</div><div><b class="kq1d">−20</b>derrota</div><div><b class="kq1d">−10</b>derrota no Bronze</div></div><div class="dk1">Prêmio no fim do mês, com 5 partidas ou mais. Depois, todos descem <b>1 rank</b> e recomeça.</div></div>`;
    },
    x1k() {
      const d = board[kind], ln = r => `<button class="ln1${r.me ? ' eu' : ''}" data-a="perfil:${r.t}"><strong>${mil(r.pos)}º</strong>${av(r.c, 38, 'fam1', r.me ? 'me' : r.t)}<b class="fx1">${esc(r.me ? eu() : r.n)}${Visual.titulo(r.me ? 'me' : r.t)}</b>${emb(r.p, 37)}<span class="vt1">${mil(r.w)}<small>${r.w === 1 ? 'vitória' : 'vitórias'}</small></span>${kind === 'g' && r.pos <= 10 ? `<span class="pm1">${im('mel')}${X1C.top[r.pos - 1]}</span>` : ''}</button>`;
      const pod = i => { const r = d.rows[i]; return `<div class="pp${i + 1}">${r ? `<button data-a="perfil:${r.t}">${av(r.c, i ? 52 : 64, 'fam1', r.me ? 'me' : r.t)}<b>${esc(r.me ? eu() : r.n)}</b>${Visual.titulo(r.me ? 'me' : r.t)}<small>${nome(r.p)}</small></button>` : ''}<div class="deg1"><strong>${i + 1}º</strong>${kind === 'g' ? `<span>${im('mel')}${X1C.top[i]}</span>` : ''}</div></div>`; };
      const rest = d && d !== 'erro' ? d.rows.slice(3) : [];
      const mio = d === 'erro' ? nonet : !d ? wait : (d.rows.length ? `<div class="pod1">${pod(1)}${pod(0)}${pod(2)}</div>` : `<div class="vz1"><b>${kind === 'r' && me && me.pts == null ? 'Você ainda não tem rank' : 'Ninguém com rank ainda'}</b><small>São 10 partidas para ganhar o seu</small></div>`) +
        rest.map((r, i) => (i && r.pos > rest[i - 1].pos + 1 ? '<div class="pt1">• • •</div>' : '') + ln(r)).join('');
      return `<div class="in fixo">${bar('Ranking do x1', dias())}<div class="tabs1">${[['g', 'Brasil'], ['a', 'Amigos'], ['r', 'Meu rank']].map(([k, t]) => `<button class="${k === kind ? 'on' : ''}" data-a="tab:${k}">${t}</button>`).join('')}</div><div class="lista1">${mio}</div><div class="dk1">Vale primeiro o <b>rank</b>. Empatou, quem tem mais <b>vitórias</b>.</div></div>`;
    },
  };
  function premioMes(q) { const a = Loja.parse(X1C.ranks[rk(q.p)][1]), t = X1C.top[q.pos - 1] || 0; return [(a.mel || 0) + t ? 'mel ' + ((a.mel || 0) + t) : '', a.coins ? 'moedas ' + a.coins : ''].filter(Boolean).join(' + '); }
  function paint(id) { const el = $('#' + id), y = el.scrollTop; el.innerHTML = R[id](); el.scrollTop = y; if (id === 'x1v' && !M.solo) Visual.partida(M.id); Visual.busca(); }
  function show(id) { const el = $('#' + id); el.hidden = false; paint(id); el.scrollTop = 0; }
  const hide = id => { $('#' + id).hidden = true; };
  const closeAll = () => OV.forEach(hide);

  async function home() {
    try { me = await rpc('home'); day().pts = me.pts; if (me.prize) { const r = await rpc('claim'), d = day(); d.pz = d.pz.concat(r); G.persist(); G.sync(); } }
    catch (e) { if (!me) me = 'erro'; throw e; }
    finally { if (!$('#x1').hidden) paint('x1'); botao(); }
    return me;
  }
  async function loadBoard() { const k = kind; try { board[k] = await rpc('board', { p_kind: k }); } catch (e) { board[k] = 'erro'; } if (!$('#x1k').hidden && k === kind) paint('x1k'); }

  // ---------- botão da tela inicial ----------
  function botao() {
    const b = $('#btnX1'), on = Online.on; b.hidden = !on; $('#hub').classList.toggle('comx1', on); if (!on) return;
    const a = aberto(), d = G.save().x1, k = a ? 'a' + (d ? d.pts : '') : 'f';
    if (b.dataset.k !== k) { b.dataset.k = k; b.classList.toggle('preso', !a); b.innerHTML = a ? `${emb(d && d.pts != null ? d.pts : null, 40, true)}<b>x1</b><i class="dot" hidden></i>` : `${LOCK}<span><b>x1</b><small>Fase ${X1C.fase}</small></span>`; }
    const dot = b.querySelector('.dot'); if (dot) dot.hidden = !(d && (bauOk() || day().pz.length));
  }
  function abrir() {
    if (!aberto()) {
      const f = G.save().level, el = document.createElement('div'); el.className = 'x1lock'; el.innerHTML = `<div class="em1">${emb(null, 120)}${LOCK}</div>${barra(Math.min(100, (f - 1) / (X1C.fase - 1) * 100), `Fase ${f} de ${X1C.fase}`)}`;
      const n = X1C.fase - f; G.sfx('err');
      G.showModal({ title: 'x1 bloqueado', extra: el, text: `Dispute ao vivo com outros jogadores e suba de rank. ${n === 1 ? 'Falta 1 fase!' : `Faltam ${n} fases!`}`, buttons: [{ label: 'Jogar fase ' + f, onClick: () => { G.hideModal(); G.play(); } }, { label: 'Voltar', cls: 'ghost', onClick: G.hideModal }] });
      return;
    }
    act(async () => { if (!(await G.needOnline())) return; day().on = true; G.persist(); show('x1'); if (off()) return; await G.sync(); await home(); if (me.live) entrar(me.live); });
  }
  // chegou na fase: o cadeado abre (uma vez)
  function liberou() {
    if (!Online.on || !aberto() || day().on || off()) return;
    if (!G.free()) { setTimeout(liberou, 1500); return; }
    day().on = true; G.persist(); G.sfx('win');
    const el = document.createElement('div'); el.className = 'x1lock abre'; el.innerHTML = `<div class="em1">${emb(null, 120)}${LOCK}</div>`;
    G.showModal({ title: 'x1 liberado!', extra: el, text: 'Jogue ao vivo contra alguém do seu nível. Quem limpar o pano primeiro vence.', buttons: [{ label: 'Ver o x1', onClick: () => { G.hideModal(); abrir(); } }, { label: 'Depois', cls: 'ghost', onClick: G.hideModal }] });
  }

  // ---------- busca ----------
  async function procurar(room) {
    const f = find = { room, t0: Date.now(), falhas: 0 }; show('x1b');
    f.tick = setInterval(() => { const s = Math.floor((Date.now() - f.t0) / 1000), el = $('#x1b .tempo1'); if (el) el.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); if (room && s > 600) parar(true); }, 250);
    if (room) convidar();
    while (find === f) {
      let r = null;
      try { r = room ? await rpc('wait', { p_m: room.m }) : await rpc('find'); f.falhas = 0; } catch (e) { if (++f.falhas >= 4) { if (find === f) { parar(true); G.toast('Sem conexão. Tente de novo.', 1900); } return; } }
      if (find !== f) { if (r && r.m && r.t != null) rpc('leave', { p_m: r.m }).catch(() => {}); return; }
      if (r && r.none) { parar(false); G.toast('Ninguém para jogar agora. Tente daqui a pouco!', 2600); return; }
      if (r && r.m && (r.op || !room) && r.t != null) { parar(false); entrar(r); return; }
      await new Promise(ok => setTimeout(ok, 2000));
    }
  }
  function parar(avisa) { if (!find) return; clearInterval(find.tick); find = null; hide('x1b'); if (avisa) rpc('cancel').catch(() => {}); }
  async function convidar() {
    if (!find || !find.room) return;
    const url = location.origin + location.pathname + '#x=' + find.room.code, text = 'Te desafio num x1 ao vivo no Formigueiro! 🐜 Entre agora:';
    if (navigator.share) { try { await navigator.share({ text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await G.copy(text + ' ' + url); G.toast('Convite copiado! Cole na conversa 🐜', 2200); } catch (e) { G.toast('Toque em "Mandar o convite"', 1600); }
  }
  function link() {
    const m = /^#x=([A-Z0-9]{7})$/.exec(location.hash); if (!m) return;
    history.replaceState(null, '', location.pathname + location.search);
    const go = () => {
      if (!G.free()) { setTimeout(go, 1000); return; }
      if (!aberto()) { abrir(); return; }
      act(async () => { if (!(await G.needOnline())) return; await G.sync(); await home(); const r = await rpc('enter', { p_code: m[1] }); if (r.m) entrar(r); else G.toast(r.r === 'voce' ? 'Esse convite é seu! Mande para um amigo 🐜' : 'Esse convite já acabou', 2200); });
    };
    go();
  }

  // ---------- partida ----------
  const agora = () => performance.now() - M.t0;                    // ms desde a largada (negativo = contagem)
  const meu = S => S && S.total ? Math.min(99, Math.floor((1 - S.remaining / S.total) * 100)) : 0;
  function acerta(v) { const t0 = performance.now() - v.t; if (M.t0 == null || t0 < M.t0) M.t0 = t0; }      // a resposta mais rápida é a mais certa
  function entrar(v) {
    if (M && !M.v) return;
    M = { id: v.m, l: v.l, k: v.k, solo: v.k === 's', gh: v.gh, lim: v.lim, op: v.op || {}, tr: v.tr, gms: v.gms, best: v.pct || 0, shuf: false, en: v.op ? v.op.en : 0, t0: null, n: 0 };
    localStorage.setItem('fmg_x1', v.m); acerta(v); G.sfx('levelStart');
    G.fade(() => { closeAll(); if (agora() < 0) show('x1v'); G.startX1(M); montar(); tick(); });
    M.timer = setInterval(tick, 100); laco(M);
  }
  function montar() {
    const o = M.op;
    $('#x1hud').innerHTML = `<div class="lh"><div class="pl1 eu1">${av(cor(), 43, 'faz1')}<div><b>${esc(eu())}</b><strong>0%</strong></div></div><div class="clk1">3:00</div>${M.solo ? '<div class="pl1 op"><div><b>Contra o</b><b>relógio</b></div>' + im('relogio', 'rel2') + '</div>' : `<div class="pl1 op"><div><b>${esc(o.n)}</b><strong>0%</strong></div><canvas></canvas></div>`}</div><div class="cor1"><i class="c1"></i><i class="c2"></i></div>${M.gh ? '<span class="grv">● gravação</span>' : ''}<div class="bal1 a"></div><div class="bal1 b"></div>`;
    $('#x1pe').innerHTML = `<button class="sai1" data-x="sair" aria-label="Desistir">✕</button>${M.gh || M.solo ? '<span class="sp1"></span>' : `<div class="emx1">${X1C.emotes.map((e, i) => `<button data-x="${i + 1}">${e}</button>`).join('')}</div>`}<button class="emb1" data-x="shuf">${G.svg('shuffle')}<span><b>Embaralhar</b><small>1 para cada</small></span></button>`;
    // miniatura do adversário: o desenho some de fora para dentro
    const rows = levelConfig(M.l).rows, pal = levelConfig(M.l).pal, w = rows[0].length, h = rows.length, cel = [];
    const cheio = (x, y) => y >= 0 && y < h && x >= 0 && x < w && rows[y][x] !== '.';
    const prof = new Map(); let fila = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (cheio(x, y) && !(cheio(x + 1, y) && cheio(x - 1, y) && cheio(x, y + 1) && cheio(x, y - 1))) { prof.set(y * w + x, 0); fila.push([x, y]); }
    while (fila.length) { const nx = []; for (const [x, y] of fila) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = (y + b) * w + x + a; if (cheio(x + a, y + b) && !prof.has(i)) { prof.set(i, prof.get(y * w + x) + 1); nx.push([x + a, y + b]); } } fila = nx; }
    prof.forEach((d, i) => cel.push([d * 1000 + (i * 7919) % 997, i % w, (i / w) | 0])); cel.sort((a, b) => a[0] - b[0]);
    M.mini = { cel, pal, rows, w, h, p: -1 };
  }
  function mini(p) {
    const m = M.mini, cv = $('#x1hud canvas'); if (!m || !cv || m.p === p) return; m.p = p;
    const c = 4, W = Math.max(m.w, m.h); cv.width = cv.height = W * c; const g = cv.getContext('2d'), ox = (W - m.w) / 2, oy = (W - m.h) / 2;
    g.fillStyle = '#eef3e2'; g.fillRect(0, 0, W * c, W * c);
    for (let i = Math.floor(m.cel.length * p / 100); i < m.cel.length; i++) { const [, x, y] = m.cel[i], k = m.rows[y][x]; g.fillStyle = m.pal[k] || COLORS[k]; g.fillRect((x + ox) * c, (y + oy) * c, c - .4, c - .4); }
  }
  function balao(q, e) { const el = $('#x1hud .bal1.' + q); if (!el) return; el.textContent = X1C.emotes[e - 1]; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }
  function tick() {      // relógio, contagem e barras (10 vezes por segundo)
    if (!M || M.v) return;
    const t = agora(), S = G.state();
    if (t < 0) {
      const n = Math.ceil(-t / 1000), el = $('#x1v .cta1'); if (el && n <= 3 && M.n !== n) { M.n = n; el.textContent = n; el.classList.remove('bate'); void el.offsetWidth; el.classList.add('bate'); G.sfx('tap'); }
      if (S && S.x1 === M) S.paused = true;
    } else if (!M.foi) {
      if (!S || S.x1 !== M) return;
      M.foi = true; hide('x1v'); S.paused = false; G.sfx('whoosh'); G.toast('Valendo! 🐜', 1200);
    }
    if (!S || S.x1 !== M || !$('#x1hud .clk1')) return;
    M.best = Math.max(M.best, M.fim ? 100 : meu(S));
    const op = M.gh && M.tr ? (M.gms != null && t >= M.gms ? 100 : M.tr.reduce((a, [x, p]) => x <= t ? Math.max(a, p) : a, 0)) : M.op.ms != null ? 100 : M.op.pct || 0;
    const r = Math.max(0, Math.ceil((M.lim - Math.max(0, t)) / 1000)), clk = $('#x1hud .clk1');
    clk.textContent = Math.floor(r / 60) + ':' + String(r % 60).padStart(2, '0'); clk.classList.toggle('fim', r <= 30);
    $('#x1hud .eu1 strong').textContent = M.best + '%'; if (!M.solo) $('#x1hud .op strong').textContent = op + '%';
    $('#x1hud .c1').style.width = M.best + '%'; $('#x1hud .c2').style.width = op + '%'; mini(op);
    $('#x1hud').classList.toggle('caiu', t > 0 && !M.gh && M.op.on === false);
    if (r === 0 && S.state === 'play') S.paused = true;
    if (((M.gms != null && t >= M.gms) || t >= M.lim + 2600) && !M.pede) { M.pede = true; M.ja && M.ja(); }
  }
  async function laco(m) {      // conversa com o servidor até a partida acabar
    let falhas = 0;
    while (M === m && !m.v) {
      try {
        const e = m.emo || 0; m.emo = 0;
        const v = await rpc('beat', { p_m: m.id, p_pct: m.best, p_done: !!m.fim, p_emo: e }); falhas = 0;
        if (M !== m) return; if (!v) { sair(); return; }
        acerta(v); m.op = { ...m.op, ...v.op };
        if (v.op && v.op.en > m.en) { m.en = v.op.en; balao('b', v.op.e); G.sfx('star'); }
        if (v.over) { fim(v); return; }
      } catch (e) { if (++falhas === 2) G.toast('Conexão fraca…', 1500); if (falhas > 8 && agora() > m.lim + 15000) { G.toast('Sem conexão. O resultado aparece quando voltar.', 2600); sair(); return; } }
      m.pede = false;
      await new Promise(ok => { let z; m.ja = () => { clearTimeout(z); ok(); }; z = setTimeout(ok, m.fim || agora() > m.lim ? 700 : m.gh ? 5000 : X1C.aviso); });
    }
  }
  async function fim(v) {
    if (!M || M.v) return; const m = M; m.v = v; clearInterval(m.timer); localStorage.removeItem('fmg_x1');
    const S = G.state(); if (S) { S.paused = true; S.state = v.res === 1 ? 'won' : 'lost'; S.winT = 0; }
    const d = day(); m.ouro = 0;
    if (v.k === 'r' && d.last !== v.m) {
      d.last = v.m; if (v.p1 != null) d.pts = v.p1;
      const q = Social.stats(); q.x1j = (q.x1j || 0) + 1; q.x1s = v.res === 1 ? (q.x1s || 0) + 1 : 0; q.x1m = Math.max(q.x1m || 0, q.x1s); if (v.res === 1) q.x1v = (q.x1v || 0) + 1; if (v.p1 != null) q.x1p = Math.max(q.x1p == null ? -1 : q.x1p, v.p1);
      if (v.res === 1) { d.w++; if (d.pg < X1C.vitoriasPagas) { d.pg++; m.ouro = X1C.vitoria; G.save().coins += m.ouro; } }
      G.persist(); G.soon();
    }
    G.sfx(v.res === 1 ? 'win' : 'lose'); if (v.res === 1) G.confetti(180);
    board = {}; const h = home().catch(() => {}), t = new Promise(ok => setTimeout(ok, v.res === 1 ? 1300 : 900)); await Promise.all([t, Promise.race([h, new Promise(ok => setTimeout(ok, 3500))])]);
    if (M !== m) return; hide('x1v'); show('x1f'); G.refresh();
  }
  function sair() { const m = M; if (m) clearInterval(m.timer); M = null; G.hubX1(() => { closeAll(); show('x1'); home().catch(() => {}); }); }
  function travou() {      // sem saída: a fase recomeça e o relógio continua
    const m = M, S = G.state(); S.state = 'lost'; G.sfx('err'); G.toast('Travou! Começando de novo…', 1500);
    setTimeout(() => { if (M === m && !m.v) { G.restartX1(m); G.state().paused = agora() < 0; } }, 1100);
  }
  function limpou() { M.fim = true; const S = G.state(); S.state = 'won'; S.winT = 0; if (M.ja) M.ja(); }

  // ---------- toques ----------
  async function act(f) { if (busy) return; busy = true; try { await f(); } catch (e) { G.toast(navigator.onLine === false ? 'Conecte-se à internet para isso' : 'Não deu certo. Tente de novo.', 1800); } busy = false; }
  const dar = (r, el) => new Promise(ok => { G.sfx('win'); Loja.give(r, el, ok); });
  const ACT = {
    close(_, el) { el.closest('.lj').hidden = true; G.refresh(); },
    again() { if (!$('#x1l').hidden) { ACT.partidas(); return; } if (!$('#x1k').hidden) { board = {}; paint('x1k'); loadBoard(); return; } me = null; paint('x1'); home().catch(() => {}); },
    async partidas() { log = null; show('x1l'); try { log = await rpc('log'); } catch (e) { log = 'erro'; } if (!$('#x1l').hidden) paint('x1l'); },
    ranks: () => show('x1r'), ranking() { show('x1k'); loadBoard(); }, tab(k) { kind = k; paint('x1k'); $('#x1k .lista1').scrollTop = 0; loadBoard(); },
    perfil: t => { Social.openProfile(t, 23); },
    procurar: () => { if (!find) procurar(null); }, cancelar: () => parar(true), convidar,
    amigo: () => act(async () => { const r = await rpc('room'); if (r.t != null) entrar(r); else procurar({ m: r.m, code: r.code }); }),
    bau: (_, el) => act(async () => { if (!bauOk()) return; day().bau = true; Social.add('bx'); G.persist(); G.soon(); await dar(Loja.parse(X1C.bau.premio), el); paint('x1'); G.refresh(); }),
    dobrar: (_, el) => act(async () => { if (!M || !M.ouro || M.dobrou || !(await G.ad('x1_dobro'))) return; M.dobrou = true; await dar(Loja.parse('moedas ' + M.ouro), el); if (M) paint('x1f'); }),
    continuar() { if (M && M.v && M.v.k === 'r' && M.v.p0 == null && M.v.p1 != null && me && me.hist && me.hist.length >= 10) { M.saiu = true; G.sfx('win'); G.confetti(160); show('x1p'); hide('x1f'); return; } sair(); },
    fecharank: () => sair(),
    premio: () => show('x1p'),
    receber: (_, el) => act(async () => { const d = day(), q = d.pz.shift(); if (!q) return; G.persist(); G.soon(); await dar(Loja.parse(premioMes(q)), el); if (d.pz.length) paint('x1p'); else { hide('x1p'); if (!$('#x1').hidden) paint('x1'); } G.refresh(); }),
  };
  function init(api) {
    G = api; X1C.ranks.forEach(r => Loja.parse(r[1]));
    OV.forEach(id => $('#' + id).addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const [a, x] = b.dataset.a.split(':'); G.sfx('tap'); ACT[a](x, b); }));
    $('#btnX1').addEventListener('click', abrir);
    $('#x1pe').addEventListener('click', e => {
      const b = e.target.closest('[data-x]'), S = G.state(); if (!b || !M || M.v || !S) return; const x = b.dataset.x;
      if (x === 'sair') { G.sfx('tap'); const m = M; G.showModal({ title: 'Desistir da partida?', text: m.solo ? 'A partida acaba aqui.' : m.k === 'f' ? 'Seu amigo vence.' : 'Conta como derrota. O relógio continua!', buttons: [{ label: 'Continuar jogando', onClick: G.hideModal }, { label: 'Desistir', cls: 'ghost', onClick: () => { G.hideModal(); if (M === m && !m.v) rpc('leave', { p_m: m.id }).then(v => v && v.over && M === m && fim(v)).catch(() => G.toast('Sem conexão', 1400)); } }] }); }
      else if (x === 'shuf') { if (M.shuf) { G.sfx('err'); G.toast('Só 1 por partida', 1200); } else if (S.state === 'play' && !S.paused && G.shuffle()) { M.shuf = true; b.classList.add('foi'); } }
      else if (Date.now() - (M.emoAt || 0) > 2500) { M.emoAt = Date.now(); M.emo = +x; balao('a', +x); G.sfx('tap'); if (M.ja) M.ja(); }
    });
    window.addEventListener('hashchange', link);
  }
  // fechou o jogo no meio: volta para a partida, ou mostra como acabou
  async function boot() {
    link(); setTimeout(liberou, 4000); if (!Online.on || !aberto() || off()) return;
    const id = +localStorage.getItem('fmg_x1'); let v = null;
    if (id) try { v = await rpc('beat', { p_m: id, p_pct: 0, p_done: false, p_emo: 0 }); localStorage.removeItem('fmg_x1'); } catch (e) { return; }
    await home().catch(() => {});
    if (v && !v.over) entrar(v);
    else if (v && v.over && v.res != null) { G.hideModal(); M = { id: v.m, l: v.l, k: v.k, solo: v.k === 's', op: v.op || {} }; fim(v); }
  }
  return { init, boot, rankNome: p => X1C.ranks[rk(p)][0], closeAll, travou, limpou, liberou, botao, emb, reset() { me = null; board = {}; }, isOpen: () => !!M || OV.some(id => !$('#' + id).hidden),
    wallet: () => { const id = ['x1p', 'x1f'].find(i => !$('#' + i).hidden); return id ? $('#' + id + ' [data-c]') : null; } };
})();
