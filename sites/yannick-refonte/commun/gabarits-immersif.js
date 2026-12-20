// Gabarit de la version immersive : le même contenu que la version de base, écrit en HTML statique.
import { SUJETS, urlService } from './gabarits.js';
const e = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const mailto = (i, sujet) => `mailto:${i.email}?subject=${encodeURIComponent(sujet)}`;

export function mainImmersif(d, r) {
  const i = d.identite, s = d.site, p = s.pages, tr = s.transfert;
  const actus = d.posts.filter((x) => x.surSite && x.statut === 'publie').slice(0, 6);
  const suite = s.marches.map((m) => `<span>${e(m)}</span><i>/</i>`).join('');
  return `
  <section class="intro" id="intro" aria-labelledby="hero-titre">
    <div class="colle">
      <div class="logo3d" id="logo3d" role="img" aria-label="YB/SM Sport Management">
        <img class="yb" src="${r}commun/marque/lettres-yb.png" alt="" width="342" height="223">
        <span class="emplacement" id="emplacement"></span>
        <img class="sm" src="${r}commun/marque/lettres-sm.png" alt="" width="376" height="223">
        <span class="sport" aria-hidden="true">Sport management</span>
      </div>
      <div class="accroche" id="accroche">
        <p class="qui">${e(i.nomComplet)}, ${e(s.heroKicker.charAt(0).toLowerCase() + s.heroKicker.slice(1)).replace(' · ', ' à ')}</p>
        <h1 id="hero-titre">${e(s.heroTitre).replace(/,\s*/, ',<br>')}</h1>
        <p>${e(s.heroTexte)}</p>
        <p class="licence-l">Licence FIFA <strong>${e(i.licence)}</strong></p>
      </div>
      <span class="defiler" id="defiler" aria-hidden="true">Défiler</span>
    </div>
  </section>
${p.engagements ? `
  <section class="bloc engagements" id="engagements" aria-labelledby="eng-titre">
    <h2 id="eng-titre">${e(s.engagementsTitre)}</h2>
    <dl>${s.engagements.map(([t, x]) => `<div><dt>${e(t)}</dt><dd>${e(x)}</dd></div>`).join('')}</dl>
  </section>` : ''}
${p.services ? `
  <section class="bloc services" id="services" aria-labelledby="serv-titre">
    <h2 id="serv-titre">${e(s.servicesTitre)}</h2>
    <ul class="grille-services">${s.services.map((x) => `<li class="service"><h3><a href="${r}${urlService(x)}">${e(x.titre)}</a></h3><p>${e(x.texte)}</p></li>`).join('')}</ul>
  </section>` : ''}
${p.parcours ? `
  <section class="parcours" id="parcours" aria-labelledby="parc-titre">
    <div class="colle">
      <h2 id="parc-titre">${e(s.parcoursTitre)}</h2>
      <ol class="piste" id="piste">${s.parcours.map((x) => `<li><span class="annee">${e(x.annee)}</span><h3>${e(x.titre)}</h3><p>${e(x.texte)}</p></li>`).join('')}</ol>
      <div class="progression"><i id="progression"></i></div>
    </div>
  </section>` : ''}
${p.transfert ? `
  <section class="bloc transfert" id="transfert" aria-labelledby="tr-titre">
    <figure class="photo"><img src="${r}commun/marque/rod-fanni-montreal-2018-nb.jpg" alt="Rod Fanni sous le maillot de l'Impact de Montréal, le jour de sa présentation en 2018" width="1182" height="1486" loading="lazy"><figcaption>${e(tr.legende)}</figcaption></figure>
    <div class="tr-txt">
      <h2 id="tr-titre">${e(tr.titre)}</h2>
      <p>${e(tr.texte)}</p>
      <p class="clubs">${tr.etapes.map(([c, x]) => `<span>${e(c)}${x ? ` <small>${e(x)}</small>` : ''}</span>`).join('&nbsp;<i aria-hidden="true">/</i> ')}</p>
    </div>
  </section>` : ''}
${p.reseau ? `
  <section class="reseau" id="reseau" aria-labelledby="res-titre">
    <div class="bloc"><h2 id="res-titre">${e(s.reseauTitre)}</h2><p>${e(s.reseauTexte)}</p></div>
    <div class="defile" aria-hidden="true"><div>${suite}${suite}</div></div>
    <div class="bloc reseau-bas">
      <p class="sr">Championnats suivis : ${s.marches.map(e).join(', ')}.</p>
      <p class="note">${e(s.reseauNote)}</p>
      <dl class="langues">${s.langues.map(([l, n]) => `<div><dt>${e(l)}</dt><dd>${e(n)}</dd></div>`).join('')}</dl>
    </div>
  </section>` : ''}
${p.actus && actus.length ? `
  <section class="bloc actus" id="actus" aria-labelledby="actus-titre">
    <h2 id="actus-titre">Dernières publications</h2>
    <ul class="grille-actus">${actus.map((x) => `<li><img src="${x.image}" alt="${e(x.titre)}" loading="lazy"><h3>${e(x.titre)}</h3></li>`).join('')}</ul>
  </section>` : ''}
${s.faq?.length ? `
  <section class="bloc faq" id="questions" aria-labelledby="faq-titre">
    <h2 id="faq-titre">Questions fréquentes</h2>
    ${s.faq.map(([q, rep]) => `<details><summary>${e(q)}</summary><p>${e(rep)}</p></details>`).join('\n    ')}
  </section>` : ''}
${p.contact ? `
  <section class="contact" id="contact" aria-labelledby="ct-titre">
    <h2 id="ct-titre">${e(s.contactTitre)}</h2>
    <p>${e(s.contactTexte)}</p>
    <a class="mail" href="mailto:${e(i.email)}">${e(i.email)}</a>
    <ul class="sujets">${SUJETS.map(([l, sujet]) => `<li><a href="${e(mailto(i, sujet))}">${e(l)}</a></li>`).join('')}</ul>
    <p class="reseaux">${[i.linkedin && `<a href="${e(i.linkedin)}" rel="me noopener" target="_blank">LinkedIn</a>`, i.instagram && `<a href="https://www.instagram.com/${e(i.instagram.replace('@', ''))}" rel="me noopener" target="_blank">Instagram</a>`, i.telephone && `<a href="tel:${e(i.telephone.replace(/\s/g, ''))}">${e(i.telephone)}</a>`].filter(Boolean).join('')}</p>
  </section>` : ''}`;
}

export function corpsImmersif(d, r) {
  const i = d.identite;
  return `
<body data-racine="${r}">
<a class="evitement" href="#contenu">Aller au contenu</a>
<div id="barre"></div>
<canvas class="scene" id="scene" aria-hidden="true"></canvas>
<header class="tete" id="tete">
  <a class="marque" href="#contenu" aria-label="Accueil"><img src="${r}commun/marque/mono-blanc.png" alt="YB/SM" width="800" height="223"></a>
  <nav class="nav" aria-label="Navigation principale"><a href="#engagements">Engagements</a><a href="#services">Services</a><a href="#parcours">Parcours</a><a href="#reseau">Réseau</a><a href="#contact">Contact</a></nav>
  <a class="btn" href="${e(mailto(i, 'Prise de contact'))}">Écrire à Yannick</a>
</header>
<main id="contenu">${mainImmersif(d, r)}
</main>
<footer class="pied">
  <img src="${r}commun/marque/logo-blanc.png" alt="YB Sport Management" width="1200" height="453" loading="lazy">
  <p>${e(i.nomComplet)}, agent de football licencié FIFA (licence n° ${e(i.licence)}), ${e(i.ville)}.</p>
  <nav aria-label="Pages du site"><a href="${r}">Version de base</a>${d.site.services.map((s) => `<a href="${r}${urlService(s)}">${e(s.titre)}</a>`).join('')}<a href="${r}contact/">Contact</a><a href="${r}mentions-legales/">Mentions légales</a></nav>
  <p class="pied-bas">© ${new Date().getFullYear()} ${e(i.agence)}. Site réalisé par NODEA.</p>
</footer>
<script type="module" src="immersif.js"></script>
</body>
</html>
`;
}
