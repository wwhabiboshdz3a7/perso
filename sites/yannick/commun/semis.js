// Première visite de la démo : deux publications d'exemple, pour que le site ne soit pas vide.
import { MODELES, dessiner, chargerPolices, valeursParDefaut, photoExemple } from './modeles.js';
import { proposerLegende } from './legendes.js';
import { enregistrer } from './magasin.js';

export async function semer(d) {
  if (d.seme || d.posts.length) return false;
  await chargerPolices();
  const jours = [3, 6];
  ['match', 'avant'].forEach((id, n) => {
    const m = MODELES.find((x) => x.id === id); const champs = valeursParDefaut(m, d.identite);
    const c = document.createElement('canvas'); dessiner(c, m, 'post', { photo: photoExemple(n), ident: d.identite, champs });
    const r = document.createElement('canvas'); r.width = 540; r.height = 675; r.getContext('2d').drawImage(c, 0, 0, 540, 675);
    const date = new Date(); date.setDate(date.getDate() - jours[n]);
    d.posts.push({ id: 'ex' + n, modele: id, titre: champs.titre, champs, legende: proposerLegende(id, champs, d.identite), format: 'post', image: r.toDataURL('image/jpeg', 0.8), date: date.toISOString(), statut: 'publie', surSite: true });
  });
  d.seme = true; enregistrer(d); return true;
}
