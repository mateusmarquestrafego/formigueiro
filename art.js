'use strict';
// ============================================================
//  Biblioteca de desenhos. Cada desenho é feito com um "pincel" em
//  código (retângulos, círculos, polígonos, ondas) numa grade de cubos.
//  Os desenhos não têm fundo: a silhueta é recortada, com vãos entre as
//  partes. Depois, stylizeArt() acrescenta contorno escuro, luz e sombra
//  (vários tons da mesma cor), como num pixel art bem acabado.
//  Quadros clássicos são releituras próprias de obras em domínio público,
//  em moldura oval.
// ============================================================

// cores extras (minúsculas) — somadas às de COLORS em levels.js
const ART_COLORS = {
  a: '#9fd8ff', // céu claro
  b: '#3e8ef7', // azul
  d: '#1f4aa8', // azul escuro
  n: '#16213f', // azul noite
  c: '#3fd0e8', // ciano
  g: '#46a758', // verde
  h: '#1e6b3a', // verde escuro
  l: '#a6d94e', // verde-limão
  y: '#f7c51e', // amarelo
  e: '#fff0a6', // amarelo claro
  o: '#f7801a', // laranja
  r: '#e5484d', // vermelho
  q: '#9b1c2e', // vinho
  p: '#ff93b6', // rosa
  m: '#d63384', // magenta
  v: '#8e4ec6', // roxo
  w: '#f8f5ef', // branco
  k: '#2a2433', // contorno (quase preto)
  s: '#a5abb3', // cinza
  z: '#5d636c', // cinza escuro
  t: '#f2c49b', // pele
  u: '#9a6237', // marrom
  x: '#563620', // marrom escuro
  f: '#eadcb9', // bege
  i: '#14a596', // verde-água
  j: '#d6a021', // dourado
};

// Pincel numa grade. As coordenadas dos desenhos são "lógicas"; com escala `sc` > 1 o
// mesmo desenho sai maior e mais detalhado (mais cubos = fase mais longa).
function pixelCanvas(w, h, bg, sc = 1) {
  const W = Math.round(w * sc), H = Math.round(h * sc);
  const g = Array.from({ length: H }, () => Array(W).fill(bg));
  const P = {
    w, h, g,
    set(x, y, c) {
      const x0 = Math.floor(Math.floor(x) * sc), y0 = Math.floor(Math.floor(y) * sc);
      const x1 = Math.max(x0 + 1, Math.floor((Math.floor(x) + 1) * sc)), y1 = Math.max(y0 + 1, Math.floor((Math.floor(y) + 1) * sc));
      for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) if (i >= 0 && j >= 0 && i < W && j < H) g[j][i] = c;
    },
    each(fn) { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = fn((x + 0.5) / sc, (y + 0.5) / sc, g[y][x], x, y); if (c) g[y][x] = c; } return P; },
    rect(x, y, rw, rh, c) { return P.each((px, py) => (px >= x && px < x + rw && py >= y && py < y + rh ? c : null)); },
    ellipse(cx, cy, rx, ry, c, test) {
      return P.each((x, y, cur) => {
        const v = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
        return v <= 1 && (!test || test(x, y, cur)) ? c : null;
      });
    },
    circle(cx, cy, r, c, test) { return P.ellipse(cx, cy, r, r, c, test); },
    ring(cx, cy, r1, r2, c) { return P.each((x, y) => { const d = Math.hypot(x - cx, y - cy); return d >= r1 && d <= r2 ? c : null; }); },
    poly(pts, c) {
      return P.each((x, y) => {
        let inside = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [xi, yi] = pts[i], [xj, yj] = pts[j];
          if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
        }
        return inside ? c : null;
      });
    },
    line(x0, y0, x1, y1, c, wd = 0.5) {
      return P.each((x, y) => {
        const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / L2));
        return Math.hypot(x - (x0 + t * dx), y - (y0 + t * dy)) <= wd ? c : null;
      });
    },
    replace(from, to, test) { return P.each((x, y, cur) => (cur === from && (!test || test(x, y)) ? to : null)); },
    // espelha a metade esquerda na direita (desenhos simétricos)
    mirror() { for (const r of g) for (let x = 0; x < W / 2; x++) r[W - 1 - x] = r[x]; return P; },
    // moldura oval: fora vira vazio, a borda vira moldura dourada
    oval(c = 'j', th = 1.3) {
      const cx = w / 2, cy = h / 2, rx = w / 2 - 0.2, ry = h / 2 - 0.2;
      return P.each((x, y) => {
        const v = Math.hypot((x - cx) / rx, (y - cy) / ry);
        return v > 1 ? '.' : v > 1 - th / Math.min(rx, ry) ? c : null;
      });
    },
    rows() { return g.map(r => r.join('')); },
  };
  return P;
}

// ---- acabamento: contorno, luz e sombra ----
function _mixHex(hex, to, t) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const m = v => Math.round(v + (to - v) * t);
  return '#' + ((1 << 24) | (m(r) << 16) | (m(g) << 8) | m(b)).toString(16).slice(1);
}
function _lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}
// tons de uma cor, cada um com letra própria: +1 claro, -1 escuro, -2 bem escuro (contorno colorido)
function shadeKey(ch, dir, pal) {
  const key = String.fromCharCode(0x3000 + ch.charCodeAt(0) * 4 + (dir + 2));
  if (!pal[key]) pal[key] = dir > 0 ? _mixHex(pal[ch], 255, 0.34) : _mixHex(pal[ch], 0, dir < -1 ? 0.55 : 0.3);
  return key;
}

// tons pastel para fundos
Object.assign(ART_COLORS, {
  '1': '#d8c6f3', // lavanda
  '2': '#bfeed6', // menta
  '3': '#ffd3b5', // pêssego
  '4': '#c4e4ff', // céu claro
  '5': '#ffd1e0', // rosa claro
  '6': '#fff3cf', // creme
});

// Sorteia o ESTILO de acabamento da fase, para os desenhos não ficarem todos iguais:
//  - contorno: escuro, colorido (tom bem escuro da própria cor), branco ou sem contorno
//  - fundo: sem fundo (recortado) ou uma "placa" (oval, quadrada arredondada, losango ou
//    selo) com padrão (xadrez, listras, bolinhas, diagonal, anéis ou liso)
//  - textura: brilhos espalhados dentro das partes grandes
function artStyle(rng, opts = {}) {
  const pick = a => a[Math.floor(rng() * a.length)];
  const outline = pick(['dark', 'dark', 'color', 'color', 'color', 'light', 'none']);
  const bg = !opts.noBg && rng() < 0.4 ? {
    shape: pick(['sticker', 'sticker', 'rounded', 'stamp']),
    pattern: pick(['checker', 'stripes', 'dots', 'diag', 'plain', 'plain']),
    margin: 2 + Math.floor(rng() * 3),
    border: pick(['dark', 'color', 'gold', 'double']),
    pick: rng(),
  } : null;
  return { outline, bg, texture: rng() < 0.35, maxColors: 15 };
}

// rows: desenho sem fundo ('.'); pal: cores (recebe os tons novos); st: estilo (artStyle).
// Acrescenta fundo, contorno, luz e sombra; limita o total de cores.
function stylizeArt(rows, pal, st = { outline: 'dark' }) {
  const bg = st.bg, M = bg ? bg.margin + 2 : 1;
  const H = rows.length + 2 * M, W = rows[0].length + 2 * M;
  const g = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => {
    const yy = y - M, xx = x - M;
    return yy < 0 || xx < 0 || yy >= rows.length || xx >= rows[0].length ? '.' : (rows[yy][xx] || '.');
  }));
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? '.' : g[y][x]);
  const size = {};
  for (const r of g) for (const ch of r) if (ch !== '.') size[ch] = (size[ch] || 0) + 1;
  const used0 = new Set(Object.keys(size));
  const shadeOK = ch => ch !== 'k' && size[ch] >= 14 && pal[ch] && _lum(pal[ch]) > 0.16;
  const near8 = (x, y, test) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && test(at(x + dx, y + dy), x + dx, y + dy)) return true; return false; };
  // cor do vizinho (para o contorno colorido)
  const neighColor = (x, y, src) => { for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const c = src(x + dx, y + dy); if (c !== '.' && c !== 'k') return c; } return null; };
  const out = g.map(r => r.slice());
  // ---- luz e sombra da figura ----
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ch = g[y][x];
    if (ch === '.' || !shadeOK(ch)) continue;
    const light = at(x, y - 1) !== ch || at(x - 1, y) !== ch;
    const dark = at(x, y + 1) !== ch || at(x + 1, y) !== ch;
    const dark2 = size[ch] > 90 && at(x, y + 1) === ch && at(x, y + 2) !== ch && at(x + 1, y) === ch;
    if ((dark || dark2) && !light) out[y][x] = shadeKey(ch, -1, pal);
    else if (light && !dark) out[y][x] = shadeKey(ch, +1, pal);
    else if (st.texture && size[ch] > 60 && ((x % 4 === 0 && y % 4 === 0) || ((x + 2) % 4 === 0 && (y + 2) % 4 === 0))) out[y][x] = shadeKey(ch, +1, pal);
  }
  // ---- contorno da figura ----
  const figOutline = (x, y) => {
    if (st.outline === 'none') return null;
    if (st.outline === 'dark') return 'k';
    if (st.outline === 'light') return 'w';
    const c = neighColor(x, y, at);
    return c ? (pal[c] && _lum(pal[c]) > 0.16 ? shadeKey(c, -2, pal) : 'k') : 'k';
  };
  const isFig = (x, y) => at(x, y) !== '.';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (g[y][x] !== '.' || !near8(x, y, (c) => c !== '.')) continue;
    const c = figOutline(x, y);
    if (c) out[y][x] = c;
  }
  // ---- fundo (placa com padrão) ----
  if (bg) {
    // cores do fundo: dois tons pastel que não estão no desenho
    const pastel = ['1', '2', '3', '4', '5', '6', 'e', 'f', 'a', 'w'].filter(c => !used0.has(c));
    const i0 = Math.floor(bg.pick * pastel.length), c1 = pastel[i0], c2 = pastel[(i0 + 3) % pastel.length];
    const cx = (W - 1) / 2, cy = (H - 1) / 2, rx = W / 2 - 1, ry = H / 2 - 1;
    // adesivo: a placa acompanha o formato do desenho, alargada em volta
    let sticker = null;
    if (bg.shape === 'sticker') {
      const R = bg.margin;
      sticker = g.map((r, y) => r.map((_, x) => {
        for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) if (dx * dx + dy * dy <= R * R + 1 && at(x + dx, y + dy) !== '.') return true;
        return false;
      }));
    }
    const inside = (x, y) => {
      if (sticker) return sticker[y][x];
      const u = (x - cx) / rx, v = (y - cy) / ry;
      if (bg.shape === 'ellipse') return u * u + v * v <= 1;
      if (bg.shape === 'diamond') return Math.abs(u) + Math.abs(v) <= 1.12 && Math.abs(u) <= 1 && Math.abs(v) <= 1;
      const r = 0.28, ax = Math.max(0, Math.abs(u) - (1 - r)), ay = Math.max(0, Math.abs(v) - (1 - r));
      if (Math.abs(u) > 1 || Math.abs(v) > 1 || ax * ax + ay * ay > r * r) return false;
      if (bg.shape === 'stamp' && (Math.abs(u) > 0.93 || Math.abs(v) > 0.93)) return ((x + y) % 2) === 0; // borda serrilhada
      return true;
    };
    const pat = (x, y) => {
      switch (bg.pattern) {
        case 'checker': return ((x >> 1) + (y >> 1)) % 2 ? c1 : c2;
        case 'stripes': return (y >> 1) % 2 ? c1 : c2;
        case 'dots': return x % 4 === 1 && y % 4 === 1 ? c2 : c1;
        case 'diag': return (((x + y) >> 1) % 2) ? c1 : c2;
        case 'rings': return (Math.floor(Math.hypot(x - cx, y - cy) / 2) % 2) ? c1 : c2;
        default: return c1;
      }
    };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (out[y][x] === '.' && inside(x, y)) out[y][x] = pat(x, y);
    // borda da placa
    const bc = bg.border === 'gold' ? 'j' : bg.border === 'dark' ? 'k' : shadeKey(c1 === 'w' ? 's' : c1, -2, pal);
    const snap = out.map(r => r.slice());
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (snap[y][x] !== '.') continue;
      if (near8(x, y, (c, xx, yy) => c !== '.' && xx >= 0 && yy >= 0 && xx < W && yy < H && snap[yy][xx] !== '.')) out[y][x] = bc;
    }
    if (bg.border === 'double') {
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (snap[y][x] === '.' || g[y][x] !== '.') continue;
        if (near8(x, y, (c, xx, yy) => xx >= 0 && yy >= 0 && xx < W && yy < H && snap[yy][xx] === '.') && !isFig(x, y)) out[y][x] = 'j';
      }
    }
  }
  // ---- limite de cores: junta primeiro os tons claros das partes menores, depois os escuros ----
  const maxColors = st.maxColors || 13;
  const used = () => new Set(out.flat().filter(c => c !== '.'));
  const bases = Object.keys(size).filter(shadeOK).sort((a, b) => size[a] - size[b]);
  const merge = (from, to) => { for (const r of out) for (let x = 0; x < r.length; x++) if (r[x] === from) r[x] = to; };
  for (const dir of [1, -1]) for (const b of bases) {
    if (used().size <= maxColors) break;
    merge(shadeKey(b, dir, pal), b);
  }
  // contorno colorido com tons demais: os tons bem escuros das partes menores viram preto
  for (const b of Object.keys(size).sort((a, b) => size[a] - size[b])) {
    if (used().size <= maxColors) break;
    if (pal[b] && _lum(pal[b]) > 0.16) merge(shadeKey(b, -2, pal), 'k');
  }
  // corta linhas/colunas vazias das bordas
  let rowsOut = out.map(r => r.join(''));
  while (rowsOut.length && !/[^.]/.test(rowsOut[0])) rowsOut.shift();
  while (rowsOut.length && !/[^.]/.test(rowsOut[rowsOut.length - 1])) rowsOut.pop();
  let l = 0, r = rowsOut[0].length;
  while (l < r && rowsOut.every(s => s[l] === '.')) l++;
  while (r > l && rowsOut.every(s => s[r - 1] === '.')) r--;
  return rowsOut.map(s => s.slice(l, r));
}

const ART_LIBRARY = [
  // ---------------- COMIDAS ----------------
  { name: 'Maçã', theme: 'Comidas', draw(sc = 1) {
    const P = pixelCanvas(22, 22, '.', sc);
    P.circle(7.6, 12.8, 6.8, 'r'); P.circle(14.4, 12.8, 6.8, 'r'); P.ellipse(11, 15.5, 8.6, 5.8, 'r');
    P.circle(11, 6.4, 1.8, '.');
    P.ellipse(6.4, 10.4, 1.4, 2.6, 'w'); P.circle(8.2, 7.8, 0.8, 'w');
    P.line(11, 7, 12.2, 1.6, 'x', 0.6);
    P.ellipse(15.6, 3.4, 3.8, 1.8, 'g'); P.line(12.8, 3.8, 18.6, 3, 'h', 0.3);
    return P.rows();
  } },
  { name: 'Melancia', theme: 'Comidas', draw(sc = 1) {
    const P = pixelCanvas(28, 17, '.', sc);
    const half = (r, c) => P.circle(14, 1.5, r, c, (x, y) => y >= 1.5);
    half(13.6, 'h');
    P.each((x, y, cur) => (cur === 'h' && Math.sin(Math.atan2(y - 1.5, x - 14) * 14) > 0.35 ? 'g' : null));
    half(12.2, 'l'); half(11.4, 'f'); half(10.6, 'r');
    P.circle(23.4, 6.5, 2.6, '.'); P.circle(21.2, 9, 1.4, '.');   // mordida
    [[8, 4.5], [11, 6.8], [14, 4.2], [17, 6.8], [11.2, 3.2], [16.6, 3.2], [14, 8.6], [6.8, 3], [20.4, 3.4]]
      .forEach(([x, y]) => P.ellipse(x, y, 0.55, 0.9, 'k'));
    [[9, 4.2], [15, 4]].forEach(([x, y]) => P.set(x, y, 'p'));
    return P.rows();
  } },
  { name: 'Sorvete', theme: 'Comidas', draw(sc = 1) {
    const P = pixelCanvas(20, 28, '.', sc);
    P.poly([[4.2, 15], [15.8, 15], [10, 27.5]], 'j');
    for (let k = -10; k < 22; k += 2.6) { P.line(4 + k, 15, 9 + k, 27, 'u', 0.3); P.line(16 - k, 15, 11 - k, 27, 'u', 0.3); }
    P.poly([[0, 14], [4.2, 15], [10, 28], [0, 28]], '.'); P.poly([[20, 14], [15.8, 15], [10, 28], [20, 28]], '.');
    P.ellipse(10, 14.6, 6.6, 2, 'f');
    P.circle(10, 12.2, 5.2, 'w'); P.ellipse(6, 15.4, 1.1, 1.8, 'w'); P.ellipse(13.4, 15.8, 1, 1.6, 'w');
    P.circle(10, 7.2, 4.8, 'p'); P.ellipse(7.2, 10.2, 1, 1.6, 'p'); P.ellipse(12.6, 10.6, 0.9, 1.4, 'p');
    [[8, 5.6, 'y'], [11.6, 6.2, 'c'], [9.6, 8.4, 'v'], [12.4, 8.8, 'y'], [7.2, 7.8, 'c']].forEach(([x, y, c]) => P.set(x, y, c));
    P.line(10.8, 2.4, 12.6, 0.4, 'x', 0.3);
    P.circle(10.6, 3, 1.6, 'r');
    return P.rows();
  } },
  { name: 'Pizza', theme: 'Comidas', draw(sc = 1) {
    const P = pixelCanvas(24, 24, '.', sc);
    P.poly([[2, 3.5], [22, 3.5], [12, 23.5]], 'y');
    P.ellipse(12, 3.2, 10.6, 2.6, 'j'); P.ellipse(12, 2.6, 9.6, 1.6, 'u');
    [[6, 8.8, 9.4], [17.6, 8.8, 9.6], [10.2, 13.6, 14.6], [13.6, 16, 17.4]].forEach(([x, y0, y1]) => P.ellipse(x, (y0 + y1) / 2, 0.7, (y1 - y0) / 2 + 0.6, 'y'));
    [[8, 8.2], [15.4, 8.4], [12, 12.6], [9.8, 16.4]].forEach(([x, y]) => { P.circle(x, y, 1.9, 'r'); P.set(x - 0.6, y - 0.6, 'q'); P.set(x + 0.6, y + 0.4, 'q'); });
    [[12, 7.4], [14.6, 12.4], [11.6, 18.6]].forEach(([x, y]) => { P.circle(x, y, 0.95, 'k'); P.set(x, y, 'y'); });
    [[5.6, 6], [17.8, 12], [13.6, 15.2]].forEach(([x, y]) => P.ellipse(x, y, 1.1, 0.6, 'g'));
    return P.rows();
  } },
  // ---------------- ANIMAIS ----------------
  { name: 'Gato', theme: 'Animais', draw(sc = 1) {
    const P = pixelCanvas(26, 22, '.', sc);
    P.poly([[5, 10], [6, 1.5], [12, 6]], 'o'); P.poly([[21, 10], [20, 1.5], [14, 6]], 'o');
    P.poly([[6.6, 8], [7, 3.6], [10, 6]], 'p'); P.poly([[19.4, 8], [19, 3.6], [16, 6]], 'p');
    P.ellipse(13, 12.5, 8.6, 7.6, 'o');
    [[13, 5.5, 13, 8.5], [11, 6, 11.4, 8.5], [15, 6, 14.6, 8.5]].forEach(([a, b, c, d]) => P.line(a, b, c, d, 'u', 0.45));
    P.ellipse(9.8, 12, 1.9, 2.3, 'l'); P.ellipse(16.2, 12, 1.9, 2.3, 'l');
    P.line(9.8, 10.6, 9.8, 13.4, 'k', 0.45); P.line(16.2, 10.6, 16.2, 13.4, 'k', 0.45);
    P.set(9, 11, 'w'); P.set(15.4, 11, 'w');
    P.ellipse(13, 16.2, 4, 2.6, 'w');
    P.poly([[11.6, 14.4], [14.4, 14.4], [13, 16]], 'p');
    P.line(13, 16, 11.5, 17.4, 'k', 0.3); P.line(13, 16, 14.5, 17.4, 'k', 0.3);
    [[0.5, 14, 8.5, 15], [0.8, 17.4, 8.6, 16.6], [25.5, 14, 17.5, 15], [25.2, 17.4, 17.4, 16.6]].forEach(([a, b, c, d]) => P.line(a, b, c, d, 'w', 0.3));
    return P.rows();
  } },
  { name: 'Peixe-palhaço', theme: 'Animais', draw(sc = 1) {
    const P = pixelCanvas(28, 18, '.', sc);
    P.poly([[19, 9], [26.5, 3], [25, 9], [26.5, 15]], 'o');
    P.poly([[10, 4], [14, 0.8], [16.5, 4.5]], 'o'); P.poly([[10, 14], [13, 17.2], [15.5, 13.5]], 'o');
    P.ellipse(12, 9, 9, 5.6, 'o');
    P.each((x, y, cur) => {
      if (cur !== 'o') return null;
      const d = Math.min(Math.abs(x - 7.8), Math.abs(x - 13.8), Math.abs(x - 21.2));
      return d < 1.1 ? 'w' : d < 1.7 ? 'k' : null;
    });
    P.circle(5.6, 7.6, 1.3, 'k'); P.set(5, 7, 'w');
    P.line(3.6, 10.6, 5.2, 11.2, 'q', 0.35);
    [[1.4, 3, 1.2], [3.6, 0.9, 0.8], [24.5, 0.9, 1]].forEach(([x, y, r]) => P.ring(x, y, r * 0.35, r, 'c'));
    return P.rows();
  } },
  { name: 'Pinguim', theme: 'Animais', draw(sc = 1) {
    const P = pixelCanvas(22, 26, '.', sc);
    P.ellipse(11, 23.4, 10.6, 2.4, 'c'); P.ellipse(11, 22.8, 9.6, 1.6, 'w');
    P.ellipse(4.2, 13.6, 2, 5.2, 'k'); P.ellipse(17.8, 13.6, 2, 5.2, 'k');
    P.ellipse(11, 12.5, 7.2, 9.8, 'k');
    P.ellipse(11, 14.6, 5, 7.2, 'w');
    P.ellipse(8.8, 6.8, 1.6, 1.8, 'w'); P.ellipse(13.2, 6.8, 1.6, 1.8, 'w');
    P.set(9, 7, 'k'); P.set(13, 7, 'k');
    P.poly([[9.4, 9], [12.6, 9], [11, 11.2]], 'o');
    P.ellipse(7.8, 7.8 + 2.6, 0.9, 0.5, 'p'); P.ellipse(14.2, 10.4, 0.9, 0.5, 'p');
    P.ellipse(8.4, 21.8, 2.4, 1, 'o'); P.ellipse(13.6, 21.8, 2.4, 1, 'o');
    P.rect(5, 3.2, 12, 1.4, 'r'); P.ellipse(11, 2.6, 5.4, 2.2, 'r', (x, y) => y < 3.4); P.circle(11, 0.6, 1, 'w');
    return P.rows();
  } },
  { name: 'Joaninha', theme: 'Animais', draw(sc = 1) {
    const P = pixelCanvas(24, 24, '.', sc);
    P.ellipse(12, 14, 11.4, 9.4, 'g'); P.poly([[22, 18], [24, 24], [19, 22]], 'g');
    P.line(1.5, 20, 22, 8, 'h', 0.45);
    [[6, 17, 4.5, 12], [11, 14, 10, 9.5], [16, 11, 16.5, 6.5]].forEach(([a, b, c, d]) => P.line(a, b, c, d, 'h', 0.3));
    P.circle(12, 6.5, 3.2, 'k');
    P.line(10.5, 4, 7.6, 0.8, 'k', 0.35); P.line(13.5, 4, 16.4, 0.8, 'k', 0.35);
    P.circle(7.5, 0.8, 0.8, 'k'); P.circle(16.5, 0.8, 0.8, 'k');
    P.circle(12, 14.2, 7, 'r');
    P.line(12, 7.6, 12, 21.2, 'k', 0.5);
    [[9, 11], [15, 11], [8.4, 16], [15.6, 16], [10.4, 19.4], [13.6, 19.4]].forEach(([x, y]) => P.circle(x, y, 1.3, 'k'));
    P.set(10, 5, 'w'); P.set(14, 5, 'w');
    return P.rows();
  } },
  { name: 'Coruja', theme: 'Animais', draw(sc = 1) {
    const P = pixelCanvas(24, 28, '.', sc);
    P.rect(0, 23.4, 24, 2, 'x'); P.ellipse(3, 22.8, 2.6, 1.2, 'g'); P.ellipse(21.4, 22.8, 2.8, 1.2, 'g');
    P.poly([[4.6, 6], [5.6, 0.6], [9.4, 4]], 'u'); P.poly([[19.4, 6], [18.4, 0.6], [14.6, 4]], 'u');
    P.ellipse(12, 13.6, 8.4, 10.2, 'u');
    P.ellipse(4.6, 15, 2.4, 6.4, 'x'); P.ellipse(19.4, 15, 2.4, 6.4, 'x');
    P.ellipse(12, 17.4, 5.4, 6, 'f');
    for (const [x, y] of [[10, 14.6], [14, 14.6], [12, 17], [9.6, 19.4], [14.4, 19.4], [12, 21.6]]) { P.line(x - 0.9, y - 0.6, x, y, 'u', 0.25); P.line(x, y, x + 0.9, y - 0.6, 'u', 0.25); }
    P.circle(8.6, 9, 3.4, 'w'); P.circle(15.4, 9, 3.4, 'w');
    P.circle(8.6, 9, 2, 'y'); P.circle(15.4, 9, 2, 'y');
    P.circle(8.6, 9, 1.05, 'k'); P.circle(15.4, 9, 1.05, 'k'); P.set(9, 8, 'w'); P.set(15.8, 8, 'w');
    P.poly([[10.8, 11.4], [13.2, 11.4], [12, 14]], 'o');
    P.ellipse(9.4, 23.6, 1.6, 0.8, 'o'); P.ellipse(14.6, 23.6, 1.6, 0.8, 'o');
    return P.rows();
  } },
  { name: 'Borboleta', theme: 'Animais', draw(sc = 1) {
    const P = pixelCanvas(30, 24, '.', sc);
    // asa de cima e de baixo da esquerda; a direita é espelho
    P.ellipse(8, 8, 7.4, 6.4, 'v'); P.ellipse(9.6, 17, 5.2, 4.6, 'v');
    P.ellipse(8, 8, 5.4, 4.4, 'm'); P.ellipse(9.6, 17, 3.4, 2.8, 'm');
    P.circle(6.6, 7, 2, 'y'); P.circle(6.6, 7, 0.9, 'o'); P.circle(10.6, 5, 1, 'w');
    P.circle(9.2, 17.6, 1.2, 'y');
    P.each((x, y, cur) => (cur === 'v' && (Math.hypot(x - 8, y - 8) > 6.4 || (y > 13 && Math.hypot((x - 9.6) / 5.2, (y - 17) / 4.6) > 0.8)) && Math.sin(Math.atan2(y - 10, x - 9) * 9) > 0.55 ? 'w' : null));
    P.mirror();
    P.ellipse(15, 13, 1.5, 7, 'x'); P.circle(15, 5.4, 1.6, 'x');
    P.line(14.4, 4.4, 11.6, 0.6, 'k', 0.3); P.line(15.6, 4.4, 18.4, 0.6, 'k', 0.3);
    P.circle(11.6, 0.8, 0.7, 'k'); P.circle(18.4, 0.8, 0.7, 'k');
    return P.rows();
  } },
  // ---------------- OBJETOS ----------------
  { name: 'Casinha', theme: 'Objetos', draw(sc = 1) {
    const P = pixelCanvas(26, 24, '.', sc);
    P.ellipse(13, 22.4, 12.6, 2.6, 'g'); P.ellipse(13, 21.8, 11, 1.4, 'l');
    P.circle(22.4, 3.2, 2.6, 'y');
    P.ellipse(4.6, 3.4, 3.6, 1.5, 'w'); P.circle(3, 2.6, 1.4, 'w'); P.circle(5.6, 2.2, 1.6, 'w');
    P.rect(17, 4.4, 2.2, 6, 'z'); P.rect(16.6, 4, 3, 1, 's');
    P.rect(6, 11, 14, 10, 'f');
    P.poly([[4, 11.8], [13, 3.6], [22, 11.8]], 'r');
    for (let y = 6; y < 12; y += 1.6) P.line(4.4, y + 0.2, 21.6, y + 0.2, 'q', 0.18);
    P.rect(11, 14, 4, 7, 'u'); P.set(14, 17, 'y');
    P.rect(7.4, 13.4, 3, 3, 'c'); P.rect(15.6, 13.4, 3, 3, 'c');
    P.line(8.9, 13.4, 8.9, 16.4, 'w', 0.2); P.line(17.1, 13.4, 17.1, 16.4, 'w', 0.2);
    P.poly([[11, 24], [15, 24], [14.6, 21], [11.4, 21]], 'j');
    [[2.6, 19.6], [23.4, 19.6]].forEach(([x, y]) => { P.circle(x, y, 1.6, 'h'); P.circle(x + 0.4, y - 0.4, 0.5, 'p'); });
    return P.rows();
  } },
  { name: 'Veleiro', theme: 'Objetos', draw(sc = 1) {
    const P = pixelCanvas(28, 22, '.', sc);
    P.each((x, y) => (y > 15.5 + Math.sin(x * 0.9) * 0.7 && y < 20.6 + Math.sin(x * 0.5) * 0.6 && x > 0.6 && x < 27.4 ? 'b' : null));
    P.each((x, y, cur) => (cur === 'b' && Math.sin(x * 0.9 + y * 2.2) > 0.8 ? 'c' : null));
    P.circle(23.6, 3.2, 2.4, 'y');
    P.ellipse(5, 3, 3.4, 1.3, 'w'); P.circle(4, 2.2, 1.4, 'w');
    P.line(14, 1.2, 14, 15, 'x', 0.45);
    P.poly([[13.6, 1.8], [13.6, 13.6], [5.6, 13.6]], 'w');
    P.poly([[14.6, 3], [14.6, 13.6], [21.6, 13.6]], 'r');
    P.line(14.6, 8, 18.6, 13.6, 'w', 0.25);
    P.poly([[14, 0.4], [17.4, 1.4], [14, 2.4]], 'y');
    P.poly([[5, 14.2], [23, 14.2], [20, 18], [8, 18]], 'u');
    P.line(6.6, 15.4, 21.4, 15.4, 'j', 0.35);
    [[10, 16.6], [14, 16.6], [18, 16.6]].forEach(([x, y]) => P.circle(x, y, 0.6, 'x'));
    return P.rows();
  } },
  { name: 'Foguete', theme: 'Objetos', draw(sc = 1) {
    const P = pixelCanvas(24, 28, '.', sc);
    const star = (x, y, r, c) => { P.line(x - r, y, x + r, y, c, 0.35); P.line(x, y - r, x, y + r, c, 0.35); };
    star(3, 3, 1.4, 'y'); star(20.6, 22, 1.2, 'y'); star(2.4, 20, 1, 'e'); star(10.6, 1.4, 0.9, 'e');
    P.circle(19, 6, 3, 'v'); P.ellipse(19, 6.4, 5.4, 1.1, 'p', (x, y) => Math.hypot(x - 19, y - 6) > 2.6 || y > 6.4);
    P.circle(18, 5, 0.7, 'm');
    P.poly([[7, 16], [3.6, 23], [8, 22]], 'r'); P.poly([[17, 16], [20.4, 23], [16, 22]], 'r');
    P.ellipse(12, 13.4, 4.6, 10.2, 'w');
    P.replace('w', 'r', (x, y) => y < 7.4);
    P.rect(7.4, 17, 9.2, 1.1, 'r');
    P.circle(12, 11, 2.1, 'b'); P.ring(12, 11, 2.1, 2.9, 's'); P.set(11.2, 10.2, 'a');
    P.rect(9, 22.6, 6, 1.2, 's');
    P.poly([[9.4, 23.8], [14.6, 23.8], [12, 28]], 'o'); P.poly([[10.6, 23.8], [13.4, 23.8], [12, 26.4]], 'y');
    return P.rows();
  } },
  { name: 'Xícara de café', theme: 'Objetos', draw(sc = 1) {
    const P = pixelCanvas(24, 22, '.', sc);
    P.each((x, y) => (y < 6 && Math.abs(x - (9 + Math.sin(y * 1.3) * 1.1)) < 0.5 ? 'w' : null));
    P.each((x, y) => (y < 5.4 && Math.abs(x - (13 + Math.sin(y * 1.3 + 2) * 1.1)) < 0.5 ? 'w' : null));
    P.ellipse(12, 19.4, 11, 2.4, 's'); P.ellipse(12, 18.8, 9.4, 1.5, 'w');
    P.ring(19.6, 12.4, 1.6, 3.2, 'b');
    P.rect(4.4, 8, 14.2, 7.4, 'b'); P.ellipse(11.5, 15, 7.1, 3.2, 'b');
    P.ellipse(11.5, 8.2, 7.1, 1.6, 'x'); P.ellipse(11.5, 8.4, 5.6, 0.9, 'u');
    P.each((x, y, cur) => (cur === 'b' && y > 10.6 && y < 12 ? 'w' : null));
    [[7, 13.4], [11.5, 14.4], [16, 13.4]].forEach(([x, y]) => P.circle(x, y, 0.8, 'p'));
    return P.rows();
  } },
  { name: 'Cogumelo', theme: 'Objetos', draw(sc = 1) {
    const P = pixelCanvas(24, 26, '.', sc);
    P.ellipse(12, 24.2, 11, 1.8, 'g');
    [[2, 22.4], [5, 21.6], [19, 21.6], [22, 22.4]].forEach(([x, y]) => P.poly([[x - 1, y + 1.6], [x, y - 1.6], [x + 1, y + 1.6]], 'h'));
    P.rect(8.4, 13, 7.2, 10, 'f'); P.ellipse(12, 23, 3.8, 1.4, 'f');
    P.ellipse(12, 13.2, 8.2, 1.6, 't');
    P.ellipse(12, 11.6, 11.4, 10, 'r', (x, y) => y < 12.6);
    [[7, 6, 1.8], [13.2, 4, 1.6], [17.6, 8, 1.5], [10.6, 9.6, 1.3], [3.4, 10.4, 1], [20.4, 11.4, 0.9]].forEach(([x, y, r]) => P.circle(x, y, r, 'w'));
    P.ellipse(10.2, 17.4, 0.6, 1, 'k'); P.ellipse(13.8, 17.4, 0.6, 1, 'k');
    P.line(10.6, 19.6, 13.4, 19.6, 'q', 0.3);
    return P.rows();
  } },
  // ---------------- QUADROS (releituras de obras em domínio público, em moldura oval) ----------------
  { name: 'Noite Estrelada', theme: 'Quadros', draw(sc = 1) {
    const P = pixelCanvas(30, 24, 'd', sc);
    P.each((x, y) => (y < 16 && Math.sin(x * 0.45 + Math.sin(y * 0.55) * 2.2 + y * 0.25) > 0.55 ? 'b' : null));
    P.ring(13, 8, 1.6, 2.4, 'a'); P.ring(13, 8, 3.4, 4.2, 'a'); P.circle(13, 8, 1.0, 'e');
    P.circle(23.4, 5.4, 3, 'e'); P.circle(23.4, 5.4, 2, 'y');
    [[6.6, 6], [18, 4.6], [21, 11], [8, 11.4]].forEach(([x, y]) => { P.circle(x, y, 1.5, 'e'); P.circle(x, y, 0.7, 'y'); });
    P.each((x, y) => (y > 16 + Math.sin(x * 0.35) * 1.5 ? 'n' : null));
    [[11, 18.6], [15, 19.4], [19, 18.6], [23, 19.6]].forEach(([x, y]) => { P.rect(x, y, 3, 2, 'z'); P.set(x + 1, y, 'y'); });
    P.poly([[3.6, 24], [5.4, 7], [6.6, 4], [8, 9], [10, 24]], 'h');
    P.poly([[5.6, 24], [6.6, 10], [7.8, 24]], 'g');
    P.oval('j', 1.3);
    return P.rows();
  } },
  { name: 'Mona Lisa', theme: 'Quadros', draw(sc = 1) {
    const P = pixelCanvas(22, 28, 'l', sc);
    P.each((x, y) => (y > 10 + Math.sin(x * 0.6) ? 'g' : null));
    P.each((x, y) => (y > 14 + Math.sin(x * 0.4 + 1) ? 'u' : null));
    P.line(2, 14, 5, 10, 'j', 0.5); P.line(17, 15, 20, 12, 'j', 0.5);
    P.ellipse(11, 10.5, 6, 8, 'x');
    P.poly([[3, 28], [4.5, 18], [8, 16], [14, 16], [17.5, 18], [19, 28]], 'k');
    P.poly([[8.4, 16.5], [13.6, 16.5], [11, 20]], 't');
    P.rect(10, 14, 2, 3, 't');
    P.ellipse(11, 10, 3.6, 4.8, 't');
    P.set(9, 9, 'x'); P.set(12, 9, 'x');
    P.line(9.6, 12.6, 12.4, 12.6, 'q', 0.3);
    P.ellipse(9.5, 24.5, 3.5, 1.4, 't'); P.ellipse(13, 25.2, 3.2, 1.2, 't');
    P.oval('j', 1.3);
    return P.rows();
  } },
  { name: 'A Grande Onda', theme: 'Quadros', draw(sc = 1) {
    const P = pixelCanvas(30, 22, 'f', sc);
    P.poly([[16, 17], [20, 12], [24, 17]], 'b'); P.poly([[18.6, 13.8], [20, 12], [21.4, 13.8]], 'w');
    const crest = x => 17 - 12 * Math.exp(-(((x - 9) / 5.5) ** 2));
    P.each((x, y) => (y > crest(x) ? 'd' : null));
    P.each((x, y, cur) => (cur === 'd' && y < crest(x) + 2.2 && y > crest(x) ? 'b' : null));
    P.each((x, y) => (y > crest(x) - 0.2 && y < crest(x) + 0.9 ? 'w' : null));
    P.circle(13.5, 6.2, 2.2, 'f', (x, y) => y > 5.8);
    [[14, 5], [15.2, 6], [15.8, 7.4], [12.6, 4.7]].forEach(([x, y]) => P.set(x, y, 'w'));
    P.each((x, y) => (y >= 17 ? (Math.sin(x * 0.8 + y) > 0.6 ? 'w' : 'd') : null));
    P.poly([[20, 18], [27, 17], [26, 19]], 'u');
    P.oval('j', 1.3);
    return P.rows();
  } },
  { name: 'O Grito', theme: 'Quadros', draw(sc = 1) {
    const P = pixelCanvas(24, 28, 'o', sc);
    P.each((x, y) => {
      if (y > 12) return null;
      const b = Math.floor((y + 1.6 * Math.sin(x * 0.45)) / 2.2);
      return ['o', 'r', 'y', 'o', 'r'][((b % 5) + 5) % 5];
    });
    P.each((x, y) => (y > 11 + Math.sin(x * 0.5) && y <= 18 ? (Math.sin(x * 0.3 + y * 0.9) > 0.3 ? 'd' : 'b') : null));
    P.poly([[0, 11], [8, 12], [6, 19], [0, 20]], 'u');
    P.poly([[0, 28], [0, 19], [24, 13], [24, 28]], 'x');
    P.poly([[0, 22], [24, 15.5], [24, 16.6], [0, 23.3]], 'u');
    P.poly([[9, 28], [10.5, 21], [15.5, 21], [17, 28]], 'n');
    P.ellipse(13, 18, 2.6, 3.6, 'e');
    P.ellipse(10.2, 18.5, 0.9, 2.2, 't'); P.ellipse(15.8, 18.5, 0.9, 2.2, 't');
    P.set(12, 17, 'k'); P.set(14, 17, 'k'); P.ellipse(13, 19.6, 0.6, 0.9, 'k');
    P.oval('j', 1.3);
    return P.rows();
  } },
  { name: 'Girassóis', theme: 'Quadros', draw(sc = 1) {
    const P = pixelCanvas(24, 26, '.', sc);
    P.ellipse(12, 24.6, 11, 1.4, 'o');
    P.ellipse(12, 19.6, 4.6, 4.8, 'j'); P.rect(8, 14.6, 8, 2, 'j'); P.line(7.6, 19, 16.4, 19, 'b', 0.5);
    [[12, 14.6, 8.6, 6], [12, 14.6, 16, 7], [12, 14.6, 5, 10], [12, 14.6, 18.6, 13]].forEach(([a, b, c, d]) => P.line(a, b, c, d, 'h', 0.4));
    P.ellipse(16.6, 11, 2, 1, 'g'); P.ellipse(7, 12, 2, 1, 'g'); P.ellipse(19.6, 16, 1.8, 0.9, 'g');
    [[8.6, 6, 3.6], [16, 7, 3.4], [5, 10, 3], [12, 10.6, 2.8], [18.6, 13, 2.6]].forEach(([x, y, r]) => {
      P.each((px, py) => { const d = Math.hypot(px - x, py - y); const a = Math.atan2(py - y, px - x); return d <= r * (0.82 + 0.18 * Math.cos(a * 8)) ? 'y' : null; });
      P.circle(x, y, r * 0.45, 'u'); P.circle(x, y, r * 0.2, 'x');
    });
    return P.rows();
  } },
];

// ordem das fases: começa simples e mistura temas; quadros aparecem como "fases especiais"
const ART_ORDER = [
  'Maçã', 'Melancia', 'Casinha', 'Sorvete', 'Joaninha',
  'Noite Estrelada', 'Pizza', 'Gato', 'Borboleta', 'Veleiro', 'Pinguim',
  'Mona Lisa', 'Foguete', 'Coruja', 'Peixe-palhaço', 'Xícara de café', 'A Grande Onda',
  'Cogumelo', 'Girassóis', 'O Grito',
];
