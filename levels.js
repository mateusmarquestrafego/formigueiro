'use strict';
// ============================================================
//  Fases: desenhos em pixel art + gerador de caixas que SEMPRE
//  tem solução.
// ============================================================

const COLORS = {
  R: '#e5484d', // vermelho
  B: '#3e8ef7', // azul
  G: '#46a758', // verde
  Y: '#f5c518', // amarelo
  P: '#8e4ec6', // roxo
  O: '#f76b15', // laranja
  W: '#f2efe8', // branco
  K: '#3a3a48', // grafite
  S: '#e8b98a', // bege
  T: '#12a594', // turquesa
  M: '#e93d82', // rosa
  N: '#8d5b3e', // marrom
};
const PROC_KEYS = ['R', 'B', 'G', 'Y', 'P', 'O', 'T', 'M', 'K', 'N'];

// Desenhos feitos à mão ('.' = vazio). Cada letra é uma cor de COLORS.
const ARTS = [
  { name: 'Coração', rows: [
    '.KKK...KKK.',
    'KRRRK.KRRRK',
    'KRWRRKRRRRK',
    'KRWRRRRRRRK',
    'KRRRRRRRRRK',
    '.KRRRRRRRK.',
    '..KRRRRRK..',
    '...KRRRK...',
    '....KRK....',
    '.....K.....',
  ] },
  { name: 'Flor', rows: [
    '....PPP....',
    '..PPPPPPP..',
    '.PPPYYYPPP.',
    '.PPYYOYYPP.',
    '.PPYOOOYPP.',
    '.PPYYOYYPP.',
    '.PPPYYYPPP.',
    '..PPPPPPP..',
    '.....G.....',
    '..GG.G.GG..',
    '...GGGGG...',
    '.....G.....',
  ] },
  { name: 'Peixe', rows: [
    '....BBBBB....',
    '..BBBBBBBBB.O',
    '.BBWKBBBBBBOO',
    'BBBKKBBYBBOOO',
    'BBBBBBBYBBOOO',
    '.BBBBBBYBBBOO',
    '..BBBBBBBBB.O',
    '....BBBBB....',
  ] },
  { name: 'Cogumelo', rows: [
    '....RRRR....',
    '..RRRRRRRR..',
    '.RRWWRRRWWR.',
    '.RWWWRRRWWR.',
    'RRRWRRRRRRRR',
    'RRRRRRWWRRRR',
    'RWWRRRWWRRWR',
    '.RRRRRRRRRR.',
    '....SSSS....',
    '....KSSK....',
    '....SSSS....',
    '...SSSSSS...',
  ] },
];

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleArr(a, rng) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Desenho simétrico em camadas (as cores de fora precisam sair antes das de dentro).
function proceduralArt(rng, n, nColors) {
  // o fundo também é feito de cubos (imagem cheia, sem buracos)
  const bg = rng() < 0.5 ? 'W' : 'S';
  const keys = shuffleArr(PROC_KEYS.slice(), rng).slice(0, nColors);
  const half = Math.ceil(n / 2), c = (n - 1) / 2;
  const mode = Math.floor(rng() * 3); // 0 círculo, 1 quadrado, 2 losango
  const cells = [];
  for (let y = 0; y < n; y++) {
    cells.push([]);
    for (let x = 0; x < half; x++) {
      const dx = Math.abs(x - c) / (c + 0.5), dy = Math.abs(y - c) / (c + 0.5);
      let d = mode === 0 ? Math.hypot(dx, dy) : mode === 1 ? Math.max(dx, dy) * 0.97 : (dx + dy) * 0.72;
      d += (rng() - 0.5) * 0.22;
      let k;
      if (d > 1.0) k = bg;
      else {
        let band = Math.min(nColors - 1, Math.floor(d * nColors));
        if (rng() < 0.07) band = Math.floor(rng() * nColors);
        k = keys[nColors - 1 - band];
      }
      cells[y].push(k);
    }
  }
  return cells.map(r => {
    const full = r.slice();
    for (let x = half; x < n; x++) full.push(r[n - 1 - x]);
    return full.join('');
  });
}

// ------------------------------------------------------------
//  Dificuldade em ONDAS: sobe com o tempo, mas alterna fases puxadas e fases de
//  respiro, com alguns "picos" cedo (fase 3, 7...) para surpreender.
//  Devolve um número de 0 (muito fácil) a 1 (muito difícil).
// ------------------------------------------------------------
// A cada 5 fases vem uma "Muito difícil" e a seguinte é sempre fácil. As outras são sorteadas
// entre fácil, média e difícil. O sorteio usa o número da fase como semente,
// então cada fase tem sempre a mesma dificuldade (mesmo jogando de novo).
// As 10 primeiras são escolhidas à mão (START_LEVELS).
// Começo suave (fases 1 a 10): dificuldade escolhida à mão, uma novidade por vez.
// 1–2 tocar na caixa · 3 vaga extra · 4 caixas escondidas · 5 embaralhar · 6 caixas ligadas ·
// 7 gancho · 8 ímã · 9 junta tudo · 10 primeira "Muito difícil".
const START_LEVELS = {
  1: { D: 0.04 },
  2: { D: 0.08, colors: 6 },
  3: { D: 0.14, colors: 8 },
  4: { D: 0.20, colors: 9, hidden: 0.3 },
  5: { D: 0.36, colors: 11, hidden: 0, links: 0 },
  6: { D: 0.20, colors: 9, links: 0.12, groupMax: 2 },
  7: { D: 0.42, colors: 12, hidden: 0.08, links: 0.04, groupMax: 2 },
  8: { D: 0.22, colors: 10, links: 0, disorder: 0.03 },
  9: { D: 0.52, colors: 13 },
  10: { D: 0.92, slots: 4, groupMax: 2 },
};
function levelDifficulty(L) {
  if (START_LEVELS[L]) return START_LEVELS[L].D;
  const r = mulberry32(L * 104729 + 7);
  const roll = r(), x = r();
  if (isBoss(L)) return 0.87 + x * 0.10;      // muito difícil
  if (L % 5 === 1) return 0.08 + x * 0.20;    // respiro depois da muito difícil
  if (roll < 0.25) return 0.08 + x * 0.21;    // fácil
  if (roll < 0.65) return 0.35 + x * 0.24;    // média
  return 0.61 + x * 0.20;                     // difícil
}
// "Muito difícil 🔥": números fixos (10, 15, 20, 25...), iguais para todo mundo, moedas em dobro
const isBoss = L => L >= 10 && L % 5 === 0;
// fila das muito difíceis: vitória esperada do jogador médio, peso da vitória contra o
// "travar perto do fim", bagunça do final, quantas filas experimenta,
// quantas trocas tenta a partir de que ponto da fila e vitória aceitável
const BOSS = { target: 0.22, w: 2, late: 4, tries: 25, swaps: 120, from: 0.45, ok: 0.4 };

// Meta de blocos de cada fase. Começo (até a 20): ~260 a ~700. Depois: no mínimo ~540,
// crescendo com o tempo até 1200, com variação de uma fase para outra.
const ART_MAX_W = 46, ART_MAX_H = 42;   // maior desenho pronto (com fundo) que cabe no pano
function countCubes(rows) { let n = 0; for (const r of rows) for (const ch of r) if (ch !== '.') n++; return n; }
function targetCubes(L) {
  const a = mulberry32(L * 92821 + 5)();
  if (L <= 20) return Math.round(260 + (L - 2) * 16 + a * 140);
  const base = 540 + Math.min(380, (L - 20) * 0.8);
  return Math.round(Math.min(1200, base + a * 320));
}

// ================= COLEÇÃO POR CATEGORIA =================
// Cada fase pertence a uma categoria da coleção (pelo tema do desenho). Barato: não
// desenha nada, só descobre qual desenho a fase usa.
const COLLECTIONS = [
  { id: 'comidas',   name: 'Frutas e Comidas', icon: '🍎' },
  { id: 'doces',     name: 'Doces',            icon: '🧁' },
  { id: 'animais',   name: 'Animais',          icon: '🐱' },
  { id: 'aves',      name: 'Pássaros',         icon: '🐦' },
  { id: 'mar',       name: 'Fundo do Mar',     icon: '🐠' },
  { id: 'insetos',   name: 'Borboletas e Insetos', icon: '🦋' },
  { id: 'flores',    name: 'Flores',           icon: '🌸' },
  { id: 'plantas',   name: 'Cactos e Plantas', icon: '🌵' },
  { id: 'natureza',  name: 'Árvores e Natureza', icon: '🌳' },
  { id: 'espaco',    name: 'Espaço',           icon: '🪐' },
  { id: 'ceu',       name: 'Céu e Balões',     icon: '🎈' },
  { id: 'quadros',   name: 'Quadros Famosos',  icon: '🖼️' },
  { id: 'magia',     name: 'Magia',            icon: '🧪' },
  { id: 'joias',     name: 'Joias',            icon: '💎' },
  { id: 'mandalas',  name: 'Mandalas',         icon: '🔆' },
  { id: 'monstros',  name: 'Monstrinhos',      icon: '👾' },
  { id: 'objetos',   name: 'Casa e Objetos',   icon: '🏠' },
];
const THEME_TO_COLLECTION = {
  Comidas: 'comidas', Doces: 'doces', Animais: 'animais', Aves: 'aves', Mar: 'mar', Insetos: 'insetos',
  Flores: 'flores', Plantas: 'plantas', Natureza: 'natureza', 'Espaço': 'espaco', 'Céu': 'ceu',
  Quadros: 'quadros', Magia: 'magia', Brilhos: 'joias', Mandalas: 'mandalas', Monstrinhos: 'monstros',
  Objetos: 'objetos', Tutorial: 'objetos',
};
// desenhos feitos à mão que combinam mais com outra categoria
const NAME_TO_COLLECTION = {
  'Joaninha': 'insetos', 'Borboleta': 'insetos', 'Peixe-palhaço': 'mar', 'Foguete': 'espaco',
  'Cogumelo': 'natureza', 'Xícara de café': 'comidas', 'Sorvete': 'doces', 'Coração': 'objetos',
};
function levelArtInfo(L) {
  if (L === 1) return { name: 'Coração', theme: 'Tutorial' };
  const lib = typeof ART_LIBRARY !== 'undefined' ? ART_LIBRARY : [];
  const order = typeof ART_ORDER !== 'undefined' ? ART_ORDER : lib.map(a => a.name);
  const firstGen = 2 + order.length;
  const art = L >= firstGen && typeof generatedArt === 'function' ? generatedArt(L, firstGen) : (lib.find(a => a.name === order[L - 2]) || lib[0] || {});
  return { name: art.name, theme: art.theme };
}
// casas de pano vazio em volta de cada desenho (além da trilha da borda)
const LEVEL_PAD = 2;

function levelCollection(L) {
  const a = levelArtInfo(L);
  return NAME_TO_COLLECTION[a.name] || THEME_TO_COLLECTION[a.theme] || 'objetos';
}

// ================= CORES BEM DIFERENTES =================
// A luz e a sombra automáticas criam tons muito parecidos (verde e verde-musgo, branco e
// branco-claro), e cada tom é uma cor do jogo, com caixas próprias. Aqui, em cada fase,
// as cores parecidas demais são empurradas para longe uma da outra (no espaço Lab, que
// mede a diferença como o olho vê), preferindo mudar o claro/escuro. As cores que já são
// diferentes não mudam. Só muda o tom: o desenho, as caixas e a dificuldade são iguais.
const COLOR_MIN_DIST = 38;
function _hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function _toLab(h) {
  const lin = v => { v /= 255; return v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92; };
  const [r, g, b] = _hexRgb(h).map(lin);
  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047, y = r * 0.2126 + g * 0.7152 + b * 0.0722, z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const f = t => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
function _labHex([L, a, b]) {
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
  const fi = t => (t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787);
  const x = fi(fx) * 0.95047, y = fi(fy), z = fi(fz) * 1.08883;
  const un = v => { v = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055; return Math.round(Math.max(0, Math.min(1, v)) * 255); };
  return '#' + [x * 3.2406 - y * 1.5372 - z * 0.4986, -x * 0.9689 + y * 1.8758 + z * 0.0415, x * 0.0557 - y * 0.2040 + z * 1.0570].map(un).map(v => v.toString(16).padStart(2, '0')).join('');
}
function distinctPalette(hexes, T = COLOR_MIN_DIST) {
  let P = hexes.map(_toLab);
  for (let it = 0; it < 80; it++) {
    let moved = false;
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const p = P[i], q = P[j];
      let d = [p[0] - q[0], p[1] - q[1], p[2] - q[2]], n = Math.hypot(d[0], d[1], d[2]);
      if (n >= T) continue;
      moved = true;
      if (n < 0.5) { d = [p[0] > 50 ? -1 : 1, 0, 0]; n = 1; }
      const k = ((T - n) / 2) * 0.5 / n, w = [1.6, 1, 1];
      for (let c = 0; c < 3; c++) { p[c] += d[c] * k * w[c]; q[c] -= d[c] * k * w[c]; }
    }
    P = P.map(p => { p[0] = Math.max(8, Math.min(96, p[0])); return _toLab(_labHex(p)); });
    if (!moved) break;
  }
  return P.map(_labHex);
}
// paleta da fase: letra -> cor (já separada)
function levelPalette(rows) {
  const keys = [...new Set(rows.join('').replace(/\./g, ''))];
  const out = distinctPalette(keys.map(k => COLORS[k]));
  const pal = {};
  keys.forEach((k, i) => { pal[k] = out[i]; });
  return pal;
}

function startOverrides(L) {
  if (!START_LEVELS[L]) return {};
  const { D, colors, ...rest } = START_LEVELS[L];
  return { slots: 5, ...rest };
}
// ================= DESAFIO DO DIA =================
// Fase número 10000 + mês*100 + dia (dia.js). Usa o desenho já conferido de uma das 1000 fases
// (às vezes espelhado) com uma fila própria, extrema e verificada pelo robô.
const DAY_BASE = 10000;
const dayLevel = (m, d) => DAY_BASE + m * 100 + d;
function dayConfig(L) {
  const src = DAILY_SRC[L], flip = src < 0, g = levelConfig(Math.abs(src));
  const rows = flip ? g.rows.map(r => r.split('').reverse().join('')) : g.rows;
  return { ...g, L, rows, rng: mulberry32(L * 7919 + 13), D: 0.97, columns: 5, slots: 3, groupMax: 3, hidden: 0.4, disorder: 0.68, late: BOSS.late, links: 0.2, target: 0.06, day: true,
    boxMin: Math.max(3, Math.round(g.boxMin)), boxMax: Math.max(8, Math.round(g.boxMax)) };
}
// ================= MAPAS DO X1 =================
// 20000 + rank*100 + número (x1mapas.js): 20101 = Bronze, 20201 = Prata, 20301 = Ouro, 20401 = Diamante, 20501 = Lenda.
// Desenho menor que o das fases (partida de 1 a 2 min e meio) e gravado pronto: tem que ser idêntico nos dois aparelhos.
// O rank muda o quanto é fácil travar, nunca o tamanho. win = chance de vencer de um jogador médio, sem recomeçar.
const X1_BASE = 20000;
const X1_NIVEL = [
  { win: 0.92, D: 0.1, slots: 5, columns: 4, hidden: 0.03, disorder: 0.1, links: 0 },
  { win: 0.74, D: 0.32, slots: 5, columns: 4, hidden: 0.12, disorder: 0.26, links: 0.05 },
  { win: 0.52, D: 0.6, slots: 4, columns: 4, hidden: 0.24, disorder: 0.42, links: 0.1 },
  { win: 0.3, D: 0.78, slots: 4, columns: 5, hidden: 0.33, disorder: 0.55, links: 0.16, late: 4, target: 0.3 },
  { win: 0.12, D: 0.92, slots: 3, columns: 5, hidden: 0.4, disorder: 0.68, links: 0.2, late: 4, target: 0.1 },
];
function x1Config(L) {
  const m = X1_MAPS[L], v = X1_NIVEL[Math.floor((L - X1_BASE) / 100) - 1], rows = m.r.split('/'), cubes = countCubes(rows), cores = new Set(rows.join('').replace(/\./g, '')).size;
  if (typeof ART_COLORS !== 'undefined') Object.assign(COLORS, ART_COLORS);
  for (const ch of new Set(rows.join(''))) { const k = ch.charCodeAt(0) - 0x3000; if (k > 0 && !COLORS[ch]) shadeKey(String.fromCharCode(k >> 2), k % 4 - 2, COLORS); }      // tons de luz e sombra
  const avg = Math.max(4, cubes / (cores * (2.3 + v.D * 1.5)));
  return { late: 0, ...v, L, rows, rng: mulberry32(L * 7919 + 13 + (m.s || 0)), name: m.n, theme: 'x1', pal: levelPalette(rows), groupMax: 2, boxMin: Math.max(2, Math.round(avg * 0.35)), boxMax: Math.max(5, Math.round(avg * 1.7)) };
}
function levelConfig(L, blocos) {      // blocos: tamanho pedido (só a ferramenta que monta os mapas do x1 usa)
  if (L > X1_BASE && typeof X1_MAPS !== 'undefined' && X1_MAPS[L]) return x1Config(L);
  if (L > DAY_BASE && typeof DAILY_SRC !== 'undefined' && DAILY_SRC[L]) return dayConfig(L);
  if (typeof ART_COLORS !== 'undefined') Object.assign(COLORS, ART_COLORS);
  const rng = mulberry32(L * 7919 + 13);
  const D = levelDifficulty(L);
  let rows, name, theme, styled = false;
  const lib = typeof ART_LIBRARY !== 'undefined' ? ART_LIBRARY : [];
  // fase 1: o coração em dobro (cada pixel vira 2x2 cubos) para já ter bastante bloco
  if (L === 1) { rows = ARTS[0].rows.map(r => r.replace(/K/g, '.')).flatMap(r => { const w = r.replace(/./g, ch => ch + ch); return [w, w]; }); name = ARTS[0].name; theme = 'Tutorial'; }
  else if (lib.length) {
    const order = typeof ART_ORDER !== 'undefined' ? ART_ORDER : lib.map(a => a.name);
    // primeiro a lista feita à mão; depois, desenhos gerados sem fim (artgen.js)
    const firstGen = 2 + order.length;
    const gen = L >= firstGen && typeof generatedArt === 'function';
    const art = gen ? generatedArt(L, firstGen) : (lib.find(a => a.name === order[L - 2]) || lib[0]);
    // tamanho do desenho pela META DE BLOCOS da fase (ver targetCubes): mede o desenho
    // pronto (com contorno) e reajusta a escala até chegar perto da meta, sem passar do
    // tamanho que cabe no pano do celular
    const tgt0 = blocos || targetCubes(L), base = art.draw(1), bw = base[0].length, bh = base.length;
    // estilo sorteado por fase (contorno, fundo, textura); quadros já têm moldura
    const st = artStyle(mulberry32(L * 31337 + 1), { noBg: art.theme === 'Quadros' || L <= 3 });
    const start = START_LEVELS[L];
    if (start && start.colors) st.maxColors = start.colors;
    const fit = () => {
      const tgt = st.bg ? Math.round(tgt0 * 1.3) : tgt0;   // o fundo também conta bloco: desenho não encolhe
      const extra = 2 * (st.bg ? st.bg.margin + 2 : 1);   // fundo e contorno somam casas
      const maxS = Math.min((ART_MAX_W - extra) / bw, (ART_MAX_H - extra) / bh);
      let s = Math.min(maxS, Math.sqrt(tgt / Math.max(1, countCubes(base)))), n = 0;
      for (let it = 0; it < 3; it++) {
        rows = stylizeArt(art.draw(s), COLORS, st);
        n = countCubes(rows);
        if (Math.abs(n - tgt) < tgt * 0.06) break;
        const s2 = Math.min(maxS, s * Math.sqrt(tgt / n));
        if (Math.abs(s2 - s) < 0.01) break;
        s = s2;
      }
      return n;
    };
    // desenho fino que não chega ao mínimo (bate na altura do pano): ganha uma placa de fundo
    const minCubes = blocos ? 200 : L <= 20 ? 200 : 500;
    if (fit() < minCubes && !st.bg && art.theme !== 'Quadros') {
      st.bg = { shape: 'rounded', pattern: 'checker', margin: 3, border: 'gold', pick: (L * 0.618) % 1 };
      fit();
    }
    styled = true;
    name = art.name; theme = art.theme;
  } else {
    rows = proceduralArt(rng, 12 + Math.floor(D * 14), 3 + Math.floor(D * 6));
  }
  // acabamento: contorno escuro, luz e sombra (vários tons da mesma cor)
  if (!styled && typeof stylizeArt === 'function') rows = stylizeArt(rows, COLORS);
  // margem de pano vazio em volta do desenho (as formigas andam por ali, bem visíveis)
  const PAD = LEVEL_PAD;
  {
    const w = rows[0].length + PAD * 2, blank = '.'.repeat(w), side = '.'.repeat(PAD);
    rows = [...Array(PAD).fill(blank), ...rows.map(r => side + r + side), ...Array(PAD).fill(blank)];
  }
  // desenho guardado pronto: igual em qualquer aparelho (ver FIXED_ART em fases.js)
  if (!blocos && typeof FIXED_ART !== 'undefined' && FIXED_ART[L]) rows = FIXED_ART[L].split('/');
  let cubes = 0;
  for (const r of rows) for (const ch of r) if (ch !== '.') cubes++;
  const colorsUsed = new Set(rows.join('').replace(/\./g, '')).size;
  // caixas grandes ficam mais tempo na vaga -> mais fácil travar
  const avg = Math.max(4, cubes / (colorsUsed * (2.3 + D * 1.5)));
  return {
    L, rows, rng, D, name, theme, pal: levelPalette(rows),
    columns: D < 0.12 ? 2 : D < 0.3 ? 3 : D < 0.75 ? 4 : 5,
    // vagas vazias: 3 a 5 por fase (menos vagas = mais apertado). Fase que não dá para
    // vencer assim ganha vaga extra na hora de gerar (ver startLevel em game.js).
    slots: isBoss(L) ? 3 : L <= 3 ? 5 : Math.max(3, Math.min(5, 5 - Math.round(D * 2.2 + (rng() - 0.5) * 1.2))),
    // tamanho máximo dos grupos de caixas ligadas
    // grupos de 2 ou 3 caixas (pedem 4 ou 5 vagas); de vez em quando, numa fase muito
    // difícil, um grupo de 4 (pede 6 vagas: é a fase que "requer mais")
    groupMax: L % 9 === 0 && D > 0.7 ? 4 : Math.min(3, 2 + Math.round(D * 1.2)),
    boxMin: Math.max(2, Math.round(avg * 0.35)),
    boxMax: Math.max(5, Math.round(avg * 1.7)),
    hidden: D < 0.3 ? 0 : Math.min(0.4, (D - 0.3) * 0.6),
    disorder: L <= 1 ? 0 : 0.05 + D * 0.65,
    late: isBoss(L) && L > 10 ? BOSS.late : 0,
    links: D < 0.25 ? 0 : Math.min(0.2, (D - 0.25) * 0.3),
    ...startOverrides(L),
  };
}

// ------------------------------------------------------------
//  REGRA DE VISÃO: as formigas andam pela trilha em volta da imagem e cada
//  uma só enxerga o PRIMEIRO cubo da linha/coluna à sua frente (de fora pra dentro).
// ------------------------------------------------------------
function firstInLine(grid, W, H, px, py, dx, dy) {
  while (px >= 0 && py >= 0 && px < W && py < H) {
    const i = py * W + px;
    if (grid[i] >= 0) return i;
    px += dx; py += dy;
  }
  return -1;
}

// Caminhos das formigas: elas andam pela borda (trilha em volta da imagem) e por
// qualquer espaço vazio ligado a ela, fazendo curvas. Um bloco pode ser pego se
// encosta (lado a lado) num desses lugares. Coordenadas da grade com a borda:
// (x+1, y+1) é o cubo (x, y) da imagem; a borda é x=0, y=0, x=GW-1, y=GH-1.
// sides = true (jogo): a borda de cima e a de baixo são só corredores; a formiga entra e
// sai do pano SÓ pelas laterais (esquerda/direita), como no jogo de referência.
function antBFS(g, W, H, sx, sy, sides) {
  const GW = W + 2, GH = H + 2, N = GW * GH;
  const dist = new Int32Array(N).fill(-1), prev = new Int32Array(N).fill(-1);
  const walk = (x, y) => x === 0 || y === 0 || x === GW - 1 || y === GH - 1 || g[(y - 1) * W + (x - 1)] < 0;
  const q = new Int32Array(N);
  let h = 0, t = 0;
  const s0 = sy * GW + sx;
  dist[s0] = 0; q[t++] = s0;
  while (h < t) {
    const cur = q[h++], x = cur % GW, y = (cur / GW) | 0;
    for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
      const n = ny * GW + nx;
      if (dist[n] >= 0 || !walk(nx, ny)) continue;
      // borda de cima/baixo <-> miolo: proibido (só entra pelos lados)
      if (sides && dy && nx > 0 && nx < GW - 1 && (y === 0 || y === GH - 1 || ny === 0 || ny === GH - 1)) continue;
      dist[n] = dist[cur] + 1; prev[n] = cur; q[t++] = n;
    }
  }
  return { dist, prev, GW, GH };
}

// todos os cubos que alguma formiga consegue alcançar agora
function visibleList(grid, W, H) {
  const { dist, GW } = antBFS(grid, W, H, 0, 0);
  const out = [];
  for (let i = 0; i < W * H; i++) {
    if (grid[i] < 0) continue;
    const cx = i % W + 1, cy = ((i / W) | 0) + 1;
    if (dist[cy * GW + cx - 1] >= 0 || dist[cy * GW + cx + 1] >= 0 || dist[(cy - 1) * GW + cx] >= 0 || dist[(cy + 1) * GW + cx] >= 0) out.push(i);
  }
  return out;
}

// Qual cubo da cor c a formiga vai buscar (mesma regra do jogo e do gerador):
// 1) o MAIS DE BAIXO entre os que ela alcança (pela borda ou por qualquer brecha vazia);
//    só sobe quando não sobrar nada alcançável mais embaixo;
// 2) na mesma altura: o de menor caminho a pé a partir da vaga de onde ela sai;
// 3) empate: o mais à esquerda.
// Devolve { i, cell, bfs } (cell = casa onde a formiga para, encostada no cubo) ou null.
function antPickPath(g, W, H, c, skip, entryX, sides) {
  const GW = W + 2, GH = H + 2;
  const ex = entryX == null ? Math.floor(GW / 2) : entryX;
  const bfs = antBFS(g, W, H, ex, GH - 1, sides), dist = bfs.dist;
  let best = -1, bestD = 1e9, bestRow = -1, bestCell = -1;
  for (let i = 0; i < W * H; i++) {
    if (g[i] !== c || (skip && skip.has(i))) continue;
    const cx = i % W + 1, cy = ((i / W) | 0) + 1;
    for (const n of [cy * GW + cx + GW, cy * GW + cx - 1, cy * GW + cx + 1, cy * GW + cx - GW]) {
      const d = dist[n];
      if (d < 0) continue;
      const row = cy;
      if (row > bestRow || (row === bestRow && (d < bestD || (d === bestD && i < best)))) { best = i; bestD = d; bestRow = row; bestCell = n; }
    }
  }
  return best < 0 ? null : { i: best, cell: bestCell, bfs };
}
function antPick(g, W, H, c, skip, entryX) {
  const r = antPickPath(g, W, H, c, skip, entryX);
  return r ? r.i : -1;
}

// Simula a desmontagem da imagem e cria as caixas nessa ordem.
// Como a ordem existe, a fase sempre tem solução.
function buildBoxes(grid, W, H, rng, cfg) {
  const g = grid.slice(), bd = simBoard(g, W, H);
  let remaining = 0;
  for (const v of g) if (v >= 0) remaining++;
  const seq = [];
  while (remaining > 0) {
    const cols = [...bd.colors()];
    if (!cols.length) break;
    const c = cols[Math.floor(rng() * cols.length)];
    const k = cfg.boxMin + Math.floor(rng() * (cfg.boxMax - cfg.boxMin + 1));
    let got = 0;
    while (got < k) {
      const i = bd.pick(c);
      if (i < 0) break;
      bd.remove(i);
      got++; remaining--;
    }
    const last = seq[seq.length - 1];
    if (last && last.color === c && (got < 3 || last.count < 3)) last.count += got;
    else seq.push({ color: c, count: got });
  }
  return seq;
}

// caixas ligadas só saem da vaga quando AS DUAS terminaram
function keepSlots(sl) {
  return sl.filter(b => b.count > 0 || (b.group != null && sl.some(o => o.group === b.group && o.count > 0)));
}

// quantas caixas vêm junto ao pegar `b` (ela + as do mesmo grupo)
function groupSize(cols, b) {
  if (b.group == null) return 1;
  let n = 0;
  for (const c of cols) for (const x of c) if (x.group === b.group) n++;
  return n;
}

// grupo ligado só pode ser colocado quando dá para puxar todas as caixas dele pela frente:
// em cada coluna, as caixas do grupo têm que estar seguidas a partir da frente.
// Vale lado a lado na primeira fileira, uma embaixo da outra na mesma coluna (a de cima
// na frente) ou as duas coisas juntas. Se tiver caixa de fora no meio, ainda não dá.
function groupReady(cols, b) {
  if (b.group == null) return true;
  for (const c of cols) {
    let k = 0;
    while (k < c.length && c[k].group === b.group) k++;
    for (; k < c.length; k++) if (c[k].group === b.group) return false;
  }
  return true;
}

// tira da fila a caixa e todas as do mesmo grupo (onde estiverem na fila)
function takeGroup(cols, ci, k) {
  const b = cols[ci].splice(k, 1)[0];
  const group = [b];
  if (b.group != null) {
    for (const col of cols) for (let j = col.length - 1; j >= 0; j--) if (col[j].group === b.group) group.push(col.splice(j, 1)[0]);
  }
  return group;
}

// Tabuleiro das partidas simuladas: guarda as distâncias das formigas e, quando um bloco sai,
// atualiza só o que mudou. Mesmo resultado de antPick/visibleList, muito mais rápido.
function simBoard(g, W, H) {
  const GW = W + 2, N = GW * (H + 2);
  const { dist } = antBFS(g, W, H, Math.floor(GW / 2), H + 1);
  const walk = new Uint8Array(N), q = [];
  for (let y = 0; y < H + 2; y++) for (let x = 0; x < GW; x++)
    walk[y * GW + x] = x === 0 || y === 0 || x === GW - 1 || y === H + 1 || g[(y - 1) * W + x - 1] < 0 ? 1 : 0;
  // menor distância até um vizinho livre do bloco (-1 = ninguém alcança)
  const near = n => {
    let m = -1, d;
    if ((d = dist[n + GW]) >= 0) m = d;
    if ((d = dist[n - 1]) >= 0 && (m < 0 || d < m)) m = d;
    if ((d = dist[n + 1]) >= 0 && (m < 0 || d < m)) m = d;
    if ((d = dist[n - GW]) >= 0 && (m < 0 || d < m)) m = d;
    return m;
  };
  return {
    pick(c) {
      for (let y = H - 1; y >= 0; y--) {
        let best = -1, bestD = 1e9;
        for (let x = 0, i = y * W, n = (y + 1) * GW + 1; x < W; x++, i++, n++) {
          if (g[i] !== c) continue;
          const d = near(n);
          if (d >= 0 && d < bestD) { best = i; bestD = d; }
        }
        if (best >= 0) return best;
      }
      return -1;
    },
    remove(i) {
      g[i] = -1;
      const n0 = ((i / W | 0) + 1) * GW + i % W + 1;
      walk[n0] = 1;
      const d0 = near(n0);
      if (d0 < 0) return;
      dist[n0] = d0 + 1; q.length = 0; q.push(n0);
      for (let h = 0; h < q.length; h++) {
        const n = q[h], x = n % GW, y = n / GW | 0, d = dist[n] + 1;
        const go = m => { if (walk[m] && (dist[m] < 0 || dist[m] > d)) { dist[m] = d; q.push(m); } };
        if (y > 0) go(n - GW); if (x > 0) go(n - 1); if (x < GW - 1) go(n + 1); if (y <= H) go(n + GW);
      }
    },
    colors() {
      const out = new Set();
      for (let i = 0; i < W * H; i++) if (g[i] >= 0 && !out.has(g[i]) && near(((i / W | 0) + 1) * GW + i % W + 1) >= 0) out.add(g[i]);
      return out;
    },
  };
}

// Jogador "esperto" simplificado: usa caixas cuja cor está visível; se não houver,
// estaciona a da frente. Se ele resolve com `slots` vagas, a fase é justa.
function greedySolve(grid, W, H, columns, slots) {
  const g = grid.slice();
  const cols = columns.map(c => c.map(b => ({ ...b })));
  const bd = simBoard(g, W, H);
  let sl = [], remaining = 0;
  for (const v of g) if (v >= 0) remaining++;
  for (let guard = 0; guard < 10000; guard++) {
    let progress = true;
    while (progress) {
      progress = false;
      for (const s of sl) {
        while (s.count > 0) {
          // mesma regra das formigas do jogo (fileira mais baixa, depois a mais perto)
          const i = bd.pick(s.color);
          if (i < 0) break;
          bd.remove(i); s.count--; remaining--; progress = true;
        }
      }
      sl = keepSlots(sl);
    }
    if (remaining === 0) return true;
    const visC = bd.colors();
    const size = ci => groupSize(cols, cols[ci][0]);
    const fronts = [];
    cols.forEach((c, ci) => { if (c.length && groupReady(cols, c[0]) && sl.length + size(ci) <= slots) fronts.push(ci); });
    if (!fronts.length) return false;
    let ci = fronts.find(ci => visC.has(cols[ci][0].color));
    if (ci === undefined) ci = fronts[0];
    sl.push(...takeGroup(cols, ci, 0));
  }
  return false;
}

// Partida simulada de um jogador "médio": com chance `smart` escolhe uma caixa cuja cor
// está visível; senão escolhe qualquer uma da frente. Devolve true se venceu.
function simPlay(grid, W, H, columns, slots, smart, rng, out) {
  const g = grid.slice();
  const cols = columns.map(c => c.map(b => ({ ...b })));
  const bd = simBoard(g, W, H);
  let sl = [], rem = 0;
  for (const v of g) if (v >= 0) rem++;
  for (let guard = 0; guard < 5000; guard++) {
    let prog = true;
    while (prog) {
      prog = false;
      for (const b of sl) while (b.count > 0) {
        const i = bd.pick(b.color);
        if (i < 0) break;
        bd.remove(i); b.count--; rem--; prog = true;
      }
      sl = keepSlots(sl);
    }
    if (rem === 0) return true;
    const fr = [];
    cols.forEach((c, i) => { if (c.length && groupReady(cols, c[0]) && sl.length + groupSize(cols, c[0]) <= slots) fr.push(i); });
    if (!fr.length) { if (out) out.rem = rem; return false; }
    const visC = bd.colors();
    const good = fr.filter(i => visC.has(cols[i][0].color));
    const pool = good.length && rng() < smart ? good : fr;
    sl.push(...takeGroup(cols, pool[Math.floor(rng() * pool.length)], 0));
  }
  return false;
}

// Monta uma fila candidata: ordem da solução embaralhada (disorder) + grupos de caixas
// ligadas (2 a groupMax), espalhados pela fila — às vezes um no começo e outro bem no fundo.
function makeCandidate(seq, rng, cfg, d, linkRate) {
  // muito difíceis: começo quase na ordem da solução e fim bem bagunçado, para travar perto de acabar
  const w = i => { if (!cfg.late) return 1; const f = i / seq.length; return f < 0.6 ? 0 : (f - 0.6) / 0.4 * cfg.late; };
  const order = seq.map((b, i) => ({ b, k: i + rng() * d * w(i) })).sort((a, b) => a.k - b.k)
    .map((o, id) => ({ ...o.b, id, group: null, hidden: false }));
  const C = cfg.columns;
  const columns = Array.from({ length: C }, () => []);
  order.forEach((b, i) => columns[i % C].push(b));
  const maxG = Math.min(cfg.groupMax || 2, (cfg.slots || 5) - 2);   // grupo de N pede N + 2 vagas
  let want = Math.round(order.length * linkRate), gid = 0;
  // grupo = corrente de caixas VIZINHAS: a próxima fica na coluna ao lado (sempre para o
  // mesmo lado), na mesma fileira ou uma abaixo, OU logo embaixo na mesma coluna.
  // Assim o fio é sempre curto (lado a lado, degrau ou haste vertical) e nunca cruza
  // outra caixa nem o fio de outro grupo.
  const at = (row, col) => { const j = row * C + col; return col >= 0 && col < C && j < order.length ? j : -1; };
  const diag = new Set();   // degraus diagonais já usados: "fileira,coluna da esquerda"
  for (let tries = 0; want > 1 && tries < 300; tries++) {
    const size = Math.min(want, 2 + Math.floor(rng() * (maxG - 1)));
    const half = Math.min(order.length, Math.max(4, order.length * 0.5));
    const first = Math.floor(rng() * half + (cfg.late ? order.length - half : 0));
    if (order[first].group != null) continue;
    const dir = rng() < 0.5 ? -1 : 1;
    const picks = [first], steps = [];
    let row = Math.floor(first / C), col = first % C;
    while (picks.length < size) {
      const opts = [];
      const down = at(row + 1, col);
      if (down >= 0 && order[down].group == null) opts.push({ j: down, key: null }, { j: down, key: null });
      for (const dr of [0, 1, 0]) {
        const j = at(row + dr, col + dir);
        const key = dr ? row + ',' + Math.min(col, col + dir) : null;
        if (j >= 0 && order[j].group == null && !(key && (diag.has(key) || steps.includes(key)))) opts.push({ j, key });
      }
      if (!opts.length) break;
      const o = opts[Math.floor(rng() * opts.length)];
      picks.push(o.j); if (o.key) steps.push(o.key);
      row = Math.floor(o.j / C); col = o.j % C;
    }
    if (picks.length < 2) continue;
    picks.forEach(j => { order[j].group = gid; });
    steps.forEach(k => diag.add(k));
    gid++; want -= picks.length;
  }
  return columns;
}

// Muito difíceis: experimenta filas com níveis variados de bagunça (a maior parte no fim) e fica
// com a que mais se aproxima da vitória planejada E faz a pessoa travar com quase tudo pintado.
// Se sai fácil demais, aperta as vagas: 4 (ligadas só em dupla) e depois 3 (sem ligadas).
function buildBossColumns(grid, W, H, rng, cfg, slots, seq) {
  const base = Math.min(slots, cfg.base || slots);
  let best = null;
  for (const [sl, gm] of [[slots, cfg.groupMax || 2], [4, 2], [3, 0]]) {
    if (sl < base || (best && sl >= slots)) continue;
    const b = searchBoss(grid, W, H, rng, { ...cfg, slots: sl, groupMax: gm, links: gm ? cfg.links : 0 }, sl, seq);
    // só vale se as ligadas da fila pedem mesmo essas vagas (o jogo dá: base ou maior grupo + 2)
    if (b && (!best || b.err < best.err)) best = b;
    if (best && best.rate <= BOSS.ok) break;
  }
  if (!best) best = { columns: makeCandidate(seq, rng, cfg, 0, 0), rate: NaN, d: 0 };
  best.columns.forEach(col => col.forEach((b, k) => { b.hidden = k > 0 && b.group == null && rng() < cfg.hidden; }));
  return { columns: best.columns, disorder: best.d, rate: best.rate, target: BOSS.target, ms: 0 };
}
function searchBoss(grid, W, H, rng, cfg, maxSlots, seq) {
  const base = Math.min(maxSlots, cfg.base || maxSlots);
  let total = 0, best = null;
  for (const v of grid) if (v >= 0) total++;
  const slotsOf = columns => {
    const n = {}; let m = 0;
    for (const c of columns) for (const b of c) if (b.group != null) m = Math.max(m, n[b.group] = (n[b.group] || 0) + 1);
    return Math.max(base, m ? m + 2 : 0);
  };
  const play = (columns, slots, N, r) => {
    const out = {};
    for (let k = 0; k < N; k++) { r.n++; if (simPlay(grid, W, H, columns, slots, 0.7, rng, out)) r.wins++; else r.left += out.rem / total; }
    r.err = Math.abs(r.wins / r.n - (cfg.target || BOSS.target)) * BOSS.w + (r.wins < r.n ? Math.max(0, r.left / (r.n - r.wins) - 0.1) : 1);
  };
  const consider = (columns, d) => {
    const slots = slotsOf(columns);
    if (!greedySolve(grid, W, H, columns, slots)) return;        // tem que ter solução
    const r = { n: 0, wins: 0, left: 0, err: 0 };
    play(columns, slots, 8, r);
    if (best && r.err > best.err + 0.15) return;
    play(columns, slots, 40, r);                                        // promissora: confirma com mais partidas
    if (!best || r.err < best.err) best = { columns, err: r.err, rate: r.wins / r.n, d };
  };
  for (let t = 0; t < BOSS.tries; t++) {
    const d = seq.length * 0.03 * Math.pow(2, rng() * 5) * cfg.disorder;
    consider(makeCandidate(seq, rng, cfg, d, cfg.links * rng() * 1.3), d);
  }
  if (!best) return null;
  // depois troca caixas soltas do fim da fila e guarda cada troca que melhora
  for (let t = 0; t < BOSS.swaps && best.err > 0.1; t++) {
    const cols = best.columns.map(c => c.map(b => ({ ...b }))), tail = [];
    for (const c of cols) c.forEach((b, k) => { if (b.group == null && k >= c.length * BOSS.from) tail.push(b); });
    if (tail.length < 4) break;
    for (let n = 1 + Math.floor(rng() * 5); n > 0; n--) {
      const a = tail[Math.floor(rng() * tail.length)], b = tail[Math.floor(rng() * tail.length)];
      [a.color, b.color] = [b.color, a.color]; [a.count, b.count] = [b.count, a.count];
    }
    consider(cols, best.d);
  }
  return best;
}

// Gera várias filas que têm solução, joga cada uma algumas vezes como um jogador
// médio e escolhe a que mais se aproxima da taxa de vitória planejada para a fase.
function buildColumns(grid, W, H, rng, cfg, slots) {
  slots = cfg.slots || slots;
  const seq = buildBoxes(grid, W, H, rng, cfg);
  if (cfg.late) return buildBossColumns(grid, W, H, rng, cfg, slots, seq);
  const target = Math.max(0.2, 1 - 0.8 * (cfg.D || 0));   // vitória esperada do jogador médio
  const t0 = Date.now(), maxTries = 14;   // limite por tentativas, nunca por tempo: a fila tem que sair igual em todo aparelho
  let d = cfg.disorder * seq.length, linkRate = cfg.links;
  let best = null;
  for (let attempt = 0; attempt < 80; attempt++) {
    const columns = makeCandidate(seq, rng, cfg, d, linkRate);
    const trivial = d <= 0 && linkRate <= 0;                 // ordem da solução: sempre resolve
    // garantia com folga: o jogador "esperto" tem que vencer com UMA VAGA A MENOS do que a
    // fase dá. Assim, mesmo com as diferenças de tempo das formigas no jogo real, a fase
    // sempre tem solução (pode ser bem difícil, mas nunca impossível).
    if (trivial || greedySolve(grid, W, H, columns, Math.max(3, slots - 1))) {
      let wins = 0;
      const N = 6;
      for (let k = 0; k < N; k++) if (simPlay(grid, W, H, columns, slots, 0.7, rng)) wins++;
      const err = Math.abs(wins / N - target);
      if (!best || err < best.err) best = { columns, err, rate: wins / N, d };
      if (err <= 0.17 || attempt >= maxTries || trivial) break;
      // fácil demais -> bagunça mais; difícil demais -> bagunça menos
      if (wins / N > target) { d = d * 1.6 + 2; if (cfg.links > 0) linkRate = Math.min(0.22, linkRate + 0.03); }
      else { d = Math.max(0, d * 0.75 - 0.5); linkRate *= 0.7; }
    } else {
      if (attempt % 3 === 2) { d = Math.max(0, d * 0.85 - 0.5); linkRate *= 0.8; if (attempt > 30) linkRate = 0; }
    }
  }
  // nada chegou perto e tudo ficou difícil demais: usa a fila na ordem da solução (mais suave)
  if (!best || best.rate < target - 0.35) best = { columns: makeCandidate(seq, rng, cfg, 0, 0), rate: NaN, d: 0 };
  best.columns.forEach(col => col.forEach((b, k) => { b.hidden = k > 0 && b.group == null && rng() < cfg.hidden; }));
  return { columns: best.columns, disorder: best.d, rate: best.rate, target, ms: Date.now() - t0 };
}

// ------------------------------------------------------------
//  FASES PRONTAS: as primeiras fases vêm calculadas de antemão em fases.js
//  (fila de caixas já conferida pelo robô), então abrem na hora, até em celular
//  lento. Cada fase guarda uma "impressão digital" do desenho e das vagas: se o
//  desenho mudar, a fase pronta é ignorada e o jogo gera tudo na hora, como antes.
//  Caixa = cor (base 36) + quantidade + 'h' se escondida + 'g<n>' se ligada.
//  Ex.: "a12hg3.4 7,..." -> caixas separadas por '.', colunas por ','.
// ------------------------------------------------------------
function levelHash(rows, slots) {
  // a impressão digital usa sempre a margem antiga de 2 casas (as fases prontas foram feitas assim)
  for (let k = LEVEL_PAD; k < 2; k++) { const b = '.'.repeat(rows[0].length + 2); rows = [b, ...rows.map(r => '.' + r + '.'), b]; }
  let h = 2166136261 >>> 0;
  const s = rows.join('/') + '#' + slots;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(36);
}
function encodeLevel(rows, slots, columns, used) {
  const cols = columns.map(c => c.map(b => b.color.toString(36) + b.count + (b.hidden ? 'h' : '') + (b.group != null ? 'g' + b.group : '')).join('.'));
  return levelHash(rows, slots) + ';' + cols.join(',') + ';' + (used || slots);
}
function preLevel(L, rows, slots) {
  if (typeof PRE_LEVELS === 'undefined' || !PRE_LEVELS[L]) return null;
  const [hash, data, used] = PRE_LEVELS[L].split(';');
  if (hash !== levelHash(rows, slots) || !used) return null;
  let id = 0;
  const columns = data.split(',').map(col => col.split('.').map(tok => {
    const m = /^([0-9a-z])(\d+)(h?)(?:g(\d+))?$/.exec(tok);
    return { color: parseInt(m[1], 36), count: +m[2], id: id++, group: m[4] != null ? +m[4] : null, hidden: !!m[3] };
  }));
  return { columns, slots: +used };
}
