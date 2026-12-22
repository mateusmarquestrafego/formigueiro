'use strict';
// ============================================================
//  Camada de anúncios. O jogo só chama:
//    await Ads.showRewarded('lugar')  -> true se o jogador ganhou a recompensa
//    await Ads.maybeInterstitial('lugar', fase)
//  Trocar de provedor = mudar CONFIG.provider. Nada mais no jogo muda.
//
//  'mock'  : anúncio falso de teste (padrão, custo zero)
//  'admob' : app mobile via Capacitor + @capacitor-community/admob (ainda NÃO testado)
//  'h5'    : web via Google H5 Games Ads / adBreak (ainda NÃO testado)
// ============================================================
const Ads = (() => {
  const CONFIG = {
    provider: new URLSearchParams(location.search).get('ads') || 'mock',
    firstInterstitialLevel: 5,   // nada de anúncio forçado no começo
    interstitialEveryLevels: 3,  // no máximo 1 a cada 3 fases
    minGapMs: 90000,             // e nunca antes de 90 s depois do último anúncio
    admob: {
      // IDs OFICIAIS DE TESTE do Google (Android). Trocar pelos seus ao publicar.
      rewardedId: 'ca-app-pub-3940256099942544/5224354917',
      interstitialId: 'ca-app-pub-3940256099942544/1033173712',
    },
  };

  let lastAdAt = 0, levelsSince = 0;
  const stats = JSON.parse(localStorage.getItem('ads_stats') || '{}');
  function track(pl, ev) {
    const k = pl + ':' + ev;
    stats[k] = (stats[k] || 0) + 1;
    localStorage.setItem('ads_stats', JSON.stringify(stats));
  }

  // ---------- anúncio falso para testar o fluxo ----------
  const mock = {
    show(kind, pl) {
      return new Promise(resolve => {
        const secs = kind === 'rewarded' ? 3 : 2;
        const el = document.createElement('div');
        el.className = 'ad-mock';
        el.innerHTML = `<div class="ad-box">
            <div class="ad-tag">ANÚNCIO DE TESTE</div>
            <div class="ad-title">${kind === 'rewarded' ? 'Vídeo com recompensa' : 'Intersticial'}</div>
            <div class="ad-pl">ponto: <b>${pl}</b></div>
            <div class="ad-count">${secs}</div>
            <div class="ad-actions"></div></div>`;
        document.body.appendChild(el);
        const count = el.querySelector('.ad-count');
        const actions = el.querySelector('.ad-actions');
        const done = ok => { el.remove(); resolve(ok); };
        if (kind === 'rewarded') {
          const skip = document.createElement('button');
          skip.textContent = 'Pular (sem recompensa)';
          skip.className = 'ghost';
          skip.onclick = () => { clearInterval(iv); done(false); };
          actions.appendChild(skip);
        }
        let left = secs;
        const iv = setInterval(() => {
          left--;
          count.textContent = left > 0 ? left : '✓';
          if (left <= 0) {
            clearInterval(iv);
            actions.innerHTML = '';
            const close = document.createElement('button');
            close.textContent = kind === 'rewarded' ? 'Fechar e receber ✓' : 'Fechar ✕';
            close.onclick = () => done(true);
            actions.appendChild(close);
          }
        }, 1000);
      });
    },
  };

  // ---------- App (Capacitor + AdMob) ----------
  const admob = {
    inited: false,
    async show(kind) {
      const A = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.AdMob;
      if (!A) return false;
      try {
        if (!this.inited) { await A.initialize({}); this.inited = true; }
        if (kind === 'rewarded') {
          await A.prepareRewardVideoAd({ adId: CONFIG.admob.rewardedId });
          const reward = await A.showRewardVideoAd();
          return !!reward;
        }
        await A.prepareInterstitial({ adId: CONFIG.admob.interstitialId });
        await A.showInterstitial();
        return true;
      } catch (e) { console.warn('AdMob', e); return false; }
    },
  };

  // ---------- Web (Google H5 Games Ads) ----------
  const h5 = {
    show(kind, pl) {
      return new Promise(resolve => {
        if (typeof window.adBreak !== 'function') return resolve(false);
        if (kind === 'rewarded') {
          let got = false;
          window.adBreak({
            type: 'reward', name: pl,
            beforeReward: showAdFn => showAdFn(),
            adViewed: () => { got = true; },
            adDismissed: () => {},
            adBreakDone: () => resolve(got),
          });
        } else {
          window.adBreak({ type: 'next', name: pl, adBreakDone: () => resolve(true) });
        }
      });
    },
  };

  const providers = { mock, admob, h5 };
  const provider = () => providers[CONFIG.provider] || mock;

  async function showRewarded(pl) {
    track(pl, 'pedido');
    const ok = await provider().show('rewarded', pl);
    lastAdAt = Date.now();
    track(pl, ok ? 'recompensa' : 'falhou');
    return ok;
  }

  async function maybeInterstitial(pl, level) {
    levelsSince++;
    if ((level || 0) < CONFIG.firstInterstitialLevel) return false;
    if (levelsSince < CONFIG.interstitialEveryLevels) return false;
    if (Date.now() - lastAdAt < CONFIG.minGapMs) return false;
    levelsSince = 0;
    track(pl, 'intersticial');
    await provider().show('interstitial', pl);
    lastAdAt = Date.now();
    return true;
  }

  // anúncio obrigatório ao perder (a regra de quando mostrar fica no jogo); respeita um intervalo mínimo
  async function forceInterstitial(pl, minGap) {
    if (Date.now() - lastAdAt < minGap) return false;
    track(pl, 'intersticial');
    await provider().show('interstitial', pl);
    lastAdAt = Date.now();
    return true;
  }
  const canForce = minGap => Date.now() - lastAdAt >= minGap;

  return { CONFIG, showRewarded, maybeInterstitial, forceInterstitial, canForce, stats };
})();
