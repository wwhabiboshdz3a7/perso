// Gabarits HTML de la version de base. Utilisés deux fois :
// 1. par outils/construire.mjs, qui écrit les pages en HTML statique (lisible par Google sans JavaScript) ;
// 2. par site.js, qui réaffiche le contenu quand Yannick le modifie depuis le studio.
const e = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

export const DOMAINE = 'https://www.ybsm.agency';
export const SUJETS = [
  ['Je suis joueur', 'Joueur : présentation et projet'],
  ['Je suis parent', 'Famille : demande de renseignements'],
  ['Je représente un club', 'Club : recherche de profil'],
];
const mailto = (i, sujet) => `mailto:${i.email}?subject=${encodeURIComponent(sujet)}`;
const insta = (i) => `https://www.instagram.com/${i.instagram.replace('@', '')}`;
export const urlService = (s) => `services/${s.slug}/`;

export function entete(d, r, courant) {
  const lien = (href, txt, id) => `<a href="${r}${href}"${courant === id ? ' aria-current="page"' : ''}>${txt}</a>`;
  return `<header class="tete" id="tete">
  <a class="marque" href="${r || './'}" aria-label="${e(d.identite.agence)}, accueil"><img src="${r}commun/marque/mono-noir.png" alt="YB/SM" width="800" height="223"></a>
  <nav class="nav" id="nav" aria-label="Navigation principale">
    ${lien('#engagements', 'Engagements')}
    ${lien('#services', 'Services', 'services')}
    ${lien('#parcours', 'Parcours')}
    ${lien('#reseau', 'Réseau')}
    ${lien('contact/', 'Contact', 'contact')}
  </nav>
  <a class="btn" href="${e(mailto(d.identite, 'Prise de contact'))}">Écrire à Yannick</a>
  <button class="burger" id="burger" type="button" aria-label="Ouvrir le menu" aria-expanded="false" aria-controls="nav"><span></span><span></span></button>
</header>`;
}

export function pied(d, r) {
  const i = d.identite;
  return `<footer class="pied">
  <div class="pied-haut">
    <img src="${r}commun/marque/logo-noir.png" alt="YB Sport Management" width="1200" height="453" loading="lazy">
    <p>${e(i.nomComplet)}, agent de football licencié FIFA (licence n° ${e(i.licence)}), ${e(i.ville)}.</p>
  </div>
  <nav class="pied-liens" aria-label="Pages du site">
    <a href="${r || './'}">Accueil</a>
    ${d.site.services.map((s) => `<a href="${r}${urlService(s)}">${e(s.titre)}</a>`).join('\n    ')}
    <a href="${r}contact/">Contact</a>
    <a href="${r}mentions-legales/">Mentions légales</a>
  </nav>
  <p class="pied-bas">© ${new Date().getFullYear()} ${e(i.agence)}. Site réalisé par NODEA.</p>
</footer>`;
}

const blocContact = (d, r, niveau = 'h2') => {
  const i = d.identite, s = d.site;
  return `<section class="contact" id="contact" aria-labelledby="contact-titre"><div class="dedans">
  <${niveau} id="contact-titre">${e(s.contactTitre)}</${niveau}>
  <p class="contact-texte">${e(s.contactTexte)}</p>
  <a class="mail" href="mailto:${e(i.email)}">${e(i.email)}</a>
  <ul class="sujets">${SUJETS.map(([l, sujet]) => `<li><a href="${e(mailto(i, sujet))}">${e(l)}</a></li>`).join('')}</ul>
  <p class="reseaux">${[i.linkedin && `<a href="${e(i.linkedin)}" rel="me noopener" target="_blank">LinkedIn</a>`, i.instagram && `<a href="${e(insta(i))}" rel="me noopener" target="_blank">Instagram ${e(i.instagram)}</a>`, i.telephone && `<a href="tel:${e(i.telephone.replace(/\s/g, ''))}">${e(i.telephone)}</a>`].filter(Boolean).join('')}</p>
</div></section>`;
};

export function corpsAccueil(d, r = '') {
  const i = d.identite, s = d.site, p = s.pages, tr = s.transfert;
  const actus = d.posts.filter((x) => x.surSite && x.statut === 'publie').slice(0, 6);
  const titre = s.heroTitre.replace(/,\s*/, ',<br>');
  return `
<section class="hero" aria-labelledby="hero-titre">
  <p class="hero-qui">${e(i.nomComplet)}, ${e(s.heroKicker.charAt(0).toLowerCase() + s.heroKicker.slice(1)).replace(' · ', ' à ')}</p>
  <h1 id="hero-titre" class="hero-titre">${titre}</h1>
  <div class="hero-bas">
    <p class="hero-texte">${e(s.heroTexte)}</p>
    <div class="licence" role="group" aria-label="Licence">
      <span>Licence d'agent FIFA</span>
      <strong>${e(i.licence)}</strong>
      <span>depuis 2023</span>
    </div>
  </div>
</section>
${p.transfert ? `
<section class="transfert" id="transfert" aria-labelledby="tr-titre">
  <figure>
    <img src="${r}commun/marque/rod-fanni-montreal-2018-nb.jpg" alt="Rod Fanni sous le maillot de l'Impact de Montréal, le jour de sa présentation en 2018" width="1182" height="1486" loading="lazy" decoding="async">
    <figcaption>${e(tr.legende)}</figcaption>
  </figure>
  <div class="tr-texte">
    <h2 id="tr-titre">${e(tr.titre)}</h2>
    <p>${e(tr.texte)}</p>
    <p class="clubs">${tr.etapes.map(([c, x]) => `<span>${e(c)}${x ? ` <small>${e(x)}</small>` : ''}</span>`).join('&nbsp;<i aria-hidden="true">/</i> ')}</p>
  </div>
</section>` : ''}
${p.engagements ? `
<section class="engagements" id="engagements" aria-labelledby="eng-titre">
  <h2 id="eng-titre">${e(s.engagementsTitre)}</h2>
  <dl>${s.engagements.map(([t, x]) => `<div><dt>${e(t)}</dt><dd>${e(x)}</dd></div>`).join('')}</dl>
</section>` : ''}
${p.services ? `
<div class="services-fond"><section class="services" id="services" aria-labelledby="serv-titre">
  <h2 id="serv-titre">${e(s.servicesTitre)}</h2>
  <ul>${s.services.map((x) => `<li><h3><a href="${r}${urlService(x)}">${e(x.titre)}</a></h3><p>${e(x.texte)}</p></li>`).join('')}</ul>
</section></div>` : ''}
${p.parcours ? `
<section class="parcours" id="parcours" aria-labelledby="parc-titre">
  <h2 id="parc-titre">${e(s.parcoursTitre)}</h2>
  <ol>${s.parcours.map((x) => `<li><span class="annee">${e(x.annee)}</span><h3>${e(x.titre)}</h3><p>${e(x.texte)}</p></li>`).join('')}</ol>
</section>` : ''}
${p.reseau ? `
<section class="reseau" id="reseau" aria-labelledby="res-titre"><div class="dedans">
  <h2 id="res-titre">${e(s.reseauTitre)}</h2>
  <p class="reseau-texte">${e(s.reseauTexte)}</p>
  <p class="pays">${s.marches.map((m) => `<span>${e(m)}</span>`).join('&nbsp;<i aria-hidden="true">/</i> ')}</p>
  <p class="note">${e(s.reseauNote)}</p>
  <h3>Langues</h3>
  <dl class="langues">${s.langues.map(([l, n]) => `<div><dt>${e(l)}</dt><dd>${e(n)}</dd></div>`).join('')}</dl>
</div></section>` : ''}
${p.actus && actus.length ? `
<section class="actus" id="actus" aria-labelledby="actus-titre">
  <h2 id="actus-titre">Dernières publications</h2>
  <ul>${actus.map((x) => `<li><img src="${x.image}" alt="${e(x.titre)}" loading="lazy"><h3>${e(x.titre)}</h3></li>`).join('')}</ul>
</section>` : ''}
${s.faq?.length ? `
<section class="faq" id="questions" aria-labelledby="faq-titre">
  <h2 id="faq-titre">Questions fréquentes</h2>
  ${s.faq.map(([q, rep]) => `<details><summary>${e(q)}</summary><p>${e(rep)}</p></details>`).join('\n  ')}
</section>` : ''}
${p.contact ? blocContact(d, r) : ''}`;
}

export function corpsService(d, k, r) {
  const s = d.site, x = s.services[k];
  const autres = s.services.filter((_, n) => n !== k);
  return `
<nav class="fil" aria-label="Fil d'Ariane"><a href="${r}">Accueil</a><i aria-hidden="true">/</i><a href="${r}#services">Services</a><i aria-hidden="true">/</i><span aria-current="page">${e(x.titre)}</span></nav>
<article class="service">
  <h1 class="page-titre">${e(x.titre)}</h1>
  <p class="service-intro">${e(x.intro)}</p>
  <h2>Ce que ça comprend</h2>
  <ul class="points">${x.points.map((pt) => `<li>${e(pt)}</li>`).join('')}</ul>
  <h2>Pour qui</h2>
  <p>Les joueurs, leurs familles, et les clubs qui cherchent un profil. Basé à ${e(d.identite.ville)}, je travaille sur ${s.marches.length} championnats européens et sur d'autres marchés selon le projet du joueur.</p>
  <h2>Les autres services</h2>
  <ul class="autres">${autres.map((a) => `<li><a href="${r}${urlService(a)}">${e(a.titre)}</a><p>${e(a.texte)}</p></li>`).join('')}</ul>
</article>
${blocContact(d, r)}`;
}

export function corpsContact(d, r) {
  return `
<nav class="fil" aria-label="Fil d'Ariane"><a href="${r}">Accueil</a><i aria-hidden="true">/</i><span aria-current="page">Contact</span></nav>
${blocContact(d, r, 'h1').replace('class="contact"', 'class="contact contact-page"')}
<section class="infos" aria-label="Informations">
  <dl>
    <div><dt>Agent</dt><dd>${e(d.identite.nomComplet)}</dd></div>
    <div><dt>Licence</dt><dd>Agent de football licencié FIFA, n° ${e(d.identite.licence)}</dd></div>
    <div><dt>Ville</dt><dd>${e(d.identite.ville)}</dd></div>
    <div><dt>Langues</dt><dd>${d.site.langues.map(([l]) => e(l)).join(', ')}</dd></div>
  </dl>
</section>`;
}

export function corpsMentions(d, r) {
  const i = d.identite;
  return `
<nav class="fil" aria-label="Fil d'Ariane"><a href="${r}">Accueil</a><i aria-hidden="true">/</i><span aria-current="page">Mentions légales</span></nav>
<article class="texte-long">
  <h1 class="page-titre">Mentions légales</h1>
  <h2>Éditeur</h2>
  <p>${e(i.nomComplet)}, ${e(i.agence)}, ${e(i.ville)}. Contact : <a href="mailto:${e(i.email)}">${e(i.email)}</a>.</p>
  <h2>Hébergement</h2>
  <p>À compléter à la mise en ligne.</p>
  <h2>Photos</h2>
  <p>Les photos de joueurs sont publiées avec leur accord.</p>
  <h2>Données personnelles</h2>
  <p>Ce site ne dépose aucun cookie de mesure d'audience. Les messages envoyés par e-mail servent uniquement à vous répondre.</p>
</article>`;
}

// ---------- Référencement ----------
export function donneesStructurees(d, page = 'accueil', extra = {}) {
  const i = d.identite, s = d.site;
  const org = {
    '@type': ['ProfessionalService', 'SportsOrganization'], '@id': `${DOMAINE}/#agence`, name: i.agence, alternateName: i.sigle, url: `${DOMAINE}/`,
    logo: `${DOMAINE}/commun/marque/logo-noir.png`, image: `${DOMAINE}/commun/marque/og-ybsm.jpg`, email: i.email,
    description: s.heroTexte, foundingDate: '2026', sport: 'Football',
    address: { '@type': 'PostalAddress', addressLocality: i.ville, addressRegion: "Provence-Alpes-Côte d'Azur", addressCountry: 'FR' },
    areaServed: s.marches.map((m) => ({ '@type': 'Country', name: m })),
    founder: { '@id': `${DOMAINE}/#yannick` },
    sameAs: [i.linkedin, i.instagram && `https://www.instagram.com/${i.instagram.replace('@', '')}`].filter(Boolean),
    makesOffer: s.services.map((x) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: x.titre, description: x.texte, url: `${DOMAINE}/${urlService(x)}` } })),
  };
  const personne = {
    '@type': 'Person', '@id': `${DOMAINE}/#yannick`, name: i.nomComplet, givenName: i.prenom, jobTitle: i.titre,
    worksFor: { '@id': `${DOMAINE}/#agence` }, workLocation: { '@type': 'Place', name: i.ville }, email: i.email,
    knowsLanguage: s.langues.map(([l]) => l),
    hasCredential: { '@type': 'EducationalOccupationalCredential', name: "Licence d'agent de football FIFA", identifier: i.licence, recognizedBy: { '@type': 'Organization', name: 'FIFA' }, dateCreated: '2023' },
    sameAs: [i.linkedin].filter(Boolean),
  };
  const site = { '@type': 'WebSite', '@id': `${DOMAINE}/#site`, url: `${DOMAINE}/`, name: i.agence, inLanguage: 'fr-FR', publisher: { '@id': `${DOMAINE}/#agence` } };
  const graphe = [org, personne, site];
  if (page === 'accueil' && s.faq?.length) graphe.push({ '@type': 'FAQPage', mainEntity: s.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
  if (extra.fil) graphe.push({ '@type': 'BreadcrumbList', itemListElement: extra.fil.map(([n, u], k) => ({ '@type': 'ListItem', position: k + 1, name: n, item: `${DOMAINE}/${u}` })) });
  if (extra.service) graphe.push({ '@type': 'Service', name: extra.service.titre, description: extra.service.intro, provider: { '@id': `${DOMAINE}/#agence` }, areaServed: s.marches.map((m) => ({ '@type': 'Country', name: m })), url: `${DOMAINE}/${urlService(extra.service)}` });
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graphe });
}
