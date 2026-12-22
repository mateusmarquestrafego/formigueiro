// Conta e servidor (Supabase), sem biblioteca. Sem ONLINE_CFG preenchido, o jogo funciona como antes.
// A chave "publishable/anon" é pública de propósito: quem protege os dados são as funções do banco.
const ONLINE_CFG = { url: 'https://dibwdqbhbmfmwqsszynk.supabase.co', key: 'sb_publishable_1ELEGMjuGk3kI5lW4umvmg_5m_PWXHH',
  email: false };   // conta com e-mail e senha: ligar (true) só depois de configurar o envio de e-mails no Supabase
const Online = (() => {
  const KEY = 'formigueiro_conta_v1';
  let cfg = ONLINE_CFG, ses = null, busy = null;
  try { ses = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
  const keep = s => { ses = s; if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); };
  const b64 = t => JSON.parse(decodeURIComponent(escape(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))));
  function take(d) {
    const u = b64(d.access_token);
    keep({ a: d.access_token, r: d.refresh_token, exp: Date.now() + (d.expires_in || 3600) * 1000, id: u.sub, google: !u.is_anonymous, em: u.email || '', via: (u.app_metadata || {}).provider || '' });
    return ses;
  }
  async function req(path, body, token, method) {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 12000);
    try {
      const r = await fetch(cfg.url + path, { method: method || 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', apikey: cfg.key, ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body || {}) });
      const t = await r.text(), d = t ? JSON.parse(t) : null;
      if (!r.ok) { const e = new Error((d && (d.message || d.msg || d.error_description)) || 'erro ' + r.status); e.status = r.status; e.code = d && (d.error_code || d.code); throw e; }
      return d;
    } finally { clearTimeout(tm); }
  }
  // sessão válida: usa a atual, renova, ou cria um visitante (sem cadastro)
  function session(force) {
    if (!force && ses && ses.exp > Date.now() + 60000) return Promise.resolve(ses);
    if (!busy) busy = (async () => {
      if (ses) {
        try { return take(await req('/auth/v1/token?grant_type=refresh_token', { refresh_token: ses.r })); }
        catch (e) { if (!(e.status >= 400 && e.status < 500 && e.status !== 429)) throw e; const g = ses.google; keep(null); if (g) { const x = new Error('entrar de novo'); x.expired = true; throw x; } }
      }
      return take(await req('/auth/v1/signup', { data: {} }));
    })().finally(() => { busy = null; });
    return busy;
  }
  async function call(fn, args) {
    let s = await session();
    try { return await req('/rest/v1/rpc/' + fn, args, s.a); }
    catch (e) { if (e.status !== 401) throw e; s = await session(true); return req('/rest/v1/rpc/' + fn, args, s.a); }
  }
  return {
    get on() { return !!(cfg.url && cfg.key); },
    get logged() { return !!(ses && ses.google); },
    get has() { return !!ses; },
    get email() { return !!cfg.email; },
    get who() { return ses && ses.google ? { email: ses.em || '', google: ses.via !== 'email' } : null; },
    config(c) { cfg = c; }, call,
    // o visitante vira conta de verdade (mesmo jogador, mesmo progresso). true = pronto; false = falta o código do e-mail
    async setEmail(email) { const s = await session(), u = await req('/auth/v1/user', { email }, s.a, 'PUT'); return !u.is_anonymous; },
    async setPass(password) { const s = await session(true); await req('/auth/v1/user', { password }, s.a, 'PUT'); await session(true); },
    async verify(type, email, token) { take(await req('/auth/v1/verify', { type, email, token })); },
    async login(email, password) { take(await req('/auth/v1/token?grant_type=password', { email, password })); },
    recover: email => req('/auth/v1/recover', { email }),
    signIn() { location.href = cfg.url + '/auth/v1/authorize?provider=google&redirect_to=' + encodeURIComponent(location.origin + location.pathname); },
    // volta do Google: o endereço traz a sessão; some do endereço na hora
    takeReturn() {
      if (!/[#&](access_token|error)=/.test(location.hash)) return null;
      const q = new URLSearchParams(location.hash.slice(1));
      history.replaceState(null, '', location.pathname);
      if (!q.get('access_token')) return 'erro';
      try { take({ access_token: q.get('access_token'), refresh_token: q.get('refresh_token'), expires_in: +q.get('expires_in') }); return 'ok'; } catch (e) { return 'erro'; }
    },
    signOut() { keep(null); },
  };
})();
