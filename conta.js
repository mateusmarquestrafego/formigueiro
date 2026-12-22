// Tela de conta: Google, criar com e-mail e senha, entrar e trocar a senha esquecida.
// A senha só passa por aqui: vai direto para o servidor e nunca é guardada no aparelho.
const Conta = (() => {
  const $ = q => document.querySelector(q);
  let G = null, tela = 'inicio', email = '', senha = '', busy = false;
  const GOOGLE = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.600 1.200 9.100 3.600l6.800-6.800C35.800 2.400 30.300 0 24 0 14.600 0 6.500 5.400 2.600 13.200l7.900 6.200C12.400 13.700 17.700 9.500 24 9.500z"/><path fill="#4285F4" d="M46.500 24.500c0-1.600-.1-3.100-.4-4.500H24v9h12.700c-.6 3-2.300 5.500-4.800 7.200l7.700 6c4.500-4.200 6.900-10.300 6.900-17.700z"/><path fill="#FBBC05" d="M10.500 28.600a14.500 14.500 0 0 1 0-9.200l-7.900-6.200a24 24 0 0 0 0 21.600l7.900-6.200z"/><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-7.900 6.200C6.500 42.600 14.600 48 24 48z"/></svg>';
  const esc = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const inEmail = () => `<label>E-mail<input name="email" type="email" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="120" value="${esc(email)}" required></label>`;
  const inSenha = (novo, t = 'Senha') => `<label>${t}<input name="senha" type="password" autocomplete="${novo ? 'new' : 'current'}-password" minlength="${novo ? 8 : 1}" maxlength="72" required>${novo ? '<small>Pelo menos 8 letras ou números</small>' : ''}</label>`;
  const inCod = '<label>Código<input name="cod" class="cod" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,8}" maxlength="8" required></label>';
  const T = {
    inicio: () => ['Guarde seu formigueiro', `<div class="pf-av big">${Colony.face(G.save().color || 0)}</div><p>Trocou de celular? Entre na conta e tudo volta: fases, moedas, poderes e formigas.</p><button type="button" class="goo" data-v="google">${GOOGLE}Continuar com Google</button>` +
      (Online.email ? '<div class="ou"><span>ou</span></div><button type="button" class="go" data-v="criar">Criar conta com e-mail</button><button type="button" class="lk" data-v="entrar">Já tenho conta</button>' : '') + '<button type="button" class="lk fraco" data-v="fechar">Agora não</button>'],
    criar: () => ['Criar conta', inEmail() + inSenha(true) + '<button class="go">Criar conta</button><button type="button" class="lk" data-v="entrar">Já tenho conta</button>'],
    entrar: () => ['Entrar', inEmail() + inSenha(false) + '<button class="go">Entrar</button><button type="button" class="lk" data-v="esqueci">Esqueci a senha</button><button type="button" class="lk" data-v="criar">Criar conta nova</button>'],
    codigo: () => ['Confirme seu e-mail', `<p>Mandamos um código para<br><b>${esc(email)}</b></p>` + inCod + '<button class="go">Confirmar</button><button type="button" class="lk" data-v="criar">Corrigir o e-mail</button>'],
    esqueci: () => ['Esqueci a senha', '<p>Mandamos um código para o seu e-mail e você cria outra senha.</p>' + inEmail() + '<button class="go">Mandar código</button><button type="button" class="lk" data-v="entrar">Voltar</button>'],
    nova: () => ['Crie outra senha', `<p>Se <b>${esc(email)}</b> tiver conta, o código chega em instantes.</p>` + inCod + inSenha(true, 'Senha nova') + '<button class="go">Salvar e entrar</button><button type="button" class="lk" data-v="esqueci">Mandar outro código</button>'],
    senha: () => ['Crie sua senha', '<p>E-mail confirmado! Falta só a senha.</p>' + inSenha(true) + '<button class="go">Salvar senha</button>'],
  };
  function paint(v) { tela = v; const [t, h] = T[v](); $('#contaT').textContent = t; $('#contaF').innerHTML = h + '<div class="er" role="alert" hidden></div>'; }
  function open(v) { senha = ''; paint(v || 'inicio'); $('#conta').hidden = false; }
  function close() { if (busy) return; senha = ''; $('#conta').hidden = true; $('#contaF').innerHTML = ''; }
  function erro(e) {
    const c = e.code, er = $('#contaF .er'); if (!er) return;
    er.textContent = c === 'email_exists' || c === 'user_already_exists' ? 'Esse e-mail já tem conta. Toque em "Já tenho conta" ou entre com o Google.' :
      c === 'invalid_credentials' ? 'E-mail ou senha errados.' : c === 'otp_expired' ? 'Código errado ou vencido.' :
      c === 'weak_password' ? 'Senha fraca. Use pelo menos 8 letras ou números.' : c === 'same_password' ? 'Use uma senha diferente da antiga.' :
      c === 'email_address_invalid' || c === 'validation_failed' ? 'Confira o e-mail digitado.' :
      e.status === 429 ? 'Muitas tentativas. Espere um pouco e tente de novo.' :
      e.status ? 'Não deu certo agora. Tente de novo mais tarde.' : 'Sem conexão. Confira a internet.';
    er.hidden = false; G.sfx('err');
  }
  async function pronto() { senha = ''; busy = false; close(); G.changed(); G.toast('Pronto! Seu progresso está guardado ✓', 2400); G.sync(); }
  async function mandar(f) {
    const v = n => f.elements[n] ? f.elements[n].value : '';
    if (tela !== 'codigo' && tela !== 'senha' && tela !== 'nova') email = v('email').trim().toLowerCase();
    if ((tela === 'criar' || tela === 'nova' || tela === 'senha') && v('senha').length < 8) throw { code: 'weak_password' };
    if (tela === 'criar') {
      senha = v('senha');
      if (await Online.setEmail(email)) { await comSenha(); } else paint('codigo');
    } else if (tela === 'codigo') { await Online.verify('email_change', email, v('cod').trim()); await comSenha(); }
    else if (tela === 'senha') { senha = v('senha'); await comSenha(); }
    else if (tela === 'entrar') { const c = await G.claim(); await Online.login(email, v('senha')); await entrou(c); }
    else if (tela === 'esqueci') { await Online.recover(email); paint('nova'); }
    else if (tela === 'nova') { const s = v('senha'), c = await G.claim(); await Online.verify('recovery', email, v('cod').trim()); let e2 = null; try { await Online.setPass(s); } catch (e) { e2 = e; } await entrou(c); if (e2) { open('senha'); erro(e2); } }
  }
  // o e-mail já é da conta: se a senha não entrar, pede só ela de novo
  async function comSenha() { try { await Online.setPass(senha); await pronto(); } catch (e) { senha = ''; paint('senha'); throw e; } }
  async function entrou(c) { busy = false; close(); G.changed(); await G.entered(c); }
  function init(api) {
    G = api;
    $('#contaX').addEventListener('click', () => { G.sfx('tap'); close(); });
    $('#contaF').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b || busy) return; G.sfx('tap'); const v = b.dataset.v, i = $('#contaF [name=email]'); if (i) email = i.value.trim(); if (v === 'google') { close(); G.google(); } else if (v === 'fechar') close(); else paint(v); });
    $('#contaF').addEventListener('submit', async e => {
      e.preventDefault(); if (busy) return; busy = true; const b = e.target.querySelector('.go'); b.disabled = true; e.target.querySelector('.er').hidden = true;
      try { await mandar(e.target); } catch (x) { erro(x); } finally { busy = false; b.disabled = false; }
    });
  }
  return { init, open, isOpen: () => !$('#conta').hidden };
})();
