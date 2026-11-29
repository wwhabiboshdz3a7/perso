// Envoi du formulaire de contact.
//
//   - si `marque.formulaire.pointEnvoi` est défini : envoi en POST à cette
//     adresse (Formspree, fonction maison, ou '/' pour Netlify Forms) ;
//   - sinon : ouverture d'un e-mail prérempli vers l'adresse de l'agence.
import { lienCourriel, marque } from '../config/brand.js';
import { FORMULES, demoParId } from '../data/demos.js';

/** Libellé complet d'une démo pour le message (« Aurèle — Horloger-bijoutier, formule Premium »). */
export function libelleDemo(id) {
  const demo = demoParId(id);
  return demo ? `${demo.nom} — ${demo.metier}, formule ${FORMULES[demo.formule].nom}` : '';
}

/** Objet et corps de l'e-mail correspondant aux champs du formulaire. */
export function composerCourriel(valeurs) {
  const lignes = [
    ['Nom', valeurs.nom],
    ['Entreprise', valeurs.entreprise],
    ['E-mail', valeurs.email],
    ['Téléphone', valeurs.telephone],
    ['Démo qui m’a plu', libelleDemo(valeurs.demo)],
    ['Formule', valeurs.formule],
  ].filter(([, valeur]) => valeur && valeur.trim());

  const corps = [valeurs.message.trim(), '', '—', ...lignes.map(([nom, valeur]) => `${nom} : ${valeur.trim()}`)].join('\n');
  const objet = `Projet de site — ${(valeurs.entreprise || valeurs.nom).trim()}`;
  return { objet, corps, lien: lienCourriel({ objet, corps }) };
}

/**
 * Envoie le formulaire. Retourne `{ mode: 'envoi' }` si le point d'envoi a
 * accepté le message, ou `{ mode: 'courriel', lien, corps }` pour le repli par
 * e-mail. Lève une erreur si le point d'envoi a refusé ou n'a pas répondu.
 */
export async function envoyerFormulaire(valeurs) {
  const { pointEnvoi, nom } = marque.formulaire;
  if (!pointEnvoi) return { mode: 'courriel', ...composerCourriel(valeurs) };

  const champs = new URLSearchParams({ 'form-name': nom, ...valeurs, demo: libelleDemo(valeurs.demo) });
  const reponse = await fetch(pointEnvoi, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: champs.toString(),
  });
  if (!reponse.ok) throw new Error(`Point d'envoi : réponse ${reponse.status}`);
  return { mode: 'envoi' };
}
