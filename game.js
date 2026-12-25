'use strict';
(() => {
  const cvs = document.getElementById('game');
  const ctx = cvs.getContext('2d');
  const $ = s => document.querySelector(s);

  const BASE_SLOTS = 5, MAX_SLOTS = 9;   // vagas da fase vêm do gerador (5 a 7); até +2 extras
  const WIN_COINS = 10;
  const MAX_LIVES = 5, vidaMs = () => Melhora.val('vida') * 1000;      // 30 min, menos com a melhoria Coração forte
  const ANT_SPEED = 4.5;       // células por segundo (o quadro tem mais casas, então anda um pouco mais rápido)
  const SPAWN_GAP = 0.55;      // segundos entre uma formiga e outra saindo da caixa
  const PICK_PAUSE = 0.12;     // pegar o bloco é rápido (sem tranco)
  const EXIT_T = 0.9;          // da caixa até a borda de baixo do pano (tempo fixo, igual em toda tela)
  const NORMAL_MULT = 2;       // velocidade normal do jogo (era a antiga x2)
  const FAST_MULT = 2.5;       // jogo rápido (liberado por vídeo)
  const AUTO_MULT = 4;         // fila vazia: acelera sozinho até o fim
  const TURBO_MS = 5 * 60 * 1000;
  const turboLeft = () => Math.max(0, (save.fastUntil || 0) - Date.now());
  const PRICES = LOJA.poder;     // preços no topo de loja.js
  const BOOSTER_NAMES = { grab: 'Gancho', vacuum: 'Ímã', slot: 'Vaga extra', shuffle: 'Embaralhar' };
  const SAVE_KEY = 'formigueiro_save_v1';
  const DEFAULT_SAVE = {
    level: 1, coins: 100, boosters: { grab: 0, vacuum: 0, slot: 0, shuffle: 0 },   // cada poder chega na sua fase (ver TUT)
    lives: MAX_LIVES, livesAt: 0, sound: true, music: true, speed: 1, tutorialDone: false,
  };

  const DEBUG_GEN = /[?&]debuggen/.test(location.search);
  let save = loadSave();
  const params = new URLSearchParams(location.search);
  if (params.get('level')) save.level = Math.max(1, parseInt(params.get('level'), 10) || 1);

  function loadSave() {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
      return { ...DEFAULT_SAVE, ...s, boosters: { ...DEFAULT_SAVE.boosters, ...(s.boosters || {}) } };
    } catch (e) { return JSON.parse(JSON.stringify(DEFAULT_SAVE)); }
  }
  let frozen = false;      // trocando pelo progresso da conta: nada mais grava até recarregar
  // ouro e mel ganhos na vida toda: conta toda vez que o saldo sobe, venha de onde vier
  let ouroAntes = save.coins || 0, melAntes = save.mel || 0;
  function contaGanhos() {
    const c = save.coins || 0, m = save.mel || 0;
    if (c > ouroAntes) Social.add('go', c - ouroAntes); if (m > melAntes) Social.add('me', m - melAntes);
    ouroAntes = c; melAntes = m;
  }
  function persist() { if (frozen) return; contaGanhos(); localStorage.setItem(SAVE_KEY, JSON.stringify(save)); refreshHud(); }

  let S = null;          // estado da fase
  let noQueen = false;   // testes das fases: sem a vaga extra da Rainha
  const L = {};          // layout
  let DPR = 1, CW = 0, CH = 0;

  // ================= VIDAS =================
  function tickLives() {
    const now = Date.now();
    let changed = false;
    while (save.lives < MAX_LIVES && save.livesAt && now >= save.livesAt) {
      save.lives++; changed = true;
      save.livesAt = save.lives < MAX_LIVES ? save.livesAt + vidaMs() : 0;
    }
    if (changed) persist();
  }
  // sequência de vitórias: cada vitória soma +0,25× nas moedas (até 3×); perder uma vida zera
  const STREAK_STEP = 0.25, STREAK_MAX = 8;            // 1 + 8 × 0,25 = 3×
  const streakMult = (n = save.streak || 0) => 1 + Math.min(STREAK_MAX, n) * STREAK_STEP;
  const fmtMult = m => '×' + m.toFixed(2).replace(/0$/, '').replace(/\.0$/, '').replace('.', ',');
  // perder uma vida zera a sequência (e libera a oferta de recuperar por vídeo, 1 vez por sequência)
  let recoverPending = 0;
  function loseLife() {
    statAdd('l');
    msLose();
    save.winAds = 0;   // conta do vídeo por vitórias seguidas
    const prev = save.streak || 0;
    save.streak = 0; save.midLevel = false; largaMeio();
    if (prev >= 1 && !save.streakRecUsed) recoverPending = prev;
    if (!Loja.infLives()) {
      if (save.lives >= MAX_LIVES) save.livesAt = Date.now() + vidaMs();
      save.lives = Math.max(0, save.lives - 1);
    }
    persist();
  }
  function offerRecover() {
    if (!recoverPending) return;
    const v = recoverPending; recoverPending = 0;
    showModal({
      title: 'Sequência perdida 😢',
      text: `Sua sequência ${fmtMult(streakMult(v))} acabou. Assista um vídeo e ela volta de onde parou.`,
      buttons: [
        { label: '📺 Recuperar sequência', cls: 'ad', onClick: async () => {
          hideModal();
          if (await ad('recuperar_sequencia')) {
            save.streak = v; save.streakRecUsed = true; persist(); refreshHud();
            toast('Sequência ' + fmtMult(streakMult(v)) + ' recuperada!', 1800);
          }
        } },
        { label: 'Agora não', cls: 'ghost', onClick: hideModal },
      ],
    });
  }
  function fmtTime(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  const fmtLong = ms => ms >= 3600e3 ? Math.floor(ms / 3600e3) + 'h' + String(Math.floor(ms / 60000) % 60).padStart(2, '0') : fmtTime(ms);

  // entra numa fase só se tiver vida
  function playLevel(n) {
    tickLives();
    if (meio && meio.n === n) { goGame(n); return; }
    if (save.lives > 0 || Loja.infLives()) { goGame(n); return; }
    if (S) S.state = 'nolives';
    showModal({
      title: 'Sem vidas ❤️',
      text: `A próxima vida chega em ${fmtTime(save.livesAt - Date.now())}.`,
      buttons: [
        { label: '📺 Assistir e ganhar 1 vida', cls: 'ad', onClick: async () => {
          hideModal();
          if (await ad('sem_vidas')) { save.lives++; if (save.lives >= MAX_LIVES) save.livesAt = 0; persist(); startLevel(n); }
          else playLevel(n);
        } },
        { html: `Encher vidas · ${Loja.mel}${LOJA.encherVidas}`, onClick: () => { hideModal(); Loja.buyLives(0, true, () => playLevel(n), () => playLevel(n)); } },
        { html: `1 hora infinita · ${Loja.mel}${LOJA.vidaHora}`, onClick: () => { hideModal(); Loja.buyLives(1, true, () => playLevel(n), () => playLevel(n)); } },
        ...Social.lifeButtons(),
        { label: 'Esperar', cls: 'ghost', onClick: () => { hideModal(); if (screen === 'game') goHub(); } },
      ],
    });
  }

  // ================= SALVAR A FASE NO MEIO =================
  // Guarda a fase normal a cada jogada (e a cada 2 s). Fechou o jogo: ao voltar, continua dali, sem gastar vida.
  // Desafio, Desafio do dia e x1 não guardam.
  const MEIO = 'fmg_meio';
  let meio = null, meioT = 0;
  function guardaMeio() {
    if (frozen || !S || S.dry || S.ch || S.dd || S.x1 || S.state !== 'play' || !save.midLevel || screen !== 'game') return;
    // formiga no caminho conta como se já tivesse entregado
    const grid = S.grid.slice(), menos = new Map(), volta = new Map(); let rem = S.remaining;
    for (const a of S.ants) { if (a.phase === 'go') { if (grid[a.target.i] >= 0) { grid[a.target.i] = -1; rem--; } } if (a.phase === 'go' || a.has) menos.set(a.box, (menos.get(a.box) || 0) + 1); else volta.set(a.box, (volta.get(a.box) || 0) + 1); }
    const cx = b => { const { fly, ...x } = b; return { ...x, count: b.count - (menos.get(b) || 0) }; };
    try {
      localStorage.setItem(MEIO, JSON.stringify({ n: S.n, W: S.W, H: S.H, total: S.total, rem, grid: Array.from(grid).join(), cols: S.columns.map(c => c.map(cx)),
        slots: S.slots.map(s => s && { box: cx(s.box), home: s.home + (volta.get(s.box) || 0) }), max: S.maxSlots, clk: S.clk || 0, power: S.power, conts: S.conts, queen: S.queen }));
    } catch (e) { /* sem espaço: segue sem guardar */ }
  }
  const largaMeio = () => { meio = null; localStorage.removeItem(MEIO); };
  function leMeio() { try { const m = JSON.parse(localStorage.getItem(MEIO) || 'null'); return m && m.n === save.level ? m : null; } catch (e) { return null; } }
  function voltaMeio(m) {      // põe a fase guardada por cima da que acabou de abrir
    if (m.W !== S.W || m.H !== S.H || m.total !== S.total) return false;      // o desenho mudou numa atualização
    S.grid.set(m.grid.split(',').map(Number)); S.remaining = m.rem;
    S.columns = m.cols; S.columns.forEach((c, i) => { c.ax = CW + 30 + i * 50; });
    S.slots = m.slots.map((s, i) => s && { box: s.box, home: s.home, cd: 0.9 + i * 0.1, pop: 0 });
    S.maxSlots = m.max; S.clk = m.clk; S.power = m.power; S.conts = m.conts; S.queen = m.queen;
    S.dirty = S.boardDirty = true; save.midLevel = true; persist(); layout(); refreshHud();
    return true;
  }
  function perguntaMeio() {
    const m = meio, pct = Math.floor((1 - m.rem / m.total) * 100), box = document.createElement('div');
    box.className = 'lose-ring'; box.style.setProperty('--p', pct); box.innerHTML = `<div class="lose-in"><b>${pct}%</b><small>pintado</small></div>`;
    showModal({ title: 'Continuar de onde parou?', extra: box, text: `Sua fase ${m.n} ficou guardada.`, buttons: [
      { label: 'Continuar', onClick: () => { hideModal(); goGame(m.n); } },
      { label: 'Desistir da fase' + (Loja.infLives() ? '' : ' (−1 ❤️)'), cls: 'ghost', onClick: () => { hideModal(); loseLife(); refreshHud(); if (recoverPending) offerRecover(); } } ] });
  }

  // ================= FASE =================
  function startLevel(n) {
    const cfg = levelConfig(n);
    const rows = cfg.rows, H = rows.length, W = Math.max(...rows.map(r => r.length));
    const keys = [], grid = new Int16Array(W * H).fill(-1);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ch = rows[y][x] || '.';
      if (ch === '.') continue;
      let k = keys.indexOf(ch);
      if (k < 0) { keys.push(ch); k = keys.length - 1; }
      grid[y * W + x] = k;
    }
    const GW = W + 2, GH = H + 2;
    let remaining = 0;
    for (const v of grid) if (v >= 0) remaining++;

    // trilha fechada em volta da imagem. Índice 0 = canto de baixo à esquerda (a entrada).
    // Sentido crescente: sobe pela esquerda, cruza o topo, desce pela direita, volta por baixo.
    const ring = [];
    for (let y = GH - 1; y >= 0; y--) ring.push([0, y]);
    for (let x = 1; x < GW; x++) ring.push([x, 0]);
    for (let y = 1; y < GH; y++) ring.push([GW - 1, y]);
    for (let x = GW - 2; x >= 1; x--) ring.push([x, GH - 1]);
    const ringCells = ring.map(([x, y]) => {
      let dir = null;
      if (x === 0 && y > 0 && y < GH - 1) dir = [1, 0];
      else if (y === 0 && x > 0 && x < GW - 1) dir = [0, 1];
      else if (x === GW - 1 && y > 0 && y < GH - 1) dir = [-1, 0];
      else if (y === GH - 1 && x > 0 && x < GW - 1) dir = [0, -1];
      return { x, y, dir };
    });
    const holeX = Math.floor(GW / 2);
    // formigueiro no canto de cima à esquerda (sobra mais espaço para o desenho)
    const holeIdx = ringCells.findIndex(c => c.y === 0 && c.x === 0);
    // entrada das formigas: meio da borda de baixo (cada uma escolhe o lado mais curto)
    const entryIdx = ringCells.findIndex(c => c.y === GH - 1 && c.x === holeX);

    const mk = (columns, g, ns) => ({
      n, cfg, W, H, GW, GH, grid: g,
      colors: keys.map(k => cfg.pal[k] || COLORS[k]),
      columns, slots: new Array(ns).fill(null),
      maxSlots: Math.min(MAX_SLOTS, ns + 2),
      ring: ringCells, holeIdx, entryIdx,
      ants: [], parts: [], flies: [], fx: [], reserved: new Set(),
      state: 'play', paused: false, mode: null,
      dirty: true, visCount: new Map(),
      total: remaining, remaining, stuck: 0, t: 0, shake: 0,
    });
    // Gera a fila e CONFERE no próprio motor do jogo (sem desenhar) se um jogador cuidadoso
    // consegue vencer. Se não conseguir, gera de novo mais arrumada (menos bagunça e menos
    // ligações). Assim nenhuma fase sai impossível, mesmo as muito difíceis.
    // fase pronta (fases.js): abre na hora, sem gerar nem conferir de novo
    let ns = cfg.slots || BASE_SLOTS, use = ns, columns = null, verified = false;
    const pre = typeof preLevel === 'function' ? preLevel(n, rows, ns) : null;
    if (pre) { columns = pre.columns; use = pre.slots; verified = true; }
    const prev = S;
    // Vagas vazias: 3 a 5 por fase. Se o robô não vence nem com a fila mais arrumada,
    // a fase "precisa de mais" e ganha uma vaga (até 7).
    while (!verified) {
      for (let t = 0; t < 3 && !verified; t++) {
        const links = t >= 2 ? 0 : t === 1 ? cfg.links * 0.5 : cfg.links;
        // grupos ligados precisam de folga: grupo de N caixas pede N + 2 vagas vazias
        const room = links > 0 ? Math.min(7, Math.max(ns, (cfg.groupMax || 2) + 2)) : ns;
        const c2 = { ...cfg, slots: room, base: ns, disorder: cfg.disorder * Math.pow(0.55, t), links };
        columns = buildColumns(grid, W, H, cfg.rng, c2, room).columns;
        use = Math.min(7, Math.max(ns, biggestGroup(columns) + 2));
        verified = dryRunWins(mk(columns.map(c => c.map(b => ({ ...b }))), grid.slice(), use));
        if (DEBUG_GEN) console.log('fase', n, 'vagas', ns, 'tentativa', t, verified ? 'ok' : 'refaz');
      }
      if (!verified) { if (ns >= 7) break; ns++; }
    }
    S = prev;
    S = mk(columns, grid, use);
    S.ch = curCh && curCh.n === n ? curCh : null;
    S.dd = !S.ch && curDay && curDay.n === n ? curDay : null;      // desafio do dia (eventos.js)
    S.x1 = curX1 && curX1.l === n ? curX1 : null;      // x1 ao vivo (x1.js)
    if (S.ch || S.x1 || S.dd) S.maxSlots = S.slots.length;      // desafio: sem vaga extra
    S.queen = !S.ch && !S.x1 && !S.dd && !noQueen && Loja.queenSlot() && S.slots.length < MAX_SLOTS;      // Passe Rainha: começa com +1 vaga
    if (S.queen) { S.slots.push(null); S.maxSlots = Math.min(MAX_SLOTS, S.maxSlots + 1); }
    document.body.classList.toggle('desafio', !!S.ch); document.body.classList.toggle('dodia', !!S.dd); document.body.classList.toggle('emx1p', !!S.x1); $('#x1hud').hidden = $('#x1pe').hidden = !S.x1;
    S.grid0 = grid.slice();          // desenho completo (reaparece na vitória)
    S.intro = 0;                     // animação de entrada (fileiras de cubos caindo no pano)
    hideModal(); setMode(null); layout(); refreshHud();
    if (recoverPending && !S.x1) setTimeout(() => { if (screen === 'game' && $('#modal').hidden) offerRecover(); }, 900);
    S.columns.forEach((col, c) => { col.ax = CW + 30 + c * 50; });   // colunas entram deslizando
    sfx('levelStart');
    if (!S.ch && !S.dd && !S.x1 && !noQueen) { const m = meio && meio.n === n ? meio : null; if (m) { meio = null; if (voltaMeio(m)) { toast('Continuando de onde parou', 1500); return; } } localStorage.removeItem(MEIO); }
    if (S.ch) { toast(S.ch.solo ? 'Sem ajuda: faça o seu melhor tempo!' : 'Vença em menos de ' + fmtClock(S.ch.t), 1900); return; }
    if (S.x1) return;
    if (S.dd) { toast('Extrema 🔥 ' + cfg.name, 1700); return; }
    startTut(n);
    if (isBoss(n)) toast('Muito difícil 🔥 moedas em dobro', 1900);
    else if (cfg.name && n !== 1) toast(cfg.name, 1500);
    offerGift();
  }

  // maior grupo de caixas ligadas da fila (0 se não há ligadas)
  function biggestGroup(columns) {
    const n = new Map();
    for (const c of columns) for (const b of c) if (b.group != null) n.set(b.group, (n.get(b.group) || 0) + 1);
    return n.size ? Math.max(...n.values()) : 0;
  }

  // Partida de teste invisível: um jogador cuidadoso espera as formigas que estão indo
  // buscar, e então coloca a caixa da frente cuja cor está à vista (senão, a primeira que
  // couber). Mesmo motor, mesmas regras e mesmos tempos do jogo de verdade.
  function dryRunWins(st) {
    const keep = S;
    S = st; S.dry = true;
    try {
      layout();
      // medidas fixas na partida de teste: o tamanho da tela não pode mudar a fase gerada
      L.cs = 12; L.bx = 40; L.by = 40; L.bw = 12 * S.GW; L.bh = 12 * S.GH;
      for (let step = 0; step < 30000 && S.state === 'play'; step++) {
        update(0.15);
        if (S.state !== 'play') break;
        if (S.ants.some(a => a.phase === 'go')) continue;
        if (S.slots.some((s, i) => s && s.home > 0 && findTarget(s.box.color, i))) continue;
        const free = S.slots.filter(s => !s).length;
        if (!free) continue;
        const visC = new Set(visibleList(S.grid, S.W, S.H).map(i => S.grid[i]));
        const fr = [];
        S.columns.forEach((c, i) => { if (c.length && groupReady(S.columns, c[0]) && groupInQueue(c[0]).length <= free) fr.push(i); });
        if (!fr.length) continue;
        let ci = fr.find(i => visC.has(S.columns[i][0].color));
        if (ci === undefined) ci = fr[0];
        placeBox(ci, 0);
      }
      return S.state === 'won';
    } finally { S = keep; }
  }

  function recompute() {
    const m = new Map();
    for (const i of visibleList(S.grid, S.W, S.H)) m.set(S.grid[i], (m.get(S.grid[i]) || 0) + 1);
    S.visCount = m;
    S.dirty = false;
  }

  // primeiro cubo que a formiga na célula `idx` da trilha enxerga
  function lookFrom(idx) {
    const c = S.ring[idx];
    if (!c.dir) return -1;
    return firstInLine(S.grid, S.W, S.H, c.x - 1 + c.dir[0], c.y - 1 + c.dir[1], c.dir[0], c.dir[1]);
  }

  // todas as caixas do mesmo grupo que ainda estão na fila
  function groupInQueue(box) {
    if (box.group == null) return [box];
    const out = [];
    for (const col of S.columns) for (const b of col) if (b.group === box.group) out.push(b);
    return out;
  }

  function placeBox(c, k) {
    const box = S.columns[c][k];
    const group = groupInQueue(box);
    const need = group.length;
    const free = S.slots.filter(s => !s).length;
    if (free < need) {
      S.shake = 0.35; sfx('err');
      if (!S.dry) { if (need > 1) Avisos.nao('Caixas ligadas!', `Precisam de ${need} vagas livres`); else Avisos.nao('Sem vagas!', 'Espere uma caixa terminar'); }
      return false;
    }
    if (!S.dry && !S.ch && !S.dd && !S.x1 && !save.midLevel) { save.midLevel = true; persist(); }   // fase começada (sair agora = desistir)
    // grupo vai para vagas vizinhas; se as vagas livres estão separadas, as caixas que já
    // estão nas vagas deslizam para a esquerda (na mesma ordem) e abrem espaço seguido
    const run = () => {
      for (let i = 0; i + need <= S.slots.length; i++) {
        if (S.slots.slice(i, i + need).every(x => !x)) return Array.from({ length: need }, (_, n) => i + n);
      }
      return null;
    };
    let idxs = [];
    if (need > 1) {
      idxs = run();
      if (!idxs) { compactSlots(); idxs = run() || []; }
    }
    group.forEach((b, n) => {
      let from = null;
      S.columns.forEach((col, ci) => {
        const j = col.indexOf(b); if (j < 0) return;
        if (!S.dry) {
          const r = queueRect(ci, j); from = { x: r.x, y: Math.min(r.y, L.qClip - r.h * 0.5), w: r.w, h: r.h };
          // as caixas de baixo sobem com um deslize (em vez de pular de lugar)
          col.shiftK = j; col.shiftY = (col.shiftY || 0) + L.boxH + 6;
        }
        col.splice(j, 1);
      });
      b.hidden = false;
      const idx = idxs.length ? idxs[n] : S.slots.findIndex(s => !s);
      S.slots[idx] = { box: b, home: b.count, cd: 0.2 + n * 0.1, pop: 0 };
      // voo da fila até a vaga: sobe num arco, gira de leve e cai com um quique
      if (from) { S.slots[idx].fly = { ...from, t: -n * 0.05, rot: (Math.random() - 0.5) * 0.5 }; S.slots[idx].cd += FLY_T; }
    });
    sfx('place'); if (!S.dry) guardaMeio();
    if (!S.dry && !save.tutorialDone) { save.tutorialDone = true; persist(); }
    return true;
  }

  // junta as caixas das vagas à esquerda, na mesma ordem (grupos continuam lado a lado),
  // deixando as vagas livres seguidas no fim. A caixa desliza até o novo lugar.
  function compactSlots() {
    const old = S.slots.map((s, i) => (s ? { s, x: slotRect(i).x + (s.slide || 0) } : null)).filter(Boolean);
    S.slots = S.slots.map(() => null);
    old.forEach(({ s, x }, i) => { S.slots[i] = s; s.slide = x - slotRect(i).x; });
  }

  function doVacuum(c, at) {
    // ímã sobre o desenho (onde tocou); os cubos voam até ele em ondas, dos mais perto
    // para os mais longe, encolhendo até sumir
    const mag = at || { x: L.bx + L.bw / 2, y: L.by + L.bh / 2 };
    const cubes = [];
    let far = 1;
    for (let i = 0; i < S.grid.length; i++) {
      if (S.grid[i] !== c) continue;
      S.grid[i] = -1; S.remaining--;
      const p = pictureCenter(i), d = Math.hypot(p.x - mag.x, p.y - mag.y);
      far = Math.max(far, d); cubes.push({ x: p.x, y: p.y, d });
    }
    if (!S.dry) {
      cubes.forEach(q => { q.delay = (q.d / far) * 0.45; });
      S.fx.push({ type: 'magnet', t: 0, dur: 1.05, x: mag.x, y: mag.y, col: S.colors[c], cubes });
    }
    const gone = new Set();
    S.columns.forEach(col => col.forEach(b => { if (b.color === c) gone.add(b.id); }));
    S.slots.forEach(s => { if (s && s.box.color === c) gone.add(s.box.id); });
    S.columns = S.columns.map(col => { const n = col.filter(b => b.color !== c); n.ax = col.ax; return n; });
    S.slots = S.slots.map(s => (s && s.box.color === c ? null : s));
    // grupos que perderam membros continuam ligados entre os que sobraram
    S.slots.forEach((s, i) => { if (s) releaseSlot(i); });
    S.ants = S.ants.filter(a => a.c !== c);
    for (const t of [...S.reserved]) if (S.grid[t] < 0) S.reserved.delete(t);
    S.dirty = true; S.boardDirty = true;
    save.boosters.vacuum--; msPower('vacuum'); persist();
    setMode(null); sfx('win');
  }

  // ================= FORMIGAS =================
  // Cada formiga sai da caixa, entra na trilha pelo canto de baixo à esquerda, vai até
  // o cubo da sua cor MAIS PERTO da entrada (pelo caminho mais curto), pega e leva até
  // o buraco lá em cima, também pelo caminho mais curto.

  const ringLen = () => S.ring.length;
  function ringCenter(k) {
    const c = S.ring[k];
    return { x: L.bx + (c.x + 0.5) * L.cs, y: L.by + (c.y + 0.5) * L.cs };
  }
  // índices da trilha de `from` até `to` pelo lado mais curto (inclui os dois)
  function ringPath(from, to) {
    const M = ringLen(), fwd = (to - from + M) % M, step = fwd <= M - fwd ? 1 : -1;
    const out = [from];
    for (let k = from; k !== to;) { k = (k + step + M) % M; out.push(k); }
    return out;
  }
  const ringDist = (k, from = S.entryIdx) => { const d = Math.abs(k - from); return Math.min(d, ringLen() - d); };
  // ponto da borda de baixo logo acima da vaga i (é dali que a formiga entra na trilha)
  // (pela posição da vaga na fileira de vagas, não pela tela: assim a fase se comporta
  // igual em qualquer celular e a conferência de solução vale para todos)
  function slotEntry(i) {
    const n = S.slots.length;
    const x = Math.max(1, Math.min(S.GW - 2, 1 + Math.floor((i + 0.5) / n * (S.GW - 2))));
    return S.ring.findIndex(c => c.y === S.GH - 1 && c.x === x);
  }

  // cubo da cor c que a formiga vai buscar: o mais perto da vaga, andando pela borda e
  // pelas brechas vazias (regra em antPickPath: fileira mais baixa primeiro, depois o
  // caminho mais curto). Blocos já reservados por outras formigas ficam de fora.
  function findTarget(c, slotIdx) {
    const from = slotEntry(slotIdx), ex = S.ring[from].x;
    // Só blocos que dá para alcançar AGORA pelos vãos reais (um bloco reservado por outra
    // formiga ainda está no quadro e bloqueia a passagem; ele mesmo não pode ser alvo).
    // Assim várias formigas saem juntas e nenhuma anda por cima de bloco.
    const r = antPickPath(S.grid, S.W, S.H, c, S.reserved, ex, true);
    if (!r) return null;
    return { i: r.i, cells: cellPath(r.bfs.prev, r.cell) };
  }
  // caminho (casas da grade com borda) do início do BFS até `end`
  function cellPath(prev, end) {
    const out = [];
    for (let n = end; n >= 0; n = prev[n]) out.push(n);
    return out.reverse();
  }
  function cellCenter(n) {
    return { x: L.bx + ((n % S.GW) + 0.5) * L.cs, y: L.by + (((n / S.GW) | 0) + 0.5) * L.cs };
  }

  // ---- caminho suave (só visual) ----
  // A formiga anda pelas casas (borda e vãos), mas o desenho do trajeto é suavizado:
  // no pano vazio ela vai reto/na diagonal e as curvas são arredondadas. O TEMPO de cada
  // trecho continua sendo o das casas, então o jogo (e a conferência da fase) não muda.
  const onRing = (x, y) => x === 0 || y === 0 || x === S.GW - 1 || y === S.GH - 1;
  const freeIn = (x, y) => x >= 1 && y >= 1 && x <= S.W && y <= S.H && S.grid[(y - 1) * S.W + (x - 1)] < 0;
  function clearLine(a, b) {
    const ax = a % S.GW, ay = (a / S.GW) | 0, bx = b % S.GW, by = (b / S.GW) | 0;
    // pela borda: só em linha reta no mesmo lado
    if (onRing(ax, ay) || onRing(bx, by)) {
      return (ax === bx && (ax === 0 || ax === S.GW - 1)) || (ay === by && (ay === 0 || ay === S.GH - 1));
    }
    const dx = bx - ax, dy = by - ay, L2 = Math.hypot(dx, dy), n = Math.ceil(L2 * 4);
    const px = -dy / (L2 || 1) * 0.32, py = dx / (L2 || 1) * 0.32;
    for (let k = 0; k <= n; k++) {
      const t = k / n, x = ax + 0.5 + dx * t, y = ay + 0.5 + dy * t;
      for (const o of [-1, 0, 1]) if (!freeIn(Math.floor(x + px * o), Math.floor(y + py * o))) return false;
    }
    return true;
  }
  function pullString(cells) {
    if (cells.length < 3) return cells.slice();
    const out = [cells[0]];
    let i = 0;
    while (i < cells.length - 1) {
      let j = i + 1;
      while (j + 1 < cells.length && clearLine(cells[i], cells[j + 1])) j++;
      out.push(cells[j]); i = j;
    }
    return out;
  }
  function chaikin(pts, it = 2) {
    for (let k = 0; k < it; k++) {
      if (pts.length < 3) break;
      const o = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        const p = pts[i], q = pts[i + 1];
        o.push({ x: p.x * 0.75 + q.x * 0.25, y: p.y * 0.75 + q.y * 0.25 }, { x: p.x * 0.25 + q.x * 0.75, y: p.y * 0.25 + q.y * 0.75 });
      }
      o.push(pts[pts.length - 1]);
      pts = o;
    }
    return pts;
  }
  const polyLen = pts => { let d = 0; for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); return d; };
  // percurso visual: pontos dados + casas (suavizadas fora da partida de teste)
  // o desenho nunca pode passar por cima de um bloco: confere o trajeto em pedacinhos
  function pathClear(pts) {
    const cs = L.cs;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (cs * 0.2));
      for (let k = 0; k <= n; k++) {
        const x = Math.floor((a.x + (b.x - a.x) * k / n - L.bx) / cs), y = Math.floor((a.y + (b.y - a.y) * k / n - L.by) / cs);
        if (x >= 1 && y >= 1 && x <= S.W && y <= S.H && S.grid[(y - 1) * S.W + (x - 1)] >= 0) return false;
      }
    }
    return true;
  }
  function routePts(head, cells, tail) {
    const raw = [...head, ...cells.map(cellCenter), ...tail];
    if (S.dry) return raw;
    const pulled = [...head, ...pullString(cells).map(cellCenter), ...tail];
    // curvas arredondadas; se o arredondamento raspar num bloco, usa o trajeto sem ele
    for (const cand of [chaikin(pulled), pulled, chaikin(raw)]) if (pathClear(cand)) return cand;
    return raw;
  }

  // A formiga sai do MEIO DE CIMA da caixa, sobe reto até a borda de baixo do pano, anda
  // pela borda até a LATERAL, sobe pela lateral e só então entra no pano pelo lado.
  function spawnAnt(slot, slotIdx, tg) {
    const r = slotRect(slotIdx);
    const start = { x: r.x + r.w / 2, y: r.y + r.h * 0.15 };
    const laneY = L.by + (S.GH - 0.5) * L.cs;
    const up = { x: Math.max(L.bx + L.cs / 2, Math.min(L.bx + L.bw - L.cs / 2, start.x)), y: laneY };
    const lastC = cellCenter(tg.cells[tg.cells.length - 1]), cube = pictureCenter(tg.i);
    const grab = { x: lastC.x + (cube.x - lastC.x) * 0.1, y: lastC.y + (cube.y - lastC.y) * 0.1 };
    const pts = routePts([start, up], tg.cells, [grab]);
    S.reserved.add(tg.i);
    S.ants.push({
      box: slot.box, c: slot.box.color, phase: 'go', target: tg,
      pts, i: 0, x: start.x, y: start.y,
      // tempo do trecho: saída fixa + 1 casa por 1/ANT_SPEED s (o desenho só se adapta)
      T: EXIT_T + (tg.cells.length - 1) / ANT_SPEED, len: polyLen(pts),
      ang: -Math.PI / 2, has: false, leg: Math.random() * 6, pause: 0,
    });
  }

  function moveAlong(a, mv) {
    while (mv > 0 && a.i < a.pts.length - 1) {
      const p = a.pts[a.i + 1], dx = p.x - a.x, dy = p.y - a.y, d = Math.hypot(dx, dy);
      if (d < 1e-6) { a.i++; continue; }
      a.tang = Math.atan2(dy, dx);
      if (d <= mv) { a.x = p.x; a.y = p.y; a.i++; mv -= d; }
      else { a.x += dx / d * mv; a.y += dy / d * mv; mv = 0; }
    }
    return a.i >= a.pts.length - 1;
  }

  let lastPick = 0;
  function pickUp(a) {
    const t = a.target;
    S.reserved.delete(t.i);
    if (S.grid[t.i] === a.c) {
      S.grid[t.i] = -1; S.remaining--; S.dirty = true; S.boardDirty = true; a.has = true;
      a.from = pictureCenter(t.i); a.lift = 0;
      if (!S.dry && S.t - lastPick > 0.04) { sfx('pick'); lastPick = S.t; }
    }
    // pausa para "pegar" e volta pelo caminho mais curto (borda + brechas) até o formigueiro
    a.pause = PICK_PAUSE;
    a.phase = 'carry';
    // volta: sai pela lateral, sobe pela borda e vai pela borda de cima até o formigueiro
    const here = t.cells[t.cells.length - 1];
    const bfs = antBFS(S.grid, S.W, S.H, here % S.GW, (here / S.GW) | 0, true);
    const hole = S.ring[S.holeIdx], hn = hole.y * S.GW + hole.x;
    const back = bfs.dist[hn] >= 0 ? cellPath(bfs.prev, hn) : t.cells.slice().reverse();
    a.pts = routePts([{ x: a.x, y: a.y }], back, [holePos()]);
    a.T = (back.length - 1) / ANT_SPEED + 0.5; a.len = polyLen(a.pts);
    a.i = 0;
  }

  function slotOf(box) { return S.slots.findIndex(s => s && s.box === box); }

  function updateAnts(dt) {
    const v = ANT_SPEED * L.cs;
    for (let k = S.ants.length - 1; k >= 0; k--) {
      const a = S.ants[k];
      if (a.tang != null) {
        let d = a.tang - a.ang; d = Math.atan2(Math.sin(d), Math.cos(d));
        a.ang += d * Math.min(1, dt * 16);
      }
      if (a.pause > 0) {
        a.pause -= dt;
        if (a.has) a.lift = Math.min(1, 1 - a.pause / PICK_PAUSE);
        continue;
      }
      a.leg += dt * 16;
      // velocidade constante no trecho inteiro (sem pulinho): comprimento do desenho
      // dividido pelo tempo do trecho
      const speed = a.T > 0 ? a.len / a.T : v;
      if (!moveAlong(a, speed * dt)) continue;
      if (a.phase === 'go') pickUp(a);
      else {
        S.ants.splice(k, 1);
        if (a.has) deliver(a.box);
        else { const si = slotOf(a.box); if (si >= 0) S.slots[si].home++; }
      }
    }
    // cubos voando até a formiga
    for (let i = S.flies.length - 1; i >= 0; i--) {
      const f = S.flies[i];
      f.t += dt * 4;
      if (f.t >= 1) S.flies.splice(i, 1);
    }
  }

  // a caixa sai da vaga assim que a última formiga dela sai para buscar o bloco.
  // Caixas ligadas esperam a parceira também soltar todas as formigas e saem juntas.
  function releaseSlot(i) {
    const s = S.slots[i];
    if (!s || s.home > 0) return;
    const mates = [];
    if (s.box.group != null) S.slots.forEach((o, k) => { if (o && k !== i && o.box.group === s.box.group) mates.push(k); });
    if (mates.some(k => S.slots[k].home > 0)) return; // fica travada esperando o grupo todo
    for (const k of [i, ...mates]) {
      if (k < 0 || !S.slots[k]) continue;
      const r = slotRect(k);
      burst({ x: r.x + r.w / 2, y: r.y + r.h / 2 }, S.colors[S.slots[k].box.color], 10);
      S.slots[k] = null;
    }
  }
  let lastDeliver = 0;
  // blocos: total da vida e recorde num dia só (dia de Brasília)
  function contaBloco() {
    const q = Social.stats(), d = Math.floor((Date.now() + (save.ckOff || 0) - 3 * 3600e3) / 86400e3);
    q.bl = (q.bl || 0) + 1; if (q.bd !== d) { q.bd = d; q.bn = 0; } q.bn++; if (q.bn > (q.bm || 0)) q.bm = q.bn;
  }
  function corNome(h) {
    const n = parseInt(h.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, M = Math.max(r, g, b), d = M - Math.min(r, g, b);
    if (M < 62) return 'preto'; if (d / M < 0.16) return M > 205 ? 'branco' : 'cinza';
    let H = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; H *= 60;
    if ((H < 45 || H >= 345) && M < 150) return 'marrom';
    return H < 15 || H >= 345 ? (d / M < 0.5 ? 'rosa' : 'vermelho') : H < 42 ? 'laranja' : H < 68 ? 'amarelo' : H < 165 ? 'verde' : H < 255 ? 'azul' : H < 292 ? 'roxo' : 'rosa';
  }
  function deliver(box) {
    box.count--;
    if (S.dry) return;
    msEvent('block'); contaBloco();
    if (box.count === 0) { const c = (Social.stats().cor = Social.stats().cor || {}), k = corNome(S.colors[box.color]); Social.add('cx'); c[k] = (c[k] || 0) + 1; msEvent('box', colorFam(S.colors[box.color])); persist(); }
    if (box.count === 0) sfx('boxDone');
    else if (S.t - lastDeliver > 0.07) { sfx('deliver'); lastDeliver = S.t; }
  }

  // ================= LOOP =================
  function update(dt) {
    if (!S) return;
    S.t += dt;
    if (S.intro != null) S.intro += dt;
    if (S.state === 'won') S.winT = (S.winT || 0) + dt;
    S.shake = Math.max(0, S.shake - dt);
    updateParts(dt); updateFx(dt);
    // coluna da fila que esvaziou some e as outras deslizam para se juntar
    if (S.columns.some(c => !c.length)) { S.columns = S.columns.filter(c => c.length); layout(); }
    S.columns.forEach((col, c) => {
      const tx = L.qx + c * L.colW;
      col.ax = col.ax == null ? tx : col.ax + (tx - col.ax) * Math.min(1, dt * 9);
    });
    for (const s of S.slots) if (s && s.slide) { s.slide *= Math.max(0, 1 - dt * 9); if (Math.abs(s.slide) < 0.5) s.slide = 0; }
    if (S.state !== 'play' || S.paused) return;
    if (!S.dry) { Hoje.tempo(dt, S); if ((meioT += dt) > 2) { meioT = 0; guardaMeio(); } }
    // velocidade única; o jogo rápido vem de vídeo (5 min);
    // quando todas as caixas já saíram da fila, vai sozinho para o máximo
    S.auto = S.columns.every(c => !c.length);
    dt *= (S.auto ? AUTO_MULT : turboLeft() > 0 && !S.ch && !S.x1 ? FAST_MULT : 1) * NORMAL_MULT * (S.dry || S.ch || S.x1 || S.dd ? 1 : 1 + Melhora.val('veloz') / 100);
    S.clk = (S.clk || 0) + dt / NORMAL_MULT;      // tempo da fase no ritmo normal (2x não dá vantagem)
    if (S.dirty) recompute();

    for (let i = 0; i < S.slots.length; i++) {
      const s = S.slots[i];
      if (!s) continue;
      s.cd -= dt; s.pop = Math.max(0, s.pop - dt * 4);
      if (s.cd > 0 || s.home <= 0) { if (s.home <= 0) s.wait = 0; continue; }
      const tg = findTarget(s.box.color, i);
      if (!tg) {
        s.wait = (s.wait || 0) + dt;
        if (s.wait > 1.5 && !S.dry && !S.hintWait && S.ants.every(a => a.box !== s.box)) { S.hintWait = true; Avisos.nao('Cor presa!', 'Tire outra cor da frente primeiro'); }
        continue;
      }
      s.wait = 0;
      if (!tg.cells) continue;   // caminho abre quando a formiga da frente pegar o bloco dela
      spawnAnt(s, i, tg);
      s.home--; s.cd = SPAWN_GAP; s.pop = 0.6;
      if (s.home === 0) releaseSlot(i);
    }

    updateAnts(dt);
    if (S.dirty) recompute();

    if (S.remaining <= 0 && S.ants.length === 0) { win(); return; }

    // travou: vagas cheias, nenhuma formiga trabalhando e nenhuma caixa da vaga acha cubo
    const free = S.slots.some(s => !s);
    // dá para colocar alguma caixa? (grupo ligado só se todas as caixas estiverem na frente
    // e couberem nas vagas livres)
    const nFree = S.slots.filter(s => !s).length;
    const queueLeft = S.columns.some(c => c.length && groupReady(S.columns, c[0]) && groupInQueue(c[0]).length <= nFree);
    const canWork = S.slots.some((s, i) => s && s.home > 0 && findTarget(s.box.color, i));
    if (S.ants.length === 0 && !canWork && (!free || !queueLeft) && S.remaining > 0) {
      S.stuck += dt;
      if (S.stuck > 0.8) lose();
    } else S.stuck = 0;
  }

  // ================= VITÓRIA / DERROTA =================
  function win() {
    if (S.dry) { S.state = 'won'; return; }
    if (S.x1) { X1.limpou(); return; }
    S.time = Math.round(S.clk * 1000); S.helped = !!(S.power || S.conts || S.queen);
    if (S.dd) { S.state = 'won'; S.winT = 0; setMode(null); sfx('win'); Sound.duck(3.5); confettiBurst(180); const st = S; setTimeout(() => Avisos.depois(() => { if (S === st) Eventos.dayEnd(st.dd, 100, st.helped ? null : st.time); }), 1500); return; }
    S.newRec = !S.helped && setRecord(S.n, S.time, true);
    if (S.ch) { S.state = 'won'; S.winT = 0; sfx('win'); Sound.duck(3.5); confettiBurst(140); setTimeout(() => showChResult(), 1400); return; }
    S.state = 'won'; S.winT = 0; setMode(null);
    sfx('win'); Sound.duck(3.5);
    // paga com o multiplicador atual (1ª vitória = ×1) e só depois a sequência sobe
    S.winMult = streakMult(); S.winBase = WIN_COINS * (isBoss(S.n) ? 2 : 1); S.winMeio = Math.round(S.winBase * S.winMult); S.winCoins = Math.round(S.winMeio * (1 + Melhora.val('bolso') / 100));
    Visual.venceu(S.conts);
    S.pts = Social.win(S.n, Math.min(STREAK_MAX, save.streak || 0), S.cfg.D);
    save.fails = null;
    save.streak = Math.min(STREAK_MAX, (save.streak || 0) + 1);
    save.maxStreak = Math.max(save.maxStreak || 0, save.streak);
    save.streakRecUsed = false; save.midLevel = false; largaMeio();
    statAdd('w'); syncSoon();
    S.mig = Eventos.win(S.cfg.D);
    S.leaves = isBoss(S.n) ? LOJA.folhas.muitoDificil : LOJA.folhas.vitoria; Loja.leaves(S.leaves);
    S.pote = Loja.guarda();
    Hoje.add('w');
    msEvent('win', { hard: S.cfg.D >= 0.6, power: !!S.power });
    save.level = S.n + 1; save.coins += S.winCoins; coinHold = S.winCoins; persist();
    // o desenho completo reaparece no pano (ver draw) e chove confete
    confettiBurst(140);
    const stw = S; setTimeout(() => Avisos.depois(() => { if (S === stw) showWinCard(); }), 1500);
  }
  function showWinCard() {
    if (screen !== 'game') return;
    $('#winName').textContent = S.cfg.name || 'Fase ' + S.n;
    $('#winLeaf').innerHTML = Loja.leaf + '+' + (S.leaves || 0);
    $('#winPote').hidden = !S.pote; $('#winPote').innerHTML = Loja.img(Loja.cofre().img) + '+' + S.pote;
    $('#winMig').hidden = !S.mig; $('#winMig').innerHTML = Eventos.MIG + '+' + S.mig;
    $('#winPts').hidden = !Online.on; $('#winPts').innerHTML = Loja.img('trofeu') + '+' + (S.pts || 0);
    paintTimes($('#winTime'), S); showTop(S.n, S.helped ? 0 : S.time);
    // álbum da coleção onde este desenho entrou
    const catId = levelCollection(S.n), cat = COLLECTIONS.find(c => c.id === catId);
    const albums = collectionAlbums(catId, collectionIndex().byCat.get(catId));
    const ai = Math.max(0, albums.findIndex(a => a.includes(S.n))), al = albums[ai] || [S.n];
    const got = al.filter(L => L < save.level).length;
    $('#winAlbum').textContent = (cat ? cat.name : '') + (albums.length > 1 ? ' · Álbum ' + (ai + 1) : '');
    $('#winAlbumNum').textContent = got + ' de ' + al.length;
    const bar = $('#winAlbumBar');
    bar.style.transition = 'none'; bar.style.width = (Math.max(0, got - 1) / al.length * 100) + '%';
    const npr = nPremios(); $('#winPr').hidden = !npr; $('#winPr span').textContent = npr === 1 ? '1 prêmio pronto' : npr + ' prêmios prontos';
    $('#winCard').hidden = false;
    drawWinArt();
    setTimeout(() => { bar.style.transition = ''; bar.style.width = (got / al.length * 100) + '%'; }, 1000);
    setTimeout(() => sfx('star'), 450); setTimeout(() => sfx('star'), 700);
    // moedas: conta a base; se tiver bônus, a etiqueta aparece, voa para o número e soma
    const coinsEl = $('#winCoins'), pill = $('#winBonus'), stk = $('#winStreak');
    const base = S.winBase, meio = S.winMeio, total = S.winCoins, bonus = meio - base, n = save.streak;
    const id = ++winAnimId, later = (ms, fn) => setTimeout(() => { if (id === winAnimId) fn(); }, ms);
    pill.hidden = true; pill.className = '';
    paintStreak(stk, n - 1, false);
    // etiquetas que somam, uma de cada vez: fase muito difícil (dobro) e bônus da sequência
    const steps = [];
    if (isBoss(S.n)) steps.push([`🔥 Em dobro +${base - WIN_COINS}`, WIN_COINS, base]);
    if (bonus > 0) steps.push([`Bônus ${fmtMult(S.winMult)} +${bonus}`, base, meio]);
    if (total > meio) steps.push([`Bolso cheio +${total - meio}`, meio, total]);
    countUp(coinsEl, steps.length ? steps[0][1] : base, 900);
    let at = 1650;
    for (const [txt, from, to] of steps) {
      later(at, () => { pill.textContent = txt; pill.hidden = false; pill.className = 'pop'; sfx('star'); });
      later(at + 700, () => { pill.className = 'fly'; });
      later(at + 1000, () => { pill.hidden = true; countUp(coinsEl, to, 0, from); const cx = coinsEl.closest('.win-coins'); cx.classList.remove('boost'); void coinsEl.offsetWidth; cx.classList.add('boost'); });
      at += 1550;
    }
    later(at, () => { paintStreak(stk, n, true); sfx('star'); });
  }
  let winAnimId = 0;
  // prêmios que dá para pegar agora (missões e Baú do dia)
  const msProntas = () => { const st = msState(); return !ckOnline ? 0 : st.m.filter(m => msFull(m) && !m.got).length + (!st.chest && st.m.every(m => m.got) ? 1 : 0); };
  const nPremios = () => msProntas() + Hoje.prontos();
  $('#winPr').addEventListener('click', () => { if ($('#winNext').disabled) return; irPremios = true; $('#winNext').click(); });
  let irPremios = false;
  // o desenho concluído, emoldurado (cubos com um fio de vão, como no pano)
  function drawWinArt() {
    const cfg = S.cfg, rows = cfg.rows.slice(LEVEL_PAD, -LEVEL_PAD).map(r => r.slice(LEVEL_PAD, -LEVEL_PAD));
    const w = rows[0].length, h = rows.length;
    const st = $('#winStage').getBoundingClientRect();
    const maxW = Math.min(st.width - 70, innerWidth >= 700 ? 420 : 280), maxH = st.height - (innerHeight <= 640 ? 74 : 104);     // moldura + plaquinha + folga
    const cell = Math.max(1, Math.min(maxW / w, maxH / h));
    const dpr = Math.min(3, window.devicePixelRatio || 1), px = cell * dpr;
    const cv = $('#winArt');
    cv.width = Math.round(w * px); cv.height = Math.round(h * px);
    cv.style.width = (w * cell) + 'px'; cv.style.height = (h * cell) + 'px';
    const c = cv.getContext('2d');
    c.clearRect(0, 0, cv.width, cv.height);
    const gap = cell >= 4 ? px * 0.1 : 0;
    rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] !== '.') { c.fillStyle = cfg.pal[r[x]] || COLORS[r[x]]; c.fillRect(x * px, y * px, px - gap, px - gap); } });
  }
  function countUp(el, to, delay, from = 0) {
    el.textContent = '+' + from;
    setTimeout(() => {
      let v = from;
      const step = Math.max(1, Math.round((to - from) / 10));
      const id = setInterval(() => { v = Math.min(to, v + step); el.textContent = '+' + v; sfx('coin'); if (v >= to) clearInterval(id); }, 55);
    }, delay);
  }
  // barra da sequência: 8 gomos; `grow` anima o gomo novo (tela de vitória)
  function paintStreak(el, n, grow, hub) {
    n = Math.max(0, Math.min(STREAK_MAX, n));
    const max = n >= STREAK_MAX, m = fmtMult(streakMult(n));
    const lbl = hub ? 'Sequência de vitórias' : max ? 'Sequência no máximo!' : 'Próxima vitória';
    el.innerHTML = `<span class="stk-top"><span class="stk-lbl">${lbl}</span><span class="stk-mult">${m}</span></span>` +
      '<span class="stk-bar">' + Array.from({ length: STREAK_MAX }, (_, i) =>
        `<i class="${i < n ? 'on' : ''}${grow && i === n - 1 ? ' new' : ''}"></i>`).join('') + '</span>';
    el.classList.toggle('max', max);
  }
  // moedas voando da tela até o contador (cosmético: o saldo já foi somado)
  let coinHold = 0;
  $('#winNext').addEventListener('click', () => {
    sfx('tap');
    $('#winNext').disabled = true;
    Avisos.moedas($('#winCoins'), coinHold, 8, () => { $('#winCard').hidden = true; $('#winNext').disabled = false; nextLevel(); });
  });

  async function nextLevel() {
    hideModal();
    await winAd(S.n);
    goHub(true);
  }

  // vídeo obrigatório ao perder: fases 1–9 a cada 3 derrotas, 10–19 a cada 2, 20+ toda derrota.
  // As derrotas se acumulam entre fases. Não aparece até 1 min depois de qualquer vídeo
  // (inclusive um opcional que a pessoa acabou de ver). Quem comprar "Sem anúncios" não vê.
  const LOSE_AD_GAP = 60000;
  // vídeo depois de vencer: a cada 3 vitórias seguidas, da fase 5 em diante (derrota zera a conta)
  const WIN_AD_EVERY = 3, WIN_AD_FROM = 5;
  async function winAd(n) {
    if (Loja.noAds()) return;
    save.winAds = (save.winAds || 0) + 1; persist();
    if (n < WIN_AD_FROM || save.winAds < WIN_AD_EVERY) return;
    if (await Ads.forceInterstitial('vitorias_seguidas', LOSE_AD_GAP)) { save.winAds = 0; persist(); }
  }
  const loseAdEvery = n => n <= 9 ? 3 : n <= 19 ? 2 : 1;
  const loseAdNext = n => !Loja.noAds() && (save.loseAds || 0) + 1 >= loseAdEvery(n) && Ads.canForce(LOSE_AD_GAP);
  async function loseAd(n) {
    if (Loja.noAds()) return;
    save.loseAds = (save.loseAds || 0) + 1; persist();
    if (save.loseAds < loseAdEvery(n)) return;
    if (await Ads.forceInterstitial('perdeu', LOSE_AD_GAP)) { save.loseAds = 0; persist(); }
  }
  function lose() {
    if (S.dry) { S.state = 'lost'; return; }
    if (S.x1) { X1.travou(); return; }
    if (S.ch) { loseChallenge(); return; }
    const dia = S.dd;
    S.state = 'lost'; sfx('lose'); Sound.duck(2.5); S.shake = 0.5;
    const menos = Loja.infLives() ? '' : ' (−1 ❤️)';
    // quanto já foi pintado: anel de progresso no centro do cartão
    const pct = S.total ? Math.floor((1 - S.remaining / S.total) * 100) : 0;
    if (dia) Eventos.dayEnd(dia, pct, null); else { Visual.perdeu(); persist(); }
    const ring = document.createElement('div');
    ring.className = 'lose-ring';
    ring.innerHTML = '<div class="lose-in"><b>0%</b><small>pintado</small></div>';
    showModal({
      title: pct >= 60 ? 'Faltou pouco!' : 'Travou!',
      extra: ring, cls: 'lose',
      text: (S.remaining <= 150 ? 'Faltam só ' : 'Faltam ') + S.remaining + (S.remaining === 1 ? ' bloco' : ' blocos'),
      buttons: [
        S.conts ? { html: `Continuar · ${Loja.mel}${LOJA.continuar}<small>as formigas esvaziam 1 caixa · você tem ${Loja.temMel()}</small>`, cls: 'mel', onClick: () => {
          hideModal(); const st = S;
          Loja.pagar(LOJA.continuar, () => { if (S === st && screen === 'game') continueAfterLose(); }, () => { if (S === st && screen === 'game') lose(); });
        } } : { label: '📺 Continuar grátis', sub: 'as formigas esvaziam 1 caixa', cls: 'ad', onClick: async () => {
          hideModal();
          const st = S;                       // a fase pode ter mudado enquanto o vídeo passava
          const ok = await ad('perdeu_continuar');
          if (S !== st || !S || screen !== 'game') return;
          if (ok) continueAfterLose(); else lose();
        } },
        ...(dia ? [{ label: 'Tentar de novo', onClick: () => playDay(dia) }, { label: 'Voltar ao desafio', cls: 'ghost', onClick: () => leaveDay() }] : [{ label: 'Tentar de novo' + menos, onClick: async () => {
          hideModal();
          loseLife(); countFail(S.n);
          const n = S.n;
          await loseAd(n);
          playLevel(n);
        } },
        { label: 'Voltar ao início' + menos, cls: 'ghost', onClick: async () => { hideModal(); loseLife(); countFail(S.n); const n = S.n; await loseAd(n); goHub(); } }]),
      ],
    });
    if (!dia && (save.streak || 0) >= 1) {
      const w = document.createElement('small'); w.className = 'lose-stk';
      w.textContent = 'Se desistir, perde a sequência ' + fmtMult(streakMult());
      $('#modal p').appendChild(w);
    }
    // aviso discreto de que vem um intervalo, para o vídeo não chegar de surpresa
    if (!dia && loseAdNext(S.n)) {
      const w = document.createElement('small'); w.className = 'lose-ad';
      w.innerHTML = '🐜 Intervalo rápido · <u>Remover anúncios</u>';
      w.querySelector('u').onclick = () => { toast('Está na Loja, na tela inicial 🐜', 1800); };
      $('#modal p').appendChild(w);
    }
    // o anel enche até a porcentagem
    const t0 = performance.now(), b = ring.querySelector('b');
    const tick = now => {
      const k = Math.min(1, (now - t0 - 250) / 900), e = k <= 0 ? 0 : 1 - Math.pow(1 - k, 3), v = pct * e;
      ring.style.setProperty('--p', v.toFixed(1) + '%');
      b.textContent = Math.round(v) + '%';
      if (k < 1 && ring.isConnected) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // Continuar depois de travar: NÃO ganha vaga extra. Uma caixa aleatória das vagas é
  // esvaziada na hora (os cubos que ela ainda precisava somem do quadro, de baixo para
  // cima) e a vaga fica livre. Prefere caixa sem ligação; se só houver ligadas, esvazia
  // o grupo inteiro (senão a vaga continuaria presa esperando as parceiras).
  function continueAfterLose() {
    // sorteio com semente (fase + quantas vezes já continuou): igual para todo mundo
    S.conts = (S.conts || 0) + 1;
    const contRng = mulberry32((S.n * 6151 + S.conts * 389 + 2) >>> 0);
    const occ = S.slots.map((s, i) => (s && s.home > 0 ? i : -1)).filter(i => i >= 0);
    const solo = occ.filter(i => S.slots[i].box.group == null);
    const pool = solo.length ? solo : occ;
    if (pool.length) {
      const pick = pool[Math.floor(contRng() * pool.length)];
      const g = S.slots[pick].box.group;
      const targets = g == null ? [pick] : occ.filter(i => S.slots[i].box.group === g);
      for (const i of targets) emptySlotBox(i);
      S.slots.forEach((o, j) => { if (o) releaseSlot(j); });
      toast('As formigas esvaziaram uma caixa!', 1400);
    }
    S.state = 'play'; S.stuck = 0;
    S.dirty = true; S.boardDirty = true;
    layout();
  }

  function emptySlotBox(i) {
    const s = S.slots[i], c = s.box.color;
    let need = s.home;
    const W = S.W;
    const cells = [];
    for (let j = 0; j < S.grid.length; j++) if (S.grid[j] === c && !S.reserved.has(j)) cells.push(j);
    // de baixo para cima, como as formigas pegariam
    cells.sort((a, b) => Math.floor(b / W) - Math.floor(a / W) || (a % W) - (b % W));
    for (const j of cells) {
      if (need <= 0) break;
      S.grid[j] = -1; S.remaining--; need--;
      burst(pictureCenter(j), S.colors[c], 2);
    }
    s.box.count -= s.home - need;
    s.home = need;
  }

  async function ad(placement) {
    if (S) S.paused = true;
    try { const ok = await Ads.showRewarded(placement); if (ok) { statAdd('v'); Hoje.video(); } return ok; }
    finally { if (S) S.paused = false; }
  }

  // ================= BOOSTERS =================
  function useBooster(kind) {
    if (!S || S.state !== 'play' || S.ch || S.x1 || S.dd) return;
    if (powerLocked(kind)) { sfx('err'); Avisos.nao('Ainda não!', BOOSTER_NAMES[kind] + ' libera na fase ' + POWER_AT[kind]); return; }
    closeTut();
    if (S.mode === kind) { setMode(null); return; }
    if (save.boosters[kind] <= 0) { offerBooster(kind); return; }
    if (kind === 'slot') {
      if (S.slots.length >= S.maxSlots) { sfx('err'); Avisos.nao('Já está no máximo!', 'Não cabem mais vagas'); return; }
      S.slots.push(null); save.boosters.slot--; msPower('slot'); persist(); layout(); toast('+1 vaga!', 1000);
      slotPopFx(); return;
    }
    if (kind === 'shuffle') { doShuffle(); return; }
    if (kind === 'grab') { setMode(null); openHook(); return; }
    setMode(kind);
  }

  // embaralhar: mistura TODAS as caixas da fila ao acaso (nem ajuda nem atrapalha).
  // Cada coluna mantém seu tamanho. Só evita pôr duas caixas do mesmo grupo ligado na
  // mesma coluna (aí elas nunca chegariam juntas na frente).
  function doShuffle(gratis) {
    const all = [], lens = S.columns.map(c => c.length);
    S.columns.forEach(c => c.forEach(b => all.push(b)));
    if (all.length < 2) { Avisos.nao('Fila vazia!', 'Não há o que embaralhar'); return; }
    let cols = null;
    for (let t = 0; t < 200 && !cols; t++) {
      for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
      let p = 0, ok = true;
      const out = lens.map(n => all.slice(p, (p += n)));
      for (const col of out) {
        const seen = new Set();
        for (const b of col) if (b.group != null) { if (seen.has(b.group)) { ok = false; break; } seen.add(b.group); }
        if (!ok) break;
      }
      if (ok) cols = out;
    }
    if (!cols) { Avisos.nao('Agora não dá!', 'Tente de novo daqui a pouco'); return; }
    // guarda onde cada caixa estava (as fundas, fora da tela, saem do corte de baixo)
    const from = new Map();
    S.columns.forEach((col, c) => col.forEach((b, k) => { const r = queueRect(c, k); from.set(b, { x: r.x, y: Math.min(r.y, L.qClip) }); }));
    S.columns = cols.map((n, i) => { n.ax = S.columns[i].ax; return n; });
    let seq = 0;
    S.columns.forEach(col => col.forEach((b, k) => {
      if (k > L.visible + 1) return;
      b.shuf = { ...from.get(b), t: -(seq++) * 0.03, spin: Math.random() < 0.5 ? -1 : 1 };
    }));
    S.shufT = 0.9;
    if (!gratis) { save.boosters.shuffle--; msPower('shuffle'); persist(); }
    S.shake = 0.25; sfx('place'); toast('Fila embaralhada!', 900); return true;
  }

  const FLY_T = 0.34, LAND_T = 0.3;
  function slotPopFx() { if (S) S.fx.push({ type: 'slot', i: S.slots.length - 1, t: 0, dur: 0.6 }); }
  function updateFx(dt) {
    for (const sl of S.slots) if (sl && sl.fly) {
      const was = sl.fly.t; sl.fly.t += dt;
      if (was < FLY_T && sl.fly.t >= FLY_T && !sl.hooked) {
        const r = slotRect(S.slots.indexOf(sl));
        for (let k = 0; k < 7; k++) S.parts.push({ x: r.x + r.w * (0.1 + Math.random() * 0.8), y: r.y + r.h, vx: (Math.random() - 0.5) * 120, vy: -40 - Math.random() * 60, life: 0.7, col: 'rgba(255,243,221,.9)', s: 3 + Math.random() * 3 });
        sfx('tap');
      }
      if (sl.fly.t >= FLY_T + LAND_T) sl.fly = null;
    }
    for (const col of S.columns) if (col.shiftY) { col.shiftY *= Math.max(0, 1 - dt * 14); if (col.shiftY < 0.5) col.shiftY = 0; }
    for (let i = S.fx.length - 1; i >= 0; i--) {
      const f = S.fx[i]; f.t += dt;
      if (f.t >= f.dur) { if (f.type === 'hook') f.items.forEach(it => { it.s.hooked = false; it.s.pop = 1; }); S.fx.splice(i, 1); }
    }
    if (S.shufT > 0) {
      S.shufT -= dt;
      for (const col of S.columns) for (const b of col) if (b.shuf) { b.shuf.t += dt; if (b.shuf.t >= 0.42) b.shuf = null; }
      if (S.shufT <= 0) for (const col of S.columns) for (const b of col) b.shuf = null;
    }
  }

  // gancho: abre a lista das caixas de cada coluna (até 6 para baixo) e o jogador
  // escolhe qualquer uma. Caixa de grupo ligado puxa o grupo todo.
  const HOOK_DEPTH = 6;
  const lum = hex => { const n = parseInt(hex.slice(1), 16); return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255); };
  function openHook() {
    const wrap = $('#hookCols'); wrap.innerHTML = '';
    S.columns.forEach((col, c) => {
      if (!col.length) return;
      const d = document.createElement('div'); d.className = 'hook-col';
      // só dá para puxar até 1 fileira abaixo do que já aparece na tela; as de baixo
      // aparecem cinzas e borradas (não revelam cor nem número: nada de espiar a fila)
      const reach = L.visible + 1;
      col.slice(0, reach + 2).forEach((box, k) => {
        if (k >= reach) { const z = document.createElement('div'); z.className = 'hook-chip blur'; d.appendChild(z); return; }
        if (box.hidden && k > 0) {
          const z = document.createElement('button'); z.className = 'hook-chip unknown'; z.textContent = '?';
          z.addEventListener('click', () => pick(box));
          d.appendChild(z); return;
        }
        const b = document.createElement('button'), hex = S.colors[box.color];
        b.className = 'hook-chip' + (box.group != null ? ' link' : '') + (k === 0 ? ' front' : '') + (lum(hex) > 170 ? ' dark' : '');
        b.style.background = hex; b.textContent = box.count;
        b.addEventListener('click', () => pick(box));
        d.appendChild(b);
      });
      wrap.appendChild(d);
      function pick(box) {
          if (!S || S.state !== 'play') { closeHook(); return; }
          const kk = S.columns[c].indexOf(box); if (kk < 0) { closeHook(); return; }
          // onde cada caixa do grupo estava (as fundas saem do corte de baixo da fila)
          const from = new Map();
          S.columns.forEach((cl, ci) => cl.forEach((b, k) => { if (b === box || (box.group != null && b.group === box.group)) { const r = queueRect(ci, k); from.set(b, { x: r.x, y: Math.min(r.y, L.qClip - r.h * 0.5) }); } }));
          if (placeBox(c, kk)) {
            save.boosters.grab--; msPower('grab'); persist(); closeHook();
            const items = [];
            S.slots.forEach((sl, i) => { if (sl && from.has(sl.box)) { sl.hooked = true; sl.fly = null; sl.cd += 0.9; items.push({ s: sl, i, from: from.get(sl.box) }); } });
            S.fx.push({ type: 'hook', t: 0, dur: 0.9, items });
          }
      }
    });
    $('#hook').hidden = false; S.paused = true;
    document.querySelectorAll('#boosters button').forEach(el => el.classList.toggle('active', el.dataset.b === 'grab'));
  }
  function closeHook() {
    $('#hook').hidden = true; if (S) S.paused = false;
    document.querySelectorAll('#boosters button').forEach(el => el.classList.remove('active'));
  }
  $('#hookClose').addEventListener('click', closeHook);
  $('#hook').addEventListener('click', e => { if (e.target.id === 'hook') closeHook(); });

  function offerBooster(kind) {
    const name = BOOSTER_NAMES[kind], price = PRICES[kind];
    showModal({
      title: name,
      text: 'Acabou. Ganhe 1 assistindo a um anúncio ou compre com ouro.',
      buttons: [
        { label: '📺 Assistir anúncio (+1)', cls: 'ad', onClick: async () => {
          hideModal();
          if (await ad('booster_' + kind)) ganhaPoder(kind);
        } },
        save.coins >= price ? { html: `Comprar · ${Loja.coin}${price}`, onClick: () => {
          save.coins -= price; hideModal(); ganhaPoder(kind);
        } } : { html: `Comprar · ${Loja.mel}${Math.ceil(price / LOJA.melOuro)}<small>faltam ${price - save.coins} de ouro</small>`, cls: 'mel', onClick: () => {
          hideModal(); Loja.pagar(Math.ceil(price / LOJA.melOuro), () => ganhaPoder(kind));
        } },
        { label: 'Agora não', cls: 'ghost', onClick: hideModal },
      ],
    });
  }

  // ganhou ou comprou um poder: ele voa até o botão dele
  function ganhaPoder(k, de) { save.boosters[k]++; persist(); sfx('star'); Avisos.premio({ b: [k] }, de); }

  function offerLockedSlot() {
    const btns = [
      { label: '📺 Assistir e liberar vaga', cls: 'ad', onClick: async () => {
        hideModal();
        const st = S;
        if (await ad('vaga_bloqueada') && S === st && S && S.slots.length < S.maxSlots) { S.power = true; S.slots.push(null); layout(); toast('+1 vaga!', 1000); slotPopFx(); }
      } },
    ];
    if (save.boosters.slot > 0) btns.push({ label: `Usar booster (tenho ${save.boosters.slot})`, onClick: () => { hideModal(); useBooster('slot'); } });
    btns.push({ label: 'Agora não', cls: 'ghost', onClick: hideModal });
    showModal({ title: 'Vaga extra', text: 'Libere mais uma vaga nesta fase.', buttons: btns });
  }

  function setMode(m) {
    if (S) S.mode = m;
    const b = $('#banner');
    if (!m) b.hidden = true;
    else {
      $('#bannerText').textContent = 'Toque num cubo do desenho: essa cor some';
      b.hidden = false;
    }
    document.querySelectorAll('#boosters button').forEach(el => el.classList.toggle('active', el.dataset.b === m));
  }

  // ================= ENTRADA =================
  const inside = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

  cvs.addEventListener('pointerdown', e => {
    unlockAudio();
    if (screen !== 'game' || !S || S.state !== 'play' || S.paused || S.intro < 0.5) return;
    const x = e.clientX, y = e.clientY;
    const n = slotCount();
    for (let i = 0; i < n; i++) {
      if (!inside(slotRect(i), x, y)) continue;
      if (i === S.slots.length) { offerLockedSlot(); return; }
      return;
    }
    // aspirar: toca num cubo do DESENHO e todos os cubos dessa cor somem
    if (S.mode === 'vacuum') {
      const gx = Math.floor((x - L.bx) / L.cs) - 1, gy = Math.floor((y - L.by) / L.cs) - 1;
      if (gx >= 0 && gy >= 0 && gx < S.W && gy < S.H && S.grid[gy * S.W + gx] >= 0) doVacuum(S.grid[gy * S.W + gx], { x, y });
      else toast('Toque num cubo do desenho', 1000);
      return;
    }
    for (let c = 0; c < S.columns.length; c++) {
      const col = S.columns[c];
      for (let k = 0; k < Math.min(L.visible, col.length); k++) {
        if (!inside(queueRect(c, k), x, y)) continue;
        const box = col[k];
        if (k > 0) { Avisos.nao('Essa não sai!', 'Só a da frente, ou use o Gancho'); return; }
        // grupo ligado: só sai quando todas as caixas dele estão na frente da fila
        // (o booster Pegar ignora essa regra e puxa o grupo inteiro)
        if (!groupReady(S.columns, box)) {
          S.shake = 0.35; sfx('err');
          Avisos.nao('Caixas ligadas!', 'Só saem juntas: libere a frente de todas');
          return;
        }
        placeBox(c, k);
        return;
      }
    }
  });

  document.querySelectorAll('#boosters button').forEach(el => el.addEventListener('click', () => { unlockAudio(); useBooster(el.dataset.b); }));
  // etiqueta 📺 +1 embaixo de cada poder: assiste um vídeo e ganha mais um (mesmo tendo)
  document.querySelectorAll('#boosters .vd').forEach(el => el.addEventListener('click', async e => {
    e.stopPropagation(); unlockAudio();
    const kind = el.parentElement.dataset.b;
    if (!S || S.state !== 'play') return;
    if (await ad('booster_' + kind)) ganhaPoder(kind);
  }));
  $('#bannerClose').addEventListener('click', () => setMode(null));
  // pausa: continuar, som, música, recomeçar ou voltar ao início
  function openPause() {
    if (!S || S.state !== 'play' || S.x1) return;
    sfx('tap');
    if (S.ch) {
      showModal({ title: 'Pausa', text: '', extra: volumePanel(), buttons: [
        { label: '▶ Continuar', onClick: () => { sfx('tap'); hideModal(); } },
        { label: S.ch.solo ? 'Recomeçar a fase' : 'Recomeçar o desafio', cls: 'ghost', onClick: () => startChallenge(S.ch) },
        { label: S.ch.solo ? 'Sair da fase' : 'Sair do desafio', cls: 'ghost', onClick: () => { hideModal(); leaveChal(); } } ] });
      return;
    }
    if (S.dd) {
      const fim = () => Eventos.dayEnd(S.dd, S.total ? Math.min(99, Math.floor((1 - S.remaining / S.total) * 100)) : 0, null);
      showModal({ title: 'Pausa', text: 'Se sair ou recomeçar, esta tentativa acaba.', extra: volumePanel(), buttons: [
        { label: '▶ Continuar', onClick: () => { sfx('tap'); hideModal(); } },
        { label: 'Recomeçar', onClick: () => { const o = S.dd; fim(); playDay(o); } },
        { label: 'Sair do desafio', cls: 'ghost', onClick: () => { hideModal(); fim(); leaveDay(); } } ] });
      return;
    }
    const started = S.remaining < S.total || S.slots.some(Boolean);
    showModal({
      title: 'Pausa', text: '', extra: volumePanel(),
      buttons: [
        { label: '▶ Continuar', onClick: () => { sfx('tap'); hideModal(); } },
        { label: 'Recomeçar (−1 ❤️)', cls: 'ghost', onClick: () => { hideModal(); loseLife(); playLevel(S.n); } },
        { label: started ? 'Sair para o início (−1 ❤️)' : 'Sair para o início', cls: 'ghost', onClick: () => { hideModal(); if (started) loseLife(); goHub(); } },
      ],
    });
  }
  $('#btnPause').addEventListener('click', openPause);
  // volume de efeitos e música (0 a 100; 0 = desligado). Tocar no ícone liga/desliga.
  function applyVolume() {
    save.sound = save.sfxVol > 0; save.music = save.musicVol > 0;
    Sound.setSfx(save.sound); Sound.setSfxVol(save.sfxVol / 100);
    Sound.setMusicVol(save.musicVol / 100); Sound.setMusic(save.music);
  }
  function volumePanel() {
    const box = document.createElement('div');
    box.className = 'vol-panel';
    const rows = [['sfxVol', '🔊', '🔇', 'Efeitos'], ['musicVol', '🎵', '🎵', 'Música']];
    for (const [key, on, off, name] of rows) {
      const row = document.createElement('div');
      row.className = 'vol-row';
      row.innerHTML = `<button class="vol-ic" aria-label="${name}"></button><div class="vol-main"><span class="vol-name">${name}</span><input type="range" min="0" max="100" step="5" aria-label="Volume: ${name}"></div><span class="vol-num"></span>`;
      const ic = row.querySelector('.vol-ic'), rg = row.querySelector('input'), num = row.querySelector('.vol-num');
      const paint = () => {
        const v = save[key];
        rg.value = v; rg.style.setProperty('--v', v + '%');
        ic.textContent = v > 0 ? on : off; ic.classList.toggle('mute', v === 0);
        num.textContent = v === 0 ? 'Mudo' : v + '%';
      };
      rg.addEventListener('input', () => { save[key] = +rg.value; if (save[key] > 0) save[key + 'Last'] = save[key]; applyVolume(); paint(); });
      rg.addEventListener('change', () => { persist(); if (key === 'sfxVol') sfx('coin'); });
      ic.addEventListener('click', () => {
        save[key] = save[key] > 0 ? 0 : (save[key + 'Last'] || 70);
        applyVolume(); persist(); paint(); if (key === 'sfxVol') sfx('tap');
      });
      paint();
      box.appendChild(row);
    }
    return box;
  }
  // jogo rápido: só liberado assistindo um vídeo, por 5 minutos
  $('#btnSpeed').addEventListener('click', async () => {
    if (turboLeft() > 0) { toast('Jogo rápido ativo: ' + fmtTime(turboLeft()) + ' restantes', 1400); return; }
    showModal({
      title: '⏩ Jogo rápido',
      text: 'Assista um vídeo e as formigas ficam mais rápidas por 5 minutos.',
      buttons: [
        { label: '📺 Assistir vídeo', cls: 'ad', onClick: async () => {
          hideModal();
          if (await ad('jogo_rapido')) { save.fastUntil = Date.now() + TURBO_MS; persist(); toast('⏩ Jogo rápido por 5 minutos!', 1400); }
        } },
        { label: 'Agora não', cls: 'ghost', onClick: hideModal },
      ],
    });
  });
  window.addEventListener('resize', layout);
  // medidor de resolução (só com ?medir no endereço): mostra se a tela está na resolução real
  if (/medir/.test(location.search)) {
    const m = document.createElement('div');
    m.style.cssText = 'position:fixed;left:4px;bottom:4px;z-index:99;background:#000c;color:#fff;font:12px monospace;padding:4px 6px;border-radius:6px;pointer-events:none;white-space:pre';
    document.body.appendChild(m);
    setInterval(() => {
      const vv = window.visualViewport, br = cvs.getBoundingClientRect();
      m.textContent = `dpr ${window.devicePixelRatio} usado ${DPR}\ncanvas ${cvs.width}x${cvs.height}\ncss ${Math.round(br.width)}x${Math.round(br.height)} janela ${innerWidth}x${innerHeight}\nzoom ${vv ? vv.scale.toFixed(2) : '-'} tela ${screen.width}x${screen.height}`;
    }, 500);
  }

  // ================= LAYOUT =================
  function layout() {
    // resolução real da tela (iPhone usa 3x); se desenhar menos, o navegador estica e borra
    DPR = Math.min(window.devicePixelRatio || 1, 3);
    CW = window.innerWidth; CH = window.innerHeight;
    cvs.width = Math.round(CW * DPR); cvs.height = Math.round(CH * DPR);
    // o iPhone às vezes exibe o canvas em 1x (borrado), mesmo desenhado em 3x. Por isso ele tem na página
    // o tamanho real em pixels e é reduzido por transform: em 1x já sobra resolução.
    cvs.style.width = cvs.width + 'px'; cvs.style.height = cvs.height + 'px';
    cvs.style.transformOrigin = '0 0'; cvs.style.transform = `scale(${CW / cvs.width}, ${CH / cvs.height})`;
    if (!S) return;
    // medidas de hoje (servem de base para vagas e fila ficarem do mesmo tamanho)
    const avail0 = Math.max(300, CH - 64 - 96);
    const hudEl = $(S.x1 ? '#x1hud' : '#hud'), barEl = $(S.x1 ? '#x1pe' : '#boosters');
    const hudB = hudEl.hidden ? 64 : hudEl.getBoundingClientRect().bottom;
    const barT = barEl.hidden ? CH - 80 : barEl.getBoundingClientRect().top;
    const wide = false; // jogo é de celular: sempre em pé (tabuleiro em cima, vagas e fila embaixo)
    const vw = Math.min(CW, 560), ox = (CW - vw) / 2;
    L.ox = ox; L.vw = vw; L.wide = wide;
    // fila colada na barra de poderes: 3 fileiras inteiras + meia fileira cortada
    const C = Math.max(1, S.columns.length);
    L.colW = Math.min(100, (vw - 24) / C);
    L.boxH = Math.floor(Math.min(62, (avail0 * 0.27 - 10) / 3.9));
    L.boxW = Math.floor(Math.min(L.colW - 12, L.boxH * 1.3));
    L.qx = ox + (vw - L.colW * C) / 2;
    L.visible = 3;
    L.qy = Math.round(barT - (L.visible * (L.boxH + 6) + L.boxH * 0.5) - 2);
    // vagas logo acima da fila
    // sempre do tamanho de 6 vagas: com poucas vagas elas não esticam
    L.ss = Math.floor(Math.min((vw - 16) / Math.max(6, Math.min(S.maxSlots, S.slots.length + 1)) - 7, avail0 * 0.13 - 6, 76));
    L.slotY = L.qy - 12 - L.ss;
    // pano: ocupa todo o espaço entre o topo e as vagas (barrinha de progresso embaixo)
    const top = hudB + 10, bottom = L.slotY - 20;
    const raw = Math.min((CW - 8) / S.GW, (bottom - top) / S.GH);
    const cs = Math.max(5, Math.min(26, Math.floor(raw * DPR) / DPR));
    L.cs = cs; L.bw = cs * S.GW; L.bh = cs * S.GH;
    L.bx = (CW - L.bw) / 2; L.by = top + Math.max(0, (bottom - top - L.bh) / 2);
    // tabuleiro alinhado ao pixel da tela (posição quebrada deixa os cubos borrados)
    L.bx = Math.round(L.bx * DPR) / DPR; L.by = Math.round(L.by * DPR) / DPR;
    // o pano tem sempre o mesmo formato, seja o mapa alto, largo ou pequeno; o mapa fica no meio
    L.pw = Math.round(Math.max(L.bw, Math.min(CW - 10, 520))); L.ph = Math.round(Math.max(L.bh, Math.min(bottom - top, L.pw * 1.15)));
    L.px = Math.round((CW - L.pw) / 2); L.py = Math.round(Math.max(top, L.by + L.bh / 2 - L.ph / 2));
    if (S) S.boardDirty = true;
    woodCv = null; clothCv = null;
    L.qClip = L.qy + L.visible * (L.boxH + 6) + L.boxH * 0.5;
  }

  const slotCount = () => Math.min(S.maxSlots, S.slots.length + 1);
  function slotRect(i) {
    const n = slotCount(), gap = 8, tw = n * L.ss + (n - 1) * gap;
    return { x: L.ox + (L.vw - tw) / 2 + i * (L.ss + gap), y: L.slotY, w: L.ss, h: L.ss };
  }
  function queueRect(c, k) {
    const col = S.columns[c], ax = col && col.ax != null ? col.ax : L.qx + c * L.colW;
    return { x: ax + (L.colW - L.boxW) / 2, y: L.qy + k * (L.boxH + 6), w: L.boxW, h: L.boxH };
  }
  function pictureCenter(i) {
    return { x: L.bx + ((i % S.W) + 1.5) * L.cs, y: L.by + (((i / S.W) | 0) + 1.5) * L.cs };
  }
  function holePos() {
    const c = S.ring[S.holeIdx];
    const hr = Math.max(13, Math.min(L.cs * 1.5, 22));   // mesmo raio do desenho do buraco
    return { x: Math.max(L.bx + (c.x + 0.6) * L.cs, hr + 9), y: L.by + (c.y + 0.25) * L.cs };
  }

  // ================= DESENHO =================
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    r = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const t = f < 0 ? 0 : 255, p = Math.abs(f);
    r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
    return `rgb(${r},${g},${b})`;
  }
  const _shadeCache = new Map();
  function shadeC(hex, f) {   // shade() com memória (o cubo é desenhado muitas vezes por quadro)
    const k = hex + f; let v = _shadeCache.get(k);
    if (!v) { v = shade(hex, f); _shadeCache.set(k, v); }
    return v;
  }
  function circle(x, y, r, fill) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); ctx.stroke(); }

  let ctxRef = ctx;
  // cubo (ladrilho nítido): base escura embaixo (espessura), face chapada, filete de
  // luz na borda de cima e brilho. Desenha em ctxRef (camada do quadro ou tela).
  function drawCube(x, y, s, col) { drawCubes([x, y], s, col); }
  // Vários cubos da MESMA cor de uma vez (xy = [x0, y0, x1, y1, ...]): cada camada vira
  // um único preenchimento, bem mais rápido com centenas de cubos na tela.
  // Cubo nítido, estilo ladrilho: cor chapada, vão entre cubos, base mais escura
  // (espessura) e filete de luz em cima. Vale para qualquer celular (densidade 1, 2,
  // 2,625, 3...): as bordas caem em pixels inteiros da tela e o vão tem no mínimo 1 ponto.
  function drawCubes(xy, s, col) { fillCubePaths(cubePaths(xy, s, col)); }
  // monta os contornos (Path2D) das 3 camadas de um lote de cubos da mesma cor
  function cubePaths(xy, s, col) {
    const px = v => Math.round(v * DPR) / DPR;
    const dp = n => Math.max(1, Math.round(n * DPR)) / DPR;     // medida em pixels inteiros
    const gap = dp(s < 4 ? 0 : Math.max(1, s * 0.08)), lip = dp(s * 0.13), hl = dp(s * 0.09), hg = px(gap / 2);
    const Rr = s * 0.14, base = new Path2D(), light = new Path2D(), face = new Path2D();
    const rect = (P, X, Y, Wd, Ht, R) => {
      R = Math.max(0, Math.min(R, Wd / 2, Ht / 2));
      P.moveTo(X + R, Y); P.arcTo(X + Wd, Y, X + Wd, Y + Ht, R); P.arcTo(X + Wd, Y + Ht, X, Y + Ht, R);
      P.arcTo(X, Y + Ht, X, Y, R); P.arcTo(X, Y, X + Wd, Y, R); P.closePath();
    };
    for (let k = 0; k < xy.length; k += 2) {
      const x = xy[k], y = xy[k + 1], x0 = px(x), y0 = px(y);
      const X = x0 + hg, Y = y0 + hg, S2 = px(x + s) - x0 - gap, SH = px(y + s) - y0 - gap, FH = SH - lip;
      rect(base, X, Y, S2, SH, Rr);                                  // espessura
      if (s >= 6) {
        rect(light, X, Y, S2, FH, Rr);                               // luz em cima
        const r2 = Math.max(0, Math.min(Rr, S2 / 2, (FH - hl) / 2)), Y2 = Y + hl, B = Y + FH;
        face.moveTo(X, Y2); face.lineTo(X + S2, Y2); face.arcTo(X + S2, B, X, B, r2); face.arcTo(X, B, X, Y2, r2); face.closePath();
      } else rect(face, X, Y, S2, FH, Rr);
    }
    return { col, base, light: s >= 6 ? light : null, face };
  }
  function fillCubePaths(p) {
    const c = ctxRef;
    c.fillStyle = shadeC(p.col, -0.38); c.fill(p.base);
    if (p.light) { c.fillStyle = shadeC(p.col, 0.28); c.fill(p.light); }
    c.fillStyle = p.col; c.fill(p.face);
  }

  // Formiga realista vista de cima, virada para +x: o corpo é uma imagem 3D neutra
  // (arte/formiga-topo.webp) tingida com a cor da caixa; as 6 patas são desenhadas aqui,
  // porque alternam para andar de verdade. O corpo já tingido fica guardado no tamanho da tela.
  const antImg = new Image(), antCorpo = new Map();
  antImg.src = 'arte/formiga-topo.webp';
  function antBody(col, w) {
    const k = col + w;
    let c = antCorpo.get(k);
    if (c) return c;
    if (!antImg.complete || !antImg.naturalWidth) return null;
    if (antCorpo.size > 150) antCorpo.clear();
    // reduz pela metade até chegar perto do tamanho final (sem serrilhado)
    let src = antImg, sw = 512;
    while (sw / 2 >= w) {
      const m = document.createElement('canvas'); m.width = sw / 2; m.height = sw * 3 / 16;
      m.getContext('2d').drawImage(src, 0, 0, m.width, m.height); src = m; sw /= 2;
    }
    c = document.createElement('canvas'); c.width = w; c.height = Math.ceil(w * 3 / 8);
    const g = c.getContext('2d'), put = () => g.drawImage(src, 0, 0, c.width, c.height);
    put();
    g.globalCompositeOperation = 'multiply'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.16; put();      // brilho, para as cores escuras não sumirem
    g.globalCompositeOperation = 'destination-in'; g.globalAlpha = 1; put();
    antCorpo.set(k, c);
    return c;
  }
  function drawAnt(x, y, s, col, ang, leg, moving) {
    const W = s * 3.4, u = s * 1.1, body = antBody(col, Math.max(8, Math.round(W * DPR)));
    ctx.save();
    ctx.translate(x, y);
    // sombra
    ctx.fillStyle = 'rgba(40,20,5,.2)';
    ctx.beginPath(); ctx.ellipse(s * 0.1, s * 0.35, s * 1.25, s * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(ang);
    // patas: trípode alternado (1ª e 3ª de um lado com a 2ª do outro)
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#2a1a1c'; ctx.lineWidth = Math.max(1.1, u * 0.14);
    const ph = moving ? leg : 0;
    ctx.beginPath();
    for (let j = -1; j <= 1; j++) {
      for (const side of [-1, 1]) {
        const sw = Math.sin(ph + (j === 0 ? Math.PI : 0) + (side > 0 ? Math.PI : 0)) * u * 0.24;
        ctx.moveTo(u * (0.03 + j * 0.15), side * u * 0.1);
        ctx.lineTo(u * (0.03 + j * 0.34) + sw * 0.5, side * u * 0.44);
        ctx.lineTo(u * (0.03 + j * 0.64) + sw, side * u * 0.78);
      }
    }
    ctx.stroke();
    if (body) ctx.drawImage(body, -W / 2, -W * 3 / 16, W, W * 3 / 8);
    else {   // a imagem ainda não chegou
      ctx.fillStyle = col;
      for (const [cx, rx, ry] of [[-0.86, 0.55, 0.38], [0, 0.3, 0.18], [0.56, 0.32, 0.3]]) { ctx.beginPath(); ctx.ellipse(u * cx, 0, u * rx, u * ry, 0, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
  }

  // ponto à frente da cabeça, onde a formiga segura o bloco
  function antMouth(a, s) { return { x: a.x + Math.cos(a.ang) * s * 1.3, y: a.y + Math.sin(a.ang) * s * 1.3 }; }

  // caixa: pilha de fichas quadradas arredondadas (face de cima + 3 fichas embaixo)
  function boxGeom(r) { return { cx: r.x + r.w / 2, top: r.y + r.h * 0.34, rx: Math.min(r.w, r.h) / 2 }; }
  function drawBox(r, box, label, hidden, alpha, scale, ring) {
    const col = hidden ? '#a29d94' : S.colors[box.color];
    ctx.save();
    ctx.globalAlpha = alpha;
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    ctx.translate(cx, cy); ctx.scale(scale, scale); ctx.translate(-cx, -cy);
    // Ficha lisa quadrada (mesmo estilo dos cubos do pano): cor chapada, base mais escura
    // embaixo (espessura), filete de luz em cima. Sem contornos, aro ou anel branco.
    // A caixa da frente (que dá para tocar) fica levemente erguida.
    const lift = ring ? Math.max(2, r.h * 0.09) : 0;
    const X = r.x, Y = r.y - lift, Wd = r.w, Ht = r.h;
    const R = Math.min(Wd, Ht) * 0.22, lip = Math.max(3, Ht * 0.15), hl = Math.max(2, Ht * 0.07);
    ctx.fillStyle = 'rgba(60,30,10,' + (ring ? .3 : .24) + ')'; rr(X + 1, Y + 3 + lift, Wd, Ht, R); ctx.fill();
    rr(X, Y, Wd, Ht, R); ctx.fillStyle = shade(col, -0.35); ctx.fill();          // espessura
    rr(X, Y, Wd, Ht - lip, R); ctx.fillStyle = col; ctx.fill();                   // face
    ctx.save(); rr(X, Y, Wd, Ht - lip, R); ctx.clip();
    ctx.fillStyle = shade(col, 0.25); ctx.fillRect(X, Y, Wd, hl);                 // luz em cima
    ctx.restore();
    // número: branco; escuro (tom da própria cor) quando a ficha é clara
    const text = hidden ? '?' : String(label);
    const faceH = Ht - lip;
    const fs = Math.round(Math.min(faceH * 0.66, Wd * (text.length > 2 ? 0.36 : text.length > 1 ? 0.46 : 0.6)));
    const n = parseInt(col.slice(1), 16), light = 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255) > 170;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `900 ${fs}px system-ui, sans-serif`;
    ctx.fillStyle = light ? shade(col, -0.65) : '#fff';
    ctx.fillText(text, cx, Y + faceH / 2 + 1);
    ctx.restore();
  }

  // cores e letras dos grupos de caixas ligadas
  const LINK_COLORS = ['#ff5a8a', '#22c1a3', '#ffb020', '#8a63ff', '#3aa0ff', '#ff7a3a', '#7bd642', '#e04fd0'];
  const linkColor = gid => LINK_COLORS[gid % LINK_COLORS.length];
  const linkLetter = gid => 'ABCDEFGH'[gid % 8];

  // fio entre duas caixas do mesmo grupo, na cor do grupo: sai da borda de uma e entra na
  // borda da outra (não cobre os números das pontas)
  function drawLink(r, r2, gid, colA, colB) {
    const c1 = { x: r.x + r.w / 2, y: r.y + r.h / 2 }, c2 = { x: r2.x + r2.w / 2, y: r2.y + r2.h / 2 };
    const dx = c2.x - c1.x, dy = c2.y - c1.y;
    const out = (rc) => Math.min(dx ? (rc.w / 2 + 4) / Math.abs(dx) : 1e9, dy ? (rc.h / 2 + 4) / Math.abs(dy) : 1e9);
    const t1 = out(r), t2 = out(r2);
    if (t1 + t2 >= 1) {
      // encostadas: um elo curto atravessando o vão
      const m = { x: (c1.x + c2.x) / 2, y: (c1.y + c2.y) / 2 }, L2 = Math.hypot(dx, dy) || 1, ux = dx / L2, uy = dy / L2, h = 7;
      seg({ x: m.x - ux * h, y: m.y - uy * h }, { x: m.x + ux * h, y: m.y + uy * h });
    } else seg({ x: c1.x + dx * t1, y: c1.y + dy * t1 }, { x: c2.x - dx * t2, y: c2.y - dy * t2 });
    function seg(a, b) {
      const w = Math.max(5, Math.min(r.h, r2.h) * 0.16);
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(30,15,5,.55)'; ctx.lineWidth = w + 3;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      // tubo na cor das próprias caixas (degradê de uma ponta à outra) com brilho
      const gr = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
      gr.addColorStop(0, colA || linkColor(gid)); gr.addColorStop(1, colB || linkColor(gid));
      ctx.strokeStyle = gr; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = w * 0.3;
      ctx.beginPath(); ctx.moveTo(a.x - 1, a.y - 1); ctx.lineTo(b.x - 1, b.y - 1); ctx.stroke();
    }
  }
  // fio da fila entre caixas de colunas vizinhas (ra à esquerda, rb à direita).
  // Sai da lateral de uma, desce/sobe pelo vão entre as colunas e entra na lateral da
  // outra. Mesma fileira: elo reto e curto. Nunca passa por cima de outra caixa.
  function drawElbow(ra, rb, colA, colB) {
    const face = 0.35;   // meio da face de cima da caixa
    const ya = ra.y + ra.h * face, yb = rb.y + rb.h * face;
    const xa = ra.x + ra.w - 2, xb = rb.x + 2, gx = (ra.x + ra.w + rb.x) / 2;
    const w = Math.max(6, Math.min(11, ra.h * 0.17, (rb.x - ra.x - ra.w) * 0.75));
    const pts = Math.abs(ya - yb) < 1 ? [[xa, ya], [xb, yb]] : [[xa, ya], [gx, ya], [gx, yb], [xb, yb]];
    const R = Math.min(w * 1.2, Math.abs(yb - ya) / 2);
    const path = () => {
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let n = 1; n < pts.length - 1; n++) ctx.arcTo(pts[n][0], pts[n][1], pts[n + 1][0], pts[n + 1][1], R);
      ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
    };
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    path(); ctx.strokeStyle = 'rgba(25,12,4,.65)'; ctx.lineWidth = w + 3.5; ctx.stroke();
    const gr = ctx.createLinearGradient(xa, ya, xb, yb);
    gr.addColorStop(0, colA); gr.addColorStop(1, colB);
    path(); ctx.strokeStyle = gr; ctx.lineWidth = w; ctx.stroke();
    ctx.translate(-w * 0.15, -w * 0.15);
    path(); ctx.strokeStyle = 'rgba(255,255,255,.38)'; ctx.lineWidth = w * 0.3; ctx.stroke();
    ctx.restore();
    // encaixes nas laterais das caixas
    for (const [x, y, col] of [[xa, ya, colA], [xb, yb, colB]]) {
      rr(x - w * 0.45, y - w * 0.85, w * 0.9, w * 1.7, w * 0.35);
      ctx.fillStyle = shade(col, -0.25); ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(25,12,4,.7)'; ctx.stroke();
    }
  }
  // haste vertical entre duas caixas ligadas da mesma coluna (ra em cima, rb embaixo):
  // sai de baixo do número da de cima e entra na borda de cima da de baixo
  function drawStick(ra, rb, colA, colB) {
    const x = ra.x + ra.w / 2, ya = ra.y + ra.h * 0.66, yb = rb.y + rb.h * 0.1;
    const w = Math.max(6, Math.min(11, ra.h * 0.17));
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(25,12,4,.65)'; ctx.lineWidth = w + 3.5;
    ctx.beginPath(); ctx.moveTo(x, ya); ctx.lineTo(x, yb); ctx.stroke();
    const gr = ctx.createLinearGradient(x, ya, x, yb);
    gr.addColorStop(0, colA); gr.addColorStop(1, colB);
    ctx.strokeStyle = gr; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x, ya); ctx.lineTo(x, yb); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.38)'; ctx.lineWidth = w * 0.3;
    ctx.beginPath(); ctx.moveTo(x - w * 0.2, ya); ctx.lineTo(x - w * 0.2, yb); ctx.stroke();
    ctx.restore();
    for (const [y, col] of [[ya, colA], [yb, colB]]) {
      rr(x - w * 0.85, y - w * 0.45, w * 1.7, w * 0.9, w * 0.35);
      ctx.fillStyle = shade(col, -0.25); ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(25,12,4,.7)'; ctx.stroke();
    }
  }
  // caixas ligadas: borda grossa na cor do grupo (mesma cor = mesmo grupo)
  function drawGroupBorder(r, gid) {
    const R = r.h * 0.46;
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(30,15,5,.45)';
    rr(r.x - 4, r.y - 4, r.w + 8, r.h + 8, R); ctx.stroke();
    ctx.lineWidth = 3.5; ctx.strokeStyle = linkColor(gid);
    rr(r.x - 4, r.y - 4, r.w + 8, r.h + 8, R); ctx.stroke();
  }

  // ---- fundo de madeira (gerado uma vez) ----
  let woodCv = null;
  function buildWood() {
    woodCv = document.createElement('canvas');
    woodCv.width = cvs.width; woodCv.height = cvs.height;
    const w = woodCv.getContext('2d');
    w.setTransform(DPR, 0, 0, DPR, 0, 0);
    const gr = w.createLinearGradient(0, 0, 0, CH);
    gr.addColorStop(0, '#d9a066'); gr.addColorStop(1, '#c48450');
    w.fillStyle = gr; w.fillRect(0, 0, CW, CH);
    const plank = 46;
    for (let y = 0; y < CH; y += plank) {
      w.fillStyle = 'rgba(90,50,20,.18)'; w.fillRect(0, y, CW, 1.5);
      for (let k = 0; k < 7; k++) {
        const yy = y + 6 + Math.random() * (plank - 10);
        w.strokeStyle = `rgba(110,60,25,${0.05 + Math.random() * 0.07})`; w.lineWidth = 1 + Math.random() * 1.5;
        w.beginPath(); w.moveTo(0, yy);
        for (let x = 0; x < CW + 40; x += 40) w.lineTo(x, yy + Math.sin(x * 0.02 + k) * 2);
        w.stroke();
      }
    }
  }

  // ---- pano de piquenique (desenhado DIRETO na tela a cada quadro; copiar imagem pronta borrava no iPhone) ----
  let clothCv = null;   // (não usado mais; mantido para o reset do layout)
  const cloths = new Map();   // contornos e luzes montados uma vez por tamanho
  function clothParts(X, Y, w, h) {
    const key = [X, Y, w, h].join('|'); let k = cloths.get(key); if (k) return k;
    if (cloths.size > 4) cloths.clear();
    // beirada: pontas para fora, lados um pouco para dentro e uma ondinha, como tecido solto na mesa
    const R = 13, pts = [], sag = (t, f) => 3.2 * Math.sin(Math.PI * t) + 0.9 * Math.sin(t * f), N = 26;
    for (let i = 0; i <= N; i++) { const t = i / N; pts.push([X + R + (w - 2 * R) * t, Y + sag(t, 23)]); }
    for (let i = 0; i <= N; i++) { const t = i / N; pts.push([X + w - sag(t, 19), Y + R + (h - 2 * R) * t]); }
    for (let i = 0; i <= N; i++) { const t = i / N; pts.push([X + w - R - (w - 2 * R) * t, Y + h - sag(t, 21)]); }
    for (let i = 0; i <= N; i++) { const t = i / N; pts.push([X + sag(t, 25), Y + h - R - (h - 2 * R) * t]); }
    const cor = { [N]: [X + w, Y], [2 * N + 1]: [X + w, Y + h], [3 * N + 2]: [X, Y + h], [4 * N + 3]: [X, Y] };
    const edge = d => { const p = new Path2D(), q = ([x, y]) => [X + w / 2 + (x - X - w / 2) * (1 - 2 * d / w), Y + h / 2 + (y - Y - h / 2) * (1 - 2 * d / h)];
      p.moveTo(...q(pts[0])); pts.forEach((a, i) => { p.lineTo(...q(a)); if (cor[i]) p.quadraticCurveTo(...q(cor[i]), ...q(pts[(i + 1) % pts.length])); }); p.closePath(); return p; };
    // xadrez centrado: faixas nos dois sentidos; onde cruzam fica mais forte, como no tecido
    const nx = Math.max(3, Math.round(w / 21) | 1), sx = w / nx, ny = Math.max(3, Math.round(h / sx) | 1), sy = h / ny, vert = new Path2D(), hor = new Path2D(), fio = new Path2D();
    for (let i = 0; i < nx; i += 2) vert.rect(X + i * sx, Y, sx, h);
    for (let i = 0; i < ny; i += 2) hor.rect(X, Y + i * sy, w, sy);
    for (let y = Y + 1.5; y < Y + h; y += 3) { fio.moveTo(X, y); fio.lineTo(X + w, y); }
    // vincos de dobra (claro de um lado, escuro do outro) e luz geral
    const vinco = (x0, y0, x1, y1) => { const q = ctx.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, 'rgba(90,40,30,0)'); q.addColorStop(.46, 'rgba(90,40,30,.13)'); q.addColorStop(.5, 'rgba(255,255,255,.55)'); q.addColorStop(.6, 'rgba(255,255,255,.16)'); q.addColorStop(1, 'rgba(255,255,255,0)'); return q; };
    const F = [];
    for (const f of [1 / 3, 2 / 3]) F.push([vinco(X + w * f - 16, 0, X + w * f + 16, 0), X + w * f - 16, Y, 32, h]);
    F.push([vinco(0, Y + h / 2 - 16, 0, Y + h / 2 + 16), X, Y + h / 2 - 16, w, 32]);
    const luz = ctx.createLinearGradient(X, Y, X + w, Y + h); luz.addColorStop(0, 'rgba(255,255,255,.35)'); luz.addColorStop(.5, 'rgba(255,255,255,0)'); luz.addColorStop(1, 'rgba(90,40,30,.12)');
    k = { fora: edge(0), costura: edge(5), dentro: edge(10), vert, hor, fio, F, luz }; cloths.set(key, k); return k;
  }
  function drawCloth(X, Y, w, h) {
    const k = clothParts(X, Y, w, h), c = ctx;
    c.save(); c.translate(1, 3); c.fillStyle = 'rgba(60,30,10,.22)'; c.fill(k.fora); c.translate(2, 5); c.fillStyle = 'rgba(60,30,10,.14)'; c.fill(k.fora); c.restore();
    c.save(); c.clip(k.fora);
    c.fillStyle = '#fffaf0'; c.fillRect(X, Y, w, h);
    c.fillStyle = 'rgba(222,84,84,.15)'; c.fill(k.vert); c.fill(k.hor);
    c.strokeStyle = 'rgba(120,60,40,.05)'; c.lineWidth = 1; c.stroke(k.fio);
    for (const [q, x, y, a, b] of k.F) { c.fillStyle = q; c.fillRect(x, y, a, b); }
    c.strokeStyle = '#dd5b5b'; c.lineWidth = 20; c.stroke(k.fora);            // barra (metade fica fora do recorte)
    c.strokeStyle = 'rgba(120,30,30,.22)'; c.lineWidth = 1.5; c.stroke(k.dentro);
    c.fillStyle = k.luz; c.fillRect(X, Y, w, h);
    c.restore();
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.3; c.setLineDash([5, 4]); c.stroke(k.costura); c.setLineDash([]);
  }

  // ---- cubos do pano (direto na tela; rowFn opcional desloca/esmaece cada fileira) ----
  function paintGrid(grid, X, Y, rowFn) {
    const cs = L.cs, W = S.W;
    const keep = ctxRef; ctxRef = ctx;
    const flush = (byCol) => { for (const [v, xy] of byCol) drawCubes(xy, cs, S.colors[v]); };
    if (!rowFn) {
      // contornos montados uma vez e reaproveitados até o desenho mudar
      const key = [grid === S.grid ? 'g' : 'g0', X, Y, cs, DPR].join('|');
      let pc = grid === S.grid ? S._paths : S._paths0;
      if (!pc || pc.key !== key || (grid === S.grid && S.boardDirty)) {
        const byCol = new Map();
        for (let i = 0; i < grid.length; i++) {
          const v = grid[i]; if (v < 0) continue;
          let a = byCol.get(v); if (!a) byCol.set(v, a = []);
          a.push(X + ((i % W) + 1) * cs, Y + (((i / W) | 0) + 1) * cs);
        }
        pc = { key, list: [...byCol].map(([v, xy]) => cubePaths(xy, cs, S.colors[v])) };
        if (grid === S.grid) S._paths = pc; else S._paths0 = pc;
      }
      for (const p of pc.list) fillCubePaths(p);
    } else {
      for (let r = 0; r < S.H; r++) {
        const o = rowFn(r); if (!o) continue;
        ctx.globalAlpha = o.a;
        const byCol = new Map();
        for (let x = 0; x < W; x++) {
          const v = grid[r * W + x]; if (v < 0) continue;
          let a = byCol.get(v); if (!a) byCol.set(v, a = []);
          a.push(X + (x + 1) * cs, Y + (r + 1) * cs + o.dy);
        }
        flush(byCol);
      }
      ctx.globalAlpha = 1;
    }
    ctxRef = keep;
    S.boardDirty = false;
  }

  // ---- entrada da fase: as fileiras de cubos caem no pano, de cima para baixo ----
  const INTRO_T = 1.0;
  const easeOutBack = t => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  function drawBoardIntro() {
    const { cs, bx, by } = L;
    paintGrid(S.grid, bx, by, r => {
      const t = Math.max(0, Math.min(1, (S.intro - (r / S.H) * 0.6) / 0.35));
      if (t <= 0) return null;
      return { dy: (1 - easeOutBack(t)) * -cs * 5, a: Math.min(1, t * 2) };
    });
  }
  // ---- vitória: o desenho completo reaparece no pano com um brilho passando ----
  function drawWinPicture() {
    const { bx, by, bw, bh } = L, t = S.winT || 0;
    const a = Math.min(1, t / 0.8), sc = 0.94 + 0.06 * easeOutBack(a);
    ctx.save();
    ctx.globalAlpha = a;
    if (sc < 0.999) { ctx.translate(bx + bw / 2, by + bh / 2); ctx.scale(sc, sc); ctx.translate(-bx - bw / 2, -by - bh / 2); }
    const keepA = ctx.globalAlpha; paintGrid(S.grid0, bx, by, () => ({ dy: 0, a: keepA }));
    ctx.restore();
    const k = (t - 0.5) / 1.0;
    if (k > 0 && k < 1) {
      const x = bx - bw * 0.4 + k * bw * 1.8;
      const g = ctx.createLinearGradient(x - 60, by, x + 60, by + bh * 0.4);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(bx, by, bw, bh); ctx.restore();
    }
  }

  function draw() {
    if (!cvs.width || !cvs.height) return;      // app abrindo escondido: tela ainda sem tamanho; desenha quando ela aparecer
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (!woodCv || woodCv.width !== cvs.width || woodCv.height !== cvs.height) buildWood();
    ctx.drawImage(woodCv, 0, 0, CW, CH);
    if (screen !== 'game' || !S) { drawHub(); drawConfetti(); return; }
    const { cs, bx, by, bw, bh } = L;

    drawCloth(L.px, L.py, L.pw, L.ph);

    // cubos (direto na tela, alinhados ao pixel)
    if (S.intro != null && S.intro < INTRO_T) drawBoardIntro();
    else paintGrid(S.grid, bx, by);
    if (S.state === 'won') drawWinPicture();

    // formigueiro: buraco de terra no canto de cima à esquerda
    const h = holePos();
    const hr = Math.max(13, Math.min(cs * 1.5, 22));
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(h.x + 2, h.y + 4, hr + 4, hr * 0.55 + 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a5a32'; ctx.beginPath(); ctx.ellipse(h.x, h.y, hr + 3, hr * 0.55 + 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5b3a1f'; ctx.beginPath(); ctx.ellipse(h.x, h.y, hr, hr * 0.52, 0, 0, Math.PI * 2); ctx.fill();
    const hg = ctx.createRadialGradient(h.x, h.y + hr * 0.1, 1, h.x, h.y, hr * 0.85);
    hg.addColorStop(0, '#0d0804'); hg.addColorStop(1, '#3a2412');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.ellipse(h.x, h.y + 2, hr * 0.8, hr * 0.4, 0, 0, Math.PI * 2); ctx.fill();

    // progresso
    const prog = S.total ? 1 - S.remaining / S.total : 1;
    const pbx = L.px + 8, pbw = L.pw - 16, pby = L.py + L.ph + 8;
    rr(pbx, pby, pbw, 6, 3); ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fill();
    rr(pbx, pby, Math.max(6, pbw * prog), 6, 3); ctx.fillStyle = '#5ccf6a'; ctx.fill();

    // vagas
    const shx = S.shake > 0 ? Math.sin(S.t * 70) * 5 * (S.shake / 0.35) : 0;
    const n = slotCount();
    for (let i = 0; i < n; i++) {
      const r = slotRect(i); r.x += shx;
      if (i === S.slots.length) {
        rr(r.x, r.y, r.w, r.h, r.w * 0.18); ctx.fillStyle = 'rgba(80,40,15,.22)'; ctx.fill();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `${Math.round(r.h * 0.34)}px system-ui`; ctx.fillStyle = '#fff3dd';
        ctx.fillText('📺', r.x + r.w / 2, r.y + r.h * 0.4);
        ctx.font = `700 ${Math.round(r.h * 0.2)}px system-ui`;
        ctx.fillText('+1', r.x + r.w / 2, r.y + r.h * 0.78);
        continue;
      }
      const pf = S.fx.find(f => f.type === 'slot' && f.i === i);
      if (pf) {
        // vaga nova: cresce do zero com um quique e solta um brilho verde
        const u = Math.min(1, pf.t / pf.dur), sc = u < 1 ? 1 - Math.cos(u * 7.5) * Math.exp(-u * 6) : 1;
        ctx.save(); ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.scale(sc, sc); ctx.translate(-(r.x + r.w / 2), -(r.y + r.h / 2));
        rr(r.x, r.y, r.w, r.h, r.w * 0.2); ctx.fillStyle = 'rgba(90,45,15,.28)'; ctx.fill();
        rr(r.x + 2, r.y + 2, r.w - 4, r.h - 3, r.w * 0.18); ctx.fillStyle = 'rgba(70,35,10,.14)'; ctx.fill();
        ctx.restore();
        const g = 1 - u;
        ctx.lineWidth = 4 * g + 1; ctx.strokeStyle = `rgba(92,207,106,${0.9 * g})`;
        const e = 3 + u * 14; rr(r.x - e, r.y - e, r.w + e * 2, r.h + e * 2, r.w * 0.28); ctx.stroke();
        continue;
      }
      rr(r.x, r.y, r.w, r.h, r.w * 0.2); ctx.fillStyle = 'rgba(90,45,15,.28)'; ctx.fill();
      rr(r.x + 2, r.y + 2, r.w - 4, r.h - 3, r.w * 0.18); ctx.fillStyle = 'rgba(70,35,10,.14)'; ctx.fill();
    }
    const slotBox = i => { const r = slotRect(i); r.x += shx + (S.slots[i] && S.slots[i].slide || 0); return r; };
    const drawSlot = i => {
      const s = S.slots[i]; if (!s || s.hooked) return;
      const waiting = s.home > 0 && (s.wait || 0) > 0.6 && S.ants.every(a => a.box !== s.box);
      const r = slotBox(i);
      if (s.fly) {
        const f = s.fly, label = s.home > 0 ? s.home : '✓';
        if (f.t < FLY_T) {
          const u = Math.max(0, f.t) / FLY_T, e = 1 - Math.pow(1 - u, 3);
          const sx = f.x + (f.w - r.w) / 2, sy = f.y + (f.h - r.h) / 2;
          const x = sx + (r.x - sx) * e, y = sy + (r.y - sy) * e - Math.sin(u * Math.PI) * Math.min(70, 30 + Math.abs(sy - r.y) * 0.25);
          const sc = 1 + Math.sin(u * Math.PI) * 0.18;
          ctx.save(); ctx.translate(x + r.w / 2, y + r.h / 2); ctx.rotate(f.rot * Math.sin(u * Math.PI)); ctx.scale(sc, sc);
          ctx.fillStyle = 'rgba(40,20,5,.18)'; rr(-r.w / 2 + 4, -r.h / 2 + 10, r.w, r.h, r.w * 0.22); ctx.fill();
          drawBox({ x: -r.w / 2, y: -r.h / 2, w: r.w, h: r.h }, s.box, label, false, 1, 1);
          ctx.restore();
          return;
        }
        // aterrissa: amassa e volta (âncora na base da vaga)
        const v = (f.t - FLY_T) / LAND_T, q = Math.sin(v * Math.PI * 2.2) * Math.exp(-v * 4) * 0.2;
        ctx.save(); ctx.translate(r.x + r.w / 2, r.y + r.h); ctx.scale(1 + q, 1 - q); ctx.translate(-(r.x + r.w / 2), -(r.y + r.h));
        drawBox(r, s.box, label, false, 1, 1);
        ctx.restore();
        return;
      }
      drawBox(r, s.box, s.home > 0 ? s.home : '✓', false, waiting ? 0.6 : 1, 1 + s.pop * 0.08);
      // esperando: nenhum bloco dessa cor alcançável agora (outra cor precisa abrir caminho)
      if (waiting) {
        const bob = Math.sin(S.t * 3) * 2;
        ctx.font = `900 ${Math.round(r.h * 0.3)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(40,25,10,.7)';
        ctx.strokeText('z z', r.x + r.w * 0.72, r.y - 4 + bob); ctx.fillStyle = '#fff'; ctx.fillText('z z', r.x + r.w * 0.72, r.y - 4 + bob);
      }
    };
    const slotGroups = new Map();
    S.slots.forEach((o, i) => { if (o && o.box.group != null) { if (!slotGroups.has(o.box.group)) slotGroups.set(o.box.group, []); slotGroups.get(o.box.group).push(i); } });
    for (let i = 0; i < S.slots.length; i++) drawSlot(i);
    const flying = i => { const o = S.slots[i]; return o.hooked || (o.fly && o.fly.t < FLY_T); };
    for (const [gid, idxs] of slotGroups) for (let n = 1; n < idxs.length; n++) if (!flying(idxs[n - 1]) && !flying(idxs[n])) drawLink(slotBox(idxs[n - 1]), slotBox(idxs[n]), gid, S.colors[S.slots[idxs[n - 1]].box.color], S.colors[S.slots[idxs[n]].box.color]);

    ctx.save();
    ctx.beginPath(); ctx.rect(L.ox - 10, L.qy - 12, L.vw + 20, L.qClip - L.qy + 12); ctx.clip();
    const qBox = (c, k) => {
      const r = queueRect(c, k), box = S.columns[c][k], front = k === 0;
      const cl = S.columns[c]; if (cl.shiftY && k >= cl.shiftK) r.y += cl.shiftY;
      const sh = box.shuf;
      if (sh && sh.t < 0.42) {
        // embaralhando: sai do lugar antigo girando e encolhendo, e cai no novo
        const u = Math.max(0, sh.t) / 0.42, e = u * u * (3 - 2 * u);
        const x = sh.x + (r.x - sh.x) * e, y = sh.y + (r.y - sh.y) * e;
        const sc = 1 - Math.sin(u * Math.PI) * 0.35;
        ctx.save(); ctx.translate(x + r.w / 2, y + r.h / 2); ctx.rotate(sh.spin * e * Math.PI * 2); ctx.scale(sc, sc);
        drawBox({ x: -r.w / 2, y: -r.h / 2, w: r.w, h: r.h }, box, box.count, box.hidden && !front, 1, 1, false);
        ctx.restore();
        return;
      }
      drawBox(r, box, box.count, box.hidden && !front, front ? 1 : 0.92, 1, front);
    };
    // de cima para baixo: a fileira de baixo fica por cima
    const maxK = Math.max(0, ...S.columns.map(c => Math.min(L.visible + 1, c.length)));
    // fios: tubo grosso na cor das caixas, sai do meio da caixa de cima (por cima dela)
    // e entra por baixo da caixa de baixo (que é desenhada depois)
    const tubes = [];
    {
      const gm = new Map();
      for (let c = 0; c < S.columns.length; c++) S.columns[c].forEach((b, k) => {
        if (b.group == null) return;
        if (!gm.has(b.group)) gm.set(b.group, []);
        gm.get(b.group).push({ c, k });
      });
      // o grupo é uma corrente de colunas vizinhas: liga cada caixa à da coluna ao lado
      // na mesma coluna: liga cada caixa à de baixo (haste vertical);
      // entre colunas vizinhas: liga o par de caixas com a menor diferença de fileira
      for (const list of gm.values()) {
        const byCol = new Map();
        for (const p of list) { if (!byCol.has(p.c)) byCol.set(p.c, []); byCol.get(p.c).push(p); }
        const cols = [...byCol.keys()].sort((x, y) => x - y);
        for (const c of cols) {
          const l = byCol.get(c).sort((p, q) => p.k - q.k);
          for (let n = 1; n < l.length; n++) tubes.push({ a: l[n - 1], b: l[n], v: true });
        }
        for (let n = 1; n < cols.length; n++) {
          let best = null;
          for (const p of byCol.get(cols[n - 1])) for (const q of byCol.get(cols[n])) {
            if (!best || Math.abs(p.k - q.k) < Math.abs(best.a.k - best.b.k)) best = { a: p, b: q };
          }
          tubes.push(best);
        }
      }
    }
    for (let k = 0; k < maxK; k++) for (let c = 0; c < S.columns.length; c++) if (k < S.columns[c].length) qBox(c, k);
    // fios por cima das caixas, mas só no vão entre as caixas: nunca cobrem um número
    for (const t of tubes) {
      if (Math.min(t.a.k, t.b.k) > L.visible || S.shufT > 0) continue;
      const ca = S.colors[S.columns[t.a.c][t.a.k].color], cb = S.colors[S.columns[t.b.c][t.b.k].color];
      if (t.v) drawStick(queueRect(t.a.c, t.a.k), queueRect(t.b.c, t.b.k), ca, cb);
      else drawElbow(queueRect(t.a.c, t.a.k), queueRect(t.b.c, t.b.k), ca, cb);
    }
    // degradê no corte de baixo da fila
    const fade = ctx.createLinearGradient(0, L.qClip - L.boxH * 0.45, 0, L.qClip);
    fade.addColorStop(0, 'rgba(196,132,80,0)'); fade.addColorStop(1, 'rgba(196,132,80,.95)');
    ctx.fillStyle = fade; ctx.fillRect(L.ox - 10, L.qClip - L.boxH * 0.45, L.vw + 20, L.boxH * 0.45);
    ctx.restore();

    // tela larga: formigueiro de saída embaixo do tabuleiro
    if (L.wide) {
      const ec = ringCenter(S.entryIdx), ex = ec.x, ey = ec.y + cs * 1.2, er = Math.max(12, cs * 0.9);
      ctx.fillStyle = '#7a4a26'; ctx.beginPath(); ctx.ellipse(ex, ey, er, er * 0.55, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1f130a'; ctx.beginPath(); ctx.ellipse(ex, ey + 1, er * 0.75, er * 0.36, 0, 0, Math.PI * 2); ctx.fill();
    }
    // formigas
    const as = Math.max(6, Math.min(cs * 1.05, 13));   // ~2,2 blocos de comprimento
    const cube = cs;
    ctxRef = ctx;
    // formigas por cima de tudo (como no jogo de referência); elas só andam nos vãos
    for (const a of S.ants) drawAnt(a.x, a.y, as, S.colors[a.c], a.ang, a.leg, a.pause <= 0);
    // blocos por cima de todas as formigas (nenhuma formiga cobre o bloco da outra)
    for (const a of S.ants) {
      if (!a.has) continue;
      // bloco: sai do lugar dele na imagem, vai para a boca da formiga e vai junto até o formigueiro
      const m = antMouth(a, as), t = a.lift == null ? 1 : a.lift;
      const e = t * t * (3 - 2 * t);
      const x = a.from.x + (m.x - a.from.x) * e, y = a.from.y + (m.y - a.from.y) * e - Math.sin(e * Math.PI) * cs * 0.35;
      const sz = cube * (1 - 0.08 * e);
      ctx.fillStyle = 'rgba(30,15,5,.55)'; rr(x - sz / 2 - 1.5, y - sz / 2 - 1, sz + 3, sz + 3, sz * 0.28); ctx.fill();
      drawCube(x - sz / 2, y - sz / 2, sz, S.colors[a.c]);
    }

    // cubos voando até a formiga
    for (const f of S.flies) {
      const x = f.from.x + (f.ant.x - f.from.x) * f.t, y = f.from.y + (f.ant.y - f.from.y) * f.t - Math.sin(f.t * Math.PI) * cs;
      drawCube(x - cs / 2, y - cs / 2, cs, f.col);
    }

    drawFx();

    // partículas
    for (const p of S.parts) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.col;
      ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
    }
    ctx.globalAlpha = 1;
    drawConfetti();
  }

  // gancho de metal (mesmo desenho do ícone), com a ponta em (x, y)
  function drawHookShape(x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s / 40, s / 40); ctx.translate(-48, -62);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#7d8794'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(48, 36, 6, 0, Math.PI * 2); ctx.stroke();
    const hk = () => { ctx.beginPath(); ctx.moveTo(48, 42); ctx.lineTo(48, 62); ctx.arc(34, 62, 14, 0, Math.PI * 0.85); };
    ctx.lineWidth = 9; hk(); ctx.stroke();
    ctx.strokeStyle = '#b8c2cc'; ctx.lineWidth = 3; hk(); ctx.stroke();
    ctx.restore();
  }
  function drawMagnet(x, y, s, wob) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(wob); ctx.scale(s / 44, s / 44); ctx.translate(-44, -40);
    ctx.fillStyle = 'rgba(40,20,5,.25)'; ctx.beginPath(); ctx.ellipse(44, 78, 24, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e5484d';
    ctx.beginPath(); ctx.moveTo(22, 22); ctx.lineTo(22, 52); ctx.arc(44, 52, 22, Math.PI, 0, true); ctx.lineTo(66, 22); ctx.lineTo(52, 22); ctx.lineTo(52, 52);
    ctx.arc(44, 52, 8, 0, Math.PI, false); ctx.lineTo(36, 22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#cfd6de'; rr(22, 16, 14, 12, 2); ctx.fill(); rr(52, 16, 14, 12, 2); ctx.fill();
    ctx.restore();
  }
  function drawFx() {
    for (const f of S.fx) {
      if (f.type === 'magnet') {
        const u = f.t / f.dur;
        // ímã: aparece com um pulo, treme enquanto puxa e some no fim
        const pop = Math.min(1, f.t / 0.15), out = u > 0.85 ? 1 - (u - 0.85) / 0.15 : 1;
        const ms = Math.max(30, Math.min(48, L.cs * 4)) * (pop < 1 ? pop * 1.15 : 1) * out;
        const my = f.y - ms * 0.6;
        for (const q of f.cubes) {
          const v = (f.t - q.delay) / 0.38;
          if (v >= 1) continue;
          const w = Math.max(0, v), e = w * w;
          const x = q.x + (f.x - q.x) * e, y = q.y + (my + ms * 0.4 - q.y) * e;
          const sz = L.cs * (1 - e * 0.75);
          drawCube(x - sz / 2, y - sz / 2, sz, f.col);
        }
        if (ms > 1) drawMagnet(f.x, my, ms, Math.sin(f.t * 40) * 0.08 * out);
      } else if (f.type === 'hook') {
        // desce até a caixa, prende, sobe e leva até a vaga
        const u = f.t / f.dur, top = L.by + L.bh + 16, hs = Math.max(26, L.ss * 0.55);
        for (const it of f.items) {
          const to = slotRect(it.i), fr = it.from;
          let hx, hy, carry = false;
          if (u < 0.35) { const e = u / 0.35; hx = fr.x + to.w / 2; hy = top + (fr.y - top) * (e * (2 - e)); }
          else if (u < 0.45) { hx = fr.x + to.w / 2; hy = fr.y; carry = true; }
          else { const e = Math.min(1, (u - 0.45) / 0.5), k = e * e * (3 - 2 * e); hx = fr.x + to.w / 2 + (to.x + to.w / 2 - fr.x - to.w / 2) * k; hy = fr.y + (to.y - fr.y) * k; carry = true; }
          ctx.strokeStyle = '#8a5530'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(hx, top - 10); ctx.lineTo(hx, hy - hs * 0.55); ctx.stroke();
          if (carry) drawBox({ x: hx - to.w / 2, y: hy, w: to.w, h: to.h }, it.s.box, it.s.home, false, 1, 1);
          drawHookShape(hx, hy + 4, hs);
        }
      }
    }
  }

  function burst(pos, col, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 120;
      S.parts.push({ x: pos.x, y: pos.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 1, col, s: 3 + Math.random() * 4 });
    }
  }
  function updateParts(dt) {
    for (let i = S.parts.length - 1; i >= 0; i--) {
      const p = S.parts[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; p.life -= dt * 1.6;
      if (p.life <= 0) S.parts.splice(i, 1);
    }
  }


  // ================= TELAS: HUB, LOJA, COLEÇÃO =================
  let screen = 'hub';
  const hub = { t: 0, cv: null, popAt: 0, ants: [], rect: null, level: 0 };

  function fade(fn) {
    $('#fade').classList.add('on');
    setTimeout(() => { fn(); requestAnimationFrame(() => setTimeout(() => $('#fade').classList.remove('on'), 60)); }, 320);
  }
  function setGameUi(on) {
    $('#hud').hidden = !on; $('#boosters').hidden = !on;
    $('#hub').hidden = on; $('#tabbar').hidden = on; $('#hmenu').hidden = true;
    if (on) { Social.closeAll(); Equipe.close(); Central.close(); Chat.close(); Fases.close(); Eventos.closeAll(); X1.closeAll(); $('#shop').hidden = true; $('#colecao').hidden = true; $('#banner').hidden = true; }
    if (!on) $('#hook').hidden = true;
    $('#winCard').hidden = true;
  }
  function setGameUi2() { const v = $('#x1v').hidden; setGameUi(true); $('#x1v').hidden = v; }      // x1: a tela VS continua por cima
  function goGame(n) {
    curCh = curDay = curX1 = null; sfx('whoosh');
    fade(() => { screen = 'game'; setGameUi(true); startLevel(n); });
  }
  // desafio do dia: não gasta vida, não mexe na sequência nem na fase atual
  function playDay(o) { hideModal(); sfx('whoosh'); fade(() => { curCh = null; screen = 'game'; setGameUi(true); curDay = o; startLevel(o.n); }); }
  function leaveDay() { const d = curDay && curDay.d; sfx('whoosh'); fade(() => { showHubNow(); Eventos.show('evts'); Eventos.show('dia', d); }); }
  function goHub(bump) {
    sfx('whoosh');
    fade(() => {
      showHubNow();
      if (bump) {
        const b = $('#btnPlay'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
        setTimeout(() => b.classList.remove('bump'), 700);
        confettiBurst(70);
        setTimeout(() => { if (screen === 'hub') floatPlus($('#btnFormigueiro'), '🐜 +1'); }, 900);
        if (irPremios) { setTimeout(() => { irPremios = false; if (hubLivre()) { if (msProntas()) $('#btnMissoes').click(); else Hoje.start(); } }, 700); return; }
        setTimeout(() => { if (screen === 'hub' && $('#modal').hidden && !Social.isOpen() && !Equipe.isOpen() && !Central.isOpen() && !Chat.isOpen() && !Fases.isOpen() && !Eventos.isOpen()) Loja.hub(true); }, 1500);
        setTimeout(maybeAskGoogle, 2600); setTimeout(X1.liberou, 2200);
      }
    });
  }
  function showHubNow() {
    screen = 'hub'; S = null; curCh = curDay = curX1 = null; document.body.classList.remove('emx1p'); $('#x1hud').hidden = $('#x1pe').hidden = true; document.body.classList.remove('desafio', 'dodia'); hideModal(); setMode(null);
    setGameUi(false); setTab('hub');
    hub.cv = null; hub.popAt = hub.t;
    if (save.midLevel) { save.midLevel = false; persist(); }
    refreshHud();
    if (recoverPending) setTimeout(() => { if (screen === 'hub' && $('#modal').hidden) offerRecover(); }, 450);
    else setTimeout(maybeAutoCheckin, 600);
    Push.plano(); setTimeout(Push.pede, 3200);
  }
  function setTab(name) {
    if (name === 'shop') Loja.show('shop'); else $('#shop').hidden = true;
    if (name === 'rank') Social.show('rank'); else $('#rank').hidden = true;
    $('#colecao').hidden = name !== 'colecao';
    document.querySelectorAll('#tabbar button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
    if (name === 'colecao') buildCollection();
  }
  document.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));
  document.querySelectorAll('[data-soon]').forEach(b => b.addEventListener('click', () => showModal({
    title: b.dataset.soon, text: 'Em breve! 🐜', buttons: [{ label: 'Ok', onClick: hideModal }],
  })));
  $('#btnPlay').addEventListener('click', () => { unlockAudio(); playLevel(save.level); });
  function openSettings() {
    showModal({
      title: 'Ajustes', text: '', extra: volumePanel(),
      buttons: [
        ...(Online.on ? [{ label: Online.logged ? 'Minha conta' : 'Criar conta ou entrar', cls: 'conta', onClick: () => { hideModal(); if (Online.logged) { renderProf(); $('#prof').hidden = false; } else Conta.open(); } }] : []),
        ...(Online.on ? [{ label: 'Avisos no celular', cls: 'ghost', onClick: () => { hideModal(); Push.abre(); } }, { label: 'Resgatar cupom', cls: 'ghost', onClick: () => { hideModal(); Central.show('cupom'); } }, { label: 'Ajuda', cls: 'ghost', onClick: () => { hideModal(); Central.show('ajuda'); } }] : []),
        { label: 'Fechar', onClick: hideModal },
      ],
    });
  }
  $('#btnGear').addEventListener('click', openSettings);
  // tocar nos corações: tempo da próxima vida e vídeo para ganhar 1
  function openLives() {
    tickLives();
    if (Loja.infLives()) { toast(Loja.isQueen() ? 'Vidas infinitas até o fim do passe 👑' : 'Vidas infinitas por mais ' + fmtLong(Loja.infLeft()), 1800); return; }
    if (save.lives >= MAX_LIVES) { toast('Vidas cheias ❤️', 1400); return; }
    showModal({
      title: 'Vidas ' + save.lives + ' de ' + MAX_LIVES,
      text: 'Próxima vida em ' + fmtTime(save.livesAt - Date.now()) + '.',
      buttons: [
        { label: '📺 Assistir e ganhar 1 vida', cls: 'ad', onClick: async () => {
          hideModal();
          if (await ad('ganhar_vida')) {
            const v = save.lives; save.lives = Math.min(MAX_LIVES, save.lives + 1);
            if (save.lives >= MAX_LIVES) save.livesAt = 0;
            persist(); Avisos.premio({ v: save.lives - v });
          }
        } },
        { html: `Encher vidas · ${Loja.mel}${LOJA.encherVidas}`, onClick: () => { hideModal(); Loja.buyLives(0, true); } },
        ...Social.lifeButtons(),
        { label: 'Fechar', cls: 'ghost', onClick: hideModal },
      ],
    });
  }
  $('#hubLives').addEventListener('click', openLives);

  // prévia do desenho da fase atual numa plaquinha, com formigas andando em volta
  function buildHub() {
    const cfg = levelConfig(save.level);
    const rows = cfg.rows.slice(LEVEL_PAD, -LEVEL_PAD).map(r => r.slice(LEVEL_PAD, -LEVEL_PAD));
    const W = rows[0].length, H = rows.length;
    // com a barra da sequência acima do botão, a plaquinha sobe para não ficar por baixo dela
    const top = $('#btnNews').hidden ? Math.round($('.hub-row').getBoundingClientRect().bottom) + 30 : Math.round($('#btnNews').getBoundingClientRect().bottom) + 24, bp = $('#btnPlay'), borda = Math.max(0, CH - bp.offsetTop - bp.offsetHeight - 110),      // borda = espaço da barra de gestos do celular
      bottom = CH <= 680 ? $('#hubInfo').getBoundingClientRect().top - 18 : CH - borda - ((save.streak || 0) >= 1 ? 280 : 222);
    // moldura sempre quadrada, do mesmo tamanho em toda fase; o desenho fica no meio
    const w = Math.round(Math.max(96, Math.min(CW - 72, CW >= 700 && CH >= 1000 ? 480 : 330, bottom - top))), h = w, pad = w < 200 ? 6 : 12;
    const cs = Math.max(2, Math.min(14, Math.floor(Math.min((w - pad * 2) / W, (h - pad * 2) / H) * DPR) / DPR));
    // A plaquinha é desenhada direto na tela a cada quadro (como as formigas), sem imagem
    // pronta no meio: no iPhone a cópia da imagem pronta saía borrada.
    const cols = new Set();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (rows[y][x] !== '.') cols.add(cfg.pal[rows[y][x]]);
    hub.pal = cfg.pal; hub.cv = true; hub.rows = rows; hub.W = W; hub.H = H; hub.cs = cs; hub.pad = pad;
    hub.w = w; hub.h = h; hub.cw = CW; hub.ch = CH; hub.level = save.level; hub.dpr = DPR;
    const bf = $('#btnFases'); bf.hidden = save.level < 2;
    hub.rect = { x: Math.round((CW - w) / 2), y: Math.round(top + Math.max(0, bottom - top - h) / 2), w, h };
    Object.assign(bf.style, { left: hub.rect.x + 'px', top: hub.rect.y + 'px', width: w + 'px', height: h + 'px' }); bf.querySelector('span').hidden = !!save.fzv || save.level < 3 || w < 170;
    const pal = [...cols];
    hub.ants = Array.from({ length: 6 }, (_, i) => ({ u0: i / 6 + Math.random() * 0.05, col: pal[Math.floor(Math.random() * pal.length)] || '#e5484d' }));
    // etiqueta de dificuldade e tamanho
    const D = cfg.D, d = $('#hubDiff');
    const [txt, cls] = D < 0.3 ? ['Fácil', 'easy'] : D < 0.6 ? ['Normal', 'normal'] : D < 0.85 ? ['Difícil', 'hard'] : ['Muito difícil', 'vhard'];
    const boss = isBoss(save.level);
    d.textContent = txt + (boss ? ' 🔥' : ''); d.className = 'diff ' + cls;
    $('#hubX2').hidden = !boss;
  }
  // plaquinha rosa com xadrez e o desenho da fase, em coordenadas da tela (cubos alinhados ao pixel)
  function paintHubPlate(X, Y) {
    const { w, h, cs, rows, W, H } = hub, R = 16, snap = v => Math.round(v * DPR) / DPR, ox = snap(X + (w - W * cs) / 2), oy = snap(Y + (h - H * cs) / 2);
    ctx.fillStyle = '#f6e7e2'; rr(X, Y, w, h, R); ctx.fill();
    ctx.save(); rr(X, Y, w, h, R); ctx.clip();
    const sq = w / 13; ctx.fillStyle = 'rgba(229,140,150,.16)';
    for (let x = 0; x < w; x += sq * 2) ctx.fillRect(X + x, Y, sq, h);
    for (let y = 0; y < h; y += sq * 2) ctx.fillRect(X, Y + y, w, sq);
    ctx.restore();
    const keep = ctxRef; ctxRef = ctx;
    const key = [X, Y, cs, DPR, save.level].join('|');
    if (!hub.paths || hub.paths.key !== key) {
      const byCol = new Map();
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const ch = rows[y][x]; if (ch === '.') continue;
        let a = byCol.get(ch); if (!a) byCol.set(ch, a = []);
        a.push(ox + x * cs, oy + y * cs);
      }
      hub.paths = { key, list: [...byCol].map(([ch, xy]) => cubePaths(xy, cs, hub.pal[ch] || COLORS[ch])) };
    }
    for (const p of hub.paths.list) fillCubePaths(p);
    ctxRef = keep;
  }
  function drawHub() {
    if (!hub.cv || hub.cw !== CW || hub.ch !== CH || hub.level !== save.level || hub.dpr !== DPR) buildHub();
    const r = hub.rect, t = hub.t - hub.popAt;
    const e = easeOutBack(Math.min(1, t / 0.55));
    ctx.save();
    if (e < 0.999) { ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.scale(e, e); ctx.translate(-r.x - r.w / 2, -r.y - r.h / 2); }
    ctx.fillStyle = 'rgba(60,30,10,.3)'; rr(r.x + 4, r.y + 8, r.w, r.h, 18); ctx.fill();
    ctx.fillStyle = '#8a5530'; rr(r.x - 6, r.y - 6, r.w + 12, r.h + 12, 22); ctx.fill();
    paintHubPlate(r.x, r.y);
    ctx.restore();
    if (t < 0.4) return;
    // formigas carregando cubos em volta da plaquinha
    const m = 14, x0 = r.x - m, y0 = r.y - m, w = r.w + 2 * m, h = r.h + 2 * m, per = 2 * (w + h);
    const at = u => {
      let d = ((u % 1) + 1) % 1 * per;
      if (d < w) return [x0 + d, y0, 0];
      d -= w; if (d < h) return [x0 + w, y0 + d, Math.PI / 2];
      d -= h; if (d < w) return [x0 + w - d, y0 + h, Math.PI];
      d -= w; return [x0, y0 + h - d, -Math.PI / 2];
    };
    for (const a of hub.ants) {
      const [x, y, ang] = at(a.u0 + hub.t * 26 / per);
      drawAnt(x, y, 7, '#5b3a1f', ang, hub.t * 16, true);
      const keep = ctxRef; ctxRef = ctx;
      drawCube(x + Math.cos(ang) * 10 - 4.5, y + Math.sin(ang) * 10 - 4.5, 9, a.col);
      ctxRef = keep;
    }
  }

  // ================= COLEÇÃO (por categoria) =================
  // Cada fase entra numa categoria (Frutas, Quadros Famosos...). A tela mostra as
  // categorias com o progresso (concluídos de total); ao tocar, abre todos os desenhos
  // dela: os já concluídos aparecem, os outros ficam bloqueados.
  // O catálogo cobre as 1000 fases prontas (ou mais, se o jogador já passou disso).
  let colCache = null;
  function collectionIndex() {
    const max = Math.max(1000, save.level - 1);
    if (colCache && colCache.max === max) return colCache;
    const byCat = new Map(COLLECTIONS.map(c => [c.id, []]));
    for (let L = 1; L <= max; L++) byCat.get(levelCollection(L)).push(L);
    return (colCache = { max, byCat });
  }
  // desafios do dia vencidos também entram: um álbum por mês, começando pelo mês atual
  const DAY_CAT = { id: 'desafios', name: 'Desafios do dia', icon: '🏁', day: true };
  const dayDrawings = () => Object.keys(DAILY_SRC).map(Number);
  const colHas = L => L > DAY_BASE ? (save.dw || []).includes(L - DAY_BASE) : L < save.level;
  const colLabel = L => L > DAY_BASE ? 'Dia ' + (L - DAY_BASE) % 100 : 'Fase ' + L;
  const dayMonth = L => Math.floor((L - DAY_BASE) / 100);
  function buildCollection() {
    const { byCat } = collectionIndex();
    $('#colOpen').hidden = true; $('#colHome').hidden = false;
    const list = $('#colCats'); list.innerHTML = '';
    let doneAll = 0, totalAll = 0;
    [DAY_CAT, ...COLLECTIONS].forEach((cat, k) => {
      const lv = cat.day ? dayDrawings() : byCat.get(cat.id); if (!lv.length) return;
      const done = lv.filter(colHas).length;
      doneAll += done; totalAll += lv.length;
      const b = document.createElement('button');
      b.className = 'cat-card' + (done === lv.length ? ' done' : '');
      b.style.animationDelay = Math.min(k, 12) * 30 + 'ms';
      b.innerHTML = `<span class="cat-ic">${cat.icon}</span><span class="cat-body"><b>${cat.name}</b>` +
        `<span class="cat-bar"><i style="width:${(done / lv.length * 100).toFixed(1)}%"></i></span>` +
        `<span class="cat-num">${done} de ${lv.length} concluídos</span></span>`;
      b.addEventListener('click', () => { sfx('tap'); openCollection(cat); });
      list.appendChild(b);
    });
    $('#colSub').textContent = '';   // não mostra quantas fases existem no total
    $('#colecao').scrollTop = 0;
  }
  // Divide uma categoria em álbuns de 15 a 35 desenhos (tamanhos variados, sempre os
  // mesmos para a mesma categoria). Categoria pequena (até 35) fica num álbum só.
  function collectionAlbums(catId, lv) {
    if (lv.length <= 35) return [lv];
    const rng = mulberry32([...catId].reduce((h, ch) => h * 31 + ch.charCodeAt(0), 7) >>> 0);
    const out = [];
    let i = 0;
    while (i < lv.length) {
      const size = 15 + Math.floor(rng() * 21);              // 15 a 35
      out.push(lv.slice(i, i + size)); i += size;
    }
    // último álbum pequeno demais: junta no anterior (se couber) ou equilibra os dois
    const last = out[out.length - 1];
    if (out.length > 1 && last.length < 15) {
      const prev = out[out.length - 2], all = prev.concat(last);
      out.splice(out.length - 2, 2, ...(all.length <= 35 ? [all] : [all.slice(0, Math.ceil(all.length / 2)), all.slice(Math.ceil(all.length / 2))]));
    }
    return out;
  }
  let colRenderId = 0;
  function openCollection(cat) {
    const lv = cat.day ? dayDrawings() : collectionIndex().byCat.get(cat.id);
    const done = lv.filter(colHas).length;
    $('#colHome').hidden = true; $('#colOpen').hidden = false;
    $('#colTitle').textContent = cat.icon + ' ' + cat.name;
    $('#colOpenSub').textContent = `${done} de ${lv.length} concluídos`;
    const grid = $('#colGrid'); grid.innerHTML = '';
    $('#colecao').scrollTop = 0;
    const id = ++colRenderId, pending = [];
    const albums = cat.day ? Array.from({ length: 12 }, (_, i) => lv.filter(L => dayMonth(L) === (ckToday().mo - i + 12) % 12 + 1)) : collectionAlbums(cat.id, lv);
    albums.forEach((al, ai) => {
      const got = al.filter(colHas).length;
      if (albums.length > 1) {
        const h = document.createElement('div');
        h.className = 'album-head' + (got === al.length ? ' done' : '');
        h.innerHTML = `<b>${cat.day ? Eventos.MES[dayMonth(al[0]) - 1] + ' · ' + EVENTOS.temas[dayMonth(al[0]) - 1] : 'Álbum ' + (ai + 1)}</b><span class="cat-bar"><i style="width:${(got / al.length * 100).toFixed(1)}%"></i></span><span class="cat-num">${got} de ${al.length}</span>`;
        grid.appendChild(h);
      }
      al.forEach((L, k) => {
        const card = document.createElement('div');
        card.style.animationDelay = Math.min(k, 20) * 20 + 'ms';
        if (colHas(L)) {
          card.className = 'col-card';
          card.textContent = colLabel(L);
          pending.push([card, L]);
        } else {
          card.className = 'col-card locked';
          card.innerHTML = '<div class="lock">🔒</div>';
          card.appendChild(document.createTextNode(colLabel(L)));
        }
        grid.appendChild(card);
      });
    });
    // miniaturas desenhadas aos poucos (não trava a tela em categorias grandes)
    const step = () => {
      if (id !== colRenderId) return;
      for (let n = 0; n < 8 && pending.length; n++) {
        const [card, L] = pending.shift(), cfg = levelConfig(L);
        const rows = cfg.rows.slice(LEVEL_PAD, -LEVEL_PAD).map(r => r.slice(LEVEL_PAD, -LEVEL_PAD));
        const px = 3, cv = document.createElement('canvas');
        cv.width = rows[0].length * px; cv.height = rows.length * px;
        const c = cv.getContext('2d');
        rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] !== '.') { c.fillStyle = cfg.pal[r[x]] || COLORS[r[x]]; c.fillRect(x * px, y * px, px - 0.5, px - 0.5); } });
        card.textContent = cfg.name || 'Fase ' + L;
        card.title = colLabel(L); card.dataset.n = L;
        card.prepend(cv);
      }
      if (pending.length) setTimeout(step, 16);
    };
    step();
  }
  // tocar num desenho completo abre a fase dele (o do Desafio do dia, só no mês atual)
  $('#colGrid').addEventListener('click', async e => {
    const c = e.target.closest('.col-card[data-n]'); if (!c) return; const L = +c.dataset.n; sfx('tap');
    if (L <= DAY_BASE) { if (L <= 1000) Fases.fase(L); return; }
    if (dayMonth(L) !== ckToday().mo + 1) { toast('Este desafio foi em ' + Eventos.MES[dayMonth(L) - 1].toLowerCase() + '. O desenho é seu para sempre!', 2300); return; }
    if (await ckNeedOnline()) { Eventos.show('evts'); Eventos.show('dia', (L - DAY_BASE) % 100); }
  });
  $('#colBack').addEventListener('click', () => { sfx('tap'); buildCollection(); });

  // ---- confete ----
  const conf = [];
  const CONF_COLORS = ['#e5484d', '#ffd23a', '#46a758', '#3e8ef7', '#8e4ec6', '#ff93b6', '#f7801a', '#3fd0e8'];
  function confettiBurst(n) {
    for (let i = 0; i < n; i++) conf.push({
      x: Math.random() * CW, y: -10 - Math.random() * CH * 0.5, vx: (Math.random() - 0.5) * 50, vy: 80 + Math.random() * 120,
      r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 12, w: 6 + Math.random() * 6, h: 4 + Math.random() * 4,
      col: CONF_COLORS[i % CONF_COLORS.length], ph: Math.random() * 6.28,
    });
  }
  function updateConfetti(dt) {
    for (let i = conf.length - 1; i >= 0; i--) {
      const c = conf[i];
      c.x += (c.vx + Math.sin(hub.t * 3 + c.ph) * 30) * dt; c.y += c.vy * dt; c.vy = Math.min(220, c.vy + 60 * dt); c.r += c.vr * dt;
      if (c.y > CH + 20) conf.splice(i, 1);
    }
  }
  function drawConfetti() {
    for (const c of conf) {
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r); ctx.scale(1, Math.cos(c.r * 1.3));
      ctx.fillStyle = c.col; ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
    }
  }

  // ================= CHECK-IN =================
  // Mês real (28–31 dias), vira às 00h00 de Brasília pela hora do servidor (cabeçalho Date).
  // Cada dia tem prêmio; dia perdido pode ser recuperado com 1 vídeo. Baús por total de dias pegos.
  // Pegar e recuperar exigem internet; offline a janela só mostra o calendário.
  const CK_WD = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
  const CK_MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const CK_TIER_RW = [
    { coins: 150, b: ['grab'] },
    { coins: 300, b: ['vacuum'] },
    { coins: 1000, b: ['slot', 'shuffle', 'grab', 'vacuum'] },
  ];
  const CK_MEL = [20, 30, 100];      // mel de quem não falta: 7 dias, 14/15 dias e o mês inteiro, pegos no próprio dia
  const CK_TIER_NAME = ['Baú de {n} dias', 'Baú de {n} dias', 'Baú do mês completo'];
  let ckOnline = false;
  const boosterSvg = k => { const el = document.querySelector(`#boosters [data-b="${k}"] svg`); return el ? el.outerHTML : ''; };
  async function syncTime() {
    try {
      if (navigator.onLine === false) throw 0;
      const r = await fetch('version.txt?ck=' + Date.now(), { cache: 'no-store' });
      const d = r.headers.get('Date');
      if (!r.ok || !d || isNaN(Date.parse(d))) throw 0;
      save.ckOff = Date.parse(d) - Date.now();
      ckOnline = true;
    } catch (e) { ckOnline = false; }
    ckState(); persist();
    if (!$('#ck').hidden) renderCk();
    if (!$('#ms').hidden && !msBusy) renderMs();
    return ckOnline;
  }
  window.addEventListener('online', syncTime);
  window.addEventListener('offline', () => { ckOnline = false; refreshHud(); if (!$('#ck').hidden) renderCk(); if (!$('#ms').hidden && !msBusy) renderMs(); });
  // data de hoje em Brasília (UTC−3, sem horário de verão)
  function ckToday() {
    const d = new Date(Date.now() + (save.ckOff || 0) - 3 * 3600e3);
    const y = d.getUTCFullYear(), mo = d.getUTCMonth();
    return { y, mo, day: d.getUTCDate(), days: new Date(Date.UTC(y, mo + 1, 0)).getUTCDate(),
      first: new Date(Date.UTC(y, mo, 1)).getUTCDay(), key: y + '-' + (mo + 1) };
  }
  function ckState() {
    const t = ckToday();
    if (!save.ck || save.ck.m !== t.key) save.ck = { m: t.key, got: [], tiers: [], auto: 0, late: [], mel: [] };
    return save.ck;
  }
  const ckNeeds = days => [7, days >= 30 ? 15 : 14, days];
  function ckDayReward(t, d) {
    const dow = (t.first + d - 1) % 7;
    if (d % 4 === 0) return { b: (d / 4) % 2 ? 'shuffle' : 'slot' };
    return { coins: dow === 0 || dow === 6 ? 50 : 30 };
  }
  // dias seguidos pegos no próprio dia, terminando em d (dia recuperado depois não conta)
  function ckRun(d) { const st = ckState(), l = st.late || []; let n = 0; while (d - n > 0 && st.got.includes(d - n) && !l.includes(d - n)) n++; return n; }
  const ckCanClaim = () => ckOnline && !ckState().got.includes(ckToday().day);
  const chestImg = i => `<span class="c3"><img class="fe" src="arte/bau${i}.webp" alt=""><img class="ab" src="arte/bau${i}a.webp" alt=""></span>`;
  const rwChips = rw => (rw.coins ? `<span class="rw"><i class="coin"></i>${rw.coins}</span>` : '') +
    (rw.b || []).map(k => `<span class="rw">${boosterSvg(k)}+1</span>`).join('');
  function renderCk() {
    const t = ckToday(), st = ckState(), needs = ckNeeds(t.days), n = st.got.length;
    const wk = Math.floor((t.first + t.day - 1) / 7) + 1;
    $('#ckSub').textContent = CK_MONTHS[t.mo][0].toUpperCase() + CK_MONTHS[t.mo].slice(1) + ' · semana ' + wk;
    $('#ckCnt').textContent = n + (n === 1 ? ' dia' : ' dias');
    $('#ckFill').style.width = Math.min(100, n / t.days * 100) + '%';
    const next = needs.findIndex((nd, i) => !st.tiers[i] && n < nd);
    $('#ckChests').innerHTML = needs.map((nd, i) =>
      `<button class="ck-chest${st.tiers[i] ? ' open got' : ''}${i === next ? ' next' : ''}" data-i="${i}" style="left:${nd / t.days * 100}%">${chestImg(i)}<small>${st.tiers[i] ? '✓' : nd}</small></button>`).join('');
    // mel de quem não falta nenhum dia
    const run = ckRun(st.got.includes(t.day) ? t.day : t.day - 1), left = t.days - t.day + (st.got.includes(t.day) ? 0 : 1), mi = needs.findIndex((nd, i) => !(st.mel || [])[i] && run + left >= nd);
    $('#ckSeq').innerHTML = `${Loja.img('mel')}<span>${mi < 0 ? `<b>${run} ${run === 1 ? 'dia seguido' : 'dias seguidos'}</b>` : `<b>${run} de ${needs[mi]} dias sem faltar</b><small>Prêmio: ${CK_MEL[mi]} de mel. Dia recuperado não conta.</small>`}</span>`;
    // o mês inteiro, rolando para o lado (openCheckin centraliza o dia de hoje)
    let h = '';
    for (let d = 1; d <= t.days; d++) {
      const rw = ckDayReward(t, d), dow = (t.first + d - 1) % 7;
      const ic = rw.coins ? `<i class="coin"></i><span class="v">${rw.coins}</span>` : boosterSvg(rw.b);
      const cls = st.got.includes(d) ? ' ok' : d < t.day ? ' miss' + (ckOnline ? ' can' : '') : d === t.day ? ' today' : '';
      h += `<div class="ck-day${cls}" data-d="${d}"><span class="wd">${d === t.day ? 'HOJE' : CK_WD[dow]}</span><b class="nd">${d}</b><span class="rw">${ic}</span></div>`;
    }
    const strip = $('#ckStrip'), sx = strip.scrollLeft; strip.innerHTML = h; strip.scrollLeft = sx;
    const missed = ckMissed();
    const rec = $('#ckRec');
    rec.hidden = !missed.length || !ckOnline;
    rec.textContent = `📺 Recuperar dia perdido (${missed.length})`;
    const go = $('#ckGo');
    const gotToday = st.got.includes(t.day);
    go.disabled = gotToday || !ckOnline;
    go.textContent = gotToday ? 'Prêmio de hoje já pego ✓' : ckOnline ? 'Pegar prêmio de hoje' : 'Conecte-se para pegar o prêmio de hoje';
  }
  function ckMissed() {
    const t = ckToday(), st = ckState(), out = [];
    for (let d = 1; d < t.day; d++) if (!st.got.includes(d)) out.push(d);
    return out;
  }
  let ckBusy = false;
  function openCheckin(auto) {
    ckState();
    if (auto) { save.ck.auto = ckToday().day; persist(); }
    $('#ckTip').hidden = true;
    renderCk();
    $('#ck').hidden = false; ckGoTo(ckToday().day);
    if (!auto) syncTime();
  }
  // rola os dias até deixar o dia d no meio
  function ckGoTo(d) {
    const s = $('#ckStrip'), el = s.querySelector(`[data-d="${d}"]`);
    if (el) s.scrollLeft = el.offsetLeft - (s.clientWidth - el.offsetWidth) / 2;
  }
  function closeCheckin() { if (ckBusy) return; $('#ck').hidden = true; $('#ckTip').hidden = true; }
  // abre sozinho na 1ª visita ao lobby do dia (online, prêmio ainda não pego)
  function maybeAutoCheckin() {
    if (screen !== 'hub' || irPremios || !ckCanClaim() || !save.tutorialDone) return;
    if (save.ck.auto === ckToday().day || !$('#modal').hidden || recoverPending || Avisos.isOpen() || !$('#ck').hidden || !$('#ms').hidden || !$('#col').hidden || !$('#chal').hidden || !$('#shr').hidden || !$('#prof').hidden || Loja.isOpen() || X1.isOpen() || Eventos.isOpen() || Hoje.isOpen() || Conta.isOpen() || !$('#hmenu').hidden || Social.isOpen() || Equipe.isOpen() || Central.isOpen() || Chat.isOpen() || Fases.isOpen() || document.querySelector('.ad-mock')) return;
    openCheckin(true);
  }
  $('#btnCheckin').addEventListener('click', () => openCheckin(false));
  $('#ckClose').addEventListener('click', closeCheckin);
  $('#ck').addEventListener('click', e => {
    if (e.target.id === 'ck') { closeCheckin(); return; }
    if (!e.target.closest('.ck-chest')) $('#ckTip').hidden = true;
  });
  // balão com as recompensas do baú
  function showChestTip(i, title) {
    const t = ckToday(), st = ckState(), nd = ckNeeds(t.days)[i], n = st.got.length;
    const tip = $('#ckTip'), b = document.querySelector(`.ck-chest[data-i="${i}"]`);
    if (!title && !tip.hidden && tip.dataset.i === String(i)) { tip.hidden = true; return; }
    const status = title ? 'Recompensas recebidas' : st.tiers[i] ? 'Já pego ✓' : `Faltam ${nd - n} ${nd - n === 1 ? 'dia' : 'dias'}`;
    tip.innerHTML = `<h4>${title || CK_TIER_NAME[i].replace('{n}', nd)}</h4><div class="st">${status}</div><div class="rws">${rwChips(CK_TIER_RW[i])}</div>`;
    const ck = $('.ck-card').getBoundingClientRect(), r = b.getBoundingClientRect();
    tip.style.top = (r.bottom - ck.top + 4) + 'px';
    tip.style.setProperty('--ax', (r.left + r.width / 2 - ck.left - 12) + 'px');
    tip.dataset.i = i; tip.hidden = false;
  }
  $('#ckChests').addEventListener('click', e => { const b = e.target.closest('.ck-chest'); if (b) { e.stopPropagation(); showChestTip(+b.dataset.i); } });
  // "+1 Embaralhar" subindo de um ponto da tela
  function floatPlus(fromEl, html, delay = 0) {
    const a = fromEl.getBoundingClientRect(), el = document.createElement('div');
    el.className = 'ck-plus'; el.innerHTML = html;
    el.style.left = (a.left + a.width / 2) + 'px'; el.style.top = (a.top + 8) + 'px';
    setTimeout(() => {
      document.body.appendChild(el);
      requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transform = 'translate(-50%, -70px)'; el.style.opacity = '0'; }));
      setTimeout(() => el.remove(), 1300);
    }, delay);
  }
  function sparks(fromEl) {
    const a = fromEl.getBoundingClientRect(), cx = a.left + a.width / 2, cy = a.top + a.height / 2;
    const cols = ['#ffd23a', '#e5484d', '#46a758', '#3e8ef7', '#8e4ec6', '#fff'];
    for (let i = 0; i < 26; i++) {
      const s = document.createElement('div'), ang = Math.random() * Math.PI * 2, dist = 50 + Math.random() * 70;
      s.className = 'ck-spark'; s.style.background = cols[i % cols.length];
      s.style.left = cx + 'px'; s.style.top = cy + 'px';
      document.body.appendChild(s);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        s.style.transform = `translate(${Math.cos(ang) * dist}px, ${Math.sin(ang) * dist - 30}px) rotate(${Math.random() * 360}deg)`; s.style.opacity = '0';
      }));
      setTimeout(() => s.remove(), 900);
    }
  }
  function giveReward(rw, fromEl, done) {
    if (rw.coins) save.coins += rw.coins;
    if (rw.mel) save.mel = (save.mel || 0) + rw.mel;
    const bs = rw.b ? [].concat(rw.b) : [];
    bs.forEach(k => save.boosters[k]++);
    persist(); Avisos.premio({ coins: rw.coins, mel: rw.mel, b: bs }, fromEl, done);
  }
  // registra o dia como pego, paga o prêmio e depois abre os baús alcançados
  function grantDay(d) {
    const t = ckToday(), st = ckState();
    if (st.got.includes(d)) return;
    const hoje = d === t.day; if (!hoje) (st.late = st.late || []).push(d);
    Social.add('ck'); st.got.push(d); st.got.sort((a, b) => a - b); Loja.leaves(LOJA.folhas.checkin);
    let mel = 0;
    if (hoje) { Hoje.add('ck'); const run = ckRun(d); st.mel = st.mel || []; ckNeeds(t.days).forEach((nd, i) => { if (run >= nd && !st.mel[i]) { st.mel[i] = true; mel += CK_MEL[i]; } }); if (mel) toast(run + ' dias sem faltar: +' + mel + ' de mel!', 2600); }
    ckBusy = true; ckGoTo(d);
    const tile = document.querySelector(`.ck-day[data-d="${d}"]`);
    renderCk();
    const tile2 = document.querySelector(`.ck-day[data-d="${d}"]`);
    if (tile2) { tile2.classList.add('pop'); }
    const from = tile2 || tile || $('#ckGo');
    if (!tile2) toast('Dia ' + d + ' recuperado!', 1400);
    sfx('star');
    giveReward({ ...ckDayReward(t, d), mel }, from, () => openTiers());
  }
  function openTiers() {
    const t = ckToday(), st = ckState(), needs = ckNeeds(t.days);
    const i = needs.findIndex((nd, k) => !st.tiers[k] && st.got.length >= nd);
    if (i < 0) { ckBusy = false; renderCk(); return; }
    st.tiers[i] = true; Social.add('bx'); persist();
    const b = document.querySelector(`.ck-chest[data-i="${i}"]`);
    b.classList.remove('next'); b.classList.add('shake');
    setTimeout(() => {
      b.classList.add('open', 'got'); b.querySelector('small').textContent = '✓';
      sparks(b); sfx('win');
      showChestTip(i, 'Baú aberto!');
      giveReward(CK_TIER_RW[i], b, () => setTimeout(openTiers, 400));
    }, 700);
  }
  async function ckNeedOnline() {
    if (await syncTime()) return true;
    toast('Conecte-se à internet para isso', 1600); return false;
  }
  $('#ckGo').addEventListener('click', async () => {
    if (ckBusy) return;
    $('#ckGo').disabled = true;
    if (!(await ckNeedOnline())) return;
    if (!ckCanClaim()) { renderCk(); return; }
    grantDay(ckToday().day);
  });
  async function recoverDay(d) {
    if (ckBusy || !(await ckNeedOnline())) return;
    if (!ckMissed().includes(d)) return;
    if (await ad('recuperar_dia')) grantDay(d);
  }
  $('#ckStrip').addEventListener('click', e => {
    const el = e.target.closest('.ck-day.miss'); if (el) recoverDay(+el.dataset.d);
  });
  $('#ckRec').addEventListener('click', () => { const m = ckMissed(); if (m.length) recoverDay(m[m.length - 1]); });

  // ================= TEMPO, RECORDE E DESAFIO =================
  // Recorde da fase = menor tempo sem ajuda conhecido neste aparelho: o da pessoa ou o de um amigo
  // que mandou desafio. (Com as contas, na etapa 6, passa a valer para todo mundo.)
  // Desafio: link com fase, tempo, nome e um código do aparelho. Mesma fase e mesma fila para os dois,
  // sem poderes, sem vídeo de velocidade, não gasta vida nem muda a fase.
  const CH_COINS = 30, CH_DAY = 3;
  let curCh = null, curDay = null, curX1 = null, chPending = null, chImg = null;
  const fmtClock = ms => { const s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const cleanName = s => String(s || '').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
  const myName = () => save.name || 'Você';
  const myPid = () => { if (!save.pid) { save.pid = Math.random().toString(36).slice(2, 8); persist(); } return save.pid; };
  function setRecord(n, t, me, name) {
    const r = (save.rec = save.rec || {})[n];
    if (me) { const b = (save.best = save.best || {}); if (!b[n] || t < b[n]) b[n] = t; }
    if (r && r.t <= t) return false;
    save.rec[n] = me ? { t, me: 1 } : { t, name };
    persist();
    return true;
  }
  const recName = r => r.me ? myName() : r.name;
  function paintTimes(el, st) {
    const r = (save.rec || {})[st.n];
    el.innerHTML = '';
    const a = document.createElement('span'), b = document.createElement('span');
    a.innerHTML = Loja.img('relogio'); b.innerHTML = Loja.img('trofeu');
    a.append(fmtClock(st.time) + (st.helped ? ' com ajuda' : ''));
    if (r) { b.append(st.newRec ? (Online.on ? 'Seu melhor tempo!' : 'Novo recorde! ' + recName(r)) : 'Recorde ' + fmtClock(r.t) + ' · ' + recName(r)); b.className = st.newRec ? 'new' : ''; }
    else b.append('Sem recorde ainda');
    el.append(a, b);
  }
  // desenha a figura num canvas; hidden = só a silhueta com um "?"
  function paintArt(cv, cfg, maxW, maxH, hidden, scale) {
    const rows = cfg.rows.slice(LEVEL_PAD, -LEVEL_PAD).map(r => r.slice(LEVEL_PAD, -LEVEL_PAD));
    const w = rows[0].length, h = rows.length, cell = Math.min(maxW / w, maxH / h), px = cell * scale;
    cv.width = Math.round(w * px); cv.height = Math.round(h * px);
    cv.style.width = w * cell + 'px'; cv.style.height = h * cell + 'px';
    const c = cv.getContext('2d');
    rows.forEach((r, y) => { for (let x = 0; x < w; x++) if (r[x] !== '.') { c.fillStyle = hidden ? ((x + y) % 2 ? '#c9b48a' : '#c2ab7e') : cfg.pal[r[x]] || COLORS[r[x]]; c.fillRect(x * px, y * px, px * 0.9, px * 0.9); } });
    if (hidden) {
      const s = Math.min(cv.width, cv.height) * 0.55;
      c.font = `900 ${s}px Nunito, "Segoe UI", system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineJoin = 'round'; c.lineWidth = s * 0.13; c.strokeStyle = '#5e3a1f'; c.fillStyle = '#fff8e6';
      c.strokeText('?', cv.width / 2, cv.height / 2); c.fillText('?', cv.width / 2, cv.height / 2);
    }
  }
  function startChallenge(ch) {
    hideModal(); sfx('whoosh');
    fade(() => { $('#chal').hidden = true; $('#winCard').hidden = true; coinHold = 0; screen = 'game'; setGameUi(true); curCh = ch; startLevel(ch.n); });
  }
  function loseChallenge() {
    S.state = 'lost'; sfx('lose'); Sound.duck(2.5); S.shake = 0.5;
    const ch = S.ch;
    showModal({ title: 'Travou!', text: ch.solo ? 'Jogar de novo não gasta vida. Tente outra vez!' : 'No desafio você não perde vida. Tente de novo!', buttons: [
      { label: 'Tentar de novo', onClick: () => startChallenge(ch) },
      { label: ch.solo ? 'Sair da fase' : 'Sair do desafio', cls: 'ghost', onClick: () => { hideModal(); leaveChal(); } } ] });
  }
  // relógio na tela durante o desafio
  setInterval(() => {
    const on = !!(S && S.ch && screen === 'game' && S.state === 'play');
    $('#chClock').hidden = !on;
    if (!on) return;
    const t = (S.clk || 0) * 1000, lim = S.ch.t;
    $('#chClock').textContent = '⏱ ' + fmtClock(t) + (lim ? ' / ' + fmtClock(lim) : '');
    $('#chClock').classList.toggle('late', !!lim && t >= lim);
  }, 200);
  // janela cheia usada no convite e no resultado
  function showChal({ title, n, hidden, html, buttons }) {
    const el = $('#chal'); el.hidden = false;
    $('#chalTitle').textContent = title;
    $('#chalBody').innerHTML = html;
    const box = $('#chalBtns'); box.innerHTML = '';
    for (const [label, cls, fn] of buttons) { const b = document.createElement('button'); b.textContent = label; b.className = cls; b.onclick = () => { sfx('tap'); fn(); }; box.appendChild(b); }
    const st = $('#chalStage').getBoundingClientRect();
    paintArt($('#chalArt'), levelConfig(n), Math.min(280, st.width - 70), Math.max(90, st.height - 60), hidden, Math.min(3, window.devicePixelRatio || 1));
  }
  const esc = s => { const d = document.createElement('i'); d.textContent = s; return d.innerHTML; };
  function showInvite(ch) {
    const done = () => sessionStorage.removeItem('fmg_ch');
    setRecord(ch.n, ch.t, false, ch.name);
    showChal({ title: ch.name + ' desafiou você!', n: ch.n, hidden: true,
      html: `Vença a fase ${ch.n} em menos de<div class="chal-t">${fmtClock(ch.t)}</div><small>Não gasta vida e não muda sua fase</small>`,
      buttons: [['Aceitar desafio', 'go', () => { done(); startChallenge(ch); }], ['Agora não', 'ghost', () => { done(); $('#chal').hidden = true; setTimeout(maybeAutoCheckin, 500); }]] });
  }
  function showChResult() {
    if (!S || !S.ch || screen !== 'game') return;
    const { ch, n, time } = S, share = () => openShare(n, time);
    if (ch.solo) {
      showChal({ title: 'Fase concluída!', n, html: `Seu tempo sem ajuda<div class="chal-t">${fmtClock(time)}</div><div class="win-time" id="chalRec"></div>`,
        buttons: [['Desafiar um amigo', 'or', share], ['Continuar', '', () => leaveChal()]] });
      paintTimes($('#chalRec'), S); return;
    }
    const won = time < ch.t, day = ckToday(), k = day.key + '-' + day.day;
    let prize = 0;
    if (won && !ch.paid) {
      if (!save.chDay || save.chDay.k !== k) save.chDay = { k, c: 0 };
      if (save.chDay.c < CH_DAY) { prize = CH_COINS; save.chDay.c++; save.coins += prize; }
      ch.paid = true; Social.add('ch'); persist();
    }
    showChal({ title: won ? 'Você ganhou!' : 'Quase!', n,
      html: `<div class="chal-vs"><div class="${won ? 'w' : ''}">${esc(myName())}<b>${fmtClock(time)}</b></div><div class="${won ? '' : 'w'}">${esc(ch.name)}<b>${fmtClock(ch.t)}</b></div></div>` +
        (prize ? `<div class="chal-c"><i class="coin"></i>+${prize}</div>` : won ? '' : '<small>Você passou a fase, mas o tempo ainda não bateu.</small>'),
      buttons: won ? [['Devolver o desafio', 'or', share], ['Continuar jogando', '', () => leaveChal()]]
        : [['Tentar de novo', 'go', () => startChallenge(ch)], ['Continuar jogando', '', () => leaveChal()]] });
    if (won) sfx('star');
  }
  function leaveChal() { const v = curCh && curCh.volta, n = v && curCh.n, novo = !!(S && S.newRec); sfx('whoosh'); fade(() => { $('#chal').hidden = true; showHubNow(); if (v) Fases.voltou(n, v, novo); }); }

  // ---- compartilhar ----
  const chLink = (n, t) => location.origin + location.pathname + '#d=' + [n, t, myPid(), encodeURIComponent(save.name || 'Amigo')].join('.');
  function askName(done) {
    const inp = document.createElement('input');
    inp.className = 'nm-in'; inp.maxLength = 14; inp.placeholder = 'Seu nome ou apelido'; inp.value = save.name || ''; inp.setAttribute('aria-label', 'Seu nome ou apelido');
    showModal({ title: 'Como quer aparecer?', extra: inp, cls: 'top', text: 'Seu amigo vai ver esse nome no desafio e no recorde.', buttons: [
      { label: 'Pronto', onClick: () => { const v = cleanName(inp.value); if (!v) { sfx('err'); inp.focus(); return; } if (!nomeOk(inp.value)) { sfx('err'); toast('Esse nome não pode. Escolha outro.', 1800); inp.focus(); return; } save.name = v; persist(); hideModal(); if (S && !$('#winCard').hidden) paintTimes($('#winTime'), S); done(); } },
      { label: 'Voltar', cls: 'ghost', onClick: hideModal } ] });
    setTimeout(() => inp.focus(), 150);
  }
  function openShare(n, t) {
    if (!save.name) { askName(() => openShare(n, t)); return; }
    const cv = $('#shrImg'); shareCard(cv, n, t);
    chImg = null; cv.toBlob(b => { if (b) chImg = new File([b], 'formigame-fase-' + n + '.png', { type: 'image/png' }); }, 'image/png');
    $('#shr').hidden = false;
    $('#shrWho').textContent = 'Você aparece como ' + save.name;
    $('#shrGo').onclick = async () => {
      sfx('tap');
      const link = chLink(n, t), text = `Venci a fase ${n} do Formigame em ${fmtClock(t)}. Duvido você fazer mais rápido! 🐜`;
      if (navigator.share) {
        const d = { text: text + '\n' + link };
        if (chImg && navigator.canShare && navigator.canShare({ files: [chImg] })) d.files = [chImg];
        try { await navigator.share(d); $('#shr').hidden = true; return; } catch (e) { if (e && e.name === 'AbortError') return; }
      }
      copyText(text + '\n' + link);
    };
    $('#shrCopy').onclick = () => { sfx('tap'); copyText(chLink(n, t)); };
    $('#shrName').onclick = () => { sfx('tap'); $('#shr').hidden = true; askName(() => openShare(n, t)); };
    $('#shrClose').onclick = () => { sfx('tap'); $('#shr').hidden = true; };
  }
  async function copyText(t) {
    try { await navigator.clipboard.writeText(t); toast('Desafio copiado! Cole na conversa com seu amigo', 2200); }
    catch (e) { showModal({ title: 'Copie o desafio', text: t, cls: 'top', buttons: [{ label: 'Fechar', onClick: hideModal }] }); }
  }
  function shareCard(cv, n, t) {
    const W = cv.width = 1080, H = cv.height = 1080, c = cv.getContext('2d'), F = 'Nunito, "Segoe UI", system-ui, sans-serif';
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#d9a063'); g.addColorStop(1, '#a9683a'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(110,64,34,.18)'; c.lineWidth = 5; for (let y = 90; y < H; y += 130) { c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(W * .3, y - 16, W * .6, y + 18, W, y); c.stroke(); }
    c.textBaseline = 'middle'; c.lineJoin = 'round';
    const tx = (s, x, y, size, fill, line, al = 'center') => { c.font = `900 ${size}px ${F}`; c.textAlign = al; if (line) { c.strokeStyle = line; c.lineWidth = size * .2; c.strokeText(s, x, y); } c.fillStyle = fill; c.fillText(s, x, y); };
    c.font = `900 96px ${F}`; const a = c.measureText('Formi').width, b = c.measureText('game').width, x0 = (W - a - b) / 2;
    c.textAlign = 'left'; c.strokeStyle = '#5e3a1f'; c.lineWidth = 20; c.strokeText('Formigame', x0, 92);
    tx('Formi', x0, 92, 96, '#ffd23a', null, 'left'); tx('game', x0 + a, 92, 96, '#8fe36a', null, 'left');
    const art = document.createElement('canvas'); paintArt(art, levelConfig(n), 760, 600, false, 1.0);
    const w = art.width, h = art.height, x = (W - w) / 2, y = 180 + (640 - h) / 2;
    c.save(); c.translate(W / 2, y + h / 2); c.rotate(-0.03); c.translate(-W / 2, -(y + h / 2));
    c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 40; c.shadowOffsetY = 18; c.fillStyle = '#8a5530'; c.beginPath(); c.roundRect(x - 48, y - 48, w + 96, h + 96, 18); c.fill(); c.shadowColor = 'transparent';
    c.fillStyle = '#fbf3e2'; c.beginPath(); c.roundRect(x - 22, y - 22, w + 44, h + 44, 8); c.fill(); c.drawImage(art, x, y); c.restore();
    c.fillStyle = '#fff8e6'; c.beginPath(); c.roundRect(170, 905, W - 340, 128, 64); c.fill();
    const line = `${save.name}: fase ${n} em ${fmtClock(t)}`; c.font = `900 52px ${F}`;
    tx(line, W / 2, 971, Math.min(52, 52 * (W - 420) / c.measureText(line).width), '#5e3a1f');
  }
  $('#winChal').addEventListener('click', () => {
    sfx('tap');
    if (!S.helped) { openShare(S.n, S.time); return; }
    const n = S.n;
    showModal({ title: 'Desafio é sem ajuda', cls: 'top', text: 'Você usou ajuda nesta fase. Jogue de novo sem poderes para marcar seu tempo. Não gasta vida.', buttons: [
      { label: 'Jogar sem ajuda', onClick: () => startChallenge({ n, solo: true }) },
      { label: 'Agora não', cls: 'ghost', onClick: hideModal } ] });
  });

  // ---- link recebido ----
  function readChallengeLink() {
    // guardado na aba até a pessoa responder: uma atualização do jogo não perde o convite
    const raw = /^#d=/.test(location.hash) ? location.hash : sessionStorage.getItem('fmg_ch') || '';
    const m = /^#d=(\d{1,4})\.(\d{4,7})\.([a-z0-9]{1,8})\.(.+)$/.exec(raw);
    if (/^#d=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
    sessionStorage.removeItem('fmg_ch');
    if (!m) return;
    let name = ''; try { name = cleanName(decodeURIComponent(m[4])); } catch (e) {}
    const n = +m[1], t = +m[2];
    if (n < 1 || n > 1000 || t < 5000 || t > 3600000) return;
    if (m[3] === save.pid) { toast('Esse desafio é seu! Mande o link para um amigo 🐜', 2600); return; }
    chPending = { n, t, name: name || 'Um amigo' }; sessionStorage.setItem('fmg_ch', raw);
    tryInvite();
  }
  // no meio de uma fase, o convite espera a pessoa voltar ao início
  function tryInvite() {
    if (!chPending) return;
    if (screen !== 'hub' || !$('#modal').hidden || !$('#ck').hidden) { setTimeout(tryInvite, 700); return; }
    const c = chPending; chPending = null; showInvite(c);
  }
  window.addEventListener('hashchange', readChallengeLink);

  // ================= CONTA, PERFIL E MELHORES TEMPOS =================
  // Joga sem conta (visitante). O progresso sobe sozinho quando há internet; com o Google ele volta
  // em outro celular. Se o servidor não estiver configurado (online.js), nada disso aparece.
  let playSec = 0, syncTimer = 0, syncing = false, askedConflict = false;
  function statAdd(k, n = 1) { const d = (save.dt = save.dt || {}); d[k] = (d[k] || 0) + n; }
  const syncSoon = (ms = 2500) => { if (!Online.on) return; clearTimeout(syncTimer); syncTimer = setTimeout(syncNow, ms); };
  async function syncNow(force) {
    if (!Online.on || syncing || frozen || (save.noSync && !Online.logged) || navigator.onLine === false || (save.level < 2 && !Online.has && playSec < 15)) return false;
    syncing = true;
    try {
      const sec = Math.floor(playSec); playSec -= sec; if (sec) statAdd('s', sec);
      const day = { ...(save.dt || {}) }, copy = { ...save }; delete copy.dt; delete copy.rev; delete copy.recSent;
      const r = await Online.call('sync', { p: { save: copy, level: save.level, name: save.name || '', color: save.color || 0, dev: myPid(), rev: save.rev || 0, force: force === true, day } });
      if (r.conflict) { syncing = false; if (!askedConflict) { askedConflict = true; chooseSave(r); } return false; }
      save.rev = r.rev;
      for (const k in day) save.dt[k] = Math.max(0, (save.dt[k] || 0) - day[k]);
      persist(); await sendRecords();
      try { await Eventos.after(await Social.flush()); if (!Equipe.isOpen()) Equipe.tick(); Central.tick(); } catch (e) { /* os pontos ficam na fila para a próxima vez */ }
      syncing = false; return true;
    } catch (e) {
      syncing = false;
      if (e.expired) { save.rev = 0; persist(); toast('Entre de novo na sua conta para guardar o progresso', 2600); }
      return false;
    }
  }
  async function sendRecords() {
    const best = save.best || {}, sent = (save.recSent = save.recSent || {}), out = {};
    for (const n of Object.keys(best)) { if (+n <= 1000 && best[n] !== sent[n]) out[n] = best[n]; if (Object.keys(out).length >= 100) break; }
    if (!Object.keys(out).length) return;
    await Online.call('submit_records', { p: out });
    Object.assign(sent, out); persist();
  }
  // dois progressos diferentes: a pessoa escolhe
  function chooseSave(r) {
    if (screen !== 'hub' || !$('#modal').hidden || document.querySelector('.ad-mock')) { setTimeout(() => chooseSave(r), 800); return; }
    showModal({ title: 'Qual progresso continuar?', text: 'Sua conta tem um progresso diferente do que está neste celular. O outro será substituído.', buttons: [
      { label: 'O da conta: fase ' + r.level, onClick: () => useRemote(r) },
      { label: 'O deste celular: fase ' + save.level, cls: 'ghost', onClick: async () => { hideModal(); toast(await syncNow(true) ? 'Progresso guardado ✓' : 'Sem internet: tente de novo depois', 1800); askedConflict = false; } } ] });
  }
  function useRemote(r) {
    const s = { ...r.save, rev: r.rev, midLevel: false, dt: {}, recSent: {} };
    for (const k of ['pid', 'ckOff', 'sfxVol', 'musicVol', 'sound', 'music', 'sfxVolLast', 'musicVolLast', 'noGoogle']) if (save[k] !== undefined) s[k] = save[k]; else delete s[k];
    if (save.noAds) s.noAds = true;      // compra feita neste aparelho não se perde na troca
    frozen = true; largaMeio(); localStorage.setItem(SAVE_KEY, JSON.stringify(s)); location.reload();
  }
  async function googleIn() {
    if (navigator.onLine === false) { toast('Conecte-se à internet para isso', 1600); return; }
    toast('Abrindo o Google…', 2500);
    const c = await claimCode(); if (c) sessionStorage.setItem('fmg_claim', c);
    persist(); Online.signIn();
  }
  // código que leva os recordes deste visitante para a conta em que a pessoa vai entrar
  async function claimCode() { try { if (Online.has && !Online.logged) { await syncNow(); return await Online.call('make_claim', {}); } } catch (e) {} return null; }
  async function bootOnline() {
    $('#btnPerfil').hidden = $('[data-tab="rank"]').hidden = !Online.on;
    if (!Online.on) return;
    const first = setInterval(() => { if (Online.has) clearInterval(first); else syncNow(); }, 8000);   // conta também quem para já na fase 1
    const back = Online.takeReturn();
    if (back === 'erro') toast('Não deu para entrar com o Google. Tente de novo.', 2600);
    if (back !== 'ok') { syncSoon(3500); setTimeout(maybeAskGoogle, 1600); return; }
    const c = sessionStorage.getItem('fmg_claim'); sessionStorage.removeItem('fmg_claim');
    afterLogin(c);
  }
  async function afterLogin(c) {
    toast('Entrando…', 2500);
    try {
      if (c) await Online.call('claim_guest', { p_code: c });
      const r = await Online.call('my_save', {});
      save.rev = 0; save.recSent = {}; persist();
      if (r && r.save && r.level > 1 && save.level <= 1) { useRemote(r); return; }
      if (r && r.save && r.save.pid !== save.pid) { askedConflict = true; chooseSave(r); return; }
      toast(await syncNow(true) ? 'Pronto! Seu progresso está guardado ✓' : 'Você entrou. O progresso será guardado quando houver internet.', 2600);
    } catch (e) { toast('Sem conexão. O progresso será guardado depois.', 2400); syncSoon(8000); }
  }
  // convite: na fase 11 e depois a cada 15 fases; nunca por cima de outra janela
  function maybeAskGoogle() {
    if (!Online.on || Online.logged || save.level < 11 || save.level < (save.noGoogle || 0)) return;
    if (screen !== 'hub' || !$('#modal').hidden || recoverPending || chPending || Avisos.isOpen() || ['#ck', '#ms', '#col', '#chal', '#shr', '#prof'].some(q => !$(q).hidden) || Loja.isOpen() || X1.isOpen() || Eventos.isOpen() || Hoje.isOpen() || Conta.isOpen() || !$('#hmenu').hidden || Social.isOpen() || Equipe.isOpen() || Central.isOpen() || Chat.isOpen() || Fases.isOpen() || document.querySelector('.ad-mock')) { setTimeout(maybeAskGoogle, 1500); return; }
    save.noGoogle = save.level + 15; persist(); Conta.open();
  }
  // ---- perfil ----
  function renderProf() {
    const c = save.color || 0;
    $('#pfAv').innerHTML = Visual.peca(Visual.meu());
    $('#pfName').textContent = save.name || 'Escolha seu nome';
    $('#pfCols').innerHTML = Colony.colors.map((x, i) => `<button class="${i === c && Visual.meu().a === 'classica' ? 'on' : ''}" data-c="${i}" aria-label="Cor ${i + 1}">${Visual.classica(i)}</button>`).join('');
    const on = Online.logged;
    $('#pfSt').textContent = on ? '✓ Progresso guardado' + (Online.who.google ? ' na sua conta Google' : ' em ' + Online.who.email) : 'Progresso só neste celular'; $('#pfSt').className = on ? 'ok' : '';
    $('#pfIn').hidden = on; $('#pfOut').hidden = !on; $('#pfDel').hidden = !Online.has;
  }
  $('#btnPerfil').addEventListener('click', () => { sfx('tap'); Social.mine(); });
  $('#pfClose').addEventListener('click', () => { sfx('tap'); $('#prof').hidden = true; Social.edited(); });
  $('#pfCols').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; sfx('tap'); save.color = +b.dataset.c; save.vis.a = 'classica'; Visual.muda(); renderProf(); });
  $('#pfEdit').addEventListener('click', () => { sfx('tap'); askName(() => { renderProf(); syncSoon(); }); });
  $('#pfIn').addEventListener('click', () => { sfx('tap'); Conta.open(); });
  $('#pfOut').addEventListener('click', () => { sfx('tap'); showModal({ title: 'Sair da conta?', text: 'O progresso continua neste celular e guardado na conta.', buttons: [
    { label: 'Sair', onClick: async () => { hideModal(); if (!(await syncNow())) { toast('Precisa de internet para guardar antes de sair', 2200); return; } Online.signOut(); Social.reset(); Equipe.reset(); Central.reset(); Chat.reset(); Fases.reset(); Eventos.reset(); X1.reset(); save.rev = 0; save.recSent = {}; persist(); renderProf(); toast('Você saiu da conta', 1500); } },
    { label: 'Voltar', cls: 'ghost', onClick: hideModal } ] }); });
  // apagar conta: 3 verificações (botão do perfil, confirmação e digitar a palavra)
  async function apagaConta() { hideModal(); try { await Online.call('delete_me', {}); Online.signOut(); save.rev = 0; save.recSent = {}; save.noSync = true; Social.reset(); Equipe.reset(); Central.reset(); Chat.reset(); Fases.reset(); Eventos.reset(); persist(); renderProf(); toast('Seus dados foram apagados', 1800); } catch (e) { toast('Não deu certo. Confira a internet e tente de novo.', 2200); } }
  function digitaApagar() {
    const i = document.createElement('input'); i.className = 'nm-in'; i.maxLength = 10; i.autocomplete = 'off'; i.spellcheck = false; i.setAttribute('autocapitalize', 'characters'); i.setAttribute('aria-label', 'Digite APAGAR'); i.placeholder = 'Digite aqui';
    const certo = () => i.value.trim().toUpperCase() === 'APAGAR';
    showModal({ title: 'Última confirmação', text: 'Para apagar tudo, digite a palavra APAGAR.', extra: i, buttons: [
      { label: 'Apagar para sempre', cls: 'danger', disabled: true, onClick: () => { if (certo()) apagaConta(); } }, { label: 'Voltar', cls: 'ghost', onClick: hideModal } ] });
    const b = $('#modal .btns .danger'); i.addEventListener('input', () => { b.disabled = !certo(); });
  }
  $('#pfDel').addEventListener('click', () => { sfx('tap'); showModal({ title: 'Apagar meus dados?', text: 'Apaga do servidor sua conta, seu progresso guardado e seus recordes. Não dá para desfazer. O jogo neste celular continua.', buttons: [
    { label: 'Quero apagar', cls: 'danger', onClick: digitaApagar },
    { label: 'Voltar', cls: 'ghost', onClick: hideModal } ] }); });
  // ---- melhores tempos da fase (na vitória) ----
  let topId = 0;
  async function showTop(n, mine) {
    const el = $('#winTop'), id = ++topId;
    el.hidden = !Online.on || (save.noSync && !Online.logged) || n > 1000 || navigator.onLine === false;
    if (el.hidden) return;
    const line = (pos, name, ms, me) => { const r = document.createElement('div'); if (me) r.className = 'me'; for (const [t, x] of [['b', pos], ['span', name], ['i', ms]]) { const k = document.createElement(t); k.textContent = x; r.appendChild(k); } return r; };
    const vaga = (l, t) => { while (l.length < 3) { const r = line(l.length + 1, l.length ? '' : t, ''); r.className = 'vz'; l.push(r); } return l; };      // sempre 3 linhas: a janela não pula quando os nomes chegam
    el.replaceChildren(...vaga([], 'Buscando os melhores…'));
    try {
      if (mine) await sendRecords();
      const r = await Online.call('top_records', { p_level: n });
      if (id !== topId) return;
      const rows = r.top.map((t, i) => line(i + 1, t.me ? myName() : t.n, fmtClock(t.ms), t.me));
      if (r.me && r.me.pos > 3) rows.splice(2, 1, line(r.me.pos, myName(), fmtClock(r.me.ms), true));
      el.replaceChildren(...vaga(rows, 'Ninguém marcou tempo ainda'));
    } catch (e) { if (id === topId) el.replaceChildren(...vaga([], 'Sem conexão para ver os melhores')); }
  }
  window.addEventListener('online', () => syncSoon(2000));
  document.addEventListener('visibilitychange', () => { if (document.hidden) { guardaMeio(); syncNow(); } });
  window.addEventListener('pagehide', guardaMeio);

  // ================= SEU FORMIGUEIRO =================
  // regras e telas em salas.js
  const colNow = () => Date.now() + (save.ckOff || 0);

  // ================= PRESENTE DAS FORMIGAS =================
  // 3 derrotas seguidas na mesma fase: 1 poder de graça, uma vez por fase. O poder depende só
  // do número da fase (igual para todo mundo).
  const GIFT_AFTER = 3;
  function countFail(n) {
    if (!save.fails || save.fails.n !== n) save.fails = { n, c: 0 };
    save.fails.c++;
    const ks = Object.keys(POWER_AT).filter(k => n >= POWER_AT[k]);
    if (save.fails.c >= GIFT_AFTER && ks.length && !save.fails.got) save.fails.gift = ks[Math.floor(mulberry32(n * 7001 + 3)() * ks.length)];
    persist();
  }
  // aparece quando a fase recomeça, depois de qualquer outro aviso
  function offerGift() {
    const st = S, f = save.fails;
    if (!f || !f.gift || f.got || f.n !== st.n) return;
    const wait = () => {
      if (S !== st || screen !== 'game' || st.state !== 'play') return;
      if (st.intro < 1 || recoverPending || !$('#modal').hidden || document.querySelector('.ad-mock')) { setTimeout(wait, 300); return; }
      const k = f.gift, ex = document.createElement('div');
      ex.className = 'gift-pw'; ex.innerHTML = boosterSvg(k) + '<b>+1</b>';
      sfx('star');
      showModal({
        title: 'As formigas trouxeram um presente 🎁', extra: ex, cls: 'gift',
        text: BOOSTER_NAMES[k] + ' de graça para ajudar nesta fase!',
        buttons: [{ label: 'Pegar', onClick: () => {
          if (f.got) return;
          f.got = true; hideModal(); ganhaPoder(k);
          sfx('win');
        } }],
      });
    };
    setTimeout(wait, 1100);
  }

  // ================= PRIMEIRAS FASES =================
  // cada poder fica com cadeado até a sua fase; lá chega 1 grátis, com uma mão mostrando onde tocar
  const POWER_AT = { slot: 3, shuffle: 5, grab: 7, vacuum: 8 };
  const powerLocked = k => (S ? S.n : save.level) < POWER_AT[k] && save.level < POWER_AT[k];
  const TUT = {
    1: { box: b => true, h: 'Toque numa caixa', t: 'As formigas buscam os blocos dessa cor.' },
    2: { slots: true, h: 'Cuidado com as vagas', t: 'Se todas encherem de caixas paradas, você perde.' },
    3: { power: 'slot', h: 'Vaga extra', t: 'Abre mais um lugar para caixas. Esta é grátis!' },
    4: { box: b => b.hidden, h: 'Caixa escondida', t: 'A cor só aparece quando ela chega na frente.' },
    5: { power: 'shuffle', h: 'Embaralhar', t: 'Mistura toda a fila. Este é grátis!' },
    6: { box: b => b.group != null, h: 'Caixas ligadas', t: 'Só saem juntas, quando todas estão na frente.' },
    7: { power: 'grab', h: 'Gancho', t: 'Puxa uma caixa do fundo da fila. Este é grátis!' },
    8: { power: 'vacuum', h: 'Ímã', t: 'Some com todos os blocos de uma cor. Este é grátis!' },
  };
  const HAND = '<svg viewBox="0 0 48 56"><path d="M18 30 V8 a4.5 4.5 0 0 1 9 0 V24 a4 4 0 0 1 7 1 a4 4 0 0 1 6.500 2 a3.500 3.500 0 0 1 4 3.500 V40 C44.500 49 38 53 30 53 C22 53 19 49 15.500 44 L8 34 a4 4 0 0 1 6 -5.500 Z" fill="#fff" stroke="#5e3a1f" stroke-width="2.600" stroke-linejoin="round"/></svg>';
  let tut = null, tutTimer = 0;
  function startTut(n) {
    closeTut(false); clearTimeout(tutTimer);
    const d = TUT[n]; if (!d || n !== save.level || (save.tut && save.tut[n])) return;
    const st = S;
    tutTimer = setTimeout(() => {
      if (S !== st || screen !== 'game' || S.state !== 'play') return;
      if (d.power && !(save.tutGift || {})[n]) { (save.tutGift = save.tutGift || {})[n] = true; save.boosters[d.power]++; persist(); }
      tut = { n, d, st };
      $('#tut .tb').innerHTML = `<b>${d.h}</b><span>${d.t}</span>`;
      $('#tut .th').innerHTML = HAND;
      if (!placeTut()) { tut = null; return; }
      $('#tut').hidden = false;
    }, 1300);
  }
  // onde a mão aponta (acompanha a tela); false se não há o que mostrar
  function tutTarget() {
    const d = tut.d;
    if (d.power) { const r = document.querySelector(`#boosters [data-b="${d.power}"]`).getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }
    if (d.slots) { const a = slotRect(0), b = slotRect(S.slots.length - 1); return { x: a.x, y: a.y, w: b.x + b.w - a.x, h: a.h }; }
    for (let k = 0; k < L.visible; k++) for (let c = 0; c < S.columns.length; c++) {
      const b = S.columns[c][k]; if (b && d.box(b)) return queueRect(c, k);
    }
    return null;
  }
  function placeTut() {
    const r = tutTarget(); if (!r) return false;
    const cx = r.x + r.w / 2, bub = $('#tut .tb'), hand = $('#tut .th');
    hand.style.left = (cx - 6) + 'px'; hand.style.top = (r.y + r.h * 0.45) + 'px';
    const w = Math.min(250, CW - 24), left = Math.max(12, Math.min(CW - w - 12, cx - w / 2));
    bub.style.width = w + 'px'; bub.style.left = left + 'px'; bub.style.bottom = (CH - r.y + 14) + 'px';
    bub.style.setProperty('--ax', (cx - left) + 'px');
    return true;
  }
  function closeTut(seen = true) {
    if (!tut) return;
    if (seen) { (save.tut = save.tut || {})[tut.n] = true; persist(); }
    tut = null; $('#tut').hidden = true;
  }
  // tocar no jogo fecha a dica (na fase 1, só depois de tocar numa caixa)
  cvs.addEventListener('pointerdown', () => { if (tut && !(tut.n === 1 && S && !S.slots.some(Boolean))) closeTut(); });
  setInterval(() => {
    if (!tut) return;
    if (S !== tut.st || screen !== 'game' || S.state !== 'play') { closeTut(false); return; }
    if (!placeTut()) closeTut();
  }, 200);

  // ================= MISSÕES =================
  // 3 missões por período de 6 h (00h, 06h, 12h, 18h de Brasília, pela hora do servidor), iguais
  // para todo mundo. O que não foi pego até a troca se perde. Sem internet o progresso não conta.
  const MS_LEN = 6 * 3600e3, MS_POW = ['grab', 'shuffle', 'slot', 'vacuum'];
  const MS_IC = {
    flag: '<svg viewBox="0 0 32 32"><rect x="7" y="4" width="3.5" height="25" rx="1.7" fill="#8a5530"/><path d="M10 5 H27 L22.5 11.5 L27 18 H10 Z" fill="#3e8ef7" stroke="#2a6cc4" stroke-width="1.5" stroke-linejoin="round"/></svg>',
    box: '<svg viewBox="0 0 32 32"><rect x="4" y="8" width="24" height="20" rx="5" fill="DK"/><rect x="4" y="5" width="24" height="20" rx="5" fill="LT"/><path d="M10 15.5 L14.5 20 L22.5 11" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    cubes: '<svg viewBox="0 0 32 32"><rect x="10" y="4" width="12" height="11" rx="3" fill="#e5484d"/><rect x="3" y="17" width="12" height="11" rx="3" fill="#46a758"/><rect x="17" y="17" width="12" height="11" rx="3" fill="#3e8ef7"/></svg>',
    bolt: '<svg viewBox="0 0 32 32"><path d="M18 2 L6 18 H14 L12 30 L26 12 H17.5 Z" fill="#8e4ec6" stroke="#6a34a0" stroke-width="1.5" stroke-linejoin="round"/></svg>',
    fire: '<svg viewBox="0 0 32 32"><path d="M16 2 C18 8 26 11 26 20 A10 10 0 0 1 6 20 C6 15 9 13 10 9 C12 10 13 12 13 14 C15 11 16 7 16 2 Z" fill="#e5484d"/><path d="M16 14 C17 18 21 19 21 23 A5 5 0 0 1 11 23 C11 20 14 18 16 14 Z" fill="#ffd23a"/></svg>',
  };
  const msBox = (lt, dk) => MS_IC.box.replace('LT', lt).replace('DK', dk);
  // família da cor da caixa (as três usadas aparecem em 80 a 90% das fases)
  function colorFam(h) {
    const n = parseInt(h.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, M = Math.max(r, g, b), d = M - Math.min(r, g, b);
    if (M < 70 || d / M < 0.18) return '';
    let H = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; H *= 60;
    return H >= 42 && H < 68 ? 'amarelo' : H >= 68 && H < 165 ? 'verde' : H >= 165 && H < 255 ? 'azul' : '';
  }
  const MS_KINDS = {
    win2: { ev: 'win', of: 2, t: 'Vença 2 fases', ic: MS_IC.flag },
    blk: { ev: 'block', of: 500, t: 'Entregue 500 blocos', ic: MS_IC.cubes },
    win4: { ev: 'win', of: 4, t: 'Vença 4 fases', ic: MS_IC.flag },
    pow: { ev: 'power', of: 2, t: 'Use 2 poderes', ic: MS_IC.bolt },
    azul: { ev: 'box', of: 20, t: 'Encha 20 caixas azuis', ic: msBox('#3e8ef7', '#2a6cc4'), ok: c => c === 'azul' },
    verde: { ev: 'box', of: 20, t: 'Encha 20 caixas verdes', ic: msBox('#46a758', '#2f7a3e'), ok: c => c === 'verde' },
    amarelo: { ev: 'box', of: 20, t: 'Encha 20 caixas amarelas', ic: msBox('#ffb02e', '#c77a12'), ok: c => c === 'amarelo' },
    seg3: { ev: 'win', of: 3, t: 'Vença 3 fases seguidas', ic: MS_IC.fire, streak: true },
    hard: { ev: 'win', of: 1, t: 'Vença 1 fase difícil sem poderes', ic: MS_IC.fire, ok: w => w.hard && !w.power },
  };
  const MS_POOL = [['win2', 'blk'], ['win4', 'pow', 'azul', 'verde', 'amarelo'], ['seg3', 'hard']];
  const MS_LV = ['f', 'm', 'd'];
  const msNow = () => Date.now() + (save.ckOff || 0) - 3 * 3600e3;
  const msLeft = () => MS_LEN - msNow() % MS_LEN;
  function msState() {
    const p = Math.floor(msNow() / MS_LEN);
    if (!save.ms || save.ms.p !== p) {
      const rng = mulberry32((p * 7349 + 11) >>> 0);
      const k = MS_POOL.map(a => a[Math.floor(rng() * a.length)]);
      if (k[0] === 'win2' && k[1] === 'win4') k[1] = 'pow';     // evita duas missões quase iguais
      save.ms = { p, m: k.map(x => ({ k: x, n: 0, got: false })), swap: false, chest: false, dbl: false };
    }
    return save.ms;
  }
  const msReward = i => i === 0 ? { coins: 15 } : i === 1 ? { coins: 30 } : { b: [MS_POW[msState().p % 4]] };
  const msChestRw = () => ({ coins: 100 });
  const msFull = m => m.n >= MS_KINDS[m.k].of;
  function msCanClaim() {
    const st = msState();
    return ckOnline && (st.m.some(m => msFull(m) && !m.got) || (!st.chest && st.m.every(m => m.got)));
  }
  // progresso: 'win' (dados da vitória), 'block', 'box' (família da cor), 'power'
  function msEvent(ev, data) {
    if (!ckOnline || (S && S.dry)) return;
    for (const m of msState().m) {
      const k = MS_KINDS[m.k];
      if (k.ev !== ev || msFull(m) || (k.ok && !k.ok(data))) continue;
      m.n++;
      if (msFull(m)) { persist(); msNote(k); }
    }
  }
  function msLose() { if (save.ms) save.ms.m.forEach(m => { if (MS_KINDS[m.k].streak && !msFull(m)) m.n = 0; }); }
  function msPower(k) { if (S) S.power = true; if (!(S && S.dry)) Social.add('p_' + k); msEvent('power'); }
  // missão pronta: cartão no meio da tela (avisos.js)
  function msNote(k) { if (!(S && S.dry) && !Hoje.isOpen()) Avisos.nota({ ic: k.ic, small: k.small, t: k.t }); }
  let msBusy = false, msPick = false;
  function msTime() {
    const t = Math.ceil(msLeft() / 60000), h = Math.floor(t / 60), m = t % 60;
    return !ckOnline ? 'Sem internet: o progresso não conta' : 'Novas em ' + (h ? h + 'h ' + String(m).padStart(2, '0') + 'min' : m + 'min');
  }
  function renderMs() {
    const st = msState();
    $('#msSub').textContent = msTime();
    $('#msList').innerHTML = st.m.map((m, i) => {
      const k = MS_KINDS[m.k], full = msFull(m), rw = msReward(i);
      const cls = m.got ? 'done' : full ? 'ready' : msPick ? 'pick' : '';
      const right = m.got ? '<span class="ok">✓</span>' : full ? `<button class="get" data-g="${i}"${ckOnline ? '' : ' disabled'}>Pegar</button>`
        : rw.coins ? `<i class="coin"></i>${rw.coins}` : boosterSvg(rw.b[0]) + '+1';
      return `<div class="ms-c ${MS_LV[i]} ${cls}" data-i="${i}"><span class="ico">${k.ic}</span><span class="tx"><b>${k.t}</b><span class="ms-bar"><i style="width:${m.n / k.of * 100}%"></i><span>${m.n} de ${k.of}</span></span></span><span class="ms-rw">${right}</span></div>`;
    }).join('');
    const got = st.m.filter(m => m.got).length, all = got === 3, dis = ckOnline ? '' : ' disabled';
    $('#msFin').innerHTML = `<button class="ck-chest${st.chest ? ' open' : all ? ' next' : ''}" id="msChest" aria-label="Ver o que tem no baú">${chestImg(2)}</button><div class="r">` +
      (st.chest ? (st.dbl ? '<b>Baú aberto! Volte na próxima troca.</b>' : `<button class="ck-go" id="msDbl"${dis}>📺 Dobrar prêmio</button>`)
        : all ? `<button class="ck-go" id="msOpen"${dis}>Abrir baú</button>`
        : `<b>Complete as 3 e abra o baú</b><div class="ms-seg">${[0, 1, 2].map(i => `<i class="${i < got ? 'on' : ''}"></i>`).join('')}</div>`) + '</div>';
    const sw = $('#msSwap');
    sw.hidden = st.swap || !ckOnline || st.m.every(msFull);
    sw.textContent = msPick ? 'Toque na missão que quer trocar' : '📺 Trocar uma missão';
  }
  function msTip(title) {
    const t = $('#msTip'), st = msState();
    if (!title && !t.hidden) { t.hidden = true; return; }
    t.innerHTML = `<h4>${title || 'Baú das missões'}</h4><div class="st">${title ? 'Recompensas recebidas' : st.chest ? 'Já aberto ✓' : 'Pegue os 3 prêmios para abrir'}</div><div class="rws">${rwChips(msChestRw())}</div>`;
    t.style.top = ($('#msFin').offsetTop + 78) + 'px'; t.style.setProperty('--ax', '40px'); t.hidden = false;
  }
  function openMissoes() {
    msPick = false; $('#msTip').hidden = true; renderMs(); $('#ms').hidden = false; syncTime();
  }
  function closeMissoes() { if (!msBusy) $('#ms').hidden = true; }
  const msEnd = () => { msBusy = false; persist(); renderMs(); };
  // confere a internet e se o período ainda é o mesmo antes de pagar
  async function msGuard() {
    const p = msState().p;
    if (!(await ckNeedOnline())) { msEnd(); return false; }
    if (msState().p !== p) { toast('As missões acabaram de mudar', 1800); msEnd(); return false; }
    return true;
  }
  async function msClaim(i) {
    msBusy = true;
    if (!(await msGuard())) return;
    const m = msState().m[i]; if (m.got || !msFull(m)) { msEnd(); return; }
    m.got = true; Social.add('ms'); sfx('star'); Loja.leaves(LOJA.folhas.missao);
    giveReward(msReward(i), $(`#msList .ms-c[data-i="${i}"] .ms-rw`), msEnd);
    renderMs();
  }
  async function msOpenChest() {
    msBusy = true;
    if (!(await msGuard())) return;
    const st = msState(); if (st.chest || !st.m.every(m => m.got)) { msEnd(); return; }
    st.chest = true; Social.add('bx'); persist();
    const b = $('#msChest'); b.classList.remove('next'); b.classList.add('shake');
    setTimeout(() => { b.classList.add('open'); sparks(b); sfx('win'); msTip('Baú aberto!'); giveReward(msChestRw(), b, msEnd); }, 700);
  }
  async function msDouble() {
    msBusy = true;
    if (!(await msGuard())) return;
    const st = msState(), rw = msChestRw(); if (!st.chest || st.dbl) { msEnd(); return; }
    if (!(await ad('dobrar_bau_missoes'))) { msEnd(); return; }
    st.dbl = true; sparks($('#msChest')); sfx('win'); msTip('Prêmio dobrado!');
    giveReward(rw, $('#msChest'), msEnd);
  }
  async function msSwapOne(i) {
    msPick = false; msBusy = true;
    if (!(await msGuard())) return;
    const st = msState(), m = st.m[i]; if (st.swap || msFull(m)) { msEnd(); return; }
    if (!(await ad('trocar_missao'))) { msEnd(); return; }
    if (msState() === st) {
      const a = MS_POOL[i], used = st.m.map(x => x.k);
      let j = a.indexOf(m.k); do j = (j + 1) % a.length; while (a[j] !== m.k && a[j] === 'win4' && used.includes('win2'));
      st.m[i] = { k: a[j], n: 0, got: false }; st.swap = true;
    }
    msEnd();
  }
  $('#btnMissoes').addEventListener('click', openMissoes);
  $('#msClose').addEventListener('click', closeMissoes);
  $('#ms').addEventListener('click', e => {
    if (e.target.id === 'ms') { closeMissoes(); return; }
    if (msBusy) return;
    if (e.target.closest('#msChest')) { msTip(); return; }
    $('#msTip').hidden = true;
    const g = e.target.closest('.get'), p = e.target.closest('.pick');
    if (g) msClaim(+g.dataset.g);
    else if (e.target.closest('#msOpen')) msOpenChest();
    else if (e.target.closest('#msDbl')) msDouble();
    else if (e.target.id === 'msSwap') { msPick = !msPick; renderMs(); }
    else if (p) msSwapOne(+p.dataset.i);
  });
  // relógio da janela, troca de período com ela aberta e nova tentativa de conexão
  setInterval(() => {
    if ($('#ms').hidden || msBusy) return;
    const p = save.ms && save.ms.p; msState();
    if (save.ms.p !== p) { msPick = false; persist(); renderMs(); } else $('#msSub').textContent = msTime();
  }, 1000);
  setInterval(() => { if (!ckOnline && navigator.onLine !== false) syncTime(); }, 60000);

  // ================= UI =================
  let hubStreakShown = -1;
  function refreshHud() {
    $('#lvl').textContent = S && S.dd ? 'Dia ' + S.dd.d : 'Fase ' + (S ? S.n : save.level);
    const curto = n => n >= 1e6 ? (Math.floor(n / 1e4) / 100).toLocaleString('pt-BR') + ' mi' : n >= 100000 ? Math.floor(n / 1000) + ' mil' : n.toLocaleString('pt-BR');
    const coinsHtml = '<i class="coin"></i>' + curto(save.coins - coinHold);
    // vidas: 5 corações (os que faltam ficam apagados) e o tempo da próxima ao lado
    const livesHtml = Loja.infLives() ? `<span class="lvinf">${Loja.img('vida')}∞${Loja.isQueen() ? '' : ' ' + fmtLong(Loja.infLeft())}</span>` : `<span class="lvn">${Loja.img('vida')}<b>${Math.max(0, save.lives - Avisos.segura.v)}</b></span>` + (save.lives >= MAX_LIVES ? '<span class="lt">Cheio</span>' : '') +
      (save.lives < MAX_LIVES && save.livesAt ? `<span class="lt">${fmtTime(save.livesAt - Date.now())}</span>` : '');
    $('#coins').innerHTML = coinsHtml; $('#hubCoins').innerHTML = coinsHtml; $('#hubMel').innerHTML = Loja.img('mel') + curto(Math.max(0, (save.mel || 0) - Avisos.segura.m));
    document.querySelectorAll('.lj [data-m] b').forEach(b => { b.textContent = Math.max(0, (save.mel || 0) - Avisos.segura.m).toLocaleString('pt-BR'); });
    $('#btnHoje .dot').hidden = !Hoje.dot(); $('#btnCorreio .dot').hidden = !Central.novas(); $('#btnCorreio').hidden = !Online.on;
    { const c = Loja.cofre(), b = $('#btnPote'), h = Loja.img(c.img) + `<span>${c.cheia ? 'Cheia!' : Loja.img('mel') + c.m}</span>`; b.hidden = save.level < 2; b.classList.toggle('ch', c.cheia); if (b._h !== h) { b._h = h; b.innerHTML = h; } }      // Formiga-pote
    if ($('#hubLives').innerHTML !== livesHtml) $('#hubLives').innerHTML = livesHtml;
    X1.botao();
    $('#btnPlayTxt').textContent = meio ? 'Continuar' : 'Fase ' + save.level;
    $('#btnCheckin .dot').hidden = !(ckCanClaim() || (HOJE.bolinhaVideo && ckOnline && ckMissed().length));      // dia perdido se recupera com vídeo
    $('#btnMissoes .dot').hidden = !(msCanClaim() || (HOJE.bolinhaVideo && ckOnline && save.ms && save.ms.chest && !save.ms.dbl));      // dobrar o baú
    $('#btnFormigueiro .dot').hidden = !Salas.dot();
    $('#btnEventos .dot').hidden = !Eventos.dot();
    const ld = Loja.dots(), sd = Social.dots();
    $('[data-tab="rank"] .dot').hidden = !sd.amigos && !Equipe.dot(); document.querySelectorAll('.amdot').forEach(d => { d.hidden = !sd.amigos; }); document.querySelectorAll('.eqdot').forEach(d => { d.hidden = !Equipe.dot(); });
    $('#btnPerfil .dot').hidden = !sd.perfil; const cor = Visual.chave(), pav = $('#btnPerfil .av'); if (pav.dataset.c !== cor) { pav.dataset.c = cor; pav.innerHTML = Visual.peca(Visual.meu()); }
    const pd = Loja.passeDias(), pf = $('#btnPasse .falta'); pf.textContent = pd === 1 ? '1 dia' : pd + ' dias'; pf.classList.toggle('ja', pd <= 3);
    $('#btnPasse .dot').hidden = !ld.passe; $('#btnBaus .dot').hidden = !ld.baus; $('#tabbar [data-tab="shop"] .dot').hidden = !ld.shop;
    for (const [b, g] of [['#btnPremios', 'p'], ['#btnAgenda', 'e']]) $(b + ' .dot').hidden = ![...document.querySelectorAll(`#hmenu [data-g="${g}"] .dot`)].some(d => !d.hidden);
    document.querySelectorAll('.lj [data-c] b').forEach(b => { b.textContent = (save.coins - coinHold).toLocaleString('pt-BR'); });
    const sk = save.streak || 0;
    if (sk !== hubStreakShown) { if ((sk >= 1) !== (hubStreakShown >= 1)) hub.cv = null; hubStreakShown = sk; const el = $('#hubStreak'); el.hidden = sk < 1; if (sk >= 1) paintStreak(el, sk, false, true); }
    const tl = turboLeft();
    $('#spdTime').textContent = tl > 0 ? fmtTime(tl) : '';
    $('#btnSpeed').classList.toggle('ad', tl <= 0);
    $('#btnSpeed').classList.toggle('on', tl > 0 || !!(S && S.auto));
    document.querySelectorAll('#boosters button').forEach(el => {
      const n = Math.max(0, save.boosters[el.dataset.b] - (Avisos.segura.b[el.dataset.b] || 0));
      const bd = el.querySelector('.bd');
      bd.textContent = n > 0 ? n : '📺';
      bd.classList.toggle('adbadge', n <= 0);
      const lk = powerLocked(el.dataset.b);
      el.classList.toggle('locked', lk); if (lk) bd.textContent = '🔒';
    });
  }
  setInterval(() => { tickLives(); refreshHud(); }, 1000);

  function showModal({ title, text, buttons, extra, cls }) {
    if (S) S.paused = true;
    const m = $('#modal');
    m.querySelector('.card').className = 'card' + (cls ? ' ' + cls : '');
    m.querySelector('h2').textContent = title;
    const ex = m.querySelector('.extra'); ex.innerHTML = ''; if (extra) ex.appendChild(extra);
    m.querySelector('p').textContent = text || '';
    const box = m.querySelector('.btns');
    box.innerHTML = '';
    for (const b of buttons) {
      const el = document.createElement('button');
      if (b.html) el.innerHTML = b.html; else el.textContent = b.label;
      if (b.sub) { const s = document.createElement('small'); s.textContent = b.sub; el.appendChild(s); }
      if (b.cls) el.className = b.cls;
      if (b.disabled) el.disabled = true;
      el.onclick = b.onClick;
      box.appendChild(el);
    }
    m.hidden = false;
  }
  function hideModal() { $('#modal').hidden = true; if (S) S.paused = false; if (screen === 'hub') setTimeout(maybeAutoCheckin, 500); }

  let toastTimer = 0;
  function toast(msg, ms) {
    if (S && S.dry) return;
    const t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), ms || 1500);
  }

  // ================= SOM (audio.js) =================
  function unlockAudio() { Sound.init(); }
  function sfx(type) {
    if (S && S.dry) return;
    Sound.sfx(type);
  }
  Loja.init({ save: () => save, persist, refresh: refreshHud, toast, showModal, hideModal, sfx, ad, sparks, floatPlus,
    livesFull: () => { tickLives(); return save.lives >= MAX_LIVES; }, fillLives: () => { save.lives = MAX_LIVES; save.livesAt = 0; },
    giveCoins: (n, el, done) => giveReward({ coins: n }, el, done), shown: () => save.coins - coinHold,
    svg: boosterSvg, names: BOOSTER_NAMES, now: colNow, today: ckToday, online: () => ckOnline, needOnline: ckNeedOnline, sync: () => {}, 
    note: (ic, a, b) => msNote({ ic, small: a, t: b }) });
  // nada aberto por cima da tela inicial
  const hubLivre = () => screen === 'hub' && !recoverPending && !chPending && $('#modal').hidden && ['#ck', '#ms', '#col', '#chal', '#shr', '#prof', '#colecao'].every(q => $(q).hidden) && !Loja.isOpen() && !Social.isOpen() && !Equipe.isOpen() && !Central.isOpen() && !Chat.isOpen() && !Fases.isOpen() && !Eventos.isOpen() && !Hoje.isOpen() && !X1.isOpen() && !Conta.isOpen() && $('#hmenu').hidden && !document.querySelector('.ad-mock');
  const hubFree = () => hubLivre() && !Avisos.isOpen() && !Push.isOpen();
  Avisos.init({ save: () => save, sync: syncNow, refresh: refreshHud, toast, sfx, svg: boosterSvg, names: BOOSTER_NAMES, livre: hubLivre, inGame: () => screen === 'game', seco: () => !!(S && S.dry), online: () => ckOnline, play: () => playLevel(save.level),
    venceu: () => !!(screen === 'game' && S && S.state === 'won'), meio: () => (screen === 'game' ? Math.max(210, Math.min(L.by + L.bh / 2, innerHeight * .5)) : innerHeight * .45),
    ouro: () => save.coins - coinHold, solta: q => { coinHold = Math.max(0, coinHold - q); }, infTx: () => (Loja.isQueen() ? '' : fmtLong(Loja.infLeft())),
    checkin: () => ckCanClaim(), viuCheckin: () => { if (save.ck) { save.ck.auto = ckToday().day; persist(); } }, abreCheckin: () => openCheckin(false),
    missoes: () => msProntas() > 0, abreMissoes: () => $('#btnMissoes').click(), formigueiro: () => $('#btnFormigueiro').click(),
    acabou: () => { if (hubLivre() && !Loja.hub(false)) setTimeout(maybeAutoCheckin, 400); } });
  Push.init({ save: () => save, persist, sfx, toast, showModal, hideModal, today: ckToday, free: hubFree, livre: hubLivre, inGame: () => screen === 'game', premio: () => (ckOnline ? !ckCanClaim() : null),
    vidasEm: () => { tickLives(); return Loja.infLives() || save.lives >= MAX_LIVES ? 0 : Math.max(0, save.livesAt - Date.now()) + (MAX_LIVES - 1 - save.lives) * vidaMs(); },
    formigueiro: () => $('#btnFormigueiro').click(), checkin: () => openCheckin(false) });
  Salas.init({ save: () => save, persist, now: colNow, hold: () => coinHold, refresh: refreshHud, sync: syncTime, needOnline: ckNeedOnline, ad, soon: syncSoon, sfx, toast, sparks, floatPlus, confetti: confettiBurst, showModal, hideModal, names: BOOSTER_NAMES, give: giveReward, poderes: () => Object.keys(POWER_AT).filter(k => save.level >= POWER_AT[k]), loja: () => setTab('shop') });
  Melhora.init({ save: () => save, persist, sfx, sparks, soon: syncSoon, voltou: () => { Salas.paint(); refreshHud(); } });
  Visual.init({ save: () => save, persist, refresh: refreshHud, today: ckToday, sfx, toast, sparks, soon: syncSoon, showModal, hideModal });
  Social.init({ save: () => save, persist, refresh: refreshHud, today: ckToday, sfx, toast, showModal, hideModal, free: hubFree, maxLives: MAX_LIVES,
    lives: () => { tickLives(); return save.lives; }, addLives: n => { save.lives = Math.min(MAX_LIVES, save.lives + n); if (save.lives >= MAX_LIVES) save.livesAt = 0; persist(); },
    inGame: () => screen === 'game', hubNow: showHubNow, askName, sync: syncNow, soon: syncSoon, renderProf, svg: boosterSvg, clock: fmtClock, challenge: startChallenge, shown: () => save.coins - coinHold,
    copy: t => navigator.clipboard.writeText(t) });
  Eventos.init({ save: () => save, persist, refresh: refreshHud, today: ckToday, now: colNow, online: () => ckOnline, needOnline: ckNeedOnline, sfx, toast, showModal, hideModal, free: hubFree, ad, playDay,
    play: () => playLevel(save.level), hubNow: showHubNow, sync: syncNow, soon: syncSoon, clock: fmtClock, copy: t => navigator.clipboard.writeText(t) });
  Equipe.init({ save: () => save, persist, refresh: refreshHud, sfx, toast, showModal, hideModal, free: hubFree, confetti: confettiBurst, sync: syncNow, maxLives: MAX_LIVES, lives: () => { tickLives(); return save.lives; }, copy: t => navigator.clipboard.writeText(t) });
  Fases.init({ save: () => save, persist, refresh: () => { hub.cv = null; refreshHud(); }, sfx, toast, clock: fmtClock, records: sendRecords, challenge: startChallenge, share: openShare });
  Chat.init({ askName, save: () => save, persist, refresh: refreshHud, sfx, toast, showModal, hideModal, sync: syncNow });
  Central.init({ save: () => save, persist, refresh: refreshHud, sfx, toast, showModal, hideModal, confetti: confettiBurst, versao: () => String(window.FMG_V || ''), svg: boosterSvg, clock: fmtClock, challenge: startChallenge, relayout: () => { hub.cv = null; } });
  Hoje.init({ save: () => save, persist, refresh: refreshHud, today: ckToday, now: colNow, online: () => ckOnline, needOnline: ckNeedOnline, sfx, toast, sync: syncSoon,
    play: () => playLevel(save.level), checkin: () => openCheckin(false), note: (ic, a, b) => msNote({ ic, small: a, t: b }) });
  Conta.init({ save: () => save, sfx, toast, google: googleIn, claim: claimCode, entered: afterLogin, sync: syncNow, changed: () => { if (!$('#prof').hidden) renderProf(); if (!$('#perfil').hidden) Social.repaint(); } });
  X1.init({ save: () => save, persist, refresh: refreshHud, today: ckToday, needOnline: ckNeedOnline, sfx, toast, showModal, hideModal, free: hubFree, ad, clock: fmtClock, fade, confetti: confettiBurst, svg: boosterSvg,
    sync: syncNow, soon: syncSoon, shown: () => save.coins - coinHold, copy: t => navigator.clipboard.writeText(t), play: () => playLevel(save.level), state: () => S, shuffle: () => doShuffle(true),
    startX1(m) { hideModal(); curCh = curDay = null; curX1 = m; screen = 'game'; setGameUi2(); startLevel(m.l); S.paused = true; }, restartX1: m => { curX1 = m; startLevel(m.l); },
    hubX1: fn => fade(() => { showHubNow(); fn(); }) });
  // menus da tela inicial: Prêmios e Eventos juntam os botões; ao escolher um, o menu fecha
  function openHubMenu(m) {
    sfx('tap'); refreshHud(); const ms = msState(), n = Loja.bausProntos(), c = LOJA.baus.cada, t = ckToday();
    $('#btnMissoes small').textContent = msCanClaim() ? 'Tem prêmio para pegar!' : `${ms.m.filter(x => x.got).length} de ${ms.m.length} pegas`;
    $('#btnHoje small').textContent = Hoje.resumo();
    $('#btnBaus small').textContent = n > 0 ? (n === 1 ? '1 baú para abrir!' : n + ' baús para abrir!') : 'Próximo: vença a fase ' + (Math.floor((save.level - 1) / c) + 1) * c;
    $('#btnEquipe small').textContent = Equipe.resumo();
    $('#btnCheckin small').textContent = ckState().got.includes(t.day) ? 'Prêmio de hoje já pego ✓' : 'Pegue o prêmio de hoje!';
    $('#hmT').textContent = m === 'p' ? 'Prêmios' : 'Eventos'; document.querySelectorAll('#hmenu [data-g]').forEach(e => { e.hidden = e.dataset.g !== m; });
    $('#hmenu').hidden = false;
  }
  $('#btnPremios').addEventListener('click', () => openHubMenu('p')); $('#btnAgenda').addEventListener('click', () => openHubMenu('e'));
  $('#hmenu').addEventListener('click', e => { if (e.target.id === 'hmenu' || e.target.closest('.hm-i, .ck-close')) $('#hmenu').hidden = true; });
  $('#btnHoje').addEventListener('click', () => Hoje.start());
  $('#btnEquipe').addEventListener('click', () => { sfx('tap'); Equipe.show(); });
  $('#btnPote').addEventListener('click', () => { sfx('tap'); Loja.show('cofre'); });
  $('#hubMel').addEventListener('click', () => { sfx('tap'); setTab('shop'); Loja.show('shop', 'm'); });
  $('#btnEventos').addEventListener('click', () => Eventos.start('evts'));
  $('#btnPasse').addEventListener('click', () => Loja.show('passe'));
  $('#btnBaus').addEventListener('click', () => Loja.show('baus'));
  if (save.sfxVol == null) save.sfxVol = save.sound ? 100 : 0;
  if (save.musicVol == null) save.musicVol = save.music ? 100 : 0;
  applyVolume();
  ['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, unlockAudio, { passive: true }));
  document.addEventListener('click', e => { if (e.target.closest('#hub button, #tabbar button, #modal button')) sfx('tap'); });

  // ================= START =================
  let lastT = performance.now();
  function frame(now) {
    const real = Math.max(0, Math.min(1, (now - lastT) / 1000)), dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    if (screen === 'game') update(dt);
    if (!document.hidden) playSec += real;
    updateConfetti(dt);
    hub.t += dt;
    draw();
    requestAnimationFrame(frame);
  }
  layout();
  tickLives();
  // fechou o app no meio de uma fase já começada: continua dali. Sem nada guardado, conta como desistência
  meio = leMeio();
  const quitMid = !!save.midLevel && !meio;
  if (quitMid) loseLife();
  showHubNow();
  if (quitMid) toast('Você saiu no meio da fase: ' + (Loja.infLives() ? '' : '−1 ❤️ e ') + 'a sequência zerou', 3200);
  if (meio) perguntaMeio();
  bootOnline();
  readChallengeLink(); setTimeout(Push.vai, 1800); Avisos.abrir();
  Social.boot(); Eventos.boot(); Equipe.lerConvite(); X1.boot();
  syncTime().then(() => { Eventos.tick(); Hoje.tick(); if (screen === 'hub' && !Avisos.isOpen() && $('#modal').hidden && !Social.isOpen() && !Equipe.isOpen() && !Central.isOpen() && !Chat.isOpen() && !Fases.isOpen() && !Eventos.isOpen()) Loja.hub(false); setTimeout(maybeAutoCheckin, 400); });
  requestAnimationFrame(frame);

  // para testes no console
  window.__game = {
    // usado só para montar fases.js: gera a fase do jeito normal e devolve compactada
    buildLevelData(n) {
      const keep = typeof PRE_LEVELS !== 'undefined' ? PRE_LEVELS[n] : undefined;
      if (keep) delete PRE_LEVELS[n];
      noQueen = true; startLevel(n); noQueen = false;
      if (keep) PRE_LEVELS[n] = keep;
      return encodeLevel(S.cfg.rows, S.cfg.slots || BASE_SLOTS, S.columns, S.slots.length);
    },
    // confere se o robô vence a fase (pronta ou gerada) com a geometria atual
    checkLevel(n) { noQueen = true; startLevel(n); noQueen = false; return dryRunWins(S); },
    // robô que joga parecido com gente (uma caixa a cada `think` segundos, sem esperar as formigas): mede quanto dura uma partida
    human(n, think = 1.2) {
      noQueen = true; startLevel(n); noQueen = false;
      const keep = S; S.dry = true; S.intro = null; let t = 0, wait = think;
      for (; t < 900 && S.state === 'play'; t += 0.1) {
        update(0.1); if (S.state !== 'play') break;
        if ((wait -= 0.1) > 0) continue;
        const free = S.slots.filter(x => !x).length, vis = new Map();
        for (const i of visibleList(S.grid, S.W, S.H)) vis.set(S.grid[i], (vis.get(S.grid[i]) || 0) + 1);
        for (const x of S.slots) if (x) vis.set(x.box.color, (vis.get(x.box.color) || 0) - x.home);
        let best = -1, bv = 0;
        S.columns.forEach((c, i) => { if (!c.length || !groupReady(S.columns, c[0])) return; const g = groupInQueue(c[0]); if (g.length > free) return; const v = Math.min(...g.map(b => vis.get(b.color) || 0)); if (v > bv) { bv = v; best = i; } });
        const parado = !S.ants.length && !S.slots.some((x, i) => x && x.home > 0 && findTarget(x.box.color, i));
        if (best < 0 && parado) best = S.columns.findIndex(c => c.length && groupReady(S.columns, c[0]) && groupInQueue(c[0]).length <= free);
        if (best >= 0 && (free > 1 || parado || bv > 5)) { placeBox(best, 0); wait = think; }
      }
      return { ok: keep.state === 'won', t: Math.round(t), cubos: keep.total, vagas: keep.slots.length, falta: keep.remaining };
    },
    get S() { return S; }, L, startLevel, queueRect, slotRect, continueAfterLose, lose, update, draw, save: () => save };
})();
