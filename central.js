'use strict';
// ============================================================
//  CORREIO, NOTÍCIAS, CUPOM, AJUDA E DENÚNCIA
//  O que aparece aqui é escrito no painel.html (servidor: supabase/etapa15.sql)
// ============================================================
const CENTRAL = {
  email: '',                 // quando existir o e-mail do jogo, escreva aqui: aparece na tela de Ajuda
  noticiasFase: 5,           // a faixa de notícias aparece a partir desta fase
  ajuda: [
    { t: 'Achei um bug', d: 'Travou, sumiu ou não funciona', img: 'joaninha', p: 'O que aconteceu? O que você estava fazendo?', cor: ['#ff9a5c', '#d2392c', '#7c1510'] },
    { t: 'Tem algo errado', d: 'Texto, desenho, preço ou prêmio', img: 'alerta', p: 'O que está errado e em qual tela?', cor: ['#ffd65c', '#ee8c12', '#8a4300'] },
    { t: 'Tenho uma ideia', d: 'O que deixaria o jogo melhor?', img: 'lampada', p: 'Conte a sua ideia!', cor: ['#c99bff', '#7a35da', '#3f1287'] },
    { t: 'Preciso de ajuda', d: 'Conta, compra ou outra dúvida', img: 'balao', p: 'Como podemos ajudar?', cor: ['#7cc9ff', '#2a6fdc', '#123c8a'] },
  ],
  motivos: ['Nome ofensivo', 'Está trapaceando', 'Finge ser outra pessoa'],
};

const Central = (() => {
  let G = null, d = null, at = 0, tela = 'correio', sel = null, txt = '', busy = false, faixa = '';
  const $ = s => document.querySelector(s), rpc = (f, a = {}) => Online.call(f, a), im = (n, c) => Loja.img(n, c);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const off = () => !Online.on || (G.save().noSync && !Online.logged), isOpen = () => !$('#central').hidden;
  const atras = s => s < 60 ? 'agora' : s < 3600 ? `há ${Math.floor(s / 60)} min` : s < 86400 ? `há ${Math.floor(s / 3600)}h` : s < 172800 ? 'ontem' : `há ${Math.floor(s / 86400)} dias`;
  const topo = t => `<i class="eqr"></i><div class="bar"><button class="bk" data-a="volta" aria-label="Voltar">‹</button><strong>${t}</strong></div>`;
  const gde = n => `<div class="cgd">${im(n)}</div>`, linhas = t => esc(t).replace(/\n/g, '<br>');
  const presente = g => { try { return `<div class="its">${Loja.chips(Loja.parse(g))}</div>`; } catch (e) { return ''; } };
  const novas = () => d && d.mails ? d.mails.filter(m => !m.read || (m.g && !m.got)).length : 0;
  const news = () => (d && d.news) || G.save().nws || [];

  const T = {
    espera: () => topo(tela === 'noticias' ? 'Notícias' : 'Correio') + gde(tela === 'noticias' ? 'megafone' : 'carta') + '<div class="eqm">Carregando…</div>',
    erro: () => topo('Correio') + gde('carta') + '<div class="eqm">O correio precisa de internet.</div><button class="eb g gr" data-a="tenta">Tentar de novo</button>',
    correio: () => topo('Correio') + (d.mails.length ? d.mails.map(m => `<button class="ecr crt${m.read && (!m.g || m.got) ? ' lida' : ''}" data-a="abre:${m.id}">${im(m.g && !m.got ? 'bau2' : m.sup ? 'balao' : 'carta')}<p><b>${esc(m.t)}</b><small>${esc(m.x)}</small></p><em>${atras(m.s)}${m.g && !m.got ? '<u>Presente</u>' : !m.read ? '<u>Nova</u>' : ''}</em></button>`).join('')
      : gde('carta') + '<div class="eqt">Nenhuma carta ainda</div><div class="eqm">Presentes e respostas do suporte chegam aqui.</div>'),
    carta() {
      const m = sel;
      return topo('Correio') + gde(m.sup ? 'balao' : 'carta') + `<div class="ecr ppl"><b>${esc(m.t)}</b><small>${atras(m.s)}</small>${m.q ? `<q>${esc(m.q)}</q>` : ''}<p>${linhas(m.x)}</p>${m.g ? `<div class="lj-mini${m.got ? ' foi' : ''}">${presente(m.g)}</div>` : ''}</div>` +
        (m.g ? m.got ? '<div class="eqm">Presente já recebido ✓</div>' : '<button class="eb g gr" data-a="pega">Pegar presente</button>' : '') + (m.sup ? '<button class="sai" data-a="escreve:3">Ainda preciso de ajuda</button>' : '');
    },
    noticias: () => topo('Notícias') + gde('megafone') + (news().length ? news().map(n => `<div class="ecr ppl nws"><b>${esc(n.t)}${n.id > (sel || 0) ? '<u>Novo</u>' : ''}</b><small>${atras(n.s + Math.floor((Date.now() - (at || Date.now())) / 1000))}</small><p>${linhas(n.x)}</p></div>`).join('') : '<div class="eqt">Nada novo por aqui</div>'),
    ajuda: () => topo('Ajuda') + '<div class="eqm">Sua mensagem chega direto em quem faz o jogo.</div>' + CENTRAL.ajuda.map((m, k) => `<button class="msc" data-a="escreve:${k}" style="--a:${m.cor[0]};--b:${m.cor[1]};--k:${m.cor[2]}"><i class="eqr"></i><div class="ic">${im(m.img)}</div><p><strong>${m.t}</strong>${m.d}</p></button>`).join('') +
      `<button class="eb az gr" data-a="correio">Ver respostas${novas() ? `<u>${novas()}</u>` : ''}</button>` + (CENTRAL.email ? `<div class="eqm">Ou escreva para ${esc(CENTRAL.email)}</div>` : ''),
    escreve() { const m = CENTRAL.ajuda[sel]; return topo(m.t) + gde(m.img) + `<div class="ecr crr"><textarea id="ceTxt" maxlength="600" rows="6" placeholder="${m.p}">${esc(txt)}</textarea><small id="ceErro"></small></div><button class="eb g gr" data-a="manda">Enviar</button><div class="eqm">Vão junto a sua fase, a versão do jogo e o modelo do aparelho. Não escreva senhas nem dados de cartão.</div>`; },
    enviado: () => topo('Ajuda') + gde('formiga1') + '<div class="eqt">Recebemos!</div><div class="eqm">Se precisar de resposta, ela chega no seu Correio.</div><button class="eb g gr" data-a="fecha">Voltar ao jogo</button>',
    cupom: () => topo('Cupom') + gde('cupom') + '<div class="eqt">Tem um código?</div><div class="ecr crr"><input id="ceCod" maxlength="20" autocomplete="off" autocapitalize="characters" placeholder="CÓDIGO"><small id="ceErro"></small></div><button class="eb g gr" data-a="resgata">Resgatar</button>',
  };
  const COR = { correio: 'z', carta: 'z', erro: 'z', espera: 'z', noticias: 'o', ajuda: 'v', escreve: 'v', enviado: 'v', cupom: 'x' };
  function paint(cima) {
    const el = $('#central'), y = el.scrollTop, t = tela === 'correio' && (!d || d === 'erro') ? (d ? 'erro' : 'espera') : tela;
    el.className = 'lj eq-' + COR[t]; el.innerHTML = `<div class="in">${T[t]()}</div>`; el.scrollTop = cima ? 0 : y;
  }
  function vai(t, s) { tela = t; sel = s === undefined ? null : s; paint(true); }
  function show(t) { $('#central').hidden = false; vai(t); if (t === 'correio') load(true); if (t === 'noticias') { const v = G.save().nw || 0, l = news(); sel = v; paint(true); if (l.length) { G.save().nw = Math.max(v, ...l.map(n => n.id)); G.persist(); barra(); } } }
  function close() { $('#central').hidden = true; }
  async function load(force) {
    if (off()) { if (tela === 'correio' && isOpen()) { d = 'erro'; paint(); } return; }
    if (!force && Date.now() - at < 600000) return;
    try { d = await rpc('inbox'); at = Date.now(); G.save().nws = d.news.slice(0, 5); G.persist(); } catch (e) { suspensa(e); at = Date.now(); if (!d) d = 'erro'; }
    if (isOpen() && tela === 'correio') paint(); if (d === 'erro' && !isOpen()) d = null; barra(); G.refresh();
  }
  // faixa da tela inicial
  function barra() {
    const el = $('#btnNews'), l = G.save().level < CENTRAL.noticiasFase ? [] : news().slice(0, 4).map(n => n.t), pd = Loja.passeDias();
    if (l.length && pd <= 3 && !Loja.isQueen()) l.push(pd === 1 ? 'Último dia do passe!' : `Passe: últimos ${pd} dias`);
    if (!l.length && G.save().level >= CENTRAL.noticiasFase) l.push('Bem-vindo ao Formigueiro!');
    $('#btnChat').hidden = !Online.on || G.save().level < CENTRAL.noticiasFase;
    const h = l.map(t => `<b>${esc(t)}</b>`).join('<i>•</i>'); el.querySelector('.dot').hidden = !news().some(n => n.id > (G.save().nw || 0));
    if (h === faixa) return; const mudou = !!h !== !!faixa; faixa = h; el.hidden = !h;
    const tr = el.querySelector('.tr'); tr.innerHTML = h ? `<span>${h}<i>•</i></span>`.repeat(l.join('').length < 45 ? 4 : 2) : ''; tr.style.animationDuration = Math.max(9, l.join('   ').length * .22) * (l.join('').length < 45 ? 2 : 1) + 's';
    if (mudou) G.relayout();
  }
  // conta suspensa pelo dono: explica o motivo (o jogo sem internet continua)
  let avisou = false;
  function suspensa(e) {
    if (!/conta suspensa/.test((e && e.message) || '')) return false;
    if (!avisou) { avisou = true; setTimeout(() => { avisou = false; }, 60000); rpc('my_ban').then(b => G.showModal({ title: 'Conta suspensa', cls: 'top', text: (b && b.r ? 'Motivo: ' + b.r + '. ' : '') + (b && b.u ? 'Volta em ' + new Date(b.u).toLocaleDateString('pt-BR') + '. ' : '') + 'Suas fases continuam, mas rankings, equipe, x1 e chat ficam fechados.', buttons: [{ label: 'Entendi', onClick: G.hideModal }] })).catch(() => {}); }
    return true;
  }
  async function act(f) {
    if (busy) return; busy = true;
    try { if (off()) throw 0; await f(); } catch (e) { if (!suspensa(e)) G.toast(navigator.onLine === false || !e ? 'Conecte-se à internet para isso' : 'Não deu certo. Tente de novo.', 1900); }
    busy = false;
  }
  const erro = t => { const e = $('#ceErro'); if (e) e.textContent = t; G.sfx('err'); };
  const da = (g, el) => { G.sfx('win'); return new Promise(ok => Loja.give(Loja.parse(g), el, ok)); };
  const ACT = {
    volta() { if (tela === 'carta') vai('correio'); else if (tela === 'escreve') vai('ajuda'); else ACT.fecha(); }, fecha() { close(); G.refresh(); },
    tenta() { d = null; paint(); load(true); }, correio() { show('correio'); }, escreve(k) { vai('escreve', +k); },
    abre(id) { const m = d.mails.find(x => x.id === +id); if (!m) return; vai('carta', m); if (!m.read) { m.read = true; G.refresh(); rpc('mail_open', { p_id: m.id, p_get: false }).catch(() => { m.read = false; }); } },
    pega: (_, el) => act(async () => { const m = sel, g = await rpc('mail_open', { p_id: m.id, p_get: true }); m.got = m.read = true; if (g) await da(g, el); if (sel === m) paint(); G.refresh(); }),
    manda: () => act(async () => {
      if (txt.trim().length < 5) return erro('Conte um pouquinho mais.');
      const r = await rpc('help_send', { p_kind: sel, p_text: txt, p_info: { v: G.versao(), l: String(G.save().level), d: navigator.userAgent.replace(/^Mozilla\/5\.0 /, ''), t: innerWidth + 'x' + innerHeight } });
      if (r !== 'ok') return erro({ curto: 'Conte um pouquinho mais.', limite: 'Você já mandou várias hoje. Tente amanhã.' }[r] || 'Não deu certo.');
      txt = ''; G.sfx('star'); vai('enviado');
    }),
    resgata: (_, el) => act(async () => {
      const c = $('#ceCod').value.trim(); if (c.length < 4) return erro('Escreva o código.');
      $('#ceErro').textContent = ''; const r = await rpc('coupon_use', { p_code: c });
      if (r.r !== 'ok') return erro({ nao: 'Esse código não existe.', ja: 'Você já usou esse código.', fim: 'Esse código já acabou.', limite: 'Muitas tentativas. Volte amanhã.' }[r.r]);
      $('#ceCod').value = ''; G.confetti(90); await da(r.g, el); G.toast('Cupom resgatado! 🎉', 2000);
    }),
  };
  // denunciar jogador (código do perfil) ou equipe (código da equipe)
  function denuncia(nome, tag, equipe) {
    const manda = k => { G.hideModal(); act(async () => { const r = await rpc('report_name', { p_tag: tag || null, p_team: equipe || null, p_reason: k }); G.toast({ ok: 'Denúncia enviada. Obrigado por avisar!', ja: 'Você já denunciou. Vamos olhar!', limite: 'Você já denunciou bastante hoje' }[r] || 'Não deu certo', 2300); }); };
    const x = document.createElement('div'); x.className = 'dnc'; x.innerHTML = im('bandeira');
    G.showModal({ title: `Denunciar ${nome}`, extra: x, cls: 'top', text: 'Qual é o problema?', buttons: [...(equipe ? [0, 2] : [0, 1, 2]).map(k => ({ label: CENTRAL.motivos[k], onClick: () => manda(k) })), { label: 'Voltar', cls: 'ghost', onClick: G.hideModal }] });
  }
  return {
    show, close, isOpen, denuncia, barra, novas, suspensa,
    tick: () => { barra(); return load(false); },
    reset() { d = null; at = 0; },
    init(api) {
      G = api;
      $('#central').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const [a, x] = b.dataset.a.split(':'); G.sfx('tap'); ACT[a](x, b); });
      $('#central').addEventListener('input', e => { if (e.target.id === 'ceTxt') txt = e.target.value; const r = $('#ceErro'); if (r) r.textContent = ''; });
      $('#btnCorreio').addEventListener('click', () => show('correio')); $('#btnNews').addEventListener('click', () => show('noticias'));
      barra();
    },
  };
})();
