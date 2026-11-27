// Sonde de disponibilité d'une démo.
//
// Une iframe ne dit pas si sa page a répondu : l'événement `load` se déclenche
// aussi sur une page d'erreur. On envoie donc une requête légère en parallèle :
//   - même origine : on lit le code de réponse (404 → « introuvable ») ;
//   - autre origine : la requête est opaque, mais elle échoue si le serveur est
//     injoignable (hors ligne, domaine bloqué…).

/** Retourne 'ok', 'introuvable' ou 'injoignable'. */
export async function sonder(url, signal) {
  let memeOrigine = false;
  try {
    memeOrigine = new URL(url, window.location.href).origin === window.location.origin;
  } catch {
    return 'introuvable';
  }
  try {
    const reponse = await fetch(url, {
      method: 'HEAD',
      mode: memeOrigine ? 'same-origin' : 'no-cors',
      cache: 'no-store',
      credentials: 'omit',
      signal,
    });
    if (memeOrigine && !reponse.ok) return 'introuvable';
    return 'ok';
  } catch (erreur) {
    if (erreur?.name === 'AbortError') throw erreur;
    return 'injoignable';
  }
}
