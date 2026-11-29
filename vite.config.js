import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { MARQUES, MARQUE_PAR_DEFAUT } from './src/config/brand.js';

// Remplit l'en-tête de index.html (titre, description, Open Graph, JSON-LD) avec
// la marque choisie au build par VITE_BRAND. L'aperçu `?marque=` ajuste ensuite
// le titre et les couleurs dans le navigateur.
function enteteDeMarque(cle) {
  const marque = MARQUES[cle] || MARQUES[MARQUE_PAR_DEFAUT];
  const organisation = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: marque.nom,
    slogan: marque.signature,
    description: marque.seo.description,
    email: marque.contact.email,
    founder: marque.equipe.map((personne) => ({
      '@type': 'Person',
      givenName: personne.prenom,
      jobTitle: personne.role,
      workLocation: { '@type': 'Place', name: personne.ville },
    })),
    contactPoint: { '@type': 'ContactPoint', contactType: 'sales', email: marque.contact.email, availableLanguage: 'fr' },
    areaServed: 'FR',
  };
  if (marque.url) {
    organisation['@id'] = `${marque.url}#organisation`;
    organisation.url = marque.url;
    organisation.logo = `${marque.url}icone-180.png`;
    organisation.image = `${marque.url}${marque.seo.image}`;
  }
  if (marque.contact.telephone) organisation.telephone = marque.contact.telephone;
  const liens = Object.values(marque.sociaux).filter(Boolean);
  if (liens.length) organisation.sameAs = liens;

  const valeurs = {
    '%MARQUE_TITRE%': marque.seo.titre,
    '%MARQUE_DESCRIPTION%': marque.seo.description,
    '%MARQUE_NOM%': marque.nom,
    '%MARQUE_SIGNATURE%': marque.signature,
    '%MARQUE_EMAIL%': marque.contact.email,
    '%MARQUE_FOND%': marque.couleurs.fond,
    '%MARQUE_ENCRE%': marque.couleurs.encre,
    '%MARQUE_IMAGE_ALT%': `${marque.nom} : ${marque.seo.imageAlt}`,
    // Les robots de partage demandent une adresse absolue pour l'image.
    '%MARQUE_IMAGE%': marque.url ? `${marque.url}${marque.seo.image}` : marque.seo.image,
    '%MARQUE_URL%': marque.url || './',
    '%FORMULAIRE_NOM%': marque.formulaire.nom,
    '%MARQUE_JSONLD%': JSON.stringify(organisation).replace(/</g, '\\u003c'),
  };
  const echapper = (texte) => texte.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

  return {
    name: 'entete-de-marque',
    transformIndexHtml(html) {
      let sortie = html;
      for (const [jeton, valeur] of Object.entries(valeurs)) {
        const texte = jeton === '%MARQUE_JSONLD%' ? valeur : echapper(valeur);
        sortie = sortie.split(jeton).join(texte);
      }
      return sortie;
    },
    // robots.txt et sitemap.xml : seulement si la marque a une adresse publique.
    generateBundle() {
      if (!marque.url) return;
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\n\nSitemap: ${marque.url}sitemap.xml\n` });
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${marque.url}</loc></url>\n</urlset>\n`,
      });
    },
  };
}

// La scène 3D est un module à part, chargé après l'interface. Pour ne pas
// attendre que l'interface soit exécutée avant de le demander, index.html
// l'annonce au navigateur : ses fichiers se téléchargent en parallèle, sans
// rien bloquer, et le préchargeur dure moins longtemps.
//
// L'annonce n'est faite que si la 3D sera affichée : un petit script, en tête
// de page, teste WebGL 2 (et `?webgl=non`) avant d'ajouter les liens. Son
// résultat est mémorisé (`window.__vitrineWebgl`) et relu par src/lib/env.js :
// le test n'est fait qu'une fois.
const TEST_WEBGL = `(function () {
  var resultat = { ok: false, moteur: '', flottants: false };
  try {
    if (!/[?&]webgl=non(&|$)/.test(location.search)) {
      var gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: false });
      if (gl) {
        var info = gl.getExtension('WEBGL_debug_renderer_info');
        resultat.moteur = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
        resultat.flottants = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
        resultat.ok = resultat.flottants;
        var perte = gl.getExtension('WEBGL_lose_context');
        if (perte) perte.loseContext();
      }
    }
  } catch (erreur) {
    resultat.ok = false;
  }
  window.__vitrineWebgl = resultat;
  if (!resultat.ok) return;
  FICHIERS.forEach(function (fichier) {
    var lien = document.createElement('link');
    lien.rel = 'modulepreload';
    lien.crossOrigin = '';
    lien.href = fichier;
    document.head.appendChild(lien);
  });
})();`;

function annonceDeLaScene() {
  return {
    name: 'annonce-de-la-scene',
    transformIndexHtml(html, contexte) {
      if (!contexte.bundle) return html; // serveur de développement
      const morceaux = Object.values(contexte.bundle).filter((fichier) => fichier.type === 'chunk');
      const scene = morceaux.find((morceau) => morceau.isDynamicEntry && morceau.facadeModuleId?.endsWith('/components/canvas/Scene.jsx'));
      if (!scene) return html;
      const fichiers = [scene.fileName, ...scene.imports].filter((fichier) => !html.includes(fichier)).map((fichier) => `./${fichier}`);
      return [{ tag: 'script', children: TEST_WEBGL.replace('FICHIERS', JSON.stringify(fichiers)), injectTo: 'head' }];
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const cle = (env.VITE_BRAND || process.env.VITE_BRAND || MARQUE_PAR_DEFAUT).toLowerCase();

  return {
    // Chemins relatifs : le site construit fonctionne à la racine d'un domaine
    // comme dans un sous-dossier (…github.io/perso/vitrine/).
    base: './',
    plugins: [react(), tailwindcss(), enteteDeMarque(cle), annonceDeLaScene()],
    build: {
      target: 'es2022',
      chunkSizeWarningLimit: 750, // three.js, chargé avec la scène 3D
      assetsInlineLimit: 2048,
      rolldownOptions: {
        output: {
          // Les bibliothèques sont rangées dans leurs propres fichiers : elles
          // changent rarement et restent en cache quand le site est mis à jour.
          // `three` n'est demandé que par la scène 3D, chargée après l'interface.
          codeSplitting: {
            groups: [
              { name: 'three', test: /node_modules[\\/]three[\\/]/, priority: 30 },
              { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 20 },
              { name: 'motion', test: /node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/, priority: 20 },
            ],
          },
        },
      },
    },
    server: { host: true },
    preview: { host: true },
  };
});
