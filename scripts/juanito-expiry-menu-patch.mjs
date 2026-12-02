// The published renewal editor extends the reseller sidebar after a scope check.
// Its JS is served by the Worker as the source of renewalClient().
const positionEditor = '   if(section.nextElementSibling!==entry)section.after(entry);';

export const expiryMenuReplacements = [
  {
    find: `   let permitted;
   try{permitted=await scopes.get(nav)}catch{scopes.delete(nav);return}
   if(!permitted||!nav.isConnected||!section.isConnected)return;`,
    replace: `   const request = scopes.get(nav);
   let permitted;
   try { permitted = await request; }
   catch { if (scopes.get(nav) === request) scopes.delete(nav); return; }
   if (scopes.get(nav) !== request || !nav.isConnected || !section.isConnected) return;
   if (!permitted) { removeRenewalEntries(nav); return; }`,
  },
  {
    find: positionEditor,
    replace: positionEditor + `
   const supported = ["resellers.snaptvnow.com", "juanito.resellers.snaptvnow.com"].includes(location.hostname);
   if (base || !supported || !["fixed", "unified"].includes(document.documentElement.dataset.portalMode)) return;
   let inbox = nav.querySelector("[data-juanito-expiry-inbox]");
   if (!inbox) {
    inbox = document.createElement("div");
    inbox.className = "nav-section";
    inbox.dataset.juanitoExpiryInbox = "1";
    const button = document.createElement("button");
    button.type = "button";
    button.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3"/><path d="M3 20v-1a6 6 0 0 1 10-4"/><circle cx="17" cy="16" r="5"/><path d="M17 13v3l2 1"/></svg>';
    button.append("Vencimiento por usuario");
    button.addEventListener("click", () => location.assign("/avisos"));
    inbox.append(button);
   }
   if (entry.nextElementSibling !== inbox) entry.after(inbox);
   if (location.pathname === "/" && location.search === "?abrir=avisos") {
    location.replace("/avisos?pendientes=1");
   }`,
  },
  {
    find: '  window.addEventListener("online",schedule);document.addEventListener("visibilitychange",schedule);schedule();return;',
    replace: `  function removeRenewalEntries(nav) {
   nav.querySelectorAll("[data-renew-entry], [data-juanito-expiry-inbox]").forEach(item => item.remove());
  }
  function refreshScope() {
   const nav = document.querySelector(".sidebar nav");
   if (nav) { scopes.delete(nav); removeRenewalEntries(nav); }
   schedule();
  }
  window.addEventListener("online", refreshScope);
  window.addEventListener("pageshow", event => { if (event.persisted) refreshScope(); });
  window.addEventListener("snaptvnow-auth-expired", refreshScope);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") refreshScope(); });
  schedule();return;`,
  },
];
