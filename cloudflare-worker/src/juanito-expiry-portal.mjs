// The same-origin inbox uses the current reseller session. Customer data stays in the panel API.
export function isJuanitoExpiryPath(url) {
  return ['https://juanito.resellers.snaptvnow.com', 'https://resellers.snaptvnow.com'].includes(url.origin) &&
    ['/avisos', '/avisos/sw.js', '/assets/juanito-expiry.js'].includes(url.pathname);
}

// Served directly as a classic service worker. Pushes contain no customer data.
function juanitoExpiryPushWorker() {
  self.addEventListener('push', event => {
    event.waitUntil(self.registration.showNotification('SNAPTVNOW · Juanito', {
      body: 'Revisa tus avisos de vencimiento.',
      tag: 'juanito-vencimientos',
      renotify: true
    }));
  });
  self.addEventListener('notificationclick', event => {
    event.notification.close();
    event.waitUntil((async () => {
      const target = new URL('/avisos?pendientes=1', self.location.origin).href;
      const windows = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
      for (const client of windows) {
        const url = new URL(client.url);
        if (url.origin !== self.location.origin || url.pathname !== '/avisos') continue;
        try {
          const inbox = await client.navigate(target);
          if (inbox) { await inbox.focus(); return; }
        } catch { /* The tab may have closed while the notification was being opened. */ }
      }
      await self.clients.openWindow(target);
    })());
  });
}

export async function juanitoExpiryPortal(req, env, getConfig, panelRequest, fetcher = fetch) {
  const headers = {
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Strict-Transport-Security': 'max-age=31536000'
  };
  const url = new URL(req.url);
  if (!isJuanitoExpiryPath(url)) return new Response(null, {status: 404, headers});
  if (req.method !== 'GET') return new Response(null, {status: 405, headers: {...headers, Allow: 'GET'}});
  if (url.pathname === '/avisos/sw.js') {
    return new Response('(' + juanitoExpiryPushWorker.toString() + ')();', {headers: {
      ...headers, 'Content-Type': 'text/javascript; charset=utf-8', 'Service-Worker-Allowed': '/avisos/'
    }});
  }
  const account = 'be5f1fc0-d772-4683-9c6f-2bcdee5a4e70';
  if (url.pathname === '/avisos') {
    const unified = url.hostname === 'resellers.snaptvnow.com';
    const fromAlert = url.search === '?pendientes=1';
    if (unified || fromAlert) {
      const probe = new Request(url.origin + '/api/panel?view=expiry-notices&slug=juanito', {
        headers: {Cookie: req.headers.get('Cookie') || ''}, signal: req.signal
      });
      try {
        const response = await panelRequest(probe, env);
        if (!response.ok) {
          await response.body?.cancel();
          if (response.status === 401 && fromAlert) {
            return new Response(null, {status: 302, headers: {...headers, Location: '/?abrir=avisos'}});
          }
          if (response.status === 401) return new Response('Inicia sesión en el panel de resellers para abrir tus vencimientos.', {status: 401, headers});
          return new Response(null, {status: [403, 429].includes(response.status) ? response.status : 503, headers});
        }
        const scope = await response.json();
        if (scope.actorId !== account || scope.accountId !== account) return new Response(null, {status: 403, headers});
      } catch {
        return new Response(null, {status: 503, headers});
      }
    }
    const html = '<!doctype html><html lang="es" data-portal-mode="' + (unified ? 'unified' : 'fixed') + '" data-portal-base=""><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Vencimiento por usuario · Juanito · SNAPTVNOW</title><link rel="stylesheet" href="/assets/panel.css"></head><body><main class="content"><a class="text-button" href="/">Volver al panel de Juanito</a><div class="page-head"><div><h1>Vencimiento por usuario</h1><p>Clientes de Juanito con 36 horas o menos de servicio.</p></div></div><div id="juanito-expiry-root"><p role="status">Cargando avisos…</p></div><script src="/assets/juanito-expiry.js" defer></script></main></body></html>';
    return new Response(html, {headers: {...headers, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"}});
  }
  // The requested URL, headers and cookies are never forwarded to the private Site.
  const origin = 'https://snaptvnow-resellers.juancanta89.chatgpt.site';
  try {
    const cfg = await getConfig(env);
    if (cfg?.sourceOrigin !== origin || cfg?.accountId !== account || typeof cfg.siteToken !== 'string' || !cfg.siteToken) {
      throw Error('asset configuration unavailable');
    }
    const asset = await fetcher(origin + '/juanito-expiry.js', {
      method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(10000),
      headers: {'OAI-Sites-Authorization': 'Bearer ' + cfg.siteToken, Accept: 'application/javascript'}
    });
    if (asset.status !== 200 || !/^(?:text|application)\/javascript(?:\s*;|$)/i.test(asset.headers.get('content-type') || '')) {
      await asset.body?.cancel();
      throw Error('asset unavailable');
    }
    return new Response(asset.body, {headers: {...headers, 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'private, max-age=60'}});
  } catch {
    return new Response('No se pudo cargar la bandeja de avisos. Actualiza la página.', {status: 503, headers: {...headers, 'Content-Type': 'text/plain; charset=utf-8'}});
  }
}

// The renewal editor verifies Juanito's actor before returning its form.
export function linkJuanitoExpiryEditor(req, response) {
  if (req.method !== 'GET' || response.status !== 200 || !req.url.includes('/renewal/editor')) return response;
  const url = new URL(req.url);
  if (!['https://juanito.resellers.snaptvnow.com', 'https://resellers.snaptvnow.com'].includes(url.origin) ||
      url.pathname !== '/renewal/editor' ||
      !/^text\/html(?:\s*;|$)/i.test(response.headers.get('content-type') || '')) return response;
  const link = '<p><a class="button secondary" href="/avisos">Ver avisos de clientes · 36 h</a></p>';
  return new HTMLRewriter().on('form#renewal-form', {element(form) { form.before(link, {html: true}); }}).transform(response);
}
