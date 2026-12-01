// A fixed-host page. Customer names and reminder state come from the authenticated panel API.
export function isJuanitoExpiryPath(url) {
  return url.hostname === 'juanito.resellers.snaptvnow.com' &&
    url.protocol === 'https:' && (url.pathname === '/avisos' || url.pathname === '/assets/juanito-expiry.js');
}

export async function juanitoExpiryPortal(req, env, getConfig, fetcher = fetch) {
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
  if (url.pathname === '/avisos') {
    const html = '<!doctype html><html lang="es" data-portal-mode="fixed" data-portal-base=""><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Avisos de vencimiento · Juanito · SNAPTVNOW</title><link rel="stylesheet" href="/assets/panel.css"></head><body><main class="content"><a class="text-button" href="/">Volver al panel de Juanito</a><div class="page-head"><div><h1>Avisos de vencimiento</h1><p>Clientes de Juanito con 36 horas o menos de servicio.</p></div></div><div id="juanito-expiry-root"><p role="status">Cargando avisos…</p></div><script src="/assets/juanito-expiry.js" defer></script></main></body></html>';
    return new Response(html, {headers: {...headers, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"}});
  }
  // The requested URL, headers and cookies are never forwarded to the private Site.
  const origin = 'https://snaptvnow-resellers.juancanta89.chatgpt.site';
  const account = 'be5f1fc0-d772-4683-9c6f-2bcdee5a4e70';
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

// The renewal editor is already protected by the fixed-account session and its existing menu.
export function linkJuanitoExpiryEditor(req, response) {
  if (!req.url.startsWith('https://juanito.resellers.snaptvnow.com/renewal/editor') ||
      new URL(req.url).pathname !== '/renewal/editor' || req.method !== 'GET' || response.status !== 200 ||
      !/^text\/html(?:\s*;|$)/i.test(response.headers.get('content-type') || '')) return response;
  const link = '<p><a class="button secondary" href="/avisos">Ver avisos de clientes · 36 h</a></p>';
  return new HTMLRewriter().on('form#renewal-form', {element(form) { form.before(link, {html: true}); }}).transform(response);
}
