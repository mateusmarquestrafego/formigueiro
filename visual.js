'use strict';
// ============================================================
//  TÍTULOS, AVATARES E MOLDURAS
//  >>> NÚMEROS AQUI EM CIMA <<<  (n = meta; mel = preço; sem n nem mel = todos têm)
// ============================================================
const VISUAL = {
  a: [      // avatares
    { id: 'classica', d: 'Todos têm, em 6 cores' }, { id: 'mineira', d: 'Vença 25 fases', k: 'fase', n: 25 }, { id: 'chef', d: 'Abra 10 baús do dia', k: 'bh', n: 10 },
    { id: 'fone', d: 'Jogue 10 horas', k: 'horas', n: 10 }, { id: 'pirata', d: 'Vença 10 desafios do dia', k: 'des', n: 10 }, { id: 'ninja', d: 'Vença 25 no x1', k: 'x1v', n: 25 },
    { id: 'detetive', d: '50 fases sem ajuda', k: 'rec', n: 50 }, { id: 'astronauta', d: 'Vença 500 fases', k: 'fase', n: 500 },
    { id: 'robo', mel: 120 }, { id: 'mago', mel: 150 }, { id: 'cavaleiro', mel: 150 }, { id: 'unicornio', mel: 250 }, { id: 'rei', mel: 250 }, { id: 'dragao', mel: 300 },
    { id: 'rainha', d: 'Só no Passe Rainha', k: 'rainha', n: 1, passe: true },
  ],
  f: [      // molduras
    { id: 'madeira', d: 'Todos têm' }, { id: 'pedra', d: 'Vença 50 fases', k: 'fase', n: 50 }, { id: 'bronze', d: '10 conquistas', k: 'conq', n: 10 }, { id: 'prata', d: '25 conquistas', k: 'conq', n: 25 },
    { id: 'ouro', d: '40 conquistas', k: 'conq', n: 40 }, { id: 'folhas', d: 'Vença 100 fases', k: 'fase', n: 100 }, { id: 'cristal', d: '10 fases em 1º lugar', k: 'r1', n: 10 }, { id: 'fogo', d: 'Sequência máxima 5 vezes', k: 'seq', n: 5 },
    { id: 'gelo', mel: 120 }, { id: 'doce', mel: 120 }, { id: 'cereja', mel: 150 }, { id: 'mel', mel: 150 }, { id: 'galaxia', mel: 250 }, { id: 'raio', mel: 250 }, { id: 'dragao', mel: 300 },
    { id: 'rainha', d: 'Só no Passe Rainha', k: 'rainha', n: 1, passe: true },
  ],
  // só no passe daquele mês (ano-mês), depois não volta. Os níveis em que saem ficam em LOJA.passeMes
  mes: {
    a: [{ id: 'raposa', mes: '2027-1', tr: 1 }, { id: 'leao', mes: '2027-1', tr: 2 }, { id: 'cupcake', mes: '2027-2', tr: 1 }, { id: 'reibolo', mes: '2027-2', tr: 2 }],
    f: [{ id: 'patas', mes: '2027-1', tr: 1 }, { id: 'juba', mes: '2027-1', tr: 2 }, { id: 'sorvete', mes: '2027-2', tr: 1 }, { id: 'bolo', mes: '2027-2', tr: 2 }],
    t: [{ id: 'fera', nome: 'Fera', r: 'r', mes: '2027-1', tr: 0 }, { id: 'reidaselva', nome: 'Rei da Selva', r: 'm', mes: '2027-1', tr: 2 }, { id: 'bocadoce', nome: 'Boca Doce', r: 'r', mes: '2027-2', tr: 0 }, { id: 'docelenda', nome: 'Doce Lenda', r: 'm', mes: '2027-2', tr: 2 }],
  },
  // títulos: [código, nome, raridade (c comum, r raro, e épico, l lendário, m mítico), como ganha, o que conta, meta]
  t: [
    ['Blocos', [['catador', 'Catador', 'c', 'Pegue 1.000 blocos', 'bl', 1000], ['carregador', 'Carregador', 'r', 'Pegue 10.000 blocos', 'bl', 10000], ['devorador', 'Devorador de Blocos', 'l', 'Pegue 50.000 blocos', 'bl', 50000], ['engolemundo', 'Engole-Mundo', 'm', 'Pegue 500.000 blocos', 'bl', 500000]]],
    ['Fases', [['curioso', 'Curioso', 'c', 'Vença 25 fases', 'fase', 25], ['explorador', 'Explorador', 'r', 'Vença 100 fases', 'fase', 100], ['veterano', 'Veterano', 'e', 'Vença 250 fases', 'fase', 250], ['mestre', 'Mestre do Túnel', 'l', 'Vença 500 fases', 'fase', 500], ['dono', 'Dono do Formigueiro', 'm', 'Vença 1.000 fases', 'fase', 1000]]],
    ['Tempo de jogo', [['somaisuma', 'Só Mais Uma', 'c', 'Jogue 5 horas', 'horas', 5], ['semsono', 'Sem Sono', 'e', 'Jogue 25 horas', 'horas', 25], ['moroaqui', 'Moro Aqui', 'l', 'Jogue 100 horas', 'horas', 100]]],
    ['Fases muito difíceis', [['cascagrossa', 'Casca Grossa', 'r', 'Vença 10 fases muito difíceis', 'boss', 10], ['inquebravel', 'Inquebrável', 'e', 'Vença 50 fases muito difíceis', 'boss', 50]]],
    ['Sem ajuda', [['naraca', 'Na Raça', 'c', '25 fases sem usar ajuda', 'rec', 25], ['genio', 'Cabeça de Gênio', 'e', '100 fases sem usar ajuda', 'rec', 100]]],
    ['Melhores tempos', [['ligeirinho', 'Ligeirinho', 'c', 'Fique em 1º em 1 fase', 'r1', 1], ['relampago', 'Relâmpago', 'r', 'Fique em 1º em 10 fases', 'r1', 10], ['relogio', 'Dono do Relógio', 'l', 'Fique em 1º em 50 fases', 'r1', 50]]],
    ['x1', [['briguento', 'Briguento', 'c', 'Vença 10 partidas', 'x1v', 10], ['duelista', 'Duelista', 'r', 'Vença 50 partidas', 'x1v', 50], ['carrasco', 'Carrasco', 'e', 'Vença 100 partidas', 'x1v', 100], ['lendax1', 'Lenda do x1', 'm', 'Chegue ao rank Lenda', 'lenda', 1]]],
    ['Ranking do mês', [['podio', 'Pódio do Mês', 'e', 'Fique entre os 3 primeiros do mês', 'podio', 1], ['campeao', 'Campeão do Mês', 'm', 'Fique em 1º no mês', 'camp', 1]]],
    ['Poderes', [['maonaroda', 'Mão na Roda', 'c', 'Use 50 poderes', 'pod', 50], ['ima', 'Viciado em Ímã', 'r', 'Use 100 ímãs', 'ima', 100]]],
    ['Desafio do dia', [['pontual', 'Pontual', 'r', 'Vença 30 desafios do dia', 'des', 30], ['mesperfeito', 'Mês Perfeito', 'e', 'Complete todos os dias de um mês', 'mes', 1], ['anoperfeito', 'Ano Perfeito', 'm', 'Complete 12 meses', 'mes', 12]]],
    ['Dias jogados', [['dacasa', 'Da Casa', 'c', 'Jogue em 30 dias', 'dias', 30], ['fiel', 'Fiel', 'e', 'Jogue em 100 dias', 'dias', 100], ['prehistorico', 'Pré-Histórico', 'm', 'Jogue em 365 dias', 'dias', 365]]],
    ['Amigos', [['genteboa', 'Gente Boa', 'c', 'Mande 20 vidas', 'vidas', 20], ['popular', 'Popular', 'r', 'Tenha 10 amigos', 'amigos', 10], ['recrutador', 'Recrutador', 'e', 'Traga 5 amigos até a fase 10', 'conv', 5]]],
    ['Equipe', [['missaocumprida', 'Missão Cumprida', 'c', 'Complete 1 missão com a equipe', 'eqf', 1], ['carregouotime', 'Carregou o Time', 'r', 'Termine 1 semana em 1º na equipe', 'eq1', 1], ['motor', 'Motor da Equipe', 'e', 'Termine 5 semanas em 1º na equipe', 'eq1', 5],
      ['timenascostas', 'Time nas Costas', 'l', 'Faça metade da missão da equipe', 'eqc', 1], ['tricampeao', 'Tricampeão', 'l', '3 semanas seguidas em 1º na equipe', 'eqs', 3], ['invenciveis', 'Invencível', 'l', 'Complete 15 missões com a equipe', 'eqf', 15],
      ['exercito', 'Exército de Um', 'm', 'Faça metade da missão 5 vezes', 'eqc', 5], ['lendadotime', 'Lenda do Time', 'm', 'Termine 20 semanas em 1º na equipe', 'eq1', 20]]],
    ['Ouro', [['cofrinho', 'Cofrinho', 'r', 'Ganhe 50.000 de ouro', 'ouro', 50000], ['magnata', 'Magnata', 'l', 'Ganhe 500.000 de ouro', 'ouro', 500000]]],
    ['Passe Rainha', [['majestade', 'Vossa Majestade', 'm', 'Só no Passe Rainha', 'rainha', 1]]],
    ['Secretos', [['coruja', 'Coruja', 'r', 'Vença 10 fases de madrugada', 'cj', 10, 1], ['azarado', 'Azarado', 'c', 'Perca 10 vezes seguidas', 'az', 10, 1], ['triz', 'Por um Triz', 'e', 'Vença 10 fases depois de continuar', 'tz', 10, 1]]],
  ],
};

// Avatares e molduras em SVG (arte própria)
const Visual = (() => {
  let uid = 0; const K = '#2b170a';
  const lg = (id, a, b, c, v = 1) => `<linearGradient id="${id}" x2="${v ? 0 : 1}" y2="1"><stop stop-color="${a}"/>${c ? `<stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/>` : `<stop offset="1" stop-color="${b}"/>`}</linearGradient>`;
  const rg = (id, a, b) => `<radialGradient id="${id}" cx=".36" cy=".28" r=".85"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`;
  const st = `stroke="${K}" stroke-width="2.600" stroke-linejoin="round" stroke-linecap="round"`, star = (x, y, r, c, s = '') => `<path d="${Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; return (i ? 'L' : 'M') + (x + Math.cos(a) * q).toFixed(1) + ' ' + (y + Math.sin(a) * q).toFixed(1); }).join('')}Z" fill="${c}" ${s}/>`;
  const shine = (x, y, r) => `<path d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z" fill="#fff"/>`;
  // [nome, cor clara, cor escura, fundo claro, fundo escuro, atrás, corpo, rosto/chapéu, sem antena]
  const olho = '<g><ellipse cx="40" cy="55" rx="7.500" ry="8.500" fill="#fff"/><ellipse cx="60" cy="55" rx="7.500" ry="8.500" fill="#fff"/><circle cx="41.500" cy="56.500" r="4.600" fill="#2b170a"/><circle cx="58.500" cy="56.500" r="4.600" fill="#2b170a"/><circle cx="43" cy="54.500" r="1.600" fill="#fff"/><circle cx="60" cy="54.500" r="1.600" fill="#fff"/></g>';
  const boca = `<path d="M43 68q7 6 14 0" fill="none" ${st}/><ellipse cx="31" cy="64" rx="4" ry="3" fill="#ff8f9a" opacity=".75"/><ellipse cx="69" cy="64" rx="4" ry="3" fill="#ff8f9a" opacity=".75"/>`;
  const A = {
    cupcake: ['Cupcake', '#ffb9d6', '#ee6aa3', '#fff3c9', '#ffb35c', '', '<path d="M28 88H72L67 104H33Z" fill="#8fd3ff" '+st+'/><path d="M40 89l2 15M50 89v15M60 89l-2 15" stroke="#4a94d0" stroke-width="2.500"/>', i => `<path d="M21 46Q14 32 30 29Q28 15 44 15Q50 2 58 15Q73 14 71 29Q86 32 79 46Q72 54 65 46Q58 54 50 46Q42 54 35 46Q28 54 21 46Z" fill="url(#h${i})" ${st}/><circle cx="51" cy="8" r="7" fill="#e5304d" ${st}/><path d="M52 2Q56-6 64-5" fill="none" stroke="#3b7a2c" stroke-width="2.500"/><g stroke-width="3.200" stroke-linecap="round"><path d="M34 35l4 3" stroke="#4fc3ff"/><path d="M50 27l5-2" stroke="#ffc53a"/><path d="M64 36l3-4" stroke="#8fdc5e"/><path d="M42 24l1 4" stroke="#c58bff"/></g>`, ['#fffdf6', '#ffe0ef'], 1],
    reibolo: ['Rei do Bolo', '#e2a472', '#94552c', '#ffd9ea', '#e2579a', '<circle cx="50" cy="50" r="47" fill="#fff" opacity=".22"/><circle cx="50" cy="50" r="38" fill="#fff" opacity=".2"/>', '<path d="M14 104Q18 82 50 86T86 104Z" fill="#d42a6d" '+st+'/><path d="M22 92Q50 74 78 92Q78 101 70 99Q50 88 30 99Q22 101 22 92Z" fill="#fff" '+st+'/><g fill="#5a2f10"><ellipse cx="32" cy="93" rx="1.600" ry="2.600"/><ellipse cx="41" cy="89" rx="1.600" ry="2.600"/><ellipse cx="59" cy="89" rx="1.600" ry="2.600"/><ellipse cx="68" cy="93" rx="1.600" ry="2.600"/></g>', i => `<rect x="33" y="9" width="34" height="22" rx="4" fill="#7c4020" ${st}/><path d="M30 13Q30 5 39 5H61Q70 5 70 13Q70 20 66 19.500Q62.500 19 62.500 15Q59 12.500 57 16Q56.500 22 52 21.500Q48 21 48 15.500Q45 12.500 43 16Q42 20.500 37.500 19.500Q30 20 30 13Z" fill="#fff3f9" ${st}/><g stroke-width="2.600" stroke-linecap="round"><path d="M37 10l3 1.500" stroke="#4fc3ff"/><path d="M60 9l3 2" stroke="#ffb52e"/><path d="M65 14l.5 2" stroke="#8fdc5e"/></g><path d="M26 36L20 17L34 26L42 17L50 26L58 17L66 26L80 17L74 36Q50 27 26 36Z" fill="url(#h${i})" ${st}/><circle cx="20" cy="16" r="3" fill="#ff5d8f" ${st}/><circle cx="80" cy="16" r="3" fill="#ff5d8f" ${st}/><circle cx="50" cy="29" r="2.800" fill="#4fc3ff"/><circle cx="38" cy="30.500" r="2" fill="#ff5d8f"/><circle cx="62" cy="30.500" r="2" fill="#ff5d8f"/><circle cx="50" cy="7" r="5" fill="#e5304d" ${st}/><circle cx="48.500" cy="5.500" r="1.400" fill="#fff"/><path d="M50 67Q43 61 36 66Q30 70 25 64Q25 77 38 77Q46 77 50 71Q54 77 62 77Q75 77 75 64Q70 70 64 66Q57 61 50 67Z" fill="#fffdf8" ${st}/><path d="M34 70q4 2 8-1M66 70q-4 2-8-1" fill="none" stroke="#e9c9d8" stroke-width="2" stroke-linecap="round"/><ellipse cx="50" cy="65" rx="4.200" ry="3.200" fill="#e5304d" ${st}/>`, ['#fff3a8', '#f2a81a'], 1],
    raposa: ['Raposa', '#ffa24d', '#e2600f', '#e6f7c0', '#74b84a', '<path d="M80 104Q104 92 96 62Q82 70 74 92Z" fill="#f07a1c" '+st+'/><path d="M97 63Q99 74 94 82L84 74Z" fill="#fff"/><path d="M27 42L18 8L46 26Z M73 42L82 8L54 26Z" fill="#e8690f" '+st+'/><path d="M28 32L24 17L37 26Z M72 32L76 17L63 26Z" fill="#5a2a14"/>', '<path d="M38 84Q50 96 62 84L58 104H42Z" fill="#fff"/>', i => `<path d="M24 60Q34 62 44 66Q50 70 56 66Q66 62 76 60Q74 82 50 82T24 60Z" fill="#fff" ${st}/><ellipse cx="50" cy="66" rx="5" ry="3.800" fill="${K}"/><path d="M42 72q4 5 8 0q4 5 8 0" fill="none" ${st}/><circle cx="33" cy="69" r="3.500" fill="#ff8f9a" opacity=".7"/><circle cx="67" cy="69" r="3.500" fill="#ff8f9a" opacity=".7"/>`, ['#fff', '#fff'], 1],
    leao: ['Leão Real', '#ffd877', '#f0a01c', '#ffb36b', '#b3261e', Array.from({ length: 14 }, (_, j) => `<path d="M42 30Q50 ${j % 2 ? -4 : 2} 58 30Z" transform="translate(0 0) rotate(${j * 360 / 14} 50 55)" fill="${j % 2 ? '#c4541a' : '#e2761f'}" ${st}/>`).join('') + '<circle cx="50" cy="55" r="34" fill="#d4651c"/>', '<path d="M16 104Q20 84 50 88T84 104Z" fill="#a51d2d" '+st+'/><path d="M34 88Q50 100 66 88" fill="none" stroke="#ffd24a" stroke-width="5"/>', i => `<path d="M33 31L28 8L41 17L50 3L59 17L72 8L67 31Q50 24 33 31Z" fill="url(#h${i})" ${st}/><circle cx="50" cy="20" r="4" fill="#e5304d" ${st}/><path d="M38 66Q50 60 62 66Q62 79 50 79T38 66Z" fill="#fff6dc" ${st}/><path d="M45 65h10l-5 5z" fill="${K}"/><path d="M44 72q3 4 6 0q3 4 6 0" fill="none" ${st}/>${shine(40, 21, 5)}`, ['#fff3a8', '#f2a81a'], 1],
    classica: ['Clássica', '#ff8a86', '#d5333c', '#d8f3ff', '#6fc0ee'],
    mineira: ['Mineira', '#ffb067', '#e06312', '#e9d3b0', '#a67440', '', '<path d="M34 88l6 14h20l6-14" fill="#3d6fc4" '+st+'/>', i => `<path d="M21 43Q22 17 50 17T79 43Z" fill="url(#h${i})" ${st}/><path d="M16 44Q50 34 84 44L83 49Q50 40 17 49Z" fill="#e89a0c" ${st}/><circle cx="50" cy="29" r="9" fill="#f4f7fa" ${st}/><circle cx="50" cy="29" r="5" fill="#fff6a8"/><path d="M44 22L30 2H70L56 22Z" fill="#fff6a8" opacity=".45"/>`, ['#ffe27a', '#f0ab14']],
    chef: ['Chef', '#ffd36b', '#e59a08', '#ffe3d6', '#ff9f7a', '', '<path d="M28 90Q50 80 72 90V104H28Z" fill="#fff" '+st+'/><circle cx="50" cy="94" r="2" fill="#2b170a"/>', i => `<path d="M28 42V30Q14 27 19 14Q26 4 36 10Q50-4 64 10Q75 4 81 14Q86 27 72 30V42Q50 35 28 42Z" fill="url(#h${i})" ${st}/><path d="M28 36Q50 29 72 36" fill="none" stroke="#c9b9a8" stroke-width="2"/><path d="M39 65q5-5 11 0q6-5 11 0q-2 6-11 2q-9 4-11-2" fill="#5a3014"/>`, ['#ffffff', '#e4dcd2'], 1],
    fone: ['DJ', '#c993ff', '#7a35cf', '#ffd0f0', '#ff6fb5', '', '', i => `<path d="M22 54Q20 20 50 20T78 54" fill="none" stroke="${K}" stroke-width="11"/><path d="M22 54Q20 20 50 20T78 54" fill="none" stroke="#35e0d0" stroke-width="6"/><rect x="12" y="46" width="15" height="25" rx="7" fill="url(#h${i})" ${st}/><rect x="73" y="46" width="15" height="25" rx="7" fill="url(#h${i})" ${st}/>`, ['#5ff5e4', '#12a99c']],
    ninja: ['Ninja', '#5b6478', '#20242f', '#ffb3a8', '#c9333f', '<path d="M76 46L96 34L92 50L99 60L78 54Z" fill="#e5484d" '+st+'/>', '', i => `<path d="M23.500 62Q50 72 76.500 62Q74 82 50 82T23.500 62Z" fill="#2c3240" ${st}/><path d="M24 42Q50 33 76 42V50Q50 40 24 50Z" fill="url(#h${i})" ${st}/><rect x="41" y="36" width="18" height="9" rx="2" fill="#dfe6ee" ${st}/>`, ['#ff6a6e', '#c4232c'], 1, 1],
    pirata: ['Pirata', '#7bd98a', '#2f8f45', '#bfe9ff', '#2a86c9', '', '', i => `<path d="M13 42Q24 10 50 15Q76 10 87 42Q50 26 13 42Z" fill="url(#h${i})" ${st}/><path d="M17 40Q50 25 83 40" fill="none" stroke="#ffd24a" stroke-width="3"/><circle cx="50" cy="24" r="5" fill="#fff"/><path d="M42 33l16-6M42 27l16 6" stroke="#fff" stroke-width="2.500" stroke-linecap="round"/><path d="M27 45L74 62" stroke="${K}" stroke-width="3"/><path d="M52 47Q61 44 69 50Q70 64 60 64Q51 62 52 47Z" fill="#241a18" ${st}/>`, ['#4a3f55', '#1f1828'], 1],
    detetive: ['Detetive', '#7fb8ff', '#2a62c9', '#fff0c2', '#d9a74a', '', '<path d="M24 98Q28 82 42 82L50 93L58 82Q72 82 76 98V104H24Z" fill="#b98046" '+st+'/>', i => `<path d="M28 40Q28 13 42 17Q50 21 58 17Q72 13 72 40Z" fill="url(#h${i})" ${st}/><path d="M28 34Q50 26 72 34V41Q50 33 28 41Z" fill="#5b2f18"/><path d="M12 45Q50 27 88 45Q50 40 12 45Z" fill="#a86d38" ${st}/><circle cx="60" cy="56" r="12" fill="#fff" opacity=".35"/><circle cx="60" cy="56" r="12" fill="none" stroke="#e0a21c" stroke-width="3.500"/><path d="M68 65l9 11" stroke="#7a4a22" stroke-width="6" stroke-linecap="round"/>`, ['#d79a5b', '#96602c'], 1],
    astronauta: ['Astronauta', '#ffab5e', '#e8590c', '#5a4bd0', '#130f3a', '<g fill="#fff"><circle cx="12" cy="18" r="1.500"/><circle cx="86" cy="12" r="2"/><circle cx="92" cy="40" r="1.300"/><circle cx="7" cy="50" r="1.300"/></g><circle cx="50" cy="54" r="39" fill="#f3f6fb" '+st+'/><circle cx="50" cy="54" r="32" fill="#26356e" '+st+'/>', '<path d="M22 92Q50 78 78 92V104H22Z" fill="#e4eaf3" '+st+'/><rect x="42" y="90" width="16" height="9" rx="2" fill="#e5484d"/>', i => `<path d="M24 42Q31 26 47 25" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".75"/>`, 0, 1],
    rei: ['Rei', '#ff8a86', '#c4232c', '#e6c2ff', '#7a35cf', '', '<path d="M18 104Q22 82 50 86T82 104Z" fill="#c21f3a" '+st+'/><path d="M32 86Q50 97 68 86" fill="none" stroke="#fff" stroke-width="8"/><g fill="#2b170a"><circle cx="38" cy="90" r="1.300"/><circle cx="50" cy="92" r="1.300"/><circle cx="62" cy="90" r="1.300"/></g>', i => `<path d="M24 40L18 12L34 24L50 5L66 24L82 12L76 40Q50 30 24 40Z" fill="url(#h${i})" ${st}/><g ${st}><circle cx="18" cy="11" r="4" fill="#ff5d6c"/><circle cx="50" cy="5" r="4" fill="#4fc3ff"/><circle cx="82" cy="11" r="4" fill="#ff5d6c"/></g><path d="M50 21l5 6-5 6-5-6z" fill="#3fd07a" ${st}/>${shine(33, 29, 5)}`, ['#fff0a0', '#f0a010'], 1],
    mago: ['Mago', '#8fd3ff', '#2f7fd0', '#4a3bb0', '#1a1350', '<g fill="#ffe27a"><circle cx="14" cy="26" r="1.800"/><circle cx="88" cy="30" r="1.800"/><circle cx="10" cy="60" r="1.300"/></g>', '', i => `<path d="M26 39Q34 14 62-1Q58 12 74 39Z" fill="url(#h${i})" ${st}/>${star(47, 26, 6, '#ffe27a')}${star(60, 31, 3.500, '#ffe27a')}<path d="M9 45Q50 24 91 45Q50 38 9 45Z" fill="#5a27a8" ${st}/><path d="M30 68Q32 98 50 102Q68 98 70 68Q60 74 50 71Q40 74 30 68Z" fill="#f4f7fb" ${st}/><path d="M43 73q7 5 14 0" fill="none" ${st}/>`, ['#a05cf5', '#4a1f98'], 1],
    cavaleiro: ['Cavaleiro', '#ffd36b', '#e08c08', '#c8e6b0', '#4d8f3c', '<path d="M50 14Q64-8 82 6Q70 8 66 24Z" fill="#e5484d" '+st+'/>', '<path d="M20 104Q22 84 50 84T80 104Z" fill="#aab6c6" '+st+'/>', i => `<path d="M21 62Q16 18 50 17T79 62L74 74V50Q50 38 26 50V74Z" fill="url(#h${i})" ${st}/><path d="M50 17V41" stroke="#ffd24a" stroke-width="5"/><path d="M26 50Q50 38 74 50" fill="none" stroke="#ffd24a" stroke-width="3.500"/><circle cx="24" cy="57" r="2" fill="${K}"/><circle cx="76" cy="57" r="2" fill="${K}"/>${shine(35, 30, 6)}`, ['#f6fafe', '#8896aa'], 0, 1],
    dragao: ['Dragão', '#ffc27a', '#f0761a', '#ffb199', '#a81f2e', '<path d="M20 78L2 58L4 88Z M80 78L98 58L96 88Z" fill="#2f9e58" '+st+'/>', '<path d="M22 104Q24 80 50 80T78 104Z" fill="#37b566" '+st+'/><path d="M36 104Q38 88 50 88T64 104Z" fill="#ffe9a8"/>', i => `<path d="M30 22L20 2L40 14Z M70 22L80 2L60 14Z" fill="#ffe9a8" ${st}/><path d="M20 64Q14 13 50 13T80 64Q76 78 70 78Q80 40 50 38T30 78Q24 78 20 64Z" fill="url(#h${i})" ${st}/><path d="M42 14l8-9 8 9" fill="#ff7d3c" ${st}/><circle cx="37" cy="26" r="4.500" fill="#fff" ${st}/><circle cx="63" cy="26" r="4.500" fill="#fff" ${st}/><circle cx="38" cy="26" r="1.800" fill="${K}"/><circle cx="62" cy="26" r="1.800" fill="${K}"/><path d="M33 40l4 6 3-7M67 40l-4 6-3-7" fill="#fff" ${st}/>`, ['#6fe39a', '#1f8a4a'], 0, 1],
    robo: ['Robô', '#dfe9f5', '#7d8fa8', '#a8fff0', '#138a94', '', '<path d="M24 104Q26 84 50 84T76 104Z" fill="#6a7c96" '+st+'/><circle cx="50" cy="96" r="5" fill="#4ff5d2" '+st+'/>', i => `<rect x="28" y="43" width="44" height="24" rx="11" fill="#0d2233" ${st}/><g fill="#4ff5d2"><rect x="35" y="49" width="8" height="12" rx="4"/><rect x="57" y="49" width="8" height="12" rx="4"/></g><path d="M42 74h16" stroke="${K}" stroke-width="5" stroke-linecap="round"/><path d="M43 74h14" stroke="#4ff5d2" stroke-width="2" stroke-dasharray="3 2.500"/><circle cx="21" cy="55" r="5" fill="#ff7d3c" ${st}/><circle cx="79" cy="55" r="5" fill="#ff7d3c" ${st}/>`, 0, 2],
    unicornio: ['Unicórnio', '#ffffff', '#e3cdf5', '#ffd6f3', '#a78bff', '<path d="M70 30Q98 34 90 62Q100 78 84 92Q76 70 72 60Z" fill="#ff8fc8" '+st+'/><path d="M74 42Q90 48 84 66Q90 76 80 84" fill="none" stroke="#8be0ff" stroke-width="6" stroke-linecap="round"/>', '', i => `<path d="M43 29L52-4L59 28Z" fill="url(#h${i})" ${st}/><path d="M46 20l11-4M48 11l7-3" stroke="#d98a10" stroke-width="2.200"/><path d="M26 45Q28 24 50 26Q72 24 76 44Q62 34 52 40Q42 32 26 45Z" fill="#ff8fc8" ${st}/><path d="M36 33Q44 28 52 33" fill="none" stroke="#8be0ff" stroke-width="4" stroke-linecap="round"/>`, ['#fff3a8', '#f7b01c'], 1, 1],
    rainha: ['Rainha', '#e0a0ff', '#8d35d8', '#ffe9a0', '#e08a12', '<g stroke="#fff6cf" stroke-width="5" opacity=".6"><path d="M50 50L-8 10M50 50L25-12M50 50L75-12M50 50L108 10M50 50L-10 60M50 50L110 60"/></g>', '<path d="M14 104Q18 80 50 86T86 104Z" fill="#6a2fb8" '+st+'/><path d="M34 85Q50 98 66 85" fill="none" stroke="#ffd24a" stroke-width="5"/><circle cx="50" cy="94" r="4.500" fill="#ff5d8f" '+st+'/>', i => `<path d="M25 39Q18 24 16 16Q28 26 34 25Q36 14 50 1Q64 14 66 25Q72 26 84 16Q82 24 75 39Q50 28 25 39Z" fill="url(#h${i})" ${st}/><path d="M50 12l6 9-6 8-6-8z" fill="#ff5d8f" ${st}/><circle cx="33" cy="32" r="2.800" fill="#4fc3ff"/><circle cx="67" cy="32" r="2.800" fill="#4fc3ff"/>${shine(60, 14, 5)}<path d="M30 48l-5-4M31 44l-3-5M70 48l5-4M69 44l3-5" ${st}/>`, ['#fff3b0', '#f2a91c'], 1],
  };
  function avatar(k, cor) {
    const [, a, b, f1, f2, tras = '', corpo = '', chapeu, hc, semAnt, semOlho] = norm(k === 'classica' ? [A[k][0], ...(COR[cor] || COR[0]), A[k][3], A[k][4]] : A[k]), i = 'v' + uid++;
    const ant = semAnt ? '' : `<path d="M39 33Q34 12 24 15M61 33Q66 12 76 15" fill="none" stroke="${K}" stroke-width="4" stroke-linecap="round"/><circle cx="23" cy="15" r="5.500" fill="url(#c${i})" ${st}/><circle cx="77" cy="15" r="5.500" fill="url(#c${i})" ${st}/>`;
    return `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice"><defs>${rg('c' + i, a, b)}${rg('f' + i, f1, f2)}${hc ? lg('h' + i, hc[0], hc[1]) : ''}</defs><rect width="100" height="100" fill="url(#f${i})"/>${tras}${ant}<path d="M26 104Q26 78 50 78T74 104Z" fill="url(#c${i})" ${st}/>${corpo}<circle cx="50" cy="55" r="27" fill="url(#c${i})" ${st}/><ellipse cx="39" cy="38" rx="9" ry="4.500" fill="#fff" opacity=".4" transform="rotate(-28 39 38)"/>${semOlho ? '' : olho + (['mago', 'ninja', 'raposa', 'leao', 'reibolo'].includes(k) ? '' : boca)}${chapeu ? chapeu(i) : ''}</svg>`;
  }
  // arruma a lista: os campos do fim mudam conforme o avatar
  function norm(v) { const [n, a, b, f1, f2, t, c, h, x, y] = v; const hc = Array.isArray(x) ? x : null, m = Array.isArray(x) ? y : x, s = Array.isArray(x) ? v[10] : y; return [n, a, b, f1, f2, t, c, h, hc, [1].includes(m) && !['chef'].includes(n) || (!hc && h) ? 1 : 0, n === 'Robô']; }

  // ---------- molduras: anel com volume + enfeites ----------
  const RR = (d, r) => `M${d + r} ${d}H${120 - d - r}A${r} ${r} 0 0 1 ${120 - d} ${d + r}V${120 - d - r}A${r} ${r} 0 0 1 ${120 - d - r} ${120 - d}H${d + r}A${r} ${r} 0 0 1 ${d} ${120 - d - r}V${d + r}A${r} ${r} 0 0 1 ${d + r} ${d}Z`;
  const anel = (i, c, o) => `<path d="${RR(8, 25)}${RR(19, 17)}" fill-rule="evenodd" fill="url(#m${i})" stroke="${o}" stroke-width="3"/><path d="${RR(11, 22.500)}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.800"/><path d="${RR(17, 18.500)}" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="2"/>`;
  const cantos = f => [[17, 17, 0], [103, 17, 90], [103, 103, 180], [17, 103, 270]].map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r})">${f(r)}</g>`).join('');
  const folha = (x, y, r, s, c = '#5cc04a') => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 0Q-9-9 0-22Q9-9 0 0Z" fill="${c}" stroke="#1f5a22" stroke-width="1.800"/><path d="M0-2V-16" stroke="#1f5a22" stroke-width="1.300"/></g>`;
  const flor = (x, y, s, c, m) => `<g transform="translate(${x} ${y}) scale(${s})">${[0, 72, 144, 216, 288].map(a => `<ellipse cy="-6.500" rx="5" ry="6.500" transform="rotate(${a})" fill="${c}" stroke="#a33a68" stroke-width="1.200"/>`).join('')}<circle r="3.500" fill="${m}"/></g>`;
  const cristal = (x, y, r, s, a, b, o) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0-17L7-7L4 6H-4L-7-7Z" fill="${a}" stroke="${o}" stroke-width="2" stroke-linejoin="round"/><path d="M0-17L0 6H4L7-7Z" fill="${b}"/></g>`;
  const chama = (x, y, s, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 8Q-13 6-10-7Q-7-4-5-6Q-6-16 2-23Q2-14 7-11Q12-5 9 2Q7 8 0 8Z" fill="#ff5a1f" stroke="#8a1a08" stroke-width="2" stroke-linejoin="round"/><path d="M0 7Q-7 5-5-3Q-2-2-1-9Q6-4 5 2Q4 7 0 7Z" fill="#ffd23a"/></g>`;
  const gema = (x, y, r, a, b, o) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${b}" stroke="${o}" stroke-width="2.200"/><circle cx="${x - r * .25}" cy="${y - r * .3}" r="${r * .45}" fill="${a}"/>`;
  const coroa = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-17 8L-21-10L-9-2L0-16L9-2L21-10L17 8Z" fill="#ffd24a" stroke="#8a5000" stroke-width="2.400" stroke-linejoin="round"/><circle cx="-21" cy="-11" r="3" fill="#ff5d8f"/><circle cy="-17" r="3.500" fill="#4fc3ff"/><circle cx="21" cy="-11" r="3" fill="#ff5d8f"/><circle cy="1" r="3.500" fill="#ff5d8f"/></g>`;
  const M = {
    sorvete: ['Sorvete', ['#ffe6c4', '#e9a95f', '#b8722c'], '#5e3210', () => '<path d="M12 60l96 48M12 84l50 26M108 60l-96 48M108 84l-50 26" stroke="#8a4f1c" stroke-width="1.600" opacity="0"/><path d="M8 40Q6 6 32 7H88Q114 6 112 40Q110 50 104 46Q100 42 101 32Q98 22 90 22Q86 30 80 28Q74 20 66 22Q62 30 55 28Q50 20 42 22Q36 32 29 24Q19 24 19 36Q20 56 13 54Q8 50 8 40Z" fill="#ff9cc8" stroke="#5e3210" stroke-width="2.400"/><g stroke-width="3.400" stroke-linecap="round"><path d="M26 14l5 3" stroke="#4fc3ff"/><path d="M46 13l4-2" stroke="#fff"/><path d="M80 12l5 3" stroke="#ffe27a"/><path d="M100 22l3 5" stroke="#8fdc5e"/><path d="M13 34l3 4" stroke="#ffe27a"/></g><circle cx="64" cy="3" r="9" fill="#e5304d" stroke="#5e3210" stroke-width="2.400"/><circle cx="61" cy="0" r="2.500" fill="#fff"/><path d="M66-5Q70-13 78-12" fill="none" stroke="#3b7a2c" stroke-width="2.600"/>'],
    bolo: ['Bolo Real', ['#b9713f', '#7c4020', '#4a210d'], '#35140a', i => `<path d="${RR(13.500, 21)}" fill="none" stroke="#ffdf9a" stroke-width="3.500" opacity=".9"/>` + '<path d="M7 34Q5 7 34 7H86Q115 7 113 34Q113 46 107 46Q101 46 101 36Q101 28 97 23Q93 20 89.500 23Q86 27 82 26.500Q78 26 76 21.500Q72 19 68.500 21.500Q65 24.500 61 24Q57 23.500 54 20.500Q50 18.500 46.500 21Q43 25.500 38 25.500Q33 25 30 21.500Q26 19 22.500 23Q19 28 19 38Q19 52 13 52Q7 51 7 34Z" fill="#ff9ac6" stroke="#35140a" stroke-width="2.400" stroke-linejoin="round"/><path d="M13 27Q15 13 32 12.500H62" fill="none" stroke="#fff" stroke-width="3.500" stroke-linecap="round" opacity=".85"/><g stroke-width="3.200" stroke-linecap="round"><path d="M33 16l4 2" stroke="#4fc3ff"/><path d="M80 15l5-1" stroke="#fff27a"/><path d="M96 17l3 4" stroke="#8fdc5e"/><path d="M106 32l1 4" stroke="#4fc3ff"/><path d="M88 17l1 3" stroke="#fff"/><path d="M12 38l1 4" stroke="#fff27a"/></g>' + [[17, 101, 1, -14], [103, 101, 1, 14]].map(([x, y, s, r]) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 13Q-13 4-11-5Q-6-11 0-8Q6-11 11-5Q13 4 0 13Z" fill="#f0344f" stroke="#35140a" stroke-width="2.400" stroke-linejoin="round"/><path d="M-9-7Q-4-9-3-13L0-9L3-13Q4-9 9-7Q4-3 0-6Q-4-3-9-7Z" fill="#5cc04a" stroke="#1f5a22" stroke-width="1.600" stroke-linejoin="round"/><g fill="#ffe58a"><circle cx="-5" cy="0" r="1.200"/><circle cx="4" cy="-1" r="1.200"/><circle cx="0" cy="5" r="1.200"/><circle cx="-1" cy="-2" r="1"/></g></g>`).join('') + [42, 60, 78].map(x => `<circle cx="${x}" cy="107" r="6" fill="#fff6e8" stroke="#35140a" stroke-width="2.200"/><path d="M${x - 3} 108q3-6 6 0" fill="none" stroke="#e8b7cc" stroke-width="1.800" stroke-linecap="round"/>`).join('') + coroa(60, 7, 1.150) + shine(100, 60, 5) + shine(20, 72, 6)],
    patas: ['Patinhas', ['#ffd39a', '#f08a2c', '#b4530d'], '#5a2606', () => [[17, 40, -8], [14, 76, 8], [106, 40, 8], [104, 78, -10], [42, 106, 80], [78, 107, 96]].map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(.62)" fill="#5a2606"><ellipse cy="4" rx="7" ry="6"/><circle cx="-8" cy="-4" r="3"/><circle cx="-3" cy="-8" r="3"/><circle cx="3" cy="-8" r="3"/><circle cx="8" cy="-4" r="3"/></g>`).join('') + '<path d="M10 36L4-8L42 9Z M110 36L116-8L78 9Z" fill="#f08a2c" stroke="#5a2606" stroke-width="2.600" stroke-linejoin="round"/><path d="M14 24L12 4L29 11Z M106 24L108 4L91 11Z" fill="#ffc9b0"/>'],
    juba: ['Juba de Ouro', ['#fff0a0', '#f5ab1f', '#a85a06'], '#5e2c00', i => Array.from({ length: 28 }, (_, j) => { const a = j * Math.PI * 2 / 28, c = Math.cos(a), s = Math.sin(a), k = 51 / Math.pow(Math.pow(Math.abs(c), 5) + Math.pow(Math.abs(s), 5), .2), g = a * 180 / Math.PI + 90; return `<path d="M-7 4Q-3-6 2-15Q7-5 7 4Z" transform="translate(${60 + c * k} ${60 + s * k}) rotate(${g})" fill="${j % 2 ? '#e2761f' : '#c4541a'}" stroke="#5e2c00" stroke-width="1.800" stroke-linejoin="round"/>`; }).join('') + anel(i, 0, '#5e2c00') + coroa(60, 9, 1.050) + gema(60, 109, 7, '#ffd0d8', '#e5304d', '#6e3d00') + gema(12, 60, 4.500, '#dff6ff', '#4aa8f0', '#6e3d00') + gema(108, 60, 4.500, '#dff6ff', '#4aa8f0', '#6e3d00') + shine(98, 20, 8) + shine(24, 98, 6)],
    madeira: ['Madeira', ['#c98b50', '#a0632e', '#7a4520'], '#4a2710', () => '<path d="M34 13H70M80 15H92M13 40V78M107 36V60M107 72V90M36 107H84" stroke="#5e3416" stroke-width="1.800" stroke-linecap="round" opacity=".6"/>' + cantos(() => '<circle r="4.500" fill="#e2c08a" stroke="#4a2710" stroke-width="2"/><path d="M-2.500-2.500l5 5" stroke="#4a2710" stroke-width="1.600"/>')],
    pedra: ['Pedra', ['#d3dbe2', '#97a4b0', '#697683'], '#3c4650', () => '<path d="M36 9l4 9M78 9l-4 9M9 44l9 4M9 80l9-4M111 40l-9 5M111 78l-9-3M42 111l3-9M84 111l-4-9" stroke="#4d5a66" stroke-width="2.200"/>' + folha(20, 104, -50, .7, '#7fcf5a') + folha(26, 109, -90, .6)],
    bronze: ['Bronze', ['#ffc99a', '#cd7a3d', '#8a4518'], '#56280a', () => cantos(() => '<path d="M-9 9V-3Q-9-9-3-9H9Q1-2-1-1T-9 9Z" fill="#ffd9b0" stroke="#56280a" stroke-width="1.800"/>')],
    prata: ['Prata', ['#ffffff', '#b9c6d6', '#7488a0'], '#3e4d62', () => cantos(() => '<path d="M-9 11V-3Q-9-9-3-9H11Q2-3 0 0T-9 11Z" fill="#fff" stroke="#3e4d62" stroke-width="1.800"/>') + gema(60, 13, 6, '#dff6ff', '#4aa8f0', '#3e4d62')],
    ouro: ['Ouro', ['#fff3a8', '#f7b928', '#b96f08'], '#6e3d00', () => cantos(() => '<path d="M-11 13V-3Q-11-11-3-11H13Q3-4 1 1T-11 13Z" fill="#fff0a0" stroke="#6e3d00" stroke-width="1.800"/>') + gema(60, 13, 7, '#ffd0d8', '#e5304d', '#6e3d00') + shine(98, 20, 8)],
    folhas: ['Selva', ['#a8713c', '#7d4c22', '#553010'], '#2f1a08', () => cantos(() => folha(2, 4, -45, 1) + folha(12, -3, 55, .8, '#7fdc5e') + folha(-3, 12, -145, .8, '#7fdc5e')) + flor(60, 13, .75, '#fff', '#ffc53a') + folha(60, 109, 90, .7) + folha(60, 109, -90, .7)],
    cristal: ['Cristal', ['#b8fff4', '#38c9c9', '#157a94'], '#0a4458', () => cantos(() => cristal(-1, -1, -45, 1, '#d6fffa', '#6be6e6', '#0a4458') + cristal(10, -5, -5, .7, '#d6fffa', '#6be6e6', '#0a4458') + cristal(-5, 10, -85, .7, '#d6fffa', '#6be6e6', '#0a4458')) + shine(80, 13, 6)],
    fogo: ['Em Chamas', ['#ffd23a', '#ff6a1f', '#b3200c'], '#5e0d04', () => chama(28, 10, .8) + chama(46, 8, .65) + chama(60, 8, 1) + chama(75, 8, .65) + chama(92, 10, .8) + chama(12, 40, .6, -14) + chama(108, 40, .6, 14) + chama(11, 66, .5, -10) + chama(109, 66, .5, 10)],
    gelo: ['Gelo', ['#ffffff', '#a4dcff', '#4a94e0'], '#1d4a8a', () => [26, 38, 49, 71, 84, 95].map((x, j) => `<path d="M${x - 5} 100H${x + 5}L${x} ${[116, 119, 113, 118, 114, 119][j]}Z" fill="#dff4ff" stroke="#1d4a8a" stroke-width="1.600" stroke-linejoin="round"/>`).join('') + '<path d="M10 28Q8 6 32 7Q44 2 54 9Q66 3 78 8Q112 4 110 28Q100 17 86 20Q74 14 62 20Q48 15 38 20Q20 16 10 28Z" fill="#fff" stroke="#1d4a8a" stroke-width="2"/>'],
    doce: ['Doceria', ['#ffd6ea', '#ff8fc0', '#e0508f'], '#8a2454', i => `<path d="${RR(13.500, 21)}" fill="none" stroke="#fff" stroke-width="7" stroke-dasharray="9 10" opacity=".85"/>` + [[18, 18, '#4fc3ff'], [102, 102, '#ffc53a']].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="12" fill="${c}" stroke="#8a2454" stroke-width="2.400"/><path d="M${x} ${y}m0-2a4 4 0 1 1-4 4a8 8 0 0 0 11 2" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`).join('') + '<g transform="translate(102 18)"><circle r="10" fill="#a88bff" stroke="#8a2454" stroke-width="2.400"/><path d="M-6-3Q0 2 6-3M-7 3Q0 8 7 3" fill="none" stroke="#fff" stroke-width="2.500" stroke-linecap="round"/></g>'],
    cereja: ['Cerejeira', ['#9a6048', '#74402e', '#4f281c'], '#2e130b', () => flor(20, 20, 1.250, '#ffc4dc', '#ffe27a') + flor(37, 12, .85, '#ffe0ec', '#ffc53a') + flor(12, 38, .8, '#ffe0ec', '#ffc53a') + flor(101, 101, 1.150, '#ffc4dc', '#ffe27a') + flor(84, 108, .8, '#ffe0ec', '#ffc53a') + flor(108, 84, .75, '#ffc4dc', '#ffc53a') + '<g fill="#ffb3d0"><ellipse cx="96" cy="22" rx="4" ry="2.500" transform="rotate(30 96 22)"/><ellipse cx="25" cy="98" rx="4" ry="2.500" transform="rotate(-40 25 98)"/></g>'],
    mel: ['Favo de Mel', ['#ffe58a', '#ffb21f', '#c96f06'], '#6e3500', () => '<path d="M9 30Q8 7 32 8H88Q112 7 111 30V44Q111 51 106 51T101 44V30Q99 21 92 21V26Q92 31 87.500 31T83 26V21H76Q71 20 70 24Q69 28 65.500 28T61 24Q60 20 56 20H44Q38 20 38 26V30Q38 36 33 36T28 30V25Q22 24 20 30V56Q20 62 14.500 62T9 56Z" fill="#ffc53a" stroke="#6e3500" stroke-width="2.200"/><path d="M17 26Q18 15 32 14H70" fill="none" stroke="#fff6cf" stroke-width="3.500" stroke-linecap="round"/><g transform="translate(100 101)"><ellipse cx="-5" cy="-9" rx="5" ry="8" fill="#e6f7ff" stroke="#2b170a" stroke-width="1.600" transform="rotate(-25)"/><ellipse cx="5" cy="-9" rx="5" ry="8" fill="#e6f7ff" stroke="#2b170a" stroke-width="1.600" transform="rotate(20)"/><ellipse rx="12" ry="8.500" fill="#ffd23a" stroke="#2b170a" stroke-width="2"/><path d="M-3-8V8M3-8V8" stroke="#2b170a" stroke-width="3"/><circle cx="9" cy="-1" r="1.600" fill="#2b170a"/></g>'],
    galaxia: ['Galáxia', ['#ff7ad9', '#6a3df0', '#1a2a9a'], '#120a4a', () => '<g fill="#fff"><circle cx="34" cy="13" r="1.500"/><circle cx="76" cy="14" r="1.800"/><circle cx="13" cy="50" r="1.500"/><circle cx="107" cy="70" r="1.700"/><circle cx="50" cy="107" r="1.500"/><circle cx="106" cy="38" r="1.200"/></g><g transform="translate(20 20)"><circle r="12" fill="#ffb35c" stroke="#120a4a" stroke-width="2.200"/><path d="M-9-4Q0 0 9-5M-10 3Q0 7 9 3" stroke="#e0762a" stroke-width="2.500" fill="none"/><ellipse rx="20" ry="5.500" fill="none" stroke="#fff0c2" stroke-width="3" transform="rotate(-22)"/></g>' + star(100, 101, 13, '#ffe27a', 'stroke="#120a4a" stroke-width="2.200" stroke-linejoin="round"') + shine(98, 20, 9) + shine(24, 98, 6)],
    raio: ['Tempestade', ['#8fe0ff', '#2f62e0', '#1a1f70'], '#0c1040', () => [[18, 26, -20, 1.100], [102, 26, 20, 1.100], [18, 98, 200, .9], [102, 98, 160, .9]].map(([x, y, r, s]) => `<path transform="translate(${x} ${y}) rotate(${r}) scale(${s})" d="M4-20L-9 3H-1L-5 19L10-5H2L8-20Z" fill="#ffe53a" stroke="#0c1040" stroke-width="2.200" stroke-linejoin="round"/>`).join('') + '<path d="M46 13l6 4 5-7 6 7 6-4" fill="none" stroke="#fff" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round"/>'],
    dragao: ['Dragão', ['#ff8a5c', '#c4232c', '#5e0a1c'], '#2e0310', () => Array.from({ length: 6 }, (_, j) => `<path d="M${32 + j * 11} 13q5.500 8 11 0" fill="none" stroke="#ffb37a" stroke-width="2"/>`).join('') + cantos(r => r > 90 ? '<path d="M-10 12Q-14-12 14-10Q2-4 0 0T-10 12Z" fill="#ffd24a" stroke="#2e0310" stroke-width="2.200"/>' : '<path d="M8 8Q-16 6-15-17Q-6-6 0-7Q-6-14-3-22Q4-8 12-4Z" fill="#ffe9a8" stroke="#2e0310" stroke-width="2.200" stroke-linejoin="round"/>') + gema(60, 108, 8, '#ffe27a', '#ff7a1f', '#2e0310')],
    rainha: ['Coroa Real', ['#f0c2ff', '#9a3df0', '#4a1290'], '#2a0655', () => `<path d="${RR(8, 25)}${RR(19, 17)}" fill="none" stroke="#ffd24a" stroke-width="2.200"/>` + cantos(() => '<path d="M-11 15V-3Q-11-11-3-11H15Q4-4 2 2T-11 15Z" fill="#ffd24a" stroke="#6e3d00" stroke-width="1.800"/>') + gema(60, 108, 6, '#ffd0e4', '#ff5d8f', '#6e3d00') + coroa(60, 11, 1)],
  };
  function moldura(k) { const [, c, o, f] = M[k], i = 'q' + uid++; return `<svg viewBox="-4 -14 128 138"><defs>${lg('m' + i, c[0], c[1], c[2])}</defs>${anel(i, c, o)}${f(i)}</svg>`; }

  // ---------- o que a pessoa tem ----------
  let G = null, aba = 'a', ultimo = 0, cache = {}, pedindo = false, envio = 0, numAt = 0;
  const $ = s => document.querySelector(s), mil = n => (+n).toLocaleString('pt-BR');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const COR = [['#ff8a86', '#d5333c'], ['#7fb8ff', '#2a62c9'], ['#8fe07f', '#2f8f45'], ['#ffe07a', '#e5a008'], ['#d0a0ff', '#7f3ad0'], ['#ffb067', '#e06312']];
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const T = {}; VISUAL.t.forEach(([g, l]) => l.forEach(([id, nome, r, d, k, n, seg]) => { T[id] = { id, nome, r, d, k, n, seg, g }; }));
  VISUAL.mes.t.forEach(x => { T[x.id] = { ...x }; });
  const ITENS = { a: VISUAL.a.map(x => ({ ...x, nome: A[x.id][0] })), f: VISUAL.f.map(x => ({ ...x, nome: M[x.id][0] })), t: Object.values(T) };
  for (const tp of ['a', 'f']) VISUAL.mes[tp].forEach(x => ITENS[tp].push({ ...x, nome: (tp === 'a' ? A : M)[x.id][0] }));
  for (const tp in ITENS) ITENS[tp].forEach(x => { if (x.mes) x.d = 'Só no passe de ' + MESES[x.mes.split('-')[1] - 1]; });
  const vis = () => { const s = G.save(); return s.vis || (s.vis = { a: 'classica', f: 'madeira', t: '', got: [] }); };
  const est = () => Social.stats(), num = () => G.save().vn || {}, eqs = () => G.save().eqs || {};
  const CONTA = {
    fase: () => G.save().level - 1, bh: () => est().bh || 0, horas: () => Math.floor((num().s || 0) / 3600), des: () => (G.save().dw || []).length, x1v: () => est().x1v || 0,
    rec: () => Object.keys(G.save().best || {}).length, conq: () => (G.save().ach || []).length, r1: () => num().r1 || 0, seq: () => est().sm || 0, bl: () => est().bl || 0, boss: () => Social.bosses(),
    lenda: () => (est().x1p != null && X1.rankNome(est().x1p) === 'Lenda' ? 1 : 0), podio: () => (G.save().tro || {}).t || 0, camp: () => (G.save().tro || {}).g || 0,
    pod: () => ['slot', 'shuffle', 'grab', 'vacuum'].reduce((a, k) => a + (est()['p_' + k] || 0), 0), ima: () => est().p_vacuum || 0, mes: () => (G.save().tm || []).length, dias: () => num().d || 0,
    vidas: () => est().lv || 0, amigos: () => G.save().nf || 0, conv: () => G.save().ni || 0, ouro: () => est().go || 0, cj: () => est().cj || 0, az: () => est().azm || 0, tz: () => est().tz || 0,
    eq1: () => eqs().eq1 || 0, eqs: () => eqs().eqs || 0, eqc: () => eqs().eqc || 0, eqf: () => eqs().eqf || 0,      // semanas na equipe: contadas pelo servidor
    rainha: () => { if (Loja.isQueen()) est().rq = 1; return est().rq || 0; },      // quem teve o passe fica com o visual para sempre
  };
  const tem = (tp, x) => (!x.n && !x.mel && !x.mes) || vis().got.includes(tp + '.' + x.id);
  const lista = tp => ITENS[tp].filter(x => !x.mes || tem(tp, x) || x.mes === G.today().key);      // de mês que passou, só aparece o que a pessoa tem
  const pronto = (tp, x) => !!x.n && !tem(tp, x) && CONTA[x.k]() >= x.n;
  const prontos = tp => ITENS[tp].filter(x => pronto(tp, x));
  const total = () => ['a', 'f', 't'].reduce((n, tp) => n + prontos(tp).length, 0);

  // ---------- desenho do conjunto ----------
  const meu = () => ({ ...vis(), c: G.save().color || 0 });
  const peca = v => `<v-z><v-a>${avatar(A[v.a] ? v.a : 'classica', v.c || 0)}</v-a>${moldura(M[v.f] ? v.f : 'madeira')}</v-z>`;
  const de = (tag, c) => tag === 'me' ? meu() : { c, ...((cache[tag] || {}).v || {}) };
  // rosto de um jogador. tag 'me' = a própria pessoa; o dos outros é buscado sozinho e aparece quando chegar
  const face = (c, tag, cls = 'fc vf', sty = '') => `<span class="${cls}"${sty ? ` style="${sty}"` : ''} data-vt="${esc(tag || '')}" data-vc="${c || 0}">${peca(de(tag, c))}</span>`;
  const selo = t => T[t] ? `<v-t class="rar-${T[t].r}">${T[t].nome}</v-t>` : '';
  const titulo = tag => `<v-n data-vn="${esc(tag || '')}">${selo(de(tag).t)}</v-n>`;
  function pinta(tags) {
    document.querySelectorAll('[data-vt]').forEach(e => { if (tags.includes(e.dataset.vt)) e.innerHTML = peca(de(e.dataset.vt, +e.dataset.vc)); });
    document.querySelectorAll('[data-vn]').forEach(e => { if (tags.includes(e.dataset.vn)) e.innerHTML = selo(de(e.dataset.vn).t); });
  }
  const guarda = (tag, l) => { const v = Array.isArray(l) ? { a: l[0], f: l[1], t: l[2] } : null, muda = JSON.stringify(v) !== JSON.stringify((cache[tag] || {}).v || null); cache[tag] = { v, at: Date.now() }; return muda; };
  // busca o visual de quem está na tela e ainda não conhecemos (ou conhecemos há mais de 5 minutos)
  async function busca() {
    if (pedindo || !Online.on || (G.save().noSync && !Online.logged)) return;
    const l = [...new Set([...document.querySelectorAll('.lj:not([hidden]) [data-vt]')].map(e => e.dataset.vt))].filter(t => /^[0-9a-f]{8,}$/.test(t) && !(cache[t] && Date.now() - cache[t].at < 300000)).slice(0, 100);
    if (!l.length) return; pedindo = true;
    try { const r = await Online.call('looks', { p_tags: l }); pinta(l.filter(t => guarda(t, r[t]))); } catch (e) { l.forEach(t => { cache[t] = { v: (cache[t] || {}).v, at: Date.now() - 270000 }; }); }
    pedindo = false; setTimeout(busca, 50);
  }
  async function partida(id) { const t = 'x' + id; if (cache[t] || !Online.on) return; cache[t] = { v: null, at: 0 }; try { if (guarda(t, await Online.call('x1_look', { p_match: id }))) pinta([t]); } catch (e) { delete cache[t]; } }

  // ---------- servidor ----------
  async function manda() {      // conta para os outros qual é o meu visual
    if (!Online.on || !Online.has || (G.save().noSync && !Online.logged)) return;
    const v = vis(), k = [v.a, v.f, v.t, G.today().day].join('|'); if (v.sent === k) return;
    try { if (await Online.call('set_look', { p_a: v.a, p_f: v.f, p_t: v.t })) { v.sent = k; G.persist(); } } catch (e) { /* tenta na próxima */ }
  }
  async function numeros(ja) {      // tempo, dias e fases em 1º ficam no servidor
    manda(); if (!ja && Date.now() - numAt < 1200000) return; if (!Online.on || !Online.has || (G.save().noSync && !Online.logged)) return; numAt = Date.now();
    try {
      const [t, p] = await Promise.all([Online.call('my_totals', {}), Online.call('level_tops', { p_tag: null })]), a = num();
      G.save().vn = { s: Math.max(a.s || 0, t.s), d: Math.max(a.d || 0, t.d), r1: Math.max(a.r1 || 0, p.r1) }; G.persist(); if (!$('#visu').hidden) paint();
    } catch (e) { numAt = 0; }
  }
  function muda() { G.persist(); pinta(['me']); clearTimeout(envio); envio = setTimeout(manda, 1200); G.soon(); }

  // ---------- tela ----------
  const NOMES = { a: 'Avatares', f: 'Molduras', t: 'Títulos' };
  const barra = x => { const v = Math.min(x.n, CONTA[x.k]()); return `<div class="br"><i style="width:${v / x.n * 100}%"></i><span>${mil(v)} de ${mil(x.n)}</span></div>`; };
  function botao(tp, x) {
    const usa = vis()[tp] === x.id;
    if (tem(tp, x)) return `<button class="bt ${usa ? 'uso' : 'y'}" data-a="usar:${x.id}"${usa && tp !== 't' ? ' disabled' : ''}>${usa ? 'Usando ✓' : 'Usar'}</button>`;
    if (pronto(tp, x)) return `<button class="bt g" data-a="pegar:${x.id}">Pegar</button>`;
    if (x.mes) return '<button class="bt p" data-a="passe:mes">Ver passe</button>';
    if (x.mel) return `<button class="bt p" data-a="comprar:${x.id}">${Loja.mel}${x.mel}</button>`;
    if (x.passe || x.k === 'rainha') return '<button class="bt p" data-a="passe">Ver passe</button>';
    return tp === 't' ? '' : barra(x);
  }
  function cartao(tp, x) {
    const v = tp === 'a' ? { a: x.id, f: '', c: G.save().color || 0 } : { ...meu(), f: x.id }, on = tem(tp, x);
    return `<div class="vc${x.mel || x.passe || x.mes ? ' pm' : ''}${pronto(tp, x) ? ' ja' : ''}${vis()[tp] === x.id ? ' us' : ''}">${tp === 'a' ? `<div class="so">${avatar(x.id, v.c)}</div>` : `<div class="mo">${peca(v)}</div>`}<b>${x.nome}</b>${on || x.mel ? '' : `<small>${x.d}</small>`}<div class="pe9">${botao(tp, x)}</div></div>`;
  }
  const linha = x => { const j = pronto('t', x), on = tem('t', x), q = x.seg && !on && !j; return `<div class="cd vl${j ? ' ja' : ''}"><div class="fx">${q ? '<v-t class="rar-q">? ? ?</v-t><small>Secreto: descubra jogando</small>' : `<v-t class="rar-${x.r}">${x.nome}</v-t><small>${x.d}</small>${on || j || x.mes ? '' : barra(x)}`}</div>${q ? '' : botao('t', x)}</div>`; };
  function html() {
    const l = lista(aba), s = G.save(), me = l.filter(x => x.mes), tme = me.some(x => !tem(aba, x)) ? 'Só neste mês' : 'Dos passes', cont = l.filter(x => tem(aba, x)).length; let b;
    if (aba === 't') {
      const j = prontos('t');
      b = (j.length ? `<div class="tt">Prontos para pegar</div>${j.map(linha).join('')}` : '') + (me.length ? `<div class="tt">${tme}</div>${me.map(linha).join('')}` : '') + VISUAL.t.map(([g, q]) => { const r = q.map(z => T[z[0]]).filter(x => !pronto('t', x)); return r.length ? `<div class="tt">${g}</div>${r.map(linha).join('')}` : ''; }).join('');
    } else {
      const g = l.filter(x => !x.mel && !x.passe && !x.mes), p = l.filter(x => x.mel || x.passe), ord = q => [...q.filter(x => pronto(aba, x)), ...q.filter(x => !pronto(aba, x))];
      b = (aba === 'a' && vis().a === 'classica' ? `<div class="cd vcor"><small>Cor da Clássica</small><div>${COR.map((_, i) => `<button class="${i === (s.color || 0) ? 'on' : ''}" data-a="cor:${i}" aria-label="Cor ${i + 1}">${avatar('classica', i)}</button>`).join('')}</div></div>` : '') +
        (me.length ? `<div class="tt">${tme}</div><div class="vg">${me.map(x => cartao(aba, x)).join('')}</div>` : '') + `<div class="tt">Grátis: ganhe jogando</div><div class="vg">${ord(g).map(x => cartao(aba, x)).join('')}</div><div class="tt">Premium</div><div class="vg">${ord(p).map(x => cartao(aba, x)).join('')}</div>`;
    }
    return `<div class="in"><div class="bar"><button class="bk" data-a="close" aria-label="Voltar">‹</button><b>Meu visual</b><span class="wal" data-m>${Loja.mel}<b>${mil(s.mel || 0)}</b></span></div>
      <div class="vtopo"><div class="vme">${peca(meu())}</div><div class="nmm">${esc(s.name || 'Você')}</div>${titulo('me')}</div>
      <div class="tabs">${['a', 'f', 't'].map(k => `<button class="${k === aba ? 'on' : ''}" data-a="aba:${k}">${NOMES[k]}${prontos(k).length ? '<i class="dot"></i>' : ''}</button>`).join('')}</div><div class="vq9">Você tem ${cont} de ${l.length}</div>${b}</div>`;
  }
  function paint() { const el = $('#visu'), y = el.scrollTop; el.innerHTML = html(); el.scrollTop = y; }
  function show(k) { aba = k || (prontos('a').length ? 'a' : prontos('f').length ? 'f' : prontos('t').length ? 't' : aba); $('#visu').hidden = false; paint(); $('#visu').scrollTop = 0; numeros(true); }
  const acha = id => ITENS[aba].find(x => x.id === id);
  const ganhou = (tp, x) => { vis().got.push(tp + '.' + x.id); G.sfx('star'); };
  const ACT = {
    close() { $('#visu').hidden = true; Social.voltou(); G.refresh(); },
    aba(k) { aba = k; paint(); $('#visu').scrollTop = 0; },
    cor(i) { G.save().color = +i; muda(); paint(); },
    usar(id) { const v = vis(), x = acha(id); if (!x || !tem(aba, x)) return; v[aba] = v[aba] === id && aba === 't' ? '' : id; muda(); paint(); },
    pegar(id, el) { const x = acha(id); if (!x || !pronto(aba, x)) return; ganhou(aba, x); G.sparks(el); G.toast(`${{ a: 'Avatar', f: 'Moldura', t: 'Título' }[aba]} ${x.nome}: é ${aba === 'f' ? 'sua' : 'seu'}! 🎉`, 1700); if (aba === 't' && !vis().t) vis().t = id; muda(); paint(); },
    comprar(id) { const x = acha(id), tp = aba; if (!x || !x.mel || tem(tp, x)) return; Loja.confirma(`${tp === 'a' ? 'Avatar' : 'Moldura'} ${x.nome}`, 'Fica com você para sempre e aparece no perfil, no ranking, para os amigos e no x1.', x.mel, () => { if (tem(tp, x)) return; ganhou(tp, x); vis()[tp] = id; G.sfx('win'); G.toast(x.nome + ' já está no seu perfil! 🎉', 1900); muda(); paint(); }); },
    passe(q) { ACT.close(); Social.closeAll(); Loja.show(q ? 'passe' : 'rainha'); },
  };
  // ---------- prêmios do passe do mês: 'a.raposa', 'f.patas', 't.fera' ----------
  const item = k => { const [tp, id] = k.split('.'); return { tp, x: ITENS[tp].find(y => y.id === id) }; };
  const mini = k => { const { tp, x } = item(k); return tp === 't' ? `<span class="vmi t">${selo(x.id)}</span>` : `<span class="vmi">${tp === 'a' ? `<span class="so">${avatar(x.id)}</span>` : peca({ ...meu(), f: x.id })}</span>`; };
  const TIPO = { a: 'Avatar', f: 'Moldura', t: 'Título' };
  const nome = k => { const { tp, x } = item(k); return `${TIPO[tp]} ${x.nome}`; };
  const dar = l => l.forEach(k => { if (!vis().got.includes(k)) vis().got.push(k); });
  function oferta(l) {      // ganhou: usar agora?
    const v = { ...meu() }; l.forEach(k => { const [tp, id] = k.split('.'); v[tp] = id; });
    const box = document.createElement('div'); box.className = 'vof lj-mini'; box.innerHTML = `<div class="vme">${peca(v)}</div>${selo(v.t)}`;
    G.showModal({ title: l.length > 1 ? 'Prêmios do mês!' : nome(l[0]), extra: box, cls: 'top', text: l.length > 1 ? l.map(nome).join(', ') + '. São seus para sempre!' : 'Fica com você para sempre!', buttons: [
      { label: 'Usar agora', onClick: () => { G.hideModal(); l.forEach(k => { const [tp, id] = k.split('.'); vis()[tp] = id; }); G.sfx('star'); muda(); } }, { label: 'Depois', cls: 'ghost', onClick: G.hideModal } ] });
  }
  const par = l => { const v = { a: 'classica', f: 'madeira', c: 0 }; l.forEach(k => { const [tp, id] = k.split('.'); v[tp] = id; }); return `<span class="vpr">${peca(v)}</span>`; };
  // coleção no perfil: um quadro por passe que já começou, apagado para quem não ganhou
  function colecao() {
    const t = G.today(), val = m => { const [y, n] = m.split('-'); return y * 12 + +n; }, l = Object.keys(LOJA.passeMes).filter(m => val(m) <= val(t.key));
    if (!l.length) return '';
    return `<div class="tt">Coleção de passes</div><div class="cd vpa">${l.map(m => {
      const q = tp => ITENS[tp].filter(x => x.mes === m), got = tp => q(tp).filter(x => tem(tp, x)).pop(), a = got('a'), f = got('f'), ti = got('t'), tudo = a || f;
      return `<${m === t.key ? 'button data-a="passe"' : 'div'} class="${tudo ? '' : 'nao'}">${peca(tudo ? { a: a ? a.id : 'classica', f: f ? f.id : 'madeira', c: G.save().color || 0 } : { a: q('a')[0].id, f: q('f')[0].id })}<b>${MESES[m.split('-')[1] - 1].slice(0, 3)} ${m.slice(0, 4)}</b>${ti ? selo(ti.id) : ''}</${m === t.key ? 'button' : 'div'}>`; }).join('')}</div>`;
  }
  // contadores dos títulos secretos
  function venceu(conts) { const q = est(), h = new Date().getHours(); q.az = 0; if (h < 5) Social.add('cj'); if (conts) Social.add('tz'); }
  function perdeu() { const q = est(); q.az = (q.az || 0) + 1; q.azm = Math.max(q.azm || 0, q.az); }
  function init(api) {
    G = api; $('#visu').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const [a, x] = b.dataset.a.split(':'); G.sfx('tap'); ACT[a](x, b); });
  }
  return {
    init, show, face, titulo, peca, meu, busca, partida, numeros, venceu, perdeu, classica: i => avatar('classica', i), dot: () => total() > 0, total, muda, mini, par, curto: k => item(k).x.nome, nome, dar, oferta, colecao,
    tenho: () => ['a', 'f', 't'].reduce((n, tp) => n + ITENS[tp].filter(x => tem(tp, x)).length, 0), todos: () => ['a', 'f', 't'].reduce((n, tp) => n + lista(tp).length, 0),
    chave: () => { const v = meu(); return [v.a, v.f, v.a === 'classica' ? v.c : ''].join(); },
    isOpen: () => !$('#visu').hidden, close: () => { $('#visu').hidden = true; }, reset() { cache = {}; numAt = 0; delete vis().sent; },
  };
})();
