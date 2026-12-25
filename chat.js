'use strict';
// ============================================================
//  CHAT GLOBAL E DA EQUIPE   (servidor, filtro e registros: supabase/etapa16.sql)
// ============================================================
const CHAT = {
  fase: 10, letras: 160,            // fase para escrever (a mesma de chat_send); tamanho da mensagem
  olha: 4000, parado: 12000,        // de quanto em quanto tempo busca mensagens: conversando e parado há 2 minutos
  regras: 1,                        // versão das regras aceitas (a mesma de chat_accept em supabase/etapa21.sql)
  motivos: ['Xingamento ou ofensa', 'Ameaça ou assédio', 'Conteúdo sexual', 'Golpe ou propaganda'],
};
const Chat = (() => {
  let G = null, sala = 'g', rows = { g: [], t: [] }, nome = '', timer = 0, busy = false, mexeu = 0, vez = 0, sem = false, sinc = false;
  const $ = s => document.querySelector(s), rpc = (f, a = {}) => Online.call(f, a), im = (n, c) => Loja.img(n, c);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const off = () => !Online.on || (G.save().noSync && !Online.logged), isOpen = () => !$('#chat').hidden, pode = () => G.save().level >= CHAT.fase;
  const hora = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const linha = m => `<div class="cm${m.me ? ' eu' : ''}" data-id="${m.id}"><button class="cf" data-a="perfil:${m.t}" aria-label="Ver perfil">${Visual.face(m.c, m.me ? 'me' : m.t)}</button><div class="cb"><small><b>${esc(m.me ? 'Você' : m.n)}</b> ${hora(m.at)}</small><p>${esc(m.x)}</p></div><button class="cd2" data-a="${m.me ? 'apaga' : 'denuncia'}:${m.id}" aria-label="${m.me ? 'Apagar' : 'Denunciar'}">${m.me ? '✕' : im('bandeira')}</button></div>`;
  const vazio = t => `<div class="eqm cv">${t}</div>`;
  function lista(fim) {
    const el = $('#chL'), l = rows[sala], perto = fim || el.scrollHeight - el.scrollTop - el.clientHeight < 90;
    el.innerHTML = sala === 't' && sem ? vazio('Você ainda não tem equipe.') + '<button class="eb g gr" data-a="equipe">Ver equipes</button>' : l.length ? l.map(linha).join('') : vazio(l.pronto ? 'Ninguém falou ainda. Diga oi!' : 'Carregando…');
    if (perto) el.scrollTop = el.scrollHeight;
    $('#chF').hidden = sala === 't' && sem;
  }
  function paint() {
    $('#chat').innerHTML = `<i class="eqr"></i><div class="bar"><button class="bk" data-a="fecha" aria-label="Voltar">‹</button><strong>Chat</strong><button class="cbq" data-a="bloqueados">Bloqueados</button></div>
      <div class="ct"><button class="${sala === 'g' ? 'on' : ''}" data-a="sala:g">Global</button><button class="${sala === 't' ? 'on' : ''}" data-a="sala:t">Equipe</button></div><div id="chL"></div>
      <form id="chF"><small id="chE" role="alert"></small>${pode() ? `<div><input id="chT" maxlength="${CHAT.letras}" autocomplete="off" enterkeyhint="send" placeholder="Escreva aqui…"><button class="eb g" aria-label="Enviar"><svg viewBox="0 0 24 24"><path d="M3 20l19-8L3 4l3 7 8 1-8 1z" fill="#fff"/></svg></button></div>` : `<div class="eqm">Você pode escrever a partir da fase ${CHAT.fase}.</div>`}</form>`;
    lista(true);
  }
  // regras do chat: aparece uma vez, na primeira abertura. Quem não aceita não entra
  function regras() {
    const e = document.createElement('div'); e.className = 'rgc';
    e.innerHTML = [['balao', 'Respeite as pessoas'], ['bandeira', 'Ofensa, ameaça e conteúdo sexual dão punição'], ['escudo', 'Não passe telefone, endereço nem senha']].map(x => `<div>${im(x[0])}<b>${x[1]}</b></div>`).join('') + '<button type="button" class="rgl">Ler as regras completas</button>';
    e.querySelector('.rgl').onclick = () => { G.sfx('tap'); Central.doc('regras'); };
    let indo = false;
    G.showModal({ title: 'Regras do chat', extra: e, cls: 'top rgm', text: 'Ao entrar, confirmo que tenho 18 anos ou mais, ou que meu responsável autorizou.', buttons: [
      { label: 'Aceito e quero conversar', onClick: async () => {
        if (indo) return; indo = true;
        try { if (off()) throw new Error('internet'); if (!(await rpc('chat_accept', { p_v: CHAT.regras }))) throw new Error('versao'); G.save().rgc = CHAT.regras; G.persist(); G.hideModal(); if (isOpen()) { mexeu = Date.now(); paint(); busca(); } }
        catch (x) { if (Central.suspensa(x)) { G.hideModal(); close(); } else G.toast('Não deu certo. Confira a internet.', 2000); }
        indo = false; } },
      { label: 'Agora não', cls: 'ghost', onClick: () => { G.hideModal(); close(); G.refresh(); } }] });
  }
  function erro(t) { const e = $('#chE'); if (e) { e.textContent = t || ''; if (t) G.sfx('err'); } }
  async function busca() {
    clearTimeout(timer); if (!isOpen()) return; const s = sala, n = ++vez;
    if (!document.hidden) try {
      if (off()) throw new Error('internet');
      const l = rows[s], r = await rpc('chat_get', { p_team: s === 't', p_after: l.length ? l[l.length - 1].id : 0 }); if (n !== vez) return;
      if (s === 't') { const outra = !!r.no !== sem || (r.team && r.team !== nome); sem = !!r.no; if (r.team) { if (nome && r.team !== nome) { nome = r.team; rows.t = []; return busca(); } nome = r.team; } if (sem) rows.t = []; if (outra) lista(); }
      const novas = (r.rows || []).filter(x => !l.some(y => y.id === x.id)).map(x => ({ ...x, at: Date.now() - x.s * 1000 })), some = (r.gone || []).filter(i => l.some(x => x.id === i)), prim = !l.pronto;
      if (novas.length || some.length || prim) { rows[s] = l.filter(x => !some.includes(x.id)).concat(novas).slice(-150); rows[s].pronto = true; if (sala === s) lista(prim); }
      if ($('#chE') && $('#chE').textContent === 'Sem internet.') erro('');
    } catch (e) { if (n !== vez) return; if (!Central.suspensa(e)) erro('Sem internet.'); else { close(); return; } }
    clearTimeout(timer); timer = setTimeout(busca, Date.now() - mexeu > 120000 ? CHAT.parado : CHAT.olha);
  }
  const DIZ = { feio: 'Essa mensagem não pode ser enviada: tem palavrão ou ofensa.', link: 'Essa mensagem não pode ser enviada: tem link, e-mail ou telefone.', rapido: 'Calma! Espere um pouquinho.', repete: 'Você acabou de mandar isso.', equipe: 'Entre numa equipe para conversar aqui.', fase: `Você pode escrever a partir da fase ${CHAT.fase}.` };
  async function manda() {
    const i = $('#chT'), t = i.value.trim(); if (!t || busy) return; if (!G.save().name) { G.askName(() => { sinc = false; manda(); }); return; } busy = true; mexeu = Date.now(); erro('');
    try {
      if (off()) throw new Error('internet'); if (!sinc) { await G.sync(); sinc = true; }
      const r = await rpc('chat_send', { p_team: sala === 't', p_text: t });
      if (r.r === 'ok') { if ($('#chT') === i) i.value = ''; G.sfx('tap'); await busca(); const l = $('#chL'); if (l) l.scrollTop = l.scrollHeight; }
      else erro(r.r === 'mudo' ? 'Você está silenciado' + (r.u ? ' até ' + new Date(r.u).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '') + '. Veja o motivo no Correio.' : DIZ[r.r] || 'Não deu certo.');
    } catch (e) { if (/aceite as regras/.test(e.message || '')) { G.save().rgc = 0; G.persist(); busy = false; regras(); return; } if (!Central.suspensa(e)) erro('Não deu para enviar. Confira a internet.'); }
    busy = false; if ($('#chT')) $('#chT').focus();
  }
  function show(s) { if (s) sala = s; mexeu = Date.now(); $('#chat').hidden = false; paint(); if ((G.save().rgc || 0) < CHAT.regras) regras(); else busca(); }
  function close() { $('#chat').hidden = true; clearTimeout(timer); vez++; }
  const tira = f => { for (const k of ['g', 't']) { const p = rows[k].pronto; rows[k] = rows[k].filter(f); rows[k].pronto = p; } if (isOpen()) lista(); };
  const tenta = async f => { try { await f(); } catch (e) { G.toast('Não deu certo. Tente de novo.', 1800); } };
  const ACT = {
    fecha() { close(); G.refresh(); }, sala(s) { if (s === sala) return; sala = s; paint(); busca(); }, equipe() { close(); Equipe.show(); },
    perfil(t) { const m = [...rows.g, ...rows.t].find(x => x.t === t); Social.openProfile(m && m.me ? null : t); },
    apaga(id) { G.showModal({ title: 'Apagar mensagem?', text: '', buttons: [{ label: 'Apagar', cls: 'danger', onClick: () => { G.hideModal(); tenta(async () => { await rpc('chat_del', { p_id: +id }); tira(x => x.id !== +id); }); } }, { label: 'Voltar', cls: 'ghost', onClick: G.hideModal }] }); },
    denuncia(id) {
      const m = rows[sala].find(x => x.id === +id); if (!m) return; const b = document.createElement('div'); b.className = 'dnc'; b.innerHTML = im('bandeira') + `<q>${esc(m.x)}</q>`;
      G.showModal({ title: `Denunciar ${m.n}`, extra: b, cls: 'top', text: '', buttons: [...CHAT.motivos.map((t, k) => ({ label: t, onClick: () => { G.hideModal(); tenta(async () => {
        const r = await rpc('chat_report', { p_id: m.id, p_reason: k }); if (r === 'ok') tira(x => x.id !== m.id);
        G.toast({ ok: 'Denúncia enviada. Vamos ler a conversa!', ja: 'Você já denunciou essa mensagem', limite: 'Você já denunciou bastante hoje' }[r] || 'Não deu certo', 2300); }); } })),
        { label: `Bloquear ${m.n}`, cls: 'danger', onClick: () => { G.hideModal(); tenta(async () => { await rpc('chat_block', { p_tag: m.t, p_on: true }); tira(x => x.t !== m.t); G.toast(`Você não vê mais as mensagens de ${m.n}`, 2200); }); } }, { label: 'Voltar', cls: 'ghost', onClick: G.hideModal }] });
    },
    bloqueados: () => tenta(async () => {
      const l = await rpc('chat_blocked');
      G.showModal({ title: 'Bloqueados', text: l.length ? 'Toque para desbloquear.' : 'Você não bloqueou ninguém.', cls: 'top', buttons: [...l.slice(0, 8).map(q => ({ label: q.n, cls: 'ghost', onClick: () => { G.hideModal(); tenta(async () => { await rpc('chat_block', { p_tag: q.t, p_on: false }); rows = { g: [], t: [] }; paint(); busca(); G.toast(`${q.n} desbloqueado`, 1600); }); } })), { label: 'Fechar', onClick: G.hideModal }] });
    }),
  };
  return {
    show, close, isOpen, reset() { rows = { g: [], t: [] }; nome = ''; sem = sinc = false; G.save().rgc = 0; },
    init(api) {
      G = api;
      $('#chat').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const [a, x] = b.dataset.a.split(':'); G.sfx('tap'); ACT[a](x); });
      $('#chat').addEventListener('submit', e => { e.preventDefault(); manda(); }); $('#chat').addEventListener('input', () => { mexeu = Date.now(); if ($('#chE').textContent) erro(''); });
      document.addEventListener('visibilitychange', () => { if (!document.hidden && isOpen()) busca(); });
      $('#btnChat').addEventListener('click', () => show('g'));
    },
  };
})();
