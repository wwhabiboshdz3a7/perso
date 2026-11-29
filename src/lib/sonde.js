// Sonde de disponibilité d'une démo.
//
// Une iframe ne dit pas si sa page a répondu : l'événement `load` se déclenche
// aussi sur une page d'erreur. On envoie donc une requête légère en parallèle :
//   - même origine : on lit le code de réponse (404 → « introuvable ») ;
//   - autre origine : la requête est opaque, mais elle échoue si le serveur est
//     injoignable (hors ligne, domaine bloqué…). Une page d'erreur, elle, passe
//     inaperçue : l'interface le dit (voir memeOrigine()).

/** La démo est-elle servie depuis l'origine du site ? (sinon, son code de réponse est illisible) */
export function memeOrigine(url) {
  try {
    return new URL(url, window.location.href).origin === window.location.origin;
  } catch {
    return false;
  }
}

/** Retourne 'ok', 'introuvable' ou 'injoignable'. */
export async function sonder(url, signal) {
  try {
    new URL(url, window.location.href);
  } catch {
    return 'introuvable';
  }
  const locale = memeOrigine(url);
  try {
    const reponse = await fetch(url, {
      method: 'HEAD',
      mode: locale ? 'same-origin' : 'no-cors',
      cache: 'no-store',
      credentials: 'omit',
      signal,
    });
    if (locale && !reponse.ok) return 'introuvable';
    return 'ok';
  } catch (erreur) {
    if (erreur?.name === 'AbortError') throw erreur;
    return 'injoignable';
  }
}
