'use strict';
// ============================================================
//  AVISOS NO CELULAR: pede permissão, liga e desliga por tipo,
//  e combina com o servidor a hora de avisar (etapa19.sql, sw.js)
// ============================================================
const PUSH = {
  fase: 8,               // só pede permissão a partir desta fase
  dias: 3, vezes: 3,     // se a pessoa disser "agora não": espera 3 dias e pede no máximo 3 vezes
  tipos: [['vidas', 'vida', 'Vidas cheias'], ['amigos', 'carta', 'Vidas de amigos'], ['formigas', 'formiga1', 'Formigas prontas'], ['passou', 'trofeu', 'Alguém passou você'], ['equipe', 'escudo', 'Minha equipe'], ['premio', 'bau1', 'Prêmio do dia'], ['news', 'megafone', 'Novidades']],
};
const Push = (() => {
  let G = null, reg = null, info = null, ligado = false, foi = '', tm = 0, ir = '', ocupado = false;
  const $ = q => document.querySelector(q), im = (n, c = '') => `<img class="${c}" src="arte/${n}.webp" alt="" draggable="false">`;
  const da = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const iphone = () => /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const naTela = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const perm = () => (da() ? Notification.permission : 'nao');
  const bytes = b => { const r = atob((b + '='.repeat((4 - b.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };
  const fora = () => !Online.on || (G.save().noSync && !Online.logged);
  const lembra = () => (G.save().push = G.save().push || {});

  async function dados() { if (!info || !info.key) info = await Online.call('push_info'); return info; }
  // garante que este celular está registrado no servidor
  async function registra() {
    const k = (await dados()).key; if (!k) throw Error('sem chave');
    if (!reg) reg = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready;
    let s = await reg.pushManager.getSubscription(); const q = bytes(k);
    if (s && s.options && s.options.applicationServerKey) { const a = new Uint8Array(s.options.applicationServerKey); if (a.length !== q.length || a.some((v, i) => v !== q[i])) { await s.unsubscribe(); s = null; } }
    if (!s) s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: q });
    const j = s.toJSON(); if (!await Online.call('push_on', { p_end: j.endpoint, p_key: j.keys.p256dh, p_auth: j.keys.auth })) throw Error('recusado');
    ligado = true; foi = ''; plano();
  }
  async function liga() {
    if (perm() === 'default') await Notification.requestPermission();      // tem que ser a primeira coisa depois do toque
    if (perm() !== 'granted') return false;
    lembra().off = 0; G.persist(); await registra(); return true;
  }
  async function desliga() {
    lembra().off = 1; G.persist(); ligado = false;
    const s = reg && await reg.pushManager.getSubscription(); if (s) { await Online.call('push_stop', { p_end: s.endpoint }); await s.unsubscribe(); }
  }
  // diz ao servidor quando as vidas enchem e as formigas terminam
  function plano() { clearTimeout(tm); tm = setTimeout(manda, 1500); }
  async function manda() {
    clearTimeout(tm); if (!ligado || fora()) return;
    const v = G.vidasEm(), f = Salas.quando(), p = G.premio(), k = [v && Math.round((Date.now() + v) / 60000), f && Math.round((Date.now() + f) / 60000), p, G.today().day].join();
    if (k === foi) return; foi = k;
    try { await Online.call('push_plan', { p_vidas: v ? Math.ceil(v / 1000) : null, p_formigas: f ? Math.ceil(f / 1000) : null, p_premio: p }); } catch (e) { foi = ''; }
  }

  // ---------- pedir permissão ----------
  function pede() {
    const s = G.save(), l = lembra(); if (!da() || fora() || perm() !== 'default' || s.level < PUSH.fase || (l.n || 0) >= PUSH.vezes || Date.now() - (l.t || 0) < PUSH.dias * 864e5 || !G.free()) return;
    l.n = (l.n || 0) + 1; l.t = Date.now(); G.persist(); G.sfx('star');
    const e = document.createElement('div'); e.className = 'psq'; e.innerHTML = [['vida', 'Vidas cheias'], ['formiga1', 'Formigas prontas'], ['trofeu', 'Alguém passou você']].map(x => `<div>${im(x[0])}<b>${x[1]}</b></div>`).join('');
    G.showModal({ title: 'Quer que eu avise?', text: 'Chega no celular mesmo com o jogo fechado.', extra: e, buttons: [{ label: 'Quero avisos', onClick: async () => { G.hideModal(); try { G.toast(await liga() ? 'Avisos ligados!' : 'Você pode ligar depois nos Ajustes', 2400); } catch (x) { G.toast('Não deu certo. Tente nos Ajustes.', 2400); } } }, { label: 'Agora não', cls: 'ghost', onClick: G.hideModal }] });
  }

  // ---------- tela de escolha ----------
  const aberta = () => !$('#avCfg').hidden;
  function pinta() {
    const p = perm(), off = (info && info.off) || [], instala = iphone() && !naTela() && p === 'nao';
    const topo = instala ? '<div class="cr"><b>Coloque o jogo na tela inicial</b><span>No Safari, toque em Compartilhar e em "Adicionar à Tela de Início". Depois abra o jogo por lá.</span></div>'
      : p === 'nao' ? '<div class="cr"><b>Este navegador não recebe avisos</b><span>Abra o jogo no Chrome.</span></div>'
      : p === 'denied' ? '<div class="cr"><b>Os avisos estão bloqueados</b><span>Libere o Formigueiro nas notificações do seu celular.</span></div>'
      : !ligado ? '<button class="vd" data-p="liga">Ligar avisos</button>' : '';
    $('#avCfg').innerHTML = `<div class="pc az cfg"><i class="r"></i><button class="fx" data-p="x" aria-label="Fechar">✕</button><h2>Avisos no celular</h2><p>${ligado ? 'Escolha o que você quer receber:' : 'Saiba na hora o que acontece no jogo.'}</p>${topo}
      <div class="tps${ligado ? '' : ' off'}">${PUSH.tipos.map(t => `<div class="li">${im(t[1])}<span>${t[2]}</span><button class="sw${ligado && !off.includes(t[0]) ? ' on' : ''}" role="switch" aria-checked="${ligado && !off.includes(t[0])}" aria-label="${t[2]}" data-p="t" data-k="${t[0]}"${ligado ? '' : ' disabled'}><i></i></button></div>`).join('')}</div>
      ${ligado ? '<button class="vd" data-p="teste">Mandar um teste</button><button class="lk" data-p="desliga">Desligar todos</button>' : ''}</div>`;
  }
  async function abre() {
    if (fora()) { G.toast('Precisa de internet', 1800); return; }
    pinta(); $('#avCfg').hidden = false;
    try { info = await Online.call('push_info'); if (perm() === 'granted' && !ligado && !lembra().off) await registra(); } catch (e) {}
    if (aberta()) pinta();
  }
  async function toca(b) {
    const a = b.dataset.p; G.sfx('tap'); if (a === 'x') { $('#avCfg').hidden = true; return; } if (ocupado) return; ocupado = true;
    try {
      if (a === 'liga') { if (await liga()) G.toast('Avisos ligados!', 2000); pinta(); }
      else if (a === 'desliga') { await desliga(); pinta(); }
      else if (a === 'teste') G.toast(await Online.call('push_test') ? 'Vai chegar em até 1 minuto. Pode fechar o jogo!' : 'Espere um pouco e tente de novo', 3200);
      else if (a === 't') {
        const o = info.off || [], k = b.dataset.k, n = o.includes(k) ? o.filter(x => x !== k) : [...o, k]; info.off = n; pinta();
        try { await Online.call('push_set', { p_off: n }); foi = ''; plano(); } catch (e) { info.off = o; throw e; }
      }
    } catch (e) { G.toast('Não deu certo. Tente de novo.', 2000); pinta(); }
    ocupado = false;
  }

  // ---------- tocou no aviso: abre o lugar certo ----------
  function vai() {
    if (!ir) return; if (G.inGame()) { ir = ''; return; }      // no meio de uma fase, não tira a pessoa dela
    if (Avisos.isOpen()) Avisos.some2(); if (!G.livre()) { setTimeout(vai, 400); return; }
    const x = ir, m = /^passou(\d+)$/.exec(x); ir = '';
    if (x === 'formigas') G.formigueiro(); else if (x === 'vidas') Social.show('amigos'); else if (x === 'equipe') Equipe.show(); else if (x === 'premio') G.checkin(); else if (x === 'noticias') Central.show('noticias'); else if (m) Central.tick().catch(() => {}).then(() => { if (G.livre()) Central.perdeu(+m[1]); });
  }
  function link() { const m = /^#ir=([a-z0-9]{1,16})$/.exec(location.hash); if (!m) return; history.replaceState(null, '', location.pathname + location.search); ir = m[1]; }
  function init(api) {
    G = api; link();
    $('#avCfg').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b && !b.disabled) toca(b); });
    window.addEventListener('hashchange', () => { link(); vai(); });
    if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data && typeof e.data.ir === 'string') { ir = e.data.ir; vai(); } });
    document.addEventListener('visibilitychange', () => { if (document.hidden) manda(); });
    if (da() && perm() === 'granted' && !lembra().off) setTimeout(() => { if (!fora()) registra().catch(() => {}); }, 3000);
  }
  return { init, pede, abre, plano, vai, temIr: () => !!ir, isOpen: aberta };
})();
