// Recebe os avisos com o jogo fechado. Não guarda cópia de nada: o jogo vem sempre novo da internet.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let c = {}; try { c = e.data.json(); } catch (x) {}
  e.waitUntil((async () => {
    // com o jogo aberto na tela, o próprio jogo já mostra (no iPhone a Apple exige mostrar sempre)
    if (c.k !== 'teste' && !/iPhone|iPad|Macintosh/.test(navigator.userAgent)) {
      const l = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }); if (l.some(x => x.visibilityState === 'visible')) return;
    }
    await self.registration.showNotification(c.t || 'Formigame', { body: c.b || '', icon: 'icones/icone-192.png?v=134', badge: 'icones/selo.png?v=134', tag: c.k || 'fmg', renotify: true, lang: 'pt-BR', data: c.g || 'inicio' });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const go = String(e.notification.data || 'inicio');
  e.waitUntil((async () => {
    const l = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(x => x.url.startsWith(self.registration.scope));
    if (l.length) { l[0].postMessage({ ir: go }); return l[0].focus(); }
    return self.clients.openWindow(self.registration.scope + '#ir=' + encodeURIComponent(go));
  })());
});
