'use strict';
// ============================================================
//  Gerador de desenhos: fases infinitas.
//  Cada FAMÍLIA (flor, mandala, borboleta...) sorteia formato, padrão,
//  cores e acessórios a partir de uma semente. A semente é o número da
//  fase, então a fase 500 é sempre o mesmo desenho para todo mundo.
//  Todos os parâmetros são sorteados ANTES de desenhar: draw(sc) só usa
//  esses valores, então o mesmo desenho sai em qualquer tamanho.
// ============================================================

const GR = (rng, a, b) => a + rng() * (b - a);
const GI = (rng, a, b) => Math.floor(a + rng() * (b - a + 1));
const GP = (rng, arr) => arr[Math.floor(rng() * arr.length)];
const BRIGHT = ['r', 'o', 'y', 'l', 'g', 'i', 'c', 'b', 'v', 'm', 'p'];
// pares claro/escuro da mesma família de cor
const PAIRS = [['r', 'q'], ['b', 'd'], ['g', 'h'], ['p', 'm'], ['c', 'i'], ['y', 'j'], ['v', 'd'], ['o', 'u'], ['l', 'g']];
function genPal(rng, n, avoid = []) {
  const pool = shuffleArr(BRIGHT.filter(c => !avoid.includes(c)), rng);
  return pool.slice(0, n);
}
// nome com a cor principal ("Flor Rosa", "Peixe Azul")
const ADJ = {
  r: ['Vermelho', 'Vermelha'], q: ['Vinho', 'Vinho'], o: ['Laranja', 'Laranja'], y: ['Amarelo', 'Amarela'],
  j: ['Dourado', 'Dourada'], l: ['Limão', 'Limão'], g: ['Verde', 'Verde'], h: ['Verde', 'Verde'], i: ['Esmeralda', 'Esmeralda'],
  c: ['Turquesa', 'Turquesa'], b: ['Azul', 'Azul'], d: ['Azul', 'Azul'], v: ['Lilás', 'Lilás'], m: ['Magenta', 'Magenta'],
  p: ['Rosa', 'Rosa'], u: ['Marrom', 'Marrom'], w: ['Branco', 'Branca'], s: ['Cinza', 'Cinza'],
};
const named = (base, c, fem) => base + (ADJ[c] ? ' ' + ADJ[c][fem ? 1 : 0] : '');

// elipse girada (pétalas, asas, folhas)
function relli(P, cx, cy, rx, ry, ang, c) {
  const co = Math.cos(ang), si = Math.sin(ang);
  return P.each((x, y) => {
    const dx = x - cx, dy = y - cy, u = dx * co + dy * si, v = -dx * si + dy * co;
    return (u / rx) ** 2 + (v / ry) ** 2 <= 1 ? c : null;
  });
}
function starPts(cx, cy, r1, r2, n, rot) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, r = i % 2 ? r2 : r1; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return pts;
}
const flipRows = rows => rows.map(r => r.split('').reverse().join(''));

const GEN_FAMILIES = {
  // ---------------- BUQUÊ (2 a 4 flores diferentes) ----------------
  flor(rng) {
    const nf = GI(rng, 2, 4), cols = shuffleArr(['r', 'p', 'm', 'v', 'o', 'y', 'b', 'c', 'w'], rng);
    const pos = [[[9, 9], [19, 11]], [[7, 11], [15, 6], [22, 12]], [[6, 12], [12, 5.6], [19, 7], [23, 14]]][nf - 2];
    const fl = pos.map(([x, y], i) => ({ x, y, n: GI(rng, 5, 9), pc: cols[i], pc2: GP(rng, ['y', 'e', 'w', 'p', 'm', 'o', 'v'].filter(c => c !== cols[i])),
      cc: GP(rng, ['y', 'o', 'u', 'j'].filter(c => c !== cols[i])), rot: rng() * Math.PI, len: GR(rng, 3.8, 5), wid: GR(rng, 1.3, 2.1), inner: rng() < 0.7 }));
    const holder = GP(rng, ['pot', 'pot', 'vase', 'ribbon']), hc = GP(rng, ['u', 'o', 'b', 'r', 'v', 'c', 'i', 'j']), band = GP(rng, ['w', 'y', 'e', 'p']);
    const buds = []; for (let i = 0; i < 4; i++) buds.push([GR(rng, 3, 25), GR(rng, 3, 17), GP(rng, ['e', 'w', 'p', 'y'])]);
    return { name: nf > 2 ? 'Buquê' : 'Duas Flores', theme: 'Flores', draw(sc = 1) {
      const P = pixelCanvas(28, 34, '.', sc), bx = 14, by = holder === 'ribbon' ? 26 : 23;
      for (const f of fl) P.line(f.x, f.y + 2, bx + (f.x - bx) * 0.15, by + 2, 'g', 0.55);
      [[8, 18, 0.6], [20, 17.4, -0.6], [11, 21, 0.9], [17.6, 20.6, -0.9]].forEach(([x, y, a], i) => relli(P, x, y, 2.8, 1.1, a, i % 2 ? 'h' : 'g'));
      for (const [x, y, c] of buds) { P.circle(x, y, 0.9, c); }
      for (const f of fl) {
        for (let i = 0; i < f.n; i++) { const a = f.rot + i * 2 * Math.PI / f.n; relli(P, f.x + Math.cos(a) * f.len * 0.58, f.y + Math.sin(a) * f.len * 0.58, f.len * 0.58, f.wid, a, f.pc); }
        if (f.inner) for (let i = 0; i < f.n; i++) { const a = f.rot + (i + 0.5) * 2 * Math.PI / f.n; relli(P, f.x + Math.cos(a) * f.len * 0.36, f.y + Math.sin(a) * f.len * 0.36, f.len * 0.36, f.wid * 0.6, a, f.pc2); }
        P.circle(f.x, f.y, 1.6, f.cc); P.set(f.x - 0.5, f.y - 0.5, 'e');
      }
      if (holder === 'pot') { P.rect(7, by, 14, 2.6, hc); P.poly([[8, by + 2.4], [20, by + 2.4], [18.4, 33.6], [9.6, 33.6]], hc); P.rect(9, by + 5.4, 10, 1.2, band); }
      else if (holder === 'vase') { P.ellipse(bx, by + 6, 6.4, 5, hc); P.rect(bx - 2.4, by - 0.6, 4.8, 3, hc); P.rect(bx - 3.2, by - 1.2, 6.4, 1.2, band); P.ellipse(bx, by + 6, 6.4, 0.7, band); }
      else { P.poly([[bx - 2, by - 1], [bx + 2, by - 1], [bx + 3.6, 33], [bx - 3.6, 33]], 'g'); P.poly([[bx, by + 1], [bx - 5, by - 1.6], [bx - 5, by + 3.6]], hc); P.poly([[bx, by + 1], [bx + 5, by - 1.6], [bx + 5, by + 3.6]], hc); P.circle(bx, by + 1, 1.2, hc); }
      return P.rows();
    } };
  },
  // ---------------- MANDALA ----------------
  mandala(rng) {
    const k = GP(rng, [6, 8, 8, 10, 12]), p3 = genPal(rng, 3), pal = [p3[0], p3[1], p3[2], p3[0], p3[1]], rot = rng() * Math.PI;
    const useStar = rng() < 0.5, dots = rng() < 0.6, outerLen = GR(rng, 2.4, 3), outerWid = GR(rng, 1.3, 2);
    const core = GP(rng, ['w', 'e', 'y']);
    return { name: named('Mandala', pal[0], 1), theme: 'Mandalas', draw(sc = 1) {
      const P = pixelCanvas(26, 26, '.', sc), c = 13;
      for (let i = 0; i < k; i++) { const a = rot + i * 2 * Math.PI / k; relli(P, c + Math.cos(a) * 9.4, c + Math.sin(a) * 9.4, outerLen, outerWid, a, pal[0]); }
      P.circle(c, c, 8.4, pal[1]);
      if (useStar) P.poly(starPts(c, c, 8, 4.6, k, rot + Math.PI / k), pal[2]);
      else for (let i = 0; i < k; i++) { const a = rot + (i + 0.5) * 2 * Math.PI / k; relli(P, c + Math.cos(a) * 5.4, c + Math.sin(a) * 5.4, 2.6, 1.4, a, pal[2]); }
      if (dots) for (let i = 0; i < k; i++) { const a = rot + i * 2 * Math.PI / k; P.circle(c + Math.cos(a) * 7, c + Math.sin(a) * 7, 0.75, core); }
      P.circle(c, c, 3.8, pal[3]);
      for (let i = 0; i < k / 2; i++) { const a = rot + i * 4 * Math.PI / k; relli(P, c + Math.cos(a) * 2.2, c + Math.sin(a) * 2.2, 1.6, 0.7, a, pal[4]); }
      P.circle(c, c, 1.2, core);
      return P.rows();
    } };
  },
  // ---------------- BORBOLETA ----------------
  borboleta(rng) {
    const pal = genPal(rng, 3), pat = GP(rng, ['spots', 'eye', 'stripes', 'edge']);
    const urx = GR(rng, 6.4, 7.6), ury = GR(rng, 5.2, 6.6), lr = GR(rng, 3.8, 5.2), tilt = GR(rng, -0.4, 0.2);
    const body = GP(rng, ['x', 'u', 'z']), spot = GP(rng, ['w', 'e', 'y', 'k']);
    return { name: named('Borboleta', pal[0], 1), theme: 'Insetos', draw(sc = 1) {
      const P = pixelCanvas(30, 24, '.', sc);
      relli(P, 8, 8.4, urx, ury, tilt, pal[0]); relli(P, 9.8, 17, lr, lr * 0.85, -tilt, pal[0]);
      relli(P, 8.4, 8.6, urx * 0.66, ury * 0.62, tilt, pal[1]); relli(P, 10, 17, lr * 0.6, lr * 0.5, -tilt, pal[1]);
      if (pat === 'spots') [[5.6, 6.4, 1.3], [9.6, 5.2, 1], [7.2, 10.4, 1.1], [9.4, 17.4, 1.1]].forEach(([x, y, r]) => P.circle(x, y, r, spot));
      else if (pat === 'eye') { P.circle(7.4, 8, 2.4, pal[2]); P.circle(7.4, 8, 1.2, 'k'); P.set(7, 7.4, 'w'); P.circle(10, 17.4, 1.4, pal[2]); }
      else if (pat === 'stripes') P.each((x, y, cur) => (cur === pal[1] && Math.sin(Math.atan2(y - 12, x - 15) * 10) > 0.4 ? pal[2] : null));
      else P.each((x, y, cur) => (cur === pal[0] && Math.sin(Math.atan2(y - 12, x - 15) * 16) > 0.5 ? spot === 'k' ? 'w' : spot : null));
      P.mirror();
      P.ellipse(15, 13, 1.5, 7, body); P.circle(15, 5.4, 1.6, body);
      P.line(14.4, 4.4, 11.6, 0.6, 'k', 0.3); P.line(15.6, 4.4, 18.4, 0.6, 'k', 0.3);
      P.circle(11.6, 0.8, 0.7, 'k'); P.circle(18.4, 0.8, 0.7, 'k');
      return P.rows();
    } };
  },
  // ---------------- PEIXE ----------------
  peixe(rng) {
    const pal = genPal(rng, 3), pat = GP(rng, ['stripes', 'spots', 'chevron', 'plain']);
    const rx = GR(rng, 7.6, 9.4), ry = GR(rng, 4.4, 6), fork = rng() < 0.5, flip = rng() < 0.5;
    const belly = GP(rng, ['w', 'e', 'f', pal[1]]), weed = rng() < 0.5;
    return { name: named('Peixe', pal[0], 0), theme: 'Mar', draw(sc = 1) {
      const P = pixelCanvas(28, 20, '.', sc), cy = 9.5, bx = 12;
      if (weed) { P.each((x, y) => (y > 13 && Math.abs(x - (25 + Math.sin(y * 1.1))) < 0.7 ? 'g' : null)); P.each((x, y) => (y > 15 && Math.abs(x - (2.4 + Math.sin(y * 1.3 + 1))) < 0.6 ? 'h' : null)); }
      if (fork) { P.poly([[bx + rx - 1.5, cy], [27, cy - 6], [24.6, cy], [27, cy + 6]], pal[1]); }
      else P.ellipse(bx + rx + 2.6, cy, 3, 5, pal[1]);
      P.poly([[bx - 3, cy - ry + 0.6], [bx + 1, cy - ry - 3.4], [bx + 5, cy - ry + 1]], pal[1]);
      P.poly([[bx - 1, cy + ry - 0.6], [bx + 2, cy + ry + 2.6], [bx + 4, cy + ry - 0.6]], pal[1]);
      P.ellipse(bx, cy, rx, ry, pal[0]);
      P.ellipse(bx, cy, rx, ry, belly, (x, y) => y > cy + ry * 0.35);
      if (pat === 'stripes') P.each((x, y, cur) => (cur === pal[0] && Math.abs(((x - bx) % 4.2 + 4.2) % 4.2 - 2.1) < 0.7 && x > bx - rx + 4 ? pal[2] : null));
      else if (pat === 'spots') [[bx - 1, cy - 2], [bx + 3, cy - 1.4], [bx + 1, cy + 1], [bx + 5.4, cy + 0.6], [bx - 2.8, cy + 0.6]].forEach(([x, y]) => P.circle(x, y, 0.9, pal[2]));
      else if (pat === 'chevron') P.each((x, y, cur) => (cur === pal[0] && Math.abs(((x + Math.abs(y - cy) * 0.8) % 3.6) - 1.8) < 0.55 && x > bx - rx + 4 ? pal[2] : null));
      relli(P, bx + 1, cy + 1, 2.4, 1.1, 0.6, pal[1]);
      P.circle(bx - rx + 3.2, cy - 1.2, 1.3, 'w'); P.circle(bx - rx + 3, cy - 1.2, 0.7, 'k');
      P.line(bx - rx + 1, cy + 1.6, bx - rx + 2.6, cy + 2, 'q', 0.3);
      [[2, 3, 1], [4, 0.9, 0.7]].forEach(([x, y, r]) => P.ring(x, y, r * 0.3, r, 'c'));
      const rows = P.rows();
      return flip ? flipRows(rows) : rows;
    } };
  },
  // ---------------- PASSARINHO ----------------
  passaro(rng) {
    const pal = genPal(rng, 2, ['l']), belly = GP(rng, ['w', 'e', 'f', 'y', 'p']), tuft = rng() < 0.6, flip = rng() < 0.5;
    const leaf = GP(rng, ['g', 'h', 'l']), flowerC = rng() < 0.5 ? GP(rng, ['p', 'r', 'y', 'w']) : null;
    return { name: named('Passarinho', pal[0], 0), theme: 'Aves', draw(sc = 1) {
      const P = pixelCanvas(26, 24, '.', sc);
      P.line(0.5, 20.4, 25.5, 19.4, 'u', 0.8);
      relli(P, 3, 18.6, 2.2, 1, -0.5, leaf); relli(P, 22.6, 17.6, 2.4, 1, 0.4, leaf); relli(P, 19, 21.6, 2, 0.9, -0.3, leaf);
      if (flowerC) { P.circle(23.6, 21.2, 1.4, flowerC); P.set(23.6, 21.2, 'y'); }
      P.poly([[4, 13], [1, 18], [7, 16]], pal[1]);
      P.circle(12, 11.6, 7.4, pal[0]);
      P.ellipse(13.4, 14.2, 4.8, 4, belly);
      relli(P, 9, 12.4, 4, 2.2, 0.5, pal[1]);
      if (tuft) { P.poly([[11, 4.6], [10.4, 1.4], [13, 4.4]], pal[0]); P.poly([[12.6, 4.4], [14.4, 1.8], [14.4, 4.8]], pal[0]); }
      P.circle(15.4, 9.4, 1.3, 'k'); P.set(15.8, 8.8, 'w');
      P.poly([[18.6, 10], [22, 11.2], [18.6, 12.4]], 'o');
      P.ellipse(17.4, 12, 0.9, 0.6, 'p');
      P.line(11, 18.6, 10.6, 20.4, 'o', 0.35); P.line(14, 18.6, 14.2, 20.2, 'o', 0.35);
      const rows = P.rows();
      return flip ? flipRows(rows) : rows;
    } };
  },
  // ---------------- CUPCAKE ----------------
  cupcake(rng) {
    const wrap = GP(rng, PAIRS), frost = GP(rng, ['p', 'w', 'e', 'c', 'v', 'l', 'm', 'u']);
    const top = GP(rng, ['cherry', 'strawberry', 'candle', 'star']), tiers = GI(rng, 2, 3);
    const spr = [];
    for (let i = 0; i < 9; i++) spr.push([GR(rng, 5.5, 16.5), GR(rng, 7, 15), GP(rng, ['r', 'y', 'c', 'v', 'l', 'o', 'b'])]);
    return { name: named('Cupcake', frost, 0), theme: 'Doces', draw(sc = 1) {
      const P = pixelCanvas(22, 28, '.', sc);
      P.poly([[3.6, 16.6], [18.4, 16.6], [16.2, 27.4], [5.8, 27.4]], wrap[0]);
      P.each((x, y, cur) => (cur === wrap[0] && Math.abs((((x - 11) * (1 + (y - 16.6) * 0.02)) % 2.6 + 2.6) % 2.6 - 1.3) < 0.45 ? wrap[1] : null));
      P.ellipse(11, 15.6, 9, 2.6, frost);
      if (tiers === 3) { P.ellipse(11, 12.6, 7.4, 2.6, frost); P.ellipse(11, 9.6, 5.2, 2.4, frost); }
      else { P.ellipse(11, 11.8, 7.6, 3.6, frost); }
      [[4, 16.6], [8, 17.4], [13, 17.4], [17.6, 16.6]].forEach(([x, y]) => P.ellipse(x, y + 0.6, 0.9, 1.3, frost));
      for (const [x, y, c] of spr) P.each((px, py, cur) => (cur === frost && Math.floor(px) === Math.floor(x) && Math.floor(py) === Math.floor(y) ? c : null));
      const ty = tiers === 3 ? 6.4 : 7.4;
      if (top === 'cherry') { P.circle(11, ty, 1.9, 'r'); P.line(11.4, ty - 1.6, 13, ty - 4.4, 'x', 0.3); P.set(10.4, ty - 0.6, 'w'); }
      else if (top === 'strawberry') { P.poly([[8.6, ty - 1], [13.4, ty - 1], [11, ty + 2.6]], 'r'); P.ellipse(11, ty - 1.4, 2.4, 0.8, 'g'); }
      else if (top === 'candle') { P.rect(10.2, ty - 3.6, 1.6, 4.6, 'c'); P.ellipse(11, ty - 5, 0.8, 1.3, 'o'); P.set(11, ty - 4.6, 'y'); }
      else P.poly(starPts(11, ty - 0.6, 2.8, 1.2, 5, -Math.PI / 2), 'y');
      return P.rows();
    } };
  },
  // ---------------- BALÃO ----------------
  balao(rng) {
    const pal = genPal(rng, 3), seg = GP(rng, [4, 6, 8]), zig = rng() < 0.4, band = GP(rng, ['w', 'e', 'y']);
    const cloudL = GR(rng, 3, 6), cloudR = GR(rng, 14, 22);
    return { name: named('Balão', pal[0], 0), theme: 'Céu', draw(sc = 1) {
      const P = pixelCanvas(26, 30, '.', sc), cx = 13, cy = 10, R = 8.6;
      P.ellipse(3.6, cloudL, 3.4, 1.5, 'w'); P.circle(4.6, cloudL - 1, 1.6, 'w');
      P.ellipse(22.4, cloudR, 3.4, 1.5, 'w'); P.circle(21.4, cloudR - 1, 1.6, 'w');
      const halfW = y => (y <= cy ? Math.sqrt(Math.max(0, R * R - (y - cy) ** 2)) : R * Math.max(0, 1 - (y - cy) / 11.5) ** 0.8);
      P.each((x, y) => {
        if (y < cy - R || y > cy + 10.5) return null;
        const hw = halfW(y);
        if (Math.abs(x - cx) > hw || hw < 0.3) return null;
        let u = (x - cx) / hw; if (zig) u += ((Math.floor(y / 2) % 2) ? 0.12 : -0.12);
        const s = Math.floor((u + 1) * seg / 2);
        return pal[((s % 3) + 3) % 3];
      });
      P.each((x, y, cur) => (Math.abs(y - (cy + 3)) < 0.6 && cur !== '.' && Math.abs(x - cx) < halfW(y) ? band : null));
      P.line(9.4, 20.4, 10.6, 25, 'x', 0.25); P.line(16.6, 20.4, 15.4, 25, 'x', 0.25);
      P.rect(10, 25, 6, 4, 'u'); P.rect(10, 25, 6, 1, 'x');
      P.line(10.4, 27, 15.6, 27, 'x', 0.2);
      return P.rows();
    } };
  },
  // ---------------- PLANETA ----------------
  planeta(rng) {
    const pair = GP(rng, PAIRS), pal = [pair[0], pair[1], GP(rng, ['e', 'f', 'w', 'a'])];
    const ringC = GP(rng, ['e', 'y', 'c', 'p', 's'].filter(c => !pal.includes(c))), tilt = GR(rng, -0.3, 0.3);
    const bands = GR(rng, 2.4, 3.4), moon = rng() < 0.7, stars = [];
    for (let i = 0; i < 5; i++) stars.push([GR(rng, 1, 29), GR(rng, 1, 21)]);
    return { name: named('Planeta', pal[0], 0), theme: 'Espaço', draw(sc = 1) {
      const P = pixelCanvas(30, 24, '.', sc), cx = 15, cy = 12, R = 8.4;
      for (const [x, y] of stars) if (Math.abs(y - cy) > 6 && Math.hypot(x - cx, y - cy) > 10) { P.line(x - 0.9, y, x + 0.9, y, 'e', 0.3); P.line(x, y - 0.9, x, y + 0.9, 'e', 0.3); }
      if (moon) { P.circle(25.6, 4, 2, 's'); P.set(25, 3.4, 'w'); }
      const co = Math.cos(tilt), si = Math.sin(tilt);
      const ringT = (x, y) => { const dx = x - cx, dy = y - cy, u = dx * co + dy * si, v = -dx * si + dy * co; return Math.hypot(u / 14, v / 3.4); };
      P.each((x, y) => { const t = ringT(x, y); return t <= 1 && t >= 0.8 ? ringC : null; });
      const bandC = (x, y) => pal[[0, 1, 0, 2][((Math.floor((y + Math.sin(x * 0.4) * 0.5) / bands) % 4) + 4) % 4]];
      P.each((x, y) => { if (Math.hypot(x - cx, y - cy) > R) return null; const t = ringT(x, y), dx = x - cx, dy = y - cy;
        // na frente do planeta, a metade de baixo do anel cobre o planeta
        if (t <= 1 && t >= 0.8 && (-dx * si + dy * co) > 0) return null; return bandC(x, y); });
      return P.rows();
    } };
  },
  // ---------------- MONSTRINHO ----------------
  monstro(rng) {
    const pair = GP(rng, PAIRS), eyes = GP(rng, [1, 2, 2, 3]), horns = GP(rng, ['horns', 'ears', 'antenna', 'none']);
    const sq = GR(rng, 2, 3.6), teeth = rng() < 0.6, spots = rng() < 0.6, bellyC = GP(rng, ['w', 'e', 'f', 'p']);
    return { name: named('Monstrinho', pair[0], 0), theme: 'Monstrinhos', draw(sc = 1) {
      const P = pixelCanvas(24, 26, '.', sc), cx = 12, cy = 14;
      if (horns === 'horns') { P.poly([[5.6, 8], [4, 1.6], [9, 6]], 'f'); P.poly([[18.4, 8], [20, 1.6], [15, 6]], 'f'); }
      else if (horns === 'ears') { P.ellipse(4.4, 7, 2.4, 3.4, pair[1]); P.ellipse(19.6, 7, 2.4, 3.4, pair[1]); }
      else if (horns === 'antenna') { P.line(9, 6, 7, 1.4, 'k', 0.3); P.line(15, 6, 17, 1.4, 'k', 0.3); P.circle(7, 1.4, 1.2, 'y'); P.circle(17, 1.4, 1.2, 'y'); }
      P.each((x, y) => (Math.abs((x - cx) / 9.4) ** sq + Math.abs((y - cy) / 9.4) ** sq <= 1 ? pair[0] : null));
      P.ellipse(4, 17, 1.6, 3, pair[0]); P.ellipse(20, 17, 1.6, 3, pair[0]);
      P.ellipse(12, 18.4, 5, 3.6, bellyC);
      if (spots) [[6, 9], [18, 11], [7, 20], [17.4, 19.4]].forEach(([x, y]) => P.circle(x, y, 1, pair[1]));
      const ex = eyes === 1 ? [12] : eyes === 2 ? [8.8, 15.2] : [7.6, 12, 16.4];
      const er = eyes === 1 ? 3.2 : eyes === 2 ? 2.4 : 1.9;
      ex.forEach((x, i) => { const y = eyes === 3 && i === 1 ? 8.6 : 9.6; P.circle(x, y, er, 'w'); P.circle(x + 0.4, y + 0.3, er * 0.5, 'k'); P.set(x, y - 0.4, 'w'); });
      P.ellipse(12, 14.4, 3.6, 1.8, 'q', (x, y) => y > 14);
      if (teeth) { P.rect(10, 14.2, 1.2, 1.2, 'w'); P.rect(12.8, 14.2, 1.2, 1.2, 'w'); }
      P.ellipse(8.4, 24.4, 2.4, 1.2, pair[1]); P.ellipse(15.6, 24.4, 2.4, 1.2, pair[1]);
      return P.rows();
    } };
  },
  // ---------------- ÁRVORE ----------------
  arvore(rng) {
    const kind = GP(rng, ['round', 'pine', 'blossom']), fruit = GP(rng, ['r', 'o', 'y', 'm', 'v']);
    const swing = rng() < 0.4, birdC = rng() < 0.5 ? GP(rng, ['b', 'r', 'y', 'c']) : null;
    const blobs = [];
    for (let i = 0; i < 7; i++) blobs.push([GR(rng, 6, 18), GR(rng, 5, 13), GR(rng, 3.2, 4.6)]);
    const fruits = [];
    for (let i = 0; i < 7; i++) fruits.push([GR(rng, 5, 19), GR(rng, 4, 15)]);
    const blossom = GP(rng, ['p', 'w', 'm', 'v']);
    const main = kind === 'blossom' ? blossom : 'g';
    return { name: kind === 'pine' ? 'Pinheiro' : kind === 'blossom' ? named('Cerejeira', blossom, 1) : 'Árvore com Frutas', theme: 'Natureza', draw(sc = 1) {
      const P = pixelCanvas(24, 30, '.', sc);
      P.ellipse(12, 28.4, 11, 1.6, 'l');
      P.poly([[10.2, 18], [13.8, 18], [14.6, 28], [9.4, 28]], 'u'); P.line(12, 24, 16, 20, 'u', 0.6);
      if (kind === 'pine') {
        for (let t = 0; t < 4; t++) { const y = 2 + t * 4.6, w = 3.4 + t * 2.4; P.poly([[12, y], [12 + w, y + 6.6], [12 - w, y + 6.6]], t % 2 ? 'h' : 'g'); }
        P.poly(starPts(12, 2, 2.2, 1, 5, -Math.PI / 2), 'y');
        fruits.slice(0, 5).forEach(([x, y], i) => P.each((px, py, cur) => (cur !== '.' && cur !== 'u' && Math.hypot(px - x, py - (y + 6)) < 0.9 ? ['r', 'b', 'y', 'm', 'c'][i] : null)));
      } else {
        P.circle(12, 10, 7.4, main === 'g' ? 'h' : main);
        for (const [x, y, r] of blobs) P.circle(x, y, r, main);
        // folhagem em camadas: sombra embaixo, luz em cima
        if (main === 'g') for (const [x, y, r] of blobs) { P.circle(x + 0.8, y + 1, r * 0.55, 'h', (px, py, cur) => cur === 'g' && py > y); P.circle(x - 0.8, y - 1, r * 0.45, 'l', (px, py, cur) => cur === 'g' && py < y); }
        if (kind === 'round') for (const [x, y] of fruits) P.each((px, py, cur) => (cur !== '.' && cur !== 'u' && Math.hypot(px - x, py - y) < 1.1 ? fruit : null));
        if (swing) { P.line(15, 16, 15, 23, 'x', 0.2); P.line(19, 16, 19, 23, 'x', 0.2); P.rect(14.4, 23, 5.2, 1, 'u'); }
        if (birdC) { P.circle(5, 4, 1.4, birdC); P.poly([[3.2, 4], [4, 3], [4, 5]], 'o'); P.set(4.6, 3.6, 'k'); }
        if (kind === 'blossom') for (const [x, y] of fruits) P.each((px, py, cur) => (cur === main && Math.hypot(px - x, py - y) < 0.8 ? 'y' : null));
      }
      return P.rows();
    } };
  },
  // ---------------- POÇÃO ----------------
  pocao(rng) {
    const liquid = GP(rng, ['r', 'v', 'l', 'c', 'm', 'o', 'b', 'p']), shape = GP(rng, ['round', 'tall', 'triangle']);
    const level = GR(rng, 0.35, 0.6), label = GP(rng, ['heart', 'star', 'none']);
    return { name: named('Poção', liquid, 1), theme: 'Magia', draw(sc = 1) {
      const P = pixelCanvas(22, 28, '.', sc), cx = 11;
      const glass = 'a';
      if (shape === 'round') P.circle(cx, 18, 8, glass);
      else if (shape === 'tall') { P.rect(5, 9, 12, 17, glass); P.ellipse(cx, 26, 6, 1.4, glass); }
      else P.poly([[cx - 2, 9], [cx + 2, 9], [cx + 9, 26.6], [cx - 9, 26.6]], glass);
      const top = shape === 'round' ? 10 : 9, bottom = 26.6, ly = bottom - (bottom - top) * level;
      P.replace(glass, liquid, (x, y) => y > ly);
      P.rect(cx - 2.4, 4, 4.8, 6, glass); P.rect(cx - 3.2, 3.2, 6.4, 1.4, 'w');
      P.rect(cx - 2, 0.6, 4, 2.8, 'u');
      [[cx - 2, ly + 3], [cx + 2.4, ly + 5.4], [cx - 0.6, ly + 7.4]].forEach(([x, y]) => P.ring(x, y, 0.2, 0.9, 'w'));
      P.line(cx - 5.4, top + 4, cx - 5.4, top + 8, 'w', 0.4);
      if (label === 'heart') { P.circle(cx - 1, ly + 1.6, 1.2, 'f'); P.circle(cx + 1, ly + 1.6, 1.2, 'f'); P.poly([[cx - 2.2, ly + 2], [cx + 2.2, ly + 2], [cx, ly + 4.6]], 'f'); }
      else if (label === 'star') P.poly(starPts(cx, ly + 2.6, 2.6, 1.1, 5, -Math.PI / 2), 'e');
      [[3, 5], [19, 8], [18, 2.6]].forEach(([x, y]) => { P.line(x - 0.9, y, x + 0.9, y, 'y', 0.3); P.line(x, y - 0.9, x, y + 0.9, 'y', 0.3); });
      return P.rows();
    } };
  },
  // ---------------- JOIA ----------------
  joia(rng) {
    const pair = GP(rng, PAIRS), shape = GP(rng, ['heart', 'star', 'gem']), bow = rng() < 0.4 ? GP(rng, ['p', 'r', 'y', 'c']) : null;
    return { name: (shape === 'heart' ? 'Coração' : shape === 'star' ? 'Estrela' : 'Diamante') + (ADJ[pair[0]] ? ' ' + ADJ[pair[0]][shape === 'star' ? 1 : 0] : ''), theme: 'Brilhos', draw(sc = 1) {
      const P = pixelCanvas(26, 24, '.', sc), cx = 13;
      if (shape === 'heart') {
        P.each((x, y) => { const u = (x - cx) / 10.6, v = -(y - 11) / 10; return (u * u + v * v - 1) ** 3 - u * u * v * v * v <= 0 ? pair[0] : null; });
        P.each((x, y, cur) => (cur === pair[0] && x > cx + (y - 11) * 0.3 ? pair[1] : null));
        P.ellipse(7.6, 7.6, 1.6, 2.4, 'w');
      } else if (shape === 'star') {
        P.poly(starPts(cx, 12.6, 11.6, 5, 5, -Math.PI / 2), pair[0]);
        P.each((x, y, cur) => { if (cur !== pair[0]) return null; const a = Math.atan2(y - 12.6, x - cx) + Math.PI / 2; return (Math.floor((a / (Math.PI / 5)) + 10) % 2) ? pair[1] : null; });
        P.circle(cx, 12.6, 1.4, 'w');
      } else {
        P.poly([[5, 7], [9, 2.4], [17, 2.4], [21, 7], [cx, 22.6]], pair[0]);
        P.poly([[5, 7], [21, 7], [cx, 22.6]], pair[1]);
        P.poly([[9, 7], [17, 7], [cx, 22.6]], pair[0]);
        P.poly([[9, 2.4], [cx, 7], [17, 2.4]], 'w');
      }
      if (bow) { P.poly([[cx, 1.6], [cx - 4, -0.4], [cx - 4, 3.6]], bow); P.poly([[cx, 1.6], [cx + 4, -0.4], [cx + 4, 3.6]], bow); P.circle(cx, 1.6, 1, bow); }
      [[2, 3], [23.6, 4], [22.6, 20]].forEach(([x, y]) => { P.line(x - 1, y, x + 1, y, 'e', 0.3); P.line(x, y - 1, x, y + 1, 'e', 0.3); });
      return P.rows();
    } };
  },
  // ---------------- CACTO ----------------
  cacto(rng) {
    const pot = GP(rng, ['o', 'u', 'b', 'r', 'v', 'p', 'c']), flower = GP(rng, ['p', 'r', 'y', 'm', 'o']);
    const armL = GR(rng, 7, 12), armR = GR(rng, 6, 12), potPat = GP(rng, ['band', 'zig', 'dots']);
    return { name: 'Cacto com flor ' + (ADJ[flower] ? ADJ[flower][1] : ''), theme: 'Plantas', draw(sc = 1) {
      const P = pixelCanvas(22, 30, '.', sc), cx = 11;
      P.ellipse(cx, 12, 4, 10, 'g');
      P.ellipse(4.6, armL, 1.8, 3.4, 'g'); P.rect(4.6, armL + 1, 4, 2.2, 'g');
      P.ellipse(17.4, armR, 1.8, 3.4, 'g'); P.rect(13.4, armR + 1, 4, 2.2, 'g');
      P.each((x, y, cur) => (cur === 'g' && (Math.abs(x - cx) < 0.35 || Math.abs(x - 4.6) < 0.3 || Math.abs(x - 17.4) < 0.3) && y > 3 ? 'h' : null));
      [[9, 6], [13, 9], [9, 13], [13, 16], [4, armL - 1], [17.4, armR - 1.4]].forEach(([x, y]) => P.set(x, y, 'w'));
      P.circle(cx, 2.6, 2.2, flower); P.set(cx, 2.6, 'y');
      P.rect(4.4, 19.6, 13.2, 2.6, pot);
      P.poly([[5.4, 22], [16.6, 22], [15.2, 29.6], [6.8, 29.6]], pot);
      if (potPat === 'band') P.rect(6, 24.6, 10, 1.2, 'w');
      else if (potPat === 'zig') P.each((x, y, cur) => (cur === pot && y > 23 && y < 28 && Math.abs(y - (25.4 + (Math.abs((x % 2.4) - 1.2) - 0.6) * 1.8)) < 0.45 ? 'w' : null));
      else [[8, 25], [11, 26.4], [14, 25]].forEach(([x, y]) => P.circle(x, y, 0.8, 'w'));
      return P.rows();
    } };
  },
};
const GEN_KEYS = Object.keys(GEN_FAMILIES);

// Desenho da fase L (a partir da 1ª fase depois da lista feita à mão).
// As famílias vêm em blocos embaralhados: em cada bloco todas aparecem uma vez,
// mais um desenho da lista feita à mão (espelhado e em outro tamanho).
function generatedArt(L, firstGen) {
  const fams = [...GEN_KEYS, 'classico'];
  const k = L - firstGen, block = Math.floor(k / fams.length);
  const order = shuffleArr(fams.slice(), mulberry32(block * 7907 + 31));
  if (block > 0) { // não repete a família na virada de bloco
    const prev = shuffleArr(fams.slice(), mulberry32((block - 1) * 7907 + 31));
    if (order[0] === prev[prev.length - 1]) [order[0], order[1]] = [order[1], order[0]];
  }
  const fam = order[k % fams.length];
  const rng = mulberry32(L * 48271 + 99);
  if (fam === 'classico' && typeof ART_LIBRARY !== 'undefined') {
    const art = GP(rng, ART_LIBRARY), flip = rng() < 0.6 && art.theme !== 'Quadros';
    return { name: art.name, theme: art.theme, draw: sc => (flip ? flipRows(art.draw(sc)) : art.draw(sc)) };
  }
  return GEN_FAMILIES[fam === 'classico' ? 'flor' : fam](rng);
}
