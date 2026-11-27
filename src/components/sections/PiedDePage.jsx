// Pied de page : signature, plan du site, coordonnées, liens sociaux (s'ils
// existent) et mentions légales. Tout vient de src/config/brand.js ; ce qui n'y
// est pas encore renseigné s'affiche « à compléter ».
import { ArrowUp } from 'lucide-react';
import { lienCourriel, marque } from '../../config/brand.js';
import { CHAPITRES } from '../../config/navigation.js';
import Logo from '../ui/Logo.jsx';

const RESEAUX = { instagram: 'Instagram', linkedin: 'LinkedIn', tiktok: 'TikTok', github: 'GitHub' };

const MENTIONS = [
  ['Éditeur du site', 'raisonSociale'],
  ['Forme juridique', 'statut'],
  ['SIRET', 'siret'],
  ['Responsable de la publication', 'responsablePublication'],
  ['Hébergeur', 'hebergeur'],
];

export default function PiedDePage() {
  const annee = new Date().getFullYear();
  const { email, telephone, adresse, villes } = marque.contact;
  const reseaux = Object.entries(marque.sociaux).filter(([, lien]) => lien);

  return (
    <footer className="pied page relative z-10">
      <div className="mx-auto max-w-[110rem]">
        <div className="grid gap-x-10 gap-y-12 py-14 lg:grid-cols-12 lg:py-20">
          <div className="lg:col-span-5">
            <a href="#hero" aria-label="Retour en haut de page" className="inline-flex">
              <Logo className="text-[clamp(2.5rem,5vw,4.5rem)]" />
            </a>
            <p className="chante mt-5 max-w-sm text-[clamp(1.4rem,2vw,1.9rem)] leading-tight text-encre/85">{marque.signatureCourte}</p>
          </div>

          <nav className="lg:col-span-3 lg:col-start-7" aria-label="Plan du site">
            <p className="meta text-gris">Plan du site</p>
            <ul className="mt-5 grid gap-2.5">
              {CHAPITRES.filter((chapitre) => chapitre.menu).map((chapitre) => (
                <li key={chapitre.id}>
                  <a href={`#${chapitre.id}`} className="pied__lien">
                    {chapitre.libelle}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="lg:col-span-3">
            <p className="meta text-gris">Nous joindre</p>
            <ul className="mt-5 grid gap-2.5">
              <li>
                <a href={lienCourriel()} className="pied__lien break-all">
                  {email}
                </a>
              </li>
              {telephone ? (
                <li>
                  <a href={`tel:${telephone.replace(/\s+/g, '')}`} className="pied__lien">
                    {telephone}
                  </a>
                </li>
              ) : null}
              {marque.domaine ? (
                <li>
                  <a href={marque.url} className="pied__lien">
                    {marque.domaine}
                  </a>
                </li>
              ) : null}
              <li className="text-encre/60">{adresse || villes.join(' · ')}</li>
              {reseaux.map(([cle, lien]) => (
                <li key={cle}>
                  <a href={lien} className="pied__lien" target="_blank" rel="noreferrer">
                    {RESEAUX[cle] || cle}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-4 border-t border-white/10 py-6">
          <p className="meta text-gris">
            © {annee} {marque.nom} · Les commerces présentés dans les démos sont fictifs
          </p>
          <a href="#hero" className="meta inline-flex items-center gap-2 text-gris transition-colors hover:text-encre">
            Haut de page
            <ArrowUp size={13} aria-hidden="true" />
          </a>
        </div>

        <details id="mentions" className="pied__mentions">
          <summary className="meta">Mentions légales</summary>
          <dl>
            {MENTIONS.map(([libelle, cle]) => (
              <div key={cle}>
                <dt>{libelle}</dt>
                <dd data-vide={!marque.mentions[cle]}>{marque.mentions[cle] || 'à compléter'}</dd>
              </div>
            ))}
            <div>
              <dt>Contact</dt>
              <dd>{email}</dd>
            </div>
          </dl>
          <p>
            Les démos du showroom présentent des commerces fictifs : leurs noms, adresses, prix et avis sont inventés, et leurs formulaires n’envoient
            rien.
          </p>
        </details>
      </div>
    </footer>
  );
}
