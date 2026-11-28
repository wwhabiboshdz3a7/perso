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
    areaServed: 'FR',
  };
  if (marque.url) {
    organisation.url = marque.url;
    organisation.logo = `${marque.url}icone.svg`;
    organisation.image = `${marque.url}og.jpg`;
  }
  if (marque.contact.telephone) organisation.telephone = marque.contact.telephone;
  const liens = Object.values(marque.sociaux).filter(Boolean);
  if (liens.length) organisation.sameAs = liens;

  const valeurs = {
    '%MARQUE_TITRE%': marque.seo.titre,
    '%MARQUE_DESCRIPTION%': marque.seo.description,
    '%MARQUE_NOM%': marque.nom,
    '%MARQUE_FOND%': marque.couleurs.fond,
    // Les robots de partage demandent une adresse absolue pour l'image.
    '%MARQUE_IMAGE%': marque.url ? `${marque.url}og.jpg` : 'og.jpg',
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
  };
}

// La scène 3D est un module à part, chargé après l'interface. Pour ne pas
// attendre que l'interface soit exécutée avant de le demander, index.html
// annonce ses fichiers au navigateur : ils se téléchargent en parallèle, sans
// rien bloquer, et le préchargeur dure moins longtemps.
function annonceDeLaScene() {
  return {
    name: 'annonce-de-la-scene',
    transformIndexHtml(html, contexte) {
      if (!contexte.bundle) return html; // serveur de développement
      const morceaux = Object.values(contexte.bundle).filter((fichier) => fichier.type === 'chunk');
      const scene = morceaux.find((morceau) => morceau.isDynamicEntry && morceau.facadeModuleId?.endsWith('/components/canvas/Scene.jsx'));
      if (!scene) return html;
      const fichiers = [scene.fileName, ...scene.imports].filter((fichier) => !html.includes(fichier));
      return fichiers.map((fichier) => ({
        tag: 'link',
        attrs: { rel: 'modulepreload', crossorigin: true, href: `./${fichier}` },
        injectTo: 'head',
      }));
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
