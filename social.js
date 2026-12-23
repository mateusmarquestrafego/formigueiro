'use strict';
// ============================================================
//  RANKING, AMIGOS, VIDAS, CONVITE, PERFIL E CONQUISTAS
//  >>> NÚMEROS AQUI EM CIMA <<<  (os pontos por fase e os limites de vida ficam no servidor: supabase/etapa8.sql)
// ============================================================
const SOCIAL = {
  pontos: [10, 15, 25, 40],                                        // fácil, normal, difícil, muito difícil (só para mostrar)
  premioGeral: [[1, 'mel 1000', 'bau3'], [2, 'mel 600', 'bau2'], [3, 'mel 400', 'bau2'], [10, 'mel 150', 'bau1'], [100, 'moedas 500', 'bau0']],    // [até que lugar, prêmio, baú]
  premioLiga: [[1, 'moedas 10000', 'bau3'], [3, 'moedas 5000', 'bau2'], [10, 'moedas 2000', 'bau1']],
  convite: { cada: 'moedas 200', amigo: 'moedas 200', marcos: { 3: 'moedas 100 + embaralhar 1', 5: 'moedas 200 + vaga 1 + gancho 1', 10: 'moedas 500 + gancho 2 + ima 2' } },
  vidasDia: 5,
  conquistaMoedas: [50, 100, 200, 300, 500, 800, 1200],            // 1º, 2º, 3º… degrau de cada conquista
};

const Social = (() => {
  let G = null, soc = null, socAt = 0, kind = 'g', data = {}, prof = null, busy = false, inviting = false;
  const $ = s => document.querySelector(s);
  const mil = n => (+n).toLocaleString('pt-BR');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const im = (n, c) => Loja.img(n, c), coin = im('moeda', 'co'), crown = im('coroa', 'mc');
  const face = (c, tag) => Visual.face(c, tag), tit = tag => Visual.titulo(tag), quem = r => r.me ? 'me' : r.t;
  const back = '<button class="bk" data-a="close" aria-label="Voltar">‹</button>';
  const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const mes = k => MES[+k.split('-')[1] - 1];
  const dias = () => { const t = G.today(), d = t.days - t.day + 1; return d === 1 ? 'último dia' : d + ' dias'; };
  const st = () => { const s = G.save(); if (!s.st) s.st = { ck: s.ck ? s.ck.got.length : 0, ms: 0, sm: (s.maxStreak || 0) >= 8 ? 1 : 0, ch: 0, lv: 0 }; return s.st; };
  const add = (k, n = 1) => { st()[k] = (st()[k] || 0) + n; };
  const rpc = (f, a = {}) => Online.call(f, a);
  const off = () => G.save().noSync && !Online.logged;             // apagou os dados: só volta se quiser

  // ---------- pontos ----------
  function win(n, streak, D) {      // devolve os pontos previstos; quem vale é o servidor
    const s = G.save(); (s.pq = s.pq || []).push([n, streak]); if (s.pq.length > 280) s.pq.shift();
    if (streak === 7) add('sm');    // a barra encheu nesta vitória
    const base = n > 1000 ? SOCIAL.pontos[1] : SOCIAL.pontos[D < .3 ? 0 : D < .6 ? 1 : D < .85 ? 2 : 3];
    return Math.round(base * (1 + streak * .25) * (soc && soc.queen ? 2 : 1));
  }
  async function flush() {      // devolve true se entraram pontos novos
    const s = G.save(); let add = false;
    if (s.pq && s.pq.length) {
      const r = await rpc('add_points', { p: s.pq });
      s.pq = s.pq.filter(x => x[0] > r.done); add = r.add > 0; G.persist(); data = {}; if (!$('#rank').hidden) loadBoard(true);
    }
    if (!soc || Date.now() - socAt > 180000) await news();
    return add;
  }

  // ---------- novidades (avisos da tela inicial) ----------
  async function news() {
    if (!Online.on || off()) return;
    soc = await rpc('social'); socAt = Date.now();
    const s = G.save(); s.nf = Math.max(s.nf || 0, soc.friends.length); s.ni = Math.max(s.ni || 0, soc.inv); Visual.numeros();
    G.refresh(); if (!$('#amigos').hidden) paint('amigos'); if (!$('#convite').hidden) paint('convite');
    if (soc.prize) {
      const r = await rpc('claim_rank'); soc.prize = false;
      if (r.length) {
        s.pz = (s.pz || []).concat(r); s.tro = s.tro || { g: 0, t: 0 };
        r.forEach(x => { if (x.pos === 1 || x.lpos === 1) s.tro.g++; if (x.pos <= 3 || (x.lpos && x.lpos <= 3)) s.tro.t++; });
        G.persist(); tryPrize();
      }
    }
  }
  function tryPrize() {
    if (!(G.save().pz || []).length || !$('#premio').hidden) return;
    if (!G.free()) { setTimeout(tryPrize, 1200); return; }
    show('premio'); G.sfx('win');
  }
  const tier = (l, p) => p ? l.find(x => p <= x[0]) : null;
  const prizeOf = x => { const a = tier(SOCIAL.premioGeral, x.pos), b = tier(SOCIAL.premioLiga, x.lpos); return a || b ? Loja.sum([a, b].filter(Boolean).map(q => Loja.parse(q[1]))) : null; };

  // ---------- conquistas (46) ----------
  let bossAt = 0, bossN = 0;
  function bosses() { const l = G.save().level; if (l < bossAt) { bossAt = 0; bossN = 0; } for (let n = Math.max(1, bossAt); n < l; n++) if (isBoss(n)) bossN++; bossAt = Math.max(1, l); return bossN; }
  const LIST = [
    ['fase', 'bau1', 'Escavadeira', n => `Vença ${mil(n)} fases`, [10, 25, 50, 100, 200, 500, 1000], () => G.save().level - 1],
    ['rec', 'moeda', 'Sem ajuda', n => `${n} fases sem usar ajuda`, [5, 25, 50, 100, 250], () => Object.keys(G.save().best || {}).length],
    ['boss', 'trofeu-prata', 'Casca grossa', n => n === 1 ? 'Vença 1 fase muito difícil' : `Vença ${n} muito difíceis`, [1, 10, 25, 100], bosses],
    ['seq', 'bau2', 'Imparável', n => n === 1 ? 'Chegue à sequência máxima' : `Sequência máxima ${n} vezes`, [1, 5, 20], () => st().sm || 0],
    ['dia', 'bau0', 'Todo dia', n => `${n} dias de check-in`, [7, 30, 100], () => st().ck || 0],
    ['mis', 'trofeu-bronze', 'Missão dada', n => `Complete ${n} missões`, [10, 50, 200], () => st().ms || 0],
    ['bau', 'bau1a', 'Caça-baús', n => `Abra ${n} baús das fases`, [5, 20], () => G.save().fb || 0],
    ['ch', 'moedas2', 'Desafiante', n => n === 1 ? 'Vença 1 desafio' : `Vença ${n} desafios`, [1, 10, 50], () => st().ch || 0],
    ['des', 'moedas3', 'Desafio do dia', n => n === 1 ? 'Vença 1 desafio do dia' : `Vença ${n} desafios do dia`, [1, 10, 30, 100, 300], () => (G.save().dw || []).length],
    ['mes', 'trofeu', 'Mês perfeito', () => 'Ganhe o troféu de um mês de desafios', [1], () => (G.save().tm || []).length],
    ['ami', 'vida', 'Colônia unida', n => n === 1 ? 'Tenha 1 amigo' : `Tenha ${n} amigos`, [1, 5, 10], () => G.save().nf || 0],
    ['vid', 'vida', 'Bom coração', n => `Mande ${n} vidas`, [5, 20, 100], () => st().lv || 0],
    ['conv', 'moedas3', 'Recrutador', n => n === 1 ? 'Traga 1 amigo até a fase 10' : `Traga ${n} amigos até a fase 10`, [1, 5], () => G.save().ni || 0],
    ['podio', 'trofeu-bronze', 'Pódio', () => 'Fique entre os 3 primeiros do mês', [1], () => (G.save().tro || {}).t || 0],
    ['camp', 'trofeu', 'Campeão', () => 'Fique em 1º no mês', [1], () => (G.save().tro || {}).g || 0],
  ];
  const ALL = LIST.flatMap(([k, ic, t, d, ns, f]) => ns.map((n, i) => ({ id: k + n, ic, t, d: d(n), n, f, c: ns.length === 1 ? 300 : SOCIAL.conquistaMoedas[i], i })));
  const got = a => (G.save().ach || []).includes(a.id);
  const ready = () => ALL.filter(a => !got(a) && a.f() >= a.n).length;

  // ---------- telas ----------
  const gift = x => `${soc.gifts.length === 1 ? 'Vida' : soc.gifts.length + ' vidas'}`;
  const wait = '<div class="vz"><b>Carregando…</b></div>';
  const nonet = '<div class="vz"><b>Sem conexão</b><small>O ranking e os amigos precisam de internet.</small><button class="bt y" data-a="again">Tentar de novo</button></div>';
  const offTx = '<div class="vz"><b>Você apagou seus dados</b><small>Para usar ranking e amigos, o jogo precisa guardar seu nome, seus pontos e seu progresso no servidor.</small><button class="bt g" data-a="reon">Voltar a participar</button></div>';
  const cd3 = l => `<div class="g3${l.length > 3 ? ' g5' : ''}">${l.map(([p, c, b], i) => `<div class="cd"><b>${i === 0 ? '1º' : l[i - 1][0] + 1 === p ? p + 'º' : `${l[i - 1][0] + 1}º ao ${p}º`}</b>${im(b, 'ch')}<span>${(r => r.mel ? Loja.mel + mil(r.mel) : coin + mil(r.coins))(Loja.parse(c))}</span></div>`).join('')}</div>`;
  const medal = a => `<span class="md2">${im(a.ic)}</span>`;
  const est = p => `<div class="est">${[['trofeu', p.g, '1º'], ['trofeu-prata', p.s, '2º'], ['trofeu-bronze', p.b, '3º']].map(([i, n, t]) => `<div>${im(i)}<b>${n}</b><small>${t} lugar</small></div>`).join('')}</div>`;
  const tms = l => l.length ? `<div class="tms">${l.slice(-4).map(k => `<div>${im('trofeu')}<small>${EVENTOS.temas[+k.split('-')[1] - 1]}</small></div>`).join('')}</div>` : '';      // meses com todos os selos
  const nums = l => `<div class="nu">${l.map(([v, t]) => `<div><b>${v}</b><small>${t}</small></div>`).join('')}</div>`;
  const R = {
    rank() {
      const d = data[kind], s = G.save();
      const tabs = `<div class="tabs">${[['g', 'Geral'], ['a', 'Amigos'], ['q', crown + 'Rainha']].map(([k, t]) => `<button class="${k === kind ? 'on' : ''}" data-a="tab:${k}">${t}</button>`).join('')}</div>`;
      let body, foot = '';
      const nm = r => esc(r.me ? s.name || 'Você' : r.n);
      const row = r => `<button class="rk${r.me ? ' me' : ''}" data-a="perfil:${r.t}"><b>${r.pos}</b>${face(r.c, quem(r))}<span>${nm(r)}${r.q ? crown : ''}${tit(quem(r))}</span><em>${mil(r.p)}</em></button>`;
      if (off()) body = offTx; else if (d === 'erro') body = nonet; else if (!d) body = wait;
      else {
        const pod = i => { const r = d.rows[i]; return `<div class="po p${i}">${r ? `<button data-a="perfil:${r.t}"><span class="fa vfa">${i === 0 ? im('trofeu', 'kc') : ''}${face(r.c, quem(r))}</span><b>${r.q ? crown : ''}${nm(r)}</b>${tit(quem(r))}<small>${mil(r.p)}</small></button>` : ''}<div class="st2">${i + 1}</div></div>`; };
        const near = d.me && d.me.pos > 50, rest = d.rows.slice(3);
        const pr = kind === 'a' ? '' : `<div class="pz"><div class="tt">Prêmios do fim do mês</div>${cd3(kind === 'q' ? SOCIAL.premioLiga : SOCIAL.premioGeral)}</div>`;
        body = (kind === 'q' && !d.me ? `<button class="cd ln2" data-a="rainha">${im('coroa')}<span><b>Só para quem tem o Passe Rainha</b><small>Pontos em dobro e prêmios maiores</small></span><i>›</i></button>` : '') +
          (d.rows.length ? `<div class="pods">${pod(1)}${pod(0)}${pod(2)}</div>` : '<div class="vz"><b>Ninguém pontuou ainda</b><small>Vença uma fase e comece na frente!</small></div>') +
          rest.map((r, i) => (i && r.pos > rest[i - 1].pos + 1 ? '<div class="dots">• • •</div>' : '') + row(r) + (i === 6 ? pr : '')).join('') +
          (kind === 'a' && d.rows.length < 4 ? `<button class="bt y l" data-a="convite">Convidar amigos</button>` : '') + (rest.length < 7 ? pr : '');
        const me = d.me && d.rows.find(r => r.me);
        if (me && me.pos > 3) foot = `<div class="pe">${row(me)}</div>`;
        else if (!d.me && kind === 'g') foot = '<div class="pe obs">Vença uma fase para entrar no ranking deste mês.</div>';
      }
      const nome = !off() && !s.name ? '<button class="bt y nm2" data-a="nome">Escolha seu nome para aparecer no ranking</button>' : '';
      return `<div class="in fixo"><div class="bar"><b>Ranking</b><button class="wal" data-a="pontos">Pontos ?</button><span class="wal">${dias()}</span></div><div class="ambs"><button class="cd amb" data-a="amigos">🤝<b>Amigos</b><i class="dot amdot" hidden></i><span>›</span></button><button class="cd amb" data-a="equipe">${im('escudo')}<b>Equipe</b><i class="dot eqdot" hidden></i><span>›</span></button></div>${tabs}${nome}<div class="lista">${body}</div>${foot}</div>`;
    },
    pontos() {
      const N = [['e', 'Fácil'], ['n', 'Normal'], ['h', 'Difícil'], ['v', 'Muito difícil']];
      return `<div class="in"><div class="bar">${back}<b>Como ganhar pontos</b></div><div class="cd pt">${N.map(([c, t], i) => `<div class="pl2"><i class="df ${c}">${t}</i><b>${SOCIAL.pontos[i]}</b></div>`).join('')}</div>
      <div class="eq"><div class="cd"><small>Fase difícil</small><b>${SOCIAL.pontos[2]}</b></div><u>×</u><div class="cd or"><small>Sequência</small><b>1,5</b></div><u>×</u><div class="cd vi"><small>${crown}Rainha</small><b>2</b></div></div><div class="res">= ${SOCIAL.pontos[2] * 3} pontos</div>
      <div class="mini2">${im('trofeu', 'tf')}<div>Zera todo dia 1º: todo mundo começa junto de novo.<br>Cada fase vale uma vez, na primeira vitória.</div></div></div>`;
    },
    amigos() {
      let b;
      if (off()) b = offTx; else if (soc === 'erro' || (!soc && !Online.on)) b = nonet; else if (!soc) b = wait;
      else {
        limpaVidas(); const V = SOCIAL.vidasDia, cq = vCheio(), g = soc.gifts, one = g.length === 1, nv = soc.inv - soc.paid, h = im('vida', 'bi');
        b = (g.length ? `<div class="cd vida"><span class="lv">${im('vida')}</span><div class="fx"><b>${esc(g[0])} te mandou uma vida</b><small>${one ? '' : (g.length === 2 ? 'e ' + esc(g[1]) + ' também' : `e mais ${g.length - 1} amigos`) + ' · '}${soc.gx ? vSome() : ''}</small></div><button class="bt ${cq ? 'x' : 'g'}" data-a="pegar"${cq ? ' disabled' : ''}>${cq ? 'Cheio' : 'Pegar' + (one ? '' : ' ' + g.length)}</button></div>` : '') +
          (nv > 0 || soc.mine ? `<div class="cd vida"><span class="lv">${im('bau1a')}</span><div class="fx"><b>Prêmio do convite!</b><small>${nv > 0 ? (nv === 1 ? '1 amigo chegou' : nv + ' amigos chegaram') + ' à fase 10' : 'Você chegou à fase 10'}</small></div><button class="bt g" data-a="premioconv">Pegar</button></div>` : '') +
          soc.reqs.map(r => `<div class="fr2">${face(r.c, r.t)}<div class="fx"><b>${esc(r.n)}</b>${tit(r.t)}<small>quer ser seu amigo</small></div><button class="bt g s" data-a="sim:${r.t}">Aceitar</button><button class="bt w s" data-a="nao:${r.t}">✕</button></div>`).join('') +
          `<button class="bt r l" data-a="pedir">${h}${soc.asked ? 'Pedido enviado ✓' : 'Pedir vidas aos amigos'}</button><div class="obs">Hoje: você mandou ${soc.sent} de ${V} · recebeu ${soc.got} de ${V}</div><div class="tt">Meus amigos</div>` +
          (soc.friends.length ? soc.friends.map(f => `<div class="fr2"><button class="fbt" data-a="perfil:${f.t}">${face(f.c, f.t)}<span class="fx"><b>${esc(f.n)}</b>${tit(f.t)}<small>Fase ${f.l} · ${f.ask ? 'pediu vida' : f.d <= 0 ? 'jogou hoje' : f.d === 1 ? 'ontem' : f.d > 30 ? 'há mais de um mês' : `há ${f.d} dias`}</small></span></button>${f.sent ? '<span class="env">Enviada ✓</span>' : `<button class="bt ${f.ask ? 'g' : 'w'} s" data-a="mandar:${f.t}">${h}Mandar</button>`}</div>`).join('')
            : '<div class="vz"><b>Nenhum amigo ainda</b><small>Convide alguém ou coloque o código de um amigo.</small></div>') +
          `<div class="cd cod"><small>Meu código</small><b>${soc.code}</b><button class="bt y s" data-a="copiar">Copiar</button></div><div class="two"><button class="bt y fx" data-a="convite">Convidar</button><button class="bt b2 fx" data-a="codigo">Colocar código</button></div>`;
      }
      return `<div class="in"><div class="bar">${back}<b>Amigos</b><span class="wal">${soc && soc.friends ? soc.friends.length + ' de 50' : ''}</span></div>${b}</div>`;
    },
    convite() {
      const n = soc && soc.inv || 0, C = SOCIAL.convite, M = Object.keys(C.marcos);
      const nx = M.find(k => n < +k) || M[M.length - 1];
      return `<i class="ray r2"></i><div class="in"><div class="bar">${back}<span></span></div><div class="ttl">Convide amigos</div><div class="sub">Você ganha e o seu amigo também</div>${im('bau1a', 'xl sm2')}<div class="pan"><div class="ga"><div><small>Você ganha</small>${Loja.chips(Loja.parse(C.cada))}</div><div><small>Seu amigo ganha</small>${Loja.chips(Loja.parse(C.amigo))}</div></div><div class="see2">Vale quando ele chegar à fase 10${soc && soc.wait ? ` · ${soc.wait} a caminho` : ''}</div>
      <div class="passos">${M.map((k, i) => `<div class="${n >= +k ? 'ok2' : ''}">${im('bau' + i)}<b>${k} amigos</b></div>`).join('')}</div><div class="obs pr3">Baú de ${nx} amigos: ${Loja.chips(Loja.parse(C.marcos[nx]))}</div><div class="br"><i style="width:${n * 10}%"></i><span>${n} de 10 amigos</span></div><button class="bt g l" data-a="enviar">Enviar convite</button></div></div>`;
    },
    perfil() {
      const p = prof, s = G.save();
      if (p === 'erro' || !p) return `<div class="in"><div class="bar">${back}<b>Perfil</b></div>${p ? nonet : wait}</div>`;
      const me = p.me, n = me ? s.name || 'Escolha seu nome' : p.n, tot = me ? (s.ach || []).length : p.ach;
      const med = (me ? (s.ach || []).slice(-5).reverse() : p.medals).map(id => ALL.find(a => a.id === id)).filter(Boolean);
      const l = [[p.g + p.s + p.b, 'pódios no ranking'], [p.best ? p.best + 'º' : '–', 'melhor lugar'], [mil((me ? s.level : p.l) - 1), 'fases vencidas'], [mil(me ? Object.keys(s.best || {}).length : p.rec), 'sem usar ajuda'],
        ['×' + String(1 + (me ? s.maxStreak || 0 : p.streak) * .25).replace('.', ','), 'maior sequência'], [me ? st().ch || 0 : p.ch, 'desafios vencidos']];
      const rd = me ? ready() : 0;
      return `<div class="in"><div class="bar">${back}<b>${me ? 'Meu perfil' : 'Perfil'}</b>${me ? '<button class="wal" data-a="editar">Editar</button>' : ''}</div>
      <div class="tp"><${me ? 'button data-a="visu" aria-label="Mudar meu visual"' : 'div'} class="vgr">${face(p.c, me ? 'me' : p.t)}</${me ? 'button' : 'div'}><div class="nmm">${p.queen ? crown : ''}${esc(n)}</div>${tit(me ? 'me' : p.t)}<small>Fase ${me ? s.level : p.l}${p.since ? ' · joga desde ' + mes(p.since) : ''}</small></div>
      ${me ? `<button class="cd amb vbt" data-a="visu">🎨<b>Meu visual<small>${Visual.total() ? `${mil(Visual.total())} para pegar!` : `${mil(Visual.tenho())} de ${mil(Visual.todos())} coletados`}</small></b><i class="dot"${Visual.total() ? '' : ' hidden'}></i><span>›</span></button>` : ''}${me && !Online.logged ? '<button class="cd amb cta" data-a="conta">🔒<b>Guarde seu progresso<small>Crie sua conta ou entre</small></b><span>›</span></button>' : ''}${me ? '<button class="cd amb" data-a="amigos">🤝<b>Meus amigos</b><i class="dot amdot" hidden></i><span>›</span></button>' : ''}
      <div class="tt">Troféus de ranking</div>${est(p)}${tms(me ? s.tm || [] : p.tm || [])}${me ? Visual.colecao() : ''}${Equipe.perfil(p.eq)}<div class="tt">Melhores tempos das fases</div><${p.r3 ? 'button data-a="podios"' : 'div'} class="tops"><div>${im('trofeu')}<span><b>${p.r1 == null ? '–' : mil(p.r1)}</b><small>${p.r1 === 1 ? 'fase' : 'fases'} em 1º lugar</small></span></div><div>${im('trofeu-bronze')}<span><b>${p.r3 == null ? '–' : mil(p.r3)}</b><small>${p.r3 === 1 ? 'fase' : 'fases'} entre os 3 primeiros</small></span></div></${p.r3 ? 'button' : 'div'}>${p.r3 ? '<button class="no vpd" data-a="podios">Ver quais fases ›</button>' : ''}${nums(l)}${me ? '<button class="bt y l vst" data-a="stats">Ver todas as estatísticas</button>' : ''}
      <div class="cd cq"><div class="cqt"><b>Conquistas</b><span>${tot} de ${ALL.length}</span></div>${med.length ? `<div class="mds">${med.map(medal).join('')}</div>` : `<small>${me ? 'Vença fases para ganhar suas medalhas.' : 'Nenhuma medalha ainda.'}</small>`}${me ? `<button class="bt ${rd ? 'g' : 'y'} s" data-a="conq">${rd ? `Pegar prêmios (${rd})` : 'Ver todas'}</button>` : ''}</div>
      ${me ? '' : `<div class="two"><button class="bt g fx st" data-a="adicionar"${p.friend || p.asked ? ' disabled' : ''}>${p.friend ? 'Amigos ✓' : p.asked ? 'Pedido enviado' : 'Adicionar'}</button><button class="bt p fx st" data-a="desafiar">Desafiar</button></div>${p.friend ? '<button class="no" data-a="remover">Remover dos amigos</button>' : ''}<button class="no" data-a="denunciar">Denunciar</button>`}</div>`;
    },
    conq() {
      const f = a => got(a) ? 2 : a.f() >= a.n ? 0 : 1, l = ALL.map(a => ({ a, k: f(a), v: Math.min(1, a.f() / a.n) })).sort((x, y) => x.k - y.k || y.v - x.v || x.a.i - y.a.i);
      return `<div class="in"><div class="bar">${back}<b>Conquistas</b><span class="wal">${(G.save().ach || []).length} de ${ALL.length}</span><span class="wal" data-c>${coin}<b>${mil(G.shown())}</b></span></div>${l.map(({ a, k, v }) => `<div class="cd ac${['  pega', '', ' feito'][k]}"><span class="aci">${im(a.ic)}</span><div class="fx"><b>${a.t}</b><small>${a.d}</small>${k === 1 ? `<div class="br"><i style="width:${v * 100}%"></i><span>${mil(a.f())} / ${mil(a.n)}</span></div>` : ''}</div>${k === 2 ? '<em>✓</em>' : k === 0 ? `<button class="bt g s" data-a="medalha:${a.id}">Pegar<br>${coin}${a.c}</button>` : `<span class="pr2">${coin}${a.c}</span>`}</div>`).join('')}</div>`;
    },
    // tudo o que o jogo conta da pessoa (vai virar título, moldura e ícone no futuro)
    stats() {
      const s = G.save(), q = st(), t = tot && tot !== 'erro' ? tot : null, n = v => v == null ? '–' : v >= 1e6 ? (Math.floor(v / 1e5) / 10).toLocaleString('pt-BR') + ' mi' : mil(v), z = k => n(q[k] || 0);
      const tempo = x => { const m = Math.floor(x / 60), h = Math.floor(m / 60); return h ? `${mil(h)}h${h < 100 ? String(m % 60).padStart(2, '0') : ''}` : m + ' min'; };
      const best = Object.values(s.best || {}), cor = Object.entries(q.cor || {}).sort((a, b) => b[1] - a[1])[0], dw = (s.dw || []).length, sv = k => `<span class="ps">${G.svg(k)}</span>`;
      const sec = (tt, l) => `<div class="tt">${tt}</div><div class="sts">${l.map(([v, d, i]) => `<div>${i || ''}<b>${v}</b><small>${d}</small></div>`).join('')}</div>`;
      return `<div class="in"><div class="bar">${back}<b>Estatísticas</b></div>
      <div class="two sth"><div class="cd"><svg viewBox="0 0 48 48" aria-hidden="true">${[['#e5484d',3,24],['#3e8ef7',25,24],['#f7b52b',14,3]].map(([c,x,y])=>`<rect x="${x}" y="${y+2}" width="20" height="20" rx="5" fill="#0004"/><rect x="${x}" y="${y}" width="20" height="20" rx="5" fill="${c}"/><rect x="${x+3}" y="${y+3}" width="14" height="5" rx="2.500" fill="#fff" opacity=".45"/>`).join('')}</svg><span><b>${z('bl')}</b><small>blocos pegos</small></span></div><div class="cd">${im('relogio')}<span><b>${t ? tempo(t.s) : '–'}</b><small>de jogo</small></span></div></div>
      ${sec('Fases', [[n(s.level - 1), 'fases vencidas'], [n(bosses()), 'muito difíceis'], [n(best.length), 'sem usar ajuda'], [t ? n(t.w) : '–', 'vitórias'], [t ? n(t.l) : '–', 'derrotas'], [t && t.w + t.l ? Math.round(t.w / (t.w + t.l) * 100) + '%' : '–', 'de vitórias']])}
      ${sec('Recordes', [[best.length ? G.clock(best.reduce((a, b) => Math.min(a, b))) : '–', 'fase mais rápida'], ['×' + String(1 + (s.maxStreak || 0) * .25).replace('.', ','), 'maior sequência'], [z('bm'), 'blocos em um dia']])}
      ${sec('Caixas e poderes', [[z('cx'), 'caixas completas'], [cor ? cor[0][0].toUpperCase() + cor[0].slice(1) : '–', 'cor mais usada'], [n(['slot', 'shuffle', 'grab', 'vacuum'].reduce((a, k) => a + (q['p_' + k] || 0), 0)), 'poderes usados']])}
      <div class="sts q4">${[['slot', 'vaga extra'], ['shuffle', 'embaralhar'], ['grab', 'gancho'], ['vacuum', 'ímã']].map(([k, d]) => `<div>${sv(k)}<b>${z('p_' + k)}</b><small>${d}</small></div>`).join('')}</div>
      ${sec('x1', [[z('x1j'), 'partidas'], [z('x1v'), 'vitórias'], [z('x1m'), 'maior sequência']])}<div class="sts umq"><div><small>Melhor rank</small><b>${q.x1p == null ? 'Ainda sem rank' : X1.rankNome(q.x1p)}</b></div></div>
      ${sec('Desafios', [[n(dw), 'desafios do dia'], [n((s.tm || []).length), 'meses perfeitos'], [z('ch'), 'desafios de amigos']])}
      ${sec('Coleção e ganhos', [[n(s.level - 1 + dw), 'desenhos completos'], [n((s.fb || 0) + (q.bx || 0)), 'baús abertos'], [z('ms'), 'missões'], [z('go'), 'ouro ganho', im('moeda')], [z('me'), 'mel ganho', im('mel')], [t ? n(t.v) : '–', 'vídeos vistos', im('video')]])}
      ${Equipe.numeros(G.save().eqs || {}, sec)}
      ${sec('Amigos e presença', [[n(s.nf || 0), 'amigos'], [z('lv'), 'vidas enviadas'], [t ? n(t.d) : '–', 'dias jogados']])}
      <div class="obs">${prof && prof.since ? 'Você joga desde ' + mes(prof.since) + '. ' : ''}Blocos, caixas, poderes, x1, ouro e mel começaram a ser contados agora.${t ? '' : ' Sem internet, alguns números ficam com –.'}</div></div>`;
    },
    premio() {
      const x = (G.save().pz || [])[0]; if (!x) return '';
      const c = prizeOf(x), b = Math.min(x.pos, x.lpos || 1e9), t = b <= 3 ? ['trofeu', 'trofeu-prata', 'trofeu-bronze'][b - 1] : 'bau1a';
      return `<i class="ray r2"></i><div class="in"><div class="ttl">Fim do mês!</div><div class="sub">Ranking de ${mes(x.m)}</div>${im(t, 'xl tr2')}<div class="pan"><div class="pos">Você ficou em <b>${mil(x.pos)}º</b></div>${x.lpos ? `<div class="pos p2x">${crown}Liga da Rainha: <b>${mil(x.lpos)}º</b></div>` : ''}${c ? `<div class="its">${Loja.chips(c)}</div>` : ''}<div class="see2">${b <= 3 ? 'O troféu já está no seu perfil!' : c ? 'Mandou bem!' : 'Um novo mês começou. Todo mundo do zero!'}</div><button class="bt g l" data-a="receber">${c ? 'Pegar prêmio' : 'Bora jogar'}</button></div></div>`;
    },
  };
  const OV = ['premio', 'stats', 'conq', 'convite', 'pontos', 'perfil', 'amigos', 'rank'];
  function paint(id) { const el = $('#' + id), l = el.querySelector('.lista'), y = l ? l.scrollTop : el.scrollTop; el.innerHTML = R[id](); const n = el.querySelector('.lista'); if (n) n.scrollTop = y; else el.scrollTop = y; if (id === 'rank') el.classList.toggle('li', kind === 'q'); if (id === 'rank' || id === 'perfil') { const v = Social.dots().amigos; el.querySelectorAll('.amdot').forEach(d => { d.hidden = !v; }); } if (id === 'perfil') el.classList.toggle('li', !!(prof && prof.queen)); Visual.busca(); }
  function show(id) { const el = $('#' + id); el.hidden = false; paint(id); el.scrollTop = 0; if (id === 'rank') loadBoard(); if (id === 'amigos' || id === 'convite') loadSoc(); }
  async function loadBoard(force) {
    const k = kind; if (off() || !Online.on) return;
    if (!force && data[k] && data[k] !== 'erro' && Date.now() - data[k].at < 60000) return;
    try { await G.sync(); const r = await rpc('board', { p_kind: k }); r.at = Date.now(); data[k] = r; } catch (e) { if (!data[k]) data[k] = 'erro'; }
    if (!$('#rank').hidden && k === kind) paint('rank');
  }
  async function loadSoc() {
    if (off()) return;
    try { await news(); } catch (e) { if (!soc) { soc = 'erro'; paint('amigos'); soc = null; } else G.toast('Sem conexão', 1400); }
  }
  let tot = null;
  async function totais() { if (off() || !Online.on) return; try { await G.sync(); tot = await rpc('my_totals'); } catch (e) { tot = tot || 'erro'; } if (!$('#stats').hidden) paint('stats'); }
  async function openProf(t, z) {
    $('#perfil').style.zIndex = z || ''; prof = null; show('perfil');
    if (!t && off()) { prof = localMe(); paint('perfil'); return; }
    try { if (!t) await G.sync(); const [p, tp, eq] = await Promise.all([rpc('profile', { p_tag: t || null }), rpc('level_tops', { p_tag: t || null }).catch(() => null), rpc('team_stats', { p_tag: t || null }).catch(() => null)]); prof = p ? { ...p, ...tp, eq } : 'erro'; } catch (e) { prof = t ? 'erro' : localMe(); }
    paint('perfil');
  }
  const localMe = () => ({ me: true, g: 0, s: 0, b: 0, best: null, queen: Loja.isQueen() });      // sem internet o próprio perfil ainda abre

  // ---------- vidas ----------
  const cheio = () => G.showModal({ title: 'Seus corações já estão cheios! ❤️', text: soc && soc.gifts && soc.gifts.length ? 'Gaste uma vida para poder pegar. A vida de amigo espera 24 horas e depois some.' : 'Peça quando gastar alguma vida.', buttons: [{ label: 'Entendi', onClick: G.hideModal }] });
  // vida de amigo vale 24 horas: soc.gx = segundos que faltam para cada uma sumir (conferido no servidor)
  function limpaVidas() { if (!soc || !soc.gx) return; const p = (Date.now() - socAt) / 1000; while (soc.gx.length && soc.gx[0] <= p) { soc.gx.shift(); soc.gifts.shift(); } }
  const vCheio = () => Loja.infLives() || G.lives() >= G.maxLives;
  function vSome() { const m = Math.max(1, Math.ceil((soc.gx[0] - (Date.now() - socAt) / 1000) / 60)); return 'Some em ' + (m >= 60 ? Math.floor(m / 60) + 'h' : m + ' min'); }
  function vidas() { limpaVidas(); const n = soc && soc.gifts ? soc.gifts.length : 0; return { n, de: n ? soc.gifts[0] : '', some: n && soc.gx ? vSome() : '', cheio: vCheio() }; }
  async function pegar(el) {
    if (Loja.infLives()) { G.toast('Suas vidas estão infinitas agora', 1900); return false; }
    const room = G.maxLives - G.lives(); if (room <= 0) { cheio(); return false; }
    const k = await rpc('take_lives', { p_n: room });
    if (k) { G.addLives(k); G.sfx('win'); soc.gifts.splice(0, k); if (soc.gx) soc.gx.splice(0, k); Avisos.premio({ v: k }, el); }
    await news(); return k > 0;
  }
  async function pedir() {
    if (!soc) await news();
    if (!Loja.infLives() && G.lives() < G.maxLives) {
      if (!soc.friends.length) { show('convite'); G.toast('Convide um amigo para pedir vidas', 1800); return; }
      if (!soc.asked) { await rpc('ask_lives'); soc.asked = true; paint('amigos'); }
      G.toast('Seus amigos vão ver o pedido ❤️', 1800);
    } else cheio();
  }
  // botões extras nas janelas de vida
  function lifeButtons() {
    if (!Online.on || off() || !soc || !soc.friends) return [];
    const n = soc.gifts.length;
    return [{ label: n ? `Pegar vida de amigo (${n})` : 'Pedir vida aos amigos', onClick: () => { G.hideModal(); if (G.inGame()) G.hubNow(); show('amigos'); act(n ? pegar : pedir); } }];
  }

  // ---------- convite ----------
  const link = () => location.origin + location.pathname + '#c=' + soc.code;
  function readInvite() {
    const m = /^#c=([A-Za-z0-9]{6})$/.exec(location.hash);
    if (m) { history.replaceState(null, '', location.pathname + location.search); localStorage.setItem('fmg_inv', m[1]); }
    if (localStorage.getItem('fmg_inv')) tryInvite();
  }
  async function tryInvite() {
    const c = localStorage.getItem('fmg_inv'); if (!c || inviting || !Online.on || off()) return;
    if (!G.free()) { setTimeout(tryInvite, 1200); return; }
    inviting = true;
    try {
      const r = await rpc('use_invite', { p_code: c }); localStorage.removeItem('fmg_inv');
      if (r.r === 'voce') G.toast('Esse convite é seu! Mande para um amigo 🐜', 2400);
      else if (r.r === 'nao') G.toast('Esse convite não existe mais', 1800);
      else G.showModal({ title: r.r === 'cheio' ? 'Lista cheia' : `Você e ${r.n} são amigos!`, text: (r.r === 'cheio' ? 'Um de vocês já tem 50 amigos. ' : '') + (r.novo ? `Chegue à fase 10 e vocês dois ganham ${Loja.parse(SOCIAL.convite.amigo).coins} de ouro.` : 'Vocês já podem trocar vidas e se ver no ranking.'), buttons: [{ label: 'Legal!', onClick: G.hideModal }] });
      await news();
    } catch (e) { /* sem internet: tenta na próxima abertura */ }
    inviting = false;
  }

  // ---------- toques ----------
  async function act(f) {
    if (busy) return; busy = true;
    try { await f(); } catch (e) { G.toast(navigator.onLine === false ? 'Conecte-se à internet para isso' : 'Não deu certo. Tente de novo.', 1800); }
    busy = false;
  }
  const friend = t => soc && soc.friends && soc.friends.find(f => f.t === t);
  const SAY = { nao: 'Código não encontrado', voce: 'Esse código é o seu 🐜', ja: 'Vocês já são amigos', cheio: 'Lista de amigos cheia (50)' };
  const ACT = {
    close(_, el) { el.closest('.lj').hidden = true; if (!$('#perfil').hidden && prof && prof.me) paint('perfil'); G.refresh(); },
    tab(k) { kind = k; paint('rank'); $('#rank .lista').scrollTop = 0; loadBoard(); },
    again() { data = {}; if (!$('#perfil').hidden) { $('#perfil').hidden = true; } if (!$('#rank').hidden) { paint('rank'); loadBoard(); } if (!$('#amigos').hidden) { paint('amigos'); loadSoc(); } },
    reon() { delete G.save().noSync; G.persist(); data = {}; soc = null; if (!$('#rank').hidden) show('rank'); if (!$('#amigos').hidden) show('amigos'); },
    equipe: () => Equipe.show(), visu: () => Visual.show(), passe: () => { closeAll(); Loja.show('passe'); }, pontos: () => show('pontos'), amigos: () => { $('#perfil').hidden = true; show('amigos'); }, conta: () => Conta.open(), rainha: () => Loja.show('rainha'), convite: () => show('convite'), conq: () => show('conq'), stats: () => { show('stats'); totais(); }, perfil: t => openProf(t),
    nome: () => G.askName(() => { G.sync().then(() => { data = {}; loadBoard(true); }); paint('rank'); }),
    editar() { $('#prof').hidden = false; G.renderProf(); },
    pegar: () => act(pegar), pedir: () => act(pedir),
    mandar: t => act(async () => {
      const f = friend(t), r = await rpc('send_life', { p_tag: t }), n = f ? f.n : 'Seu amigo';
      if (r === 'ok') { add('lv'); G.persist(); G.sfx('star'); }
      G.toast({ ok: 'Vida enviada para ' + n + ' ❤️', ja: 'Você já mandou hoje', limite: `Você já mandou ${SOCIAL.vidasDia} vidas hoje`, cheio: n + ' já recebeu o máximo por hoje', nao: 'Vocês não são mais amigos' }[r], 1900);
      await news();
    }),
    sim: t => act(async () => { const r = await rpc('answer_friend', { p_tag: t, p_yes: true }); G.toast(r === 'ok' ? 'Agora vocês são amigos! 🎉' : SAY[r] || 'Pedido não existe mais', 1700); await news(); }),
    nao: t => act(async () => { await rpc('answer_friend', { p_tag: t, p_yes: false }); await news(); }),
    copiar: () => G.copy(soc.code).then(() => G.toast('Código copiado', 1300)),
    codigo() {
      const i = document.createElement('input'); i.className = 'nm-in'; i.maxLength = 6; i.placeholder = 'Código do amigo'; i.autocomplete = 'off'; i.setAttribute('autocapitalize', 'characters');
      G.showModal({ title: 'Código do amigo', extra: i, cls: 'top', text: '', buttons: [
        { label: 'Adicionar', onClick: () => { const c = i.value.trim(); if (c.length !== 6) { G.sfx('err'); i.focus(); return; } G.hideModal(); act(async () => { const r = await rpc('add_friend', { p_code: c }); G.toast(r.r === 'ok' ? `Você e ${r.n} são amigos! 🎉` : SAY[r.r], 2000); await news(); }); } },
        { label: 'Voltar', cls: 'ghost', onClick: G.hideModal } ] });
      setTimeout(() => i.focus(), 100);
    },
    enviar: () => act(async () => {
      if (!soc) await news();
      const text = 'Joga Formigueiro comigo! 🐜 Entre pelo meu convite e a gente ganha ouro:', url = link();
      if (navigator.share) { try { await navigator.share({ text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      await G.copy(text + ' ' + url); G.toast('Convite copiado! Cole na conversa 🐜', 2000);
    }),
    premioconv: (_, el) => act(async () => {
      const r = await rpc('claim_invites'), l = [];
      for (let n = r.de + 1; n <= r.ate; n++) { l.push(Loja.parse(SOCIAL.convite.cada)); if (SOCIAL.convite.marcos[n]) l.push(Loja.parse(SOCIAL.convite.marcos[n])); }
      if (r.meu) l.push(Loja.parse(SOCIAL.convite.amigo));
      if (l.length) { G.sfx('win'); await new Promise(ok => Loja.give(Loja.sum(l), el, ok)); }
      await news();
    }),
    adicionar: () => act(async () => { const p = prof, r = await rpc('ask_friend', { p_tag: p.t }); if (r === 'ok') p.friend = true; else if (r === 'pedido') p.asked = true; G.toast({ ok: 'Agora vocês são amigos! 🎉', pedido: 'Pedido enviado para ' + p.n, cheio: 'Muitos pedidos. Tente outro dia.' }[r] || SAY[r], 1800); paint('perfil'); await news(); }),
    podios() { if (prof.me) Fases.show('pod'); else Fases.show('pod', { t: prof.t, n: prof.n }); },
    denunciar() { Central.denuncia(prof.n, prof.t); },
    remover() { const p = prof; G.showModal({ title: `Remover ${p.n}?`, text: 'Vocês deixam de trocar vidas.', buttons: [{ label: 'Remover', cls: 'danger', onClick: () => { G.hideModal(); act(async () => { await rpc('drop_friend', { p_tag: p.t }); p.friend = false; paint('perfil'); await news(); }); } }, { label: 'Voltar', cls: 'ghost', onClick: G.hideModal }] }); },
    desafiar: () => act(async () => {
      const p = prof, r = await rpc('rival', { p_tag: p.t, p_max: Math.min(1000, G.save().level) });
      if (!r) { G.toast(p.n + ' ainda não tem recorde numa fase que você já jogou', 2400); return; }
      G.showModal({ title: 'Desafiar ' + p.n, text: `${p.n} fez a fase ${r.n} em ${G.clock(r.ms)}, sem ajuda. Consegue ser mais rápido? Não gasta vida.`, buttons: [
        { label: 'Aceitar o desafio', onClick: () => { G.hideModal(); closeAll(); G.challenge({ n: r.n, t: r.ms, name: p.n }); } }, { label: 'Agora não', cls: 'ghost', onClick: G.hideModal } ] });
    }),
    medalha(id, el) {
      const a = ALL.find(x => x.id === id), s = G.save(); if (busy || !a || got(a) || a.f() < a.n) return;
      busy = true; (s.ach = s.ach || []).push(id); G.persist(); G.sfx('star'); G.soon();
      Loja.give({ coins: a.c, b: [], inf: 0 }, el, () => { busy = false; paint('conq'); });
    },
    receber(_, el) {
      const s = G.save(); if (busy || !(s.pz || []).length) return;
      busy = true; const c = prizeOf(s.pz[0]); s.pz.shift(); G.persist();
      const end = () => { busy = false; $('#premio').hidden = true; G.refresh(); setTimeout(tryPrize, 400); };
      if (c) Loja.give(c, el, end); else end();
    },
  };
  function closeAll() { Visual.close(); OV.forEach(id => { $('#' + id).hidden = true; }); }
  function init(api) {
    G = api;
    OV.forEach(id => $('#' + id).addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const [a, x] = b.dataset.a.split(':'); G.sfx('tap'); ACT[a](x, b); }));
    window.addEventListener('hashchange', readInvite);
  }
  return {
    init, show, win, flush, news, add, stats: st, lifeButtons, readInvite, closeAll, mine: () => openProf(null), openProfile: (t, z) => openProf(t, z),
    edited() { if (!$('#perfil').hidden) openProf(null); },
    reset() { soc = null; socAt = 0; data = {}; prof = null; tot = null; Visual.reset(); },
    vidas, presentes: () => vidas().n, pegarVidas: pegar,
    boot() { readInvite(); tryPrize(); },
    queen: () => rpc('test_queen').then(ok => { if (ok) { data = {}; return news(); } }).catch(() => {}),
    isOpen: () => Visual.isOpen() || OV.some(id => !$('#' + id).hidden),
    wallet: () => { const id = OV.find(i => !$('#' + i).hidden); return id ? $('#' + id + ' [data-c]') : null; },
    repaint() { paint('perfil'); }, bosses, voltou() { if (!$('#perfil').hidden && prof) paint('perfil'); },
    dots: () => ({ rank: false, perfil: ready() > 0 || Visual.dot(), amigos: !!(soc && soc.friends && ((soc.gifts.length && G.lives() < G.maxLives) || soc.reqs.length || soc.inv > soc.paid || soc.mine)) }),
  };
})();
