'use strict';
(() => {
  const cvs = document.getElementById('game');
  const ctx = cvs.getContext('2d');
  const $ = s => document.querySelector(s);

  const BASE_SLOTS = 5, MAX_SLOTS = 9;   // vagas da fase vêm do gerador (5 a 7); até +2 extras
  const WIN_COINS = 20;
  const MAX_LIVES = 5, LIFE_REGEN_MS = 20 * 60 * 1000;
  const ANT_SPEED = 4.5;       // células por segundo (o quadro tem mais casas, então anda um pouco mais rápido)
  const SPAWN_GAP = 0.55;      // segundos entre uma formiga e outra saindo da caixa
  const PICK_PAUSE = 0.12;     // pegar o bloco é rápido (sem tranco)
  const EXIT_T = 0.9;          // da caixa até a borda de baixo do pano (tempo fixo, igual em toda tela)
  const NORMAL_MULT = 2;       // velocidade normal do jogo (era a antiga x2)
  const FAST_MULT = 2.5;       // jogo rápido (liberado por vídeo)
  const AUTO_MULT = 4;         // fila vazia: acelera sozinho até o fim
  const TURBO_MS = 5 * 60 * 1000;
  const turboLeft = () => Math.max(0, (save.fastUntil || 0) - Date.now());
  const PRICES = { shuffle: 90, slot: 300, grab: 480, vacuum: 700 };
  const BOOSTER_NAMES = { grab: 'Gancho', vacuum: 'Ímã', slot: 'Vaga extra', shuffle: 'Embaralhar' };
  const SAVE_KEY = 'formigueiro_save_v1';
  const DEFAULT_SAVE = {
    level: 1, coins: 100, boosters: { grab: 1, vacuum: 1, slot: 1, shuffle: 1 },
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
  function persist() { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); refreshHud(); }

  let S = null;          // estado da fase
  const L = {};          // layout
  let DPR = 1, CW = 0, CH = 0;

  // ================= VIDAS =================
  function tickLives() {
    const now = Date.now();
    let changed = false;
    while (save.lives < MAX_LIVES && save.livesAt && now >= save.livesAt) {
      save.lives++; changed = true;
      save.livesAt = save.lives < MAX_LIVES ? save.livesAt + LIFE_REGEN_MS : 0;
    }
    if (changed) persist();
  }
  function loseLife() {
    if (save.lives >= MAX_LIVES) save.livesAt = Date.now() + LIFE_REGEN_MS;
    save.lives = Math.max(0, save.lives - 1);
    persist();
  }
  function fmtTime(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  // entra numa fase só se tiver vida
  function playLevel(n) {
    tickLives();
    if (save.lives > 0) { goGame(n); return; }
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
        { label: 'Esperar', cls: 'ghost', onClick: () => { hideModal(); if (screen === 'game') goHub(); } },
      ],
    });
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
    const holeIdx = ringCells.findIndex(c => c.y === 0 && c.x === holeX);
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
        const c2 = { ...cfg, slots: room, disorder: cfg.disorder * Math.pow(0.55, t), links };
        columns = buildColumns(grid, W, H, cfg.rng, c2, room).columns;
        use = Math.min(7, Math.max(ns, biggestGroup(columns) + 2));
        verified = dryRunWins(mk(columns.map(c => c.map(b => ({ ...b }))), grid.slice(), use));
        if (DEBUG_GEN) console.log('fase', n, 'vagas', ns, 'tentativa', t, verified ? 'ok' : 'refaz');
      }
      if (!verified) { if (ns >= 7) break; ns++; }
    }
    S = prev;
    S = mk(columns, grid, use);
    S.grid0 = grid.slice();          // desenho completo (reaparece na vitória)
    S.intro = 0;                     // animação de entrada (fileiras de cubos caindo no pano)
    hideModal(); setMode(null); layout(); refreshHud();
    S.columns.forEach((col, c) => { col.ax = CW + 30 + c * 50; });   // colunas entram deslizando
    sfx('levelStart');
    if (n === 1 && !save.tutorialDone) toast('Toque numa caixa: as formigas buscam o cubo da mesma cor mais perto e levam até o buraco!', 4500);
    else if (cfg.name) toast(cfg.name, 1500);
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
      layout();   // posições e velocidades dependem do layout (mesma conta do jogo)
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
      toast(need > 1 ? `Essas ${need} caixas estão ligadas: precisam de ${need} vagas livres!` : 'Sem vagas livres!', 1600);
      return false;
    }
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
    sfx('place');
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
    save.boosters.vacuum--; persist();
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
  function deliver(box) {
    box.count--;
    if (S.dry) return;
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
    // velocidade única; o jogo rápido vem de vídeo (5 min);
    // quando todas as caixas já saíram da fila, vai sozinho para o máximo
    S.auto = S.columns.every(c => !c.length);
    dt *= (S.auto ? AUTO_MULT : turboLeft() > 0 ? FAST_MULT : 1) * NORMAL_MULT;
    if (S.dirty) recompute();

    for (let i = 0; i < S.slots.length; i++) {
      const s = S.slots[i];
      if (!s) continue;
      s.cd -= dt; s.pop = Math.max(0, s.pop - dt * 4);
      if (s.cd > 0 || s.home <= 0) { if (s.home <= 0) s.wait = 0; continue; }
      const tg = findTarget(s.box.color, i);
      if (!tg) {
        s.wait = (s.wait || 0) + dt;
        if (s.wait > 1.5 && !S.dry && !S.hintWait && S.ants.every(a => a.box !== s.box)) { S.hintWait = true; toast('Nenhum bloco dessa cor está livre: tire outra cor da frente', 2600); }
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
    S.state = 'won'; S.winT = 0; setMode(null);
    sfx('win'); Sound.duck(3.5);
    save.level = S.n + 1; save.coins += WIN_COINS; coinHold = WIN_COINS; persist();
    // o desenho completo reaparece no pano (ver draw) e chove confete
    confettiBurst(140);
    setTimeout(showWinCard, 1500);
  }
  function showWinCard() {
    if (screen !== 'game') return;
    $('#winName').textContent = S.cfg.name || 'Fase ' + S.n;
    $('#winDouble').disabled = false;
    // álbum da coleção onde este desenho entrou
    const catId = levelCollection(S.n), cat = COLLECTIONS.find(c => c.id === catId);
    const albums = collectionAlbums(catId, collectionIndex().byCat.get(catId));
    const ai = Math.max(0, albums.findIndex(a => a.includes(S.n))), al = albums[ai] || [S.n];
    const got = al.filter(L => L < save.level).length;
    $('#winAlbum').textContent = (cat ? cat.icon + ' ' + cat.name : '') + (albums.length > 1 ? ' · Álbum ' + (ai + 1) : '');
    $('#winAlbumNum').textContent = got + ' de ' + al.length;
    const bar = $('#winAlbumBar');
    bar.style.transition = 'none'; bar.style.width = (Math.max(0, got - 1) / al.length * 100) + '%';
    $('#winCard').hidden = false;
    drawWinArt();
    setTimeout(() => { bar.style.transition = ''; bar.style.width = (got / al.length * 100) + '%'; }, 1000);
    setTimeout(() => sfx('star'), 450); setTimeout(() => sfx('star'), 700);
    countUp($('#winCoins'), WIN_COINS, 900);
  }
  // o desenho concluído, emoldurado (cubos com um fio de vão, como no pano)
  function drawWinArt() {
    const cfg = S.cfg, rows = cfg.rows.slice(2, -2).map(r => r.slice(2, -2));
    const w = rows[0].length, h = rows.length;
    const st = $('#winStage').getBoundingClientRect();
    const maxW = Math.min(st.width - 70, 280), maxH = st.height - 120;     // moldura + plaquinha + folga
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
  function countUp(el, to, delay) {
    el.textContent = '+0';
    setTimeout(() => {
      let v = 0;
      const step = Math.max(1, Math.round(to / 10));
      const id = setInterval(() => { v = Math.min(to, v + step); el.textContent = '+' + v; sfx('coin'); if (v >= to) clearInterval(id); }, 55);
    }, delay);
  }
  // moedas voando da tela até o contador (cosmético: o saldo já foi somado)
  let coinHold = 0;
  function flyCoins(fromEl, n, done) {
    const target = $(screen === 'game' ? '#coins' : '#hubCoins');
    const a = fromEl.getBoundingClientRect(), b = target.getBoundingClientRect();
    for (let i = 0; i < n; i++) {
      const c = document.createElement('div');
      c.className = 'fly-coin'; c.innerHTML = '<i class="coin"></i>';
      c.style.left = (a.left + a.width / 2 - 11 + (Math.random() - 0.5) * 60) + 'px';
      c.style.top = (a.top + a.height / 2 - 11 + (Math.random() - 0.5) * 30) + 'px';
      document.body.appendChild(c);
      setTimeout(() => {
        const r = c.getBoundingClientRect();
        c.style.transform = `translate(${b.left + 8 - r.left}px, ${b.top + 4 - r.top}px) scale(.8)`;
      }, 30 + i * 45);
      setTimeout(() => { c.remove(); target.classList.remove('hit'); void target.offsetWidth; target.classList.add('hit'); sfx('coin'); }, 760 + i * 45);
    }
    setTimeout(() => { coinHold = 0; refreshHud(); if (done) done(); }, 800 + n * 45);
  }
  $('#winDouble').addEventListener('click', async () => {
    sfx('tap');
    $('#winDouble').disabled = true;
    if (await ad('win_dobrar_moedas')) {
      save.coins += WIN_COINS; coinHold += WIN_COINS; persist();
      countUp($('#winCoins'), WIN_COINS * 2, 0);
    }
  });
  $('#winNext').addEventListener('click', () => {
    sfx('tap');
    $('#winNext').disabled = true;
    flyCoins($('#winCoins'), 8, () => { $('#winCard').hidden = true; $('#winNext').disabled = false; nextLevel(); });
  });

  async function nextLevel() {
    hideModal();
    await Ads.maybeInterstitial('fim_de_fase', S.n);
    goHub(true);
  }

  function lose() {
    if (S.dry) { S.state = 'lost'; return; }
    S.state = 'lost'; sfx('lose'); Sound.duck(2.5); S.shake = 0.5;
    // quanto já foi pintado: anel de progresso no centro do cartão
    const pct = S.total ? Math.floor((1 - S.remaining / S.total) * 100) : 0;
    const ring = document.createElement('div');
    ring.className = 'lose-ring';
    ring.innerHTML = '<div class="lose-in"><b>0%</b><small>pintado</small></div>';
    showModal({
      title: pct >= 60 ? 'Faltou pouco!' : 'Travou!',
      extra: ring, cls: 'lose',
      text: (S.remaining <= 150 ? 'Faltam só ' : 'Faltam ') + S.remaining + (S.remaining === 1 ? ' bloco' : ' blocos'),
      buttons: [
        { label: '📺 Continuar', sub: 'as formigas esvaziam 1 caixa', cls: 'ad', onClick: async () => {
          hideModal();
          const st = S;                       // a fase pode ter mudado enquanto o vídeo passava
          const ok = await ad('perdeu_continuar');
          if (S !== st || !S || screen !== 'game') return;
          if (ok) continueAfterLose(); else lose();
        } },
        { label: `Tentar de novo (−1 ❤️)`, onClick: async () => {
          hideModal();
          loseLife();
          const n = S.n;
          await Ads.maybeInterstitial('tentar_de_novo', n);
          playLevel(n);
        } },
        { label: 'Voltar ao início (−1 ❤️)', cls: 'ghost', onClick: () => { hideModal(); loseLife(); goHub(); } },
      ],
    });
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
    const occ = S.slots.map((s, i) => (s && s.home > 0 ? i : -1)).filter(i => i >= 0);
    const solo = occ.filter(i => S.slots[i].box.group == null);
    const pool = solo.length ? solo : occ;
    if (pool.length) {
      const pick = pool[Math.floor(Math.random() * pool.length)];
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
    try { return await Ads.showRewarded(placement); }
    finally { if (S) S.paused = false; }
  }

  // ================= BOOSTERS =================
  function useBooster(kind) {
    if (!S || S.state !== 'play') return;
    if (S.mode === kind) { setMode(null); return; }
    if (save.boosters[kind] <= 0) { offerBooster(kind); return; }
    if (kind === 'slot') {
      if (S.slots.length >= S.maxSlots) { toast('Máximo de vagas atingido', 1200); return; }
      S.slots.push(null); save.boosters.slot--; persist(); layout(); toast('+1 vaga!', 1000);
      slotPopFx(); return;
    }
    if (kind === 'shuffle') { doShuffle(); return; }
    if (kind === 'grab') { setMode(null); openHook(); return; }
    setMode(kind);
  }

  // embaralhar: mistura TODAS as caixas da fila ao acaso (nem ajuda nem atrapalha).
  // Cada coluna mantém seu tamanho. Só evita pôr duas caixas do mesmo grupo ligado na
  // mesma coluna (aí elas nunca chegariam juntas na frente).
  function doShuffle() {
    const all = [], lens = S.columns.map(c => c.length);
    S.columns.forEach(c => c.forEach(b => all.push(b)));
    if (all.length < 2) { toast('Nada para embaralhar', 1000); return; }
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
    if (!cols) { toast('Não deu para embaralhar agora', 1200); return; }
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
    save.boosters.shuffle--; persist();
    S.shake = 0.25; sfx('place'); toast('Fila embaralhada!', 900);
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
            save.boosters.grab--; persist(); closeHook();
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
      text: 'Acabou. Ganhe 1 assistindo a um anúncio ou compre com moedas.',
      buttons: [
        { label: '📺 Assistir anúncio (+1)', cls: 'ad', onClick: async () => {
          hideModal();
          if (await ad('booster_' + kind)) { save.boosters[kind]++; persist(); toast(`+1 ${name}`, 1200); }
        } },
        { label: `Comprar por ${price} 🪙`, disabled: save.coins < price, onClick: () => {
          save.coins -= price; save.boosters[kind]++; persist(); hideModal();
        } },
        { label: 'Agora não', cls: 'ghost', onClick: hideModal },
      ],
    });
  }

  function offerLockedSlot() {
    const btns = [
      { label: '📺 Assistir e liberar vaga', cls: 'ad', onClick: async () => {
        hideModal();
        const st = S;
        if (await ad('vaga_bloqueada') && S === st && S && S.slots.length < S.maxSlots) { S.slots.push(null); layout(); toast('+1 vaga!', 1000); slotPopFx(); }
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
        if (k > 0) { toast('Só a caixa da frente (ou use o gancho)', 1200); return; }
        // grupo ligado: só sai quando todas as caixas dele estão na frente da fila
        // (o booster Pegar ignora essa regra e puxa o grupo inteiro)
        if (!groupReady(S.columns, box)) {
          S.shake = 0.35; sfx('err');
          toast('Caixas ligadas só saem juntas: libere a frente de todas elas', 1800);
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
    if (await ad('booster_' + kind)) { save.boosters[kind]++; persist(); refreshHud(); toast('+1 ' + BOOSTER_NAMES[kind], 1200); }
  }));
  $('#bannerClose').addEventListener('click', () => setMode(null));
  // pausa: continuar, som, música, recomeçar ou voltar ao início
  function openPause() {
    if (!S || S.state !== 'play') return;
    sfx('tap');
    const started = S.remaining < S.total || S.slots.some(Boolean);
    showModal({
      title: 'Pausa', text: 'Fase ' + S.n,
      buttons: [
        { label: '▶ Continuar', onClick: () => { sfx('tap'); hideModal(); } },
        { label: (save.sound ? '🔊 Efeitos: ligados' : '🔇 Efeitos: desligados'), cls: 'ghost', onClick: () => { toggleSound(); openPause(); } },
        { label: (save.music ? '🎵 Música: ligada' : '🎵 Música: desligada'), cls: 'ghost', onClick: () => { toggleMusic(); openPause(); } },
        { label: 'Recomeçar (−1 ❤️)', cls: 'ghost', onClick: () => { hideModal(); loseLife(); playLevel(S.n); } },
        { label: started ? 'Sair para o início (−1 ❤️)' : 'Sair para o início', cls: 'ghost', onClick: () => { hideModal(); if (started) loseLife(); goHub(); } },
      ],
    });
  }
  $('#btnPause').addEventListener('click', openPause);
  function toggleSound() { save.sound = !save.sound; Sound.setSfx(save.sound); persist(); sfx('tap'); }
  function toggleMusic() { save.music = !save.music; Sound.setMusic(save.music); persist(); sfx('tap'); }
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
    cvs.style.width = CW + 'px'; cvs.style.height = CH + 'px';
    if (!S) return;
    const top = 64, bottom = 96;
    const avail = Math.max(300, CH - top - bottom);
    const holeSpace = 30;   // formigueiro fica na madeira, acima do pano
    // tela deitada (computador/tablet): tabuleiro grande à esquerda, vagas e fila à direita.
    // tela em pé (celular): tabuleiro em cima ocupando a largura toda.
    const wide = false; // jogo é de celular: sempre em pé (tabuleiro em cima, vagas e fila embaixo)
    let vw, ox, boardW, boardH, boardX, boardY, slotsH, queueH, uiTop;
    if (wide) {
      vw = Math.min(520, CW * 0.42); boardW = Math.min(CW - vw - 48, avail * 1.15);
      const total = boardW + 32 + vw, x0 = (CW - total) / 2;
      boardX = x0; boardY = top; boardH = avail;
      ox = x0 + boardW + 32;
      slotsH = Math.min(90, avail * 0.2); queueH = avail - slotsH; uiTop = top;
    } else {
      vw = Math.min(CW, 560); ox = (CW - vw) / 2;
      boardH = avail * 0.6; slotsH = avail * 0.13; queueH = avail * 0.27;
      boardW = vw; boardX = ox; boardY = top; uiTop = top + boardH;
    }
    const cs = Math.max(5, Math.min(14, Math.floor(Math.min((boardW - 6) / S.GW, (boardH - holeSpace - 10) / S.GH))));
    L.cs = cs; L.bw = cs * S.GW; L.bh = cs * S.GH;
    L.bx = boardX + (boardW - L.bw) / 2; L.by = boardY + holeSpace + 10 + (boardH - holeSpace - 10 - L.bh) / 2;
    // tabuleiro alinhado ao pixel da tela (posição quebrada deixa os cubos borrados)
    L.bx = Math.round(L.bx * DPR) / DPR; L.by = Math.round(L.by * DPR) / DPR;
    L.ox = ox; L.vw = vw; L.wide = wide;
    L.ss = Math.floor(Math.min((vw - 16) / Math.min(S.maxSlots, S.slots.length + 1) - 7, slotsH - 6, 76));
    L.slotY = uiTop + (slotsH - L.ss) / 2;
    L.qy = uiTop + slotsH + 4;
    const C = Math.max(1, S.columns.length);
    L.colW = Math.min(100, (vw - 24) / C);
    L.boxH = Math.floor(Math.min(62, (queueH - 10) / 3.9));
    L.boxW = Math.floor(Math.min(L.colW - 12, L.boxH * 1.3));
    L.qx = ox + (vw - L.colW * C) / 2;
    // fileiras inteiras + meia fileira cortada embaixo (mostra só um pedaço da próxima)
    L.visible = Math.max(1, Math.floor((queueH - L.boxH * 0.55) / (L.boxH + 6)));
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
    return { x: L.bx + (c.x + 0.5) * L.cs, y: L.by - 17 };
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
    const gap = dp(Math.max(1, s * 0.08)), lip = dp(s * 0.13), hl = dp(s * 0.09), hg = px(gap / 2);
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

  // formiga vista de cima: abdômen, tórax e cabeça na cor da caixa, contorno escuro,
  // 6 patas que alternam (andar de verdade), antenas e olhos. Virada para +x.
  function drawAnt(x, y, s, col, ang, leg, moving) {
    const dark = shade(col, -0.65), lw = Math.max(1.2, s * 0.12);
    ctx.save();
    ctx.translate(x, y);
    // sombra
    ctx.fillStyle = 'rgba(40,20,5,.22)';
    ctx.beginPath(); ctx.ellipse(s * 0.1, s * 0.35, s * 1.15, s * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(ang);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = dark; ctx.lineWidth = lw * 1.2;
    // patas: trípode alternado (1ª e 3ª de um lado com a 2ª do outro)
    const ph = moving ? leg : 0;
    for (let j = -1; j <= 1; j++) {
      for (const side of [-1, 1]) {
        const sw = Math.sin(ph + (j === 0 ? Math.PI : 0) + (side > 0 ? Math.PI : 0)) * s * 0.3;
        const bx = j * s * 0.22;
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx + j * s * 0.25 + sw * 0.5, side * s * 0.5);
        ctx.lineTo(bx + j * s * 0.55 + sw, side * s * 0.95);
        ctx.stroke();
      }
    }
    // antenas
    ctx.lineWidth = lw * 0.8;
    for (const side of [-1, 1]) {
      const wig = moving ? Math.sin(leg * 0.7 + side) * s * 0.08 : 0;
      ctx.beginPath(); ctx.moveTo(s * 0.75, side * s * 0.12);
      ctx.quadraticCurveTo(s * 1.05, side * s * 0.45 + wig, s * 1.3, side * s * 0.38 + wig); ctx.stroke();
    }
    // corpo
    ctx.strokeStyle = dark; ctx.lineWidth = lw;
    const part = (cx, rx, ry, fill) => { ctx.beginPath(); ctx.ellipse(cx, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); ctx.stroke(); };
    // cabeça e tórax marrom-escuro (formiga de verdade); o abdômen leva a cor da caixa
    // corpo inteiro na cor da caixa, com contorno escuro (fica legível até a formiga branca)
    part(-s * 0.62, s * 0.5, s * 0.42, col);
    part(0, s * 0.27, s * 0.23, shade(col, -0.1));
    part(s * 0.56, s * 0.36, s * 0.34, col);
    // brilho e olhos
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    ctx.beginPath(); ctx.ellipse(-s * 0.78, -s * 0.15, s * 0.2, s * 0.1, -0.3, 0, Math.PI * 2); ctx.fill();
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * 0.7, side * s * 0.15, s * 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(s * 0.75, side * s * 0.15, s * 0.07, 0, Math.PI * 2); ctx.fill();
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
        for (let x = 0; x <= CW; x += 40) w.lineTo(x, yy + Math.sin(x * 0.02 + k) * 2);
        w.stroke();
      }
    }
  }

  // ---- toalha xadrez do tabuleiro (gerada uma vez por tamanho) ----
  // Toalha e cubos são desenhados DIRETO na tela a cada quadro (como as formigas).
  // Copiar uma imagem pronta para a tela deixava tudo borrado no iPhone.
  let clothCv = null;   // (não usado mais; mantido para o reset do layout)
  function paintCloth(X, Y) {
    const bw = L.bw, bh = L.bh, cs = L.cs, c = ctx;
    const R = cs * 0.6;
    c.save();
    c.beginPath(); c.moveTo(X + R, Y); c.arcTo(X + bw, Y, X + bw, Y + bh, R); c.arcTo(X + bw, Y + bh, X, Y + bh, R); c.arcTo(X, Y + bh, X, Y, R); c.arcTo(X, Y, X + bw, Y, R); c.closePath();
    c.save(); c.clip();
    c.fillStyle = '#f5f2e6'; c.fillRect(X, Y, bw, bh);
    const sq = Math.max(16, cs * 3);
    c.fillStyle = 'rgba(140,175,125,.12)';
    for (let x = 0; x < bw; x += sq * 2) c.fillRect(X + x, Y, Math.min(sq, bw - x), bh);
    for (let y = 0; y < bh; y += sq * 2) c.fillRect(X, Y + y, bw, Math.min(sq, bh - y));
    c.restore();
    c.strokeStyle = 'rgba(90,120,80,.45)'; c.lineWidth = 1.2; c.setLineDash([4, 3]);
    c.beginPath(); c.moveTo(X + R + 3, Y + 3); c.arcTo(X + bw - 3, Y + 3, X + bw - 3, Y + bh - 3, R); c.arcTo(X + bw - 3, Y + bh - 3, X + 3, Y + bh - 3, R); c.arcTo(X + 3, Y + bh - 3, X + 3, Y + 3, R); c.arcTo(X + 3, Y + 3, X + bw - 3, Y + 3, R); c.stroke();
    c.restore();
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
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (!woodCv || woodCv.width !== cvs.width || woodCv.height !== cvs.height) buildWood();
    ctx.drawImage(woodCv, 0, 0, CW, CH);
    if (screen !== 'game' || !S) { drawHub(); drawConfetti(); return; }
    const { cs, bx, by, bw, bh } = L;

    // toalha xadrez (verde-sálvia) com sombra e borda costurada
    ctx.fillStyle = 'rgba(60,30,10,.28)'; rr(bx + 3, by + 6, bw, bh, cs * 0.6); ctx.fill();
    paintCloth(bx, by);

    // cubos (direto na tela, alinhados ao pixel)
    if (S.intro != null && S.intro < INTRO_T) drawBoardIntro();
    else paintGrid(S.grid, bx, by);
    if (S.state === 'won') drawWinPicture();

    // formigueiro: buraco de terra na borda de cima
    const h = holePos();
    const hr = Math.max(16, Math.min(cs * 1.8, 26));
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(h.x + 2, h.y + 4, hr + 4, hr * 0.55 + 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a5a32'; ctx.beginPath(); ctx.ellipse(h.x, h.y, hr + 3, hr * 0.55 + 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5b3a1f'; ctx.beginPath(); ctx.ellipse(h.x, h.y, hr, hr * 0.52, 0, 0, Math.PI * 2); ctx.fill();
    const hg = ctx.createRadialGradient(h.x, h.y + hr * 0.1, 1, h.x, h.y, hr * 0.85);
    hg.addColorStop(0, '#0d0804'); hg.addColorStop(1, '#3a2412');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.ellipse(h.x, h.y + 2, hr * 0.8, hr * 0.4, 0, 0, Math.PI * 2); ctx.fill();

    // progresso
    const prog = S.total ? 1 - S.remaining / S.total : 1;
    rr(bx, by + bh + 6, bw, 6, 3); ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fill();
    rr(bx, by + bh + 6, Math.max(6, bw * prog), 6, 3); ctx.fillStyle = '#5ccf6a'; ctx.fill();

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
    $('#hub').hidden = on; $('#tabbar').hidden = on;
    if (on) { $('#shop').hidden = true; $('#colecao').hidden = true; $('#banner').hidden = true; }
    if (!on) $('#hook').hidden = true;
    $('#winCard').hidden = true;
  }
  function goGame(n) {
    sfx('whoosh');
    fade(() => { screen = 'game'; setGameUi(true); startLevel(n); });
  }
  function goHub(bump) {
    sfx('whoosh');
    fade(() => {
      showHubNow();
      if (bump) {
        const b = $('#btnPlay'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
        setTimeout(() => b.classList.remove('bump'), 700);
        confettiBurst(70);
      }
    });
  }
  function showHubNow() {
    screen = 'hub'; S = null; hideModal(); setMode(null);
    setGameUi(false); setTab('hub');
    hub.cv = null; hub.popAt = hub.t;
    refreshHud();
  }
  function setTab(name) {
    $('#shop').hidden = name !== 'shop';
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
      title: 'Ajustes', text: '',
      buttons: [
        { label: (save.sound ? '🔊 Efeitos: ligados' : '🔇 Efeitos: desligados'), cls: 'ghost', onClick: () => { toggleSound(); openSettings(); } },
        { label: (save.music ? '🎵 Música: ligada' : '🎵 Música: desligada'), cls: 'ghost', onClick: () => { toggleMusic(); openSettings(); } },
        { label: 'Fechar', onClick: hideModal },
      ],
    });
  }
  $('#btnGear').addEventListener('click', openSettings);

  // prévia do desenho da fase atual numa plaquinha, com formigas andando em volta
  function buildHub() {
    const cfg = levelConfig(save.level);
    const rows = cfg.rows.slice(2, -2).map(r => r.slice(2, -2));
    const W = rows[0].length, H = rows.length;
    const top = 150, bottom = CH - 240, side = CW < 560 ? 76 : (CW - 400) / 2;
    const pw = Math.max(120, CW - side * 2), ph = Math.max(120, bottom - top);
    const cs = Math.max(3, Math.min(12, Math.floor(Math.min((pw - 24) / W, (ph - 24) / H))));
    const pad = Math.round(Math.max(8, cs * 1.4)), w = W * cs + pad * 2, h = H * cs + pad * 2;
    // A plaquinha é desenhada direto na tela a cada quadro (como as formigas), sem imagem
    // pronta no meio: no iPhone a cópia da imagem pronta saía borrada.
    const cols = new Set();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (rows[y][x] !== '.') cols.add(cfg.pal[rows[y][x]]);
    hub.pal = cfg.pal; hub.cv = true; hub.rows = rows; hub.W = W; hub.H = H; hub.cs = cs; hub.pad = pad;
    hub.w = w; hub.h = h; hub.cw = CW; hub.ch = CH; hub.level = save.level; hub.dpr = DPR;
    hub.rect = { x: Math.round((CW - w) / 2), y: Math.round(top + (ph - h) / 2), w, h };
    const pal = [...cols];
    hub.ants = Array.from({ length: 6 }, (_, i) => ({ u0: i / 6 + Math.random() * 0.05, col: pal[Math.floor(Math.random() * pal.length)] || '#e5484d' }));
    // etiqueta de dificuldade e tamanho
    const D = cfg.D, d = $('#hubDiff');
    const [txt, cls] = D < 0.3 ? ['Fácil', 'easy'] : D < 0.6 ? ['Normal', 'normal'] : D < 0.85 ? ['Difícil', 'hard'] : ['Muito difícil', 'vhard'];
    d.textContent = txt; d.className = 'diff ' + cls;
    $('#hubCubes').textContent = countCubes(cfg.rows) + ' blocos';
  }
  // plaquinha rosa com xadrez e o desenho da fase, em coordenadas da tela (cubos alinhados ao pixel)
  function paintHubPlate(X, Y) {
    const { w, h, cs, pad, rows, W, H } = hub, R = Math.min(18, pad * 1.4);
    ctx.fillStyle = '#f6e7e2'; rr(X, Y, w, h, R); ctx.fill();
    ctx.save(); rr(X, Y, w, h, R); ctx.clip();
    const sq = Math.max(10, cs * 3); ctx.fillStyle = 'rgba(229,140,150,.16)';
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
        a.push(X + pad + x * cs, Y + pad + y * cs);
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
  function buildCollection() {
    const { byCat } = collectionIndex();
    $('#colOpen').hidden = true; $('#colHome').hidden = false;
    const list = $('#colCats'); list.innerHTML = '';
    let doneAll = 0, totalAll = 0;
    COLLECTIONS.forEach((cat, k) => {
      const lv = byCat.get(cat.id); if (!lv.length) return;
      const done = lv.filter(L => L < save.level).length;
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
    const lv = collectionIndex().byCat.get(cat.id);
    const done = lv.filter(L => L < save.level).length;
    $('#colHome').hidden = true; $('#colOpen').hidden = false;
    $('#colTitle').textContent = cat.icon + ' ' + cat.name;
    $('#colOpenSub').textContent = `${done} de ${lv.length} concluídos`;
    const grid = $('#colGrid'); grid.innerHTML = '';
    $('#colecao').scrollTop = 0;
    const id = ++colRenderId, pending = [];
    const albums = collectionAlbums(cat.id, lv);
    albums.forEach((al, ai) => {
      const got = al.filter(L => L < save.level).length;
      if (albums.length > 1) {
        const h = document.createElement('div');
        h.className = 'album-head' + (got === al.length ? ' done' : '');
        h.innerHTML = `<b>Álbum ${ai + 1}</b><span class="cat-bar"><i style="width:${(got / al.length * 100).toFixed(1)}%"></i></span><span class="cat-num">${got} de ${al.length}</span>`;
        grid.appendChild(h);
      }
      al.forEach((L, k) => {
        const card = document.createElement('div');
        card.style.animationDelay = Math.min(k, 20) * 20 + 'ms';
        if (L < save.level) {
          card.className = 'col-card';
          card.textContent = 'Fase ' + L;
          pending.push([card, L]);
        } else {
          card.className = 'col-card locked';
          card.innerHTML = '<div class="lock">🔒</div>';
          card.appendChild(document.createTextNode('Fase ' + L));
        }
        grid.appendChild(card);
      });
    });
    // miniaturas desenhadas aos poucos (não trava a tela em categorias grandes)
    const step = () => {
      if (id !== colRenderId) return;
      for (let n = 0; n < 8 && pending.length; n++) {
        const [card, L] = pending.shift(), cfg = levelConfig(L);
        const rows = cfg.rows.slice(2, -2).map(r => r.slice(2, -2));
        const px = 3, cv = document.createElement('canvas');
        cv.width = rows[0].length * px; cv.height = rows.length * px;
        const c = cv.getContext('2d');
        rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] !== '.') { c.fillStyle = cfg.pal[r[x]] || COLORS[r[x]]; c.fillRect(x * px, y * px, px - 0.5, px - 0.5); } });
        card.textContent = cfg.name || 'Fase ' + L;
        card.title = 'Fase ' + L;
        card.prepend(cv);
      }
      if (pending.length) setTimeout(step, 16);
    };
    step();
  }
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

  // ================= UI =================
  function refreshHud() {
    $('#lvl').textContent = 'Fase ' + (S ? S.n : save.level);
    const coinsHtml = '<i class="coin"></i>' + (save.coins - coinHold);
    const livesTxt = '❤️ ' + save.lives + (save.lives < MAX_LIVES && save.livesAt ? ' · ' + fmtTime(save.livesAt - Date.now()) : (save.lives >= MAX_LIVES ? ' Cheio' : ''));
    $('#coins').innerHTML = coinsHtml; $('#hubCoins').innerHTML = coinsHtml;
    $('#lives').textContent = livesTxt; $('#hubLives').textContent = livesTxt;
    $('#btnPlayTxt').textContent = 'Fase ' + save.level;
    const tl = turboLeft();
    $('#btnSpeed').textContent = tl > 0 ? '⏩ ' + fmtTime(turboLeft()) : '⏩📺';
    $('#btnSpeed').classList.toggle('on', tl > 0 || !!(S && S.auto));
    document.querySelectorAll('#boosters button').forEach(el => {
      const n = save.boosters[el.dataset.b];
      const bd = el.querySelector('.bd');
      bd.textContent = n > 0 ? n : '📺';
      bd.classList.toggle('adbadge', n <= 0);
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
      el.textContent = b.label;
      if (b.sub) { const s = document.createElement('small'); s.textContent = b.sub; el.appendChild(s); }
      if (b.cls) el.className = b.cls;
      if (b.disabled) el.disabled = true;
      el.onclick = b.onClick;
      box.appendChild(el);
    }
    m.hidden = false;
  }
  function hideModal() { $('#modal').hidden = true; if (S) S.paused = false; }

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
  Sound.setSfx(save.sound); Sound.setMusic(save.music);
  ['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, unlockAudio, { passive: true }));
  document.addEventListener('click', e => { if (e.target.closest('#hub button, #tabbar button, #modal button')) sfx('tap'); });

  // ================= START =================
  let lastT = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    if (screen === 'game') update(dt);
    updateConfetti(dt);
    hub.t += dt;
    draw();
    requestAnimationFrame(frame);
  }
  layout();
  tickLives();
  showHubNow();
  requestAnimationFrame(frame);

  // para testes no console
  window.__game = {
    // usado só para montar fases.js: gera a fase do jeito normal e devolve compactada
    buildLevelData(n) {
      const keep = typeof PRE_LEVELS !== 'undefined' ? PRE_LEVELS[n] : undefined;
      if (keep) delete PRE_LEVELS[n];
      startLevel(n);
      if (keep) PRE_LEVELS[n] = keep;
      return encodeLevel(S.cfg.rows, S.cfg.slots || BASE_SLOTS, S.columns, S.slots.length);
    },
    get S() { return S; }, L, startLevel, queueRect, slotRect, continueAfterLose, update, draw, save: () => save };
})();
