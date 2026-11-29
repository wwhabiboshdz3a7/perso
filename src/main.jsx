import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import LimiteErreur from './components/ui/LimiteErreur.jsx';
import { MotionGlobalConfig } from 'framer-motion';
import { appliquerMarque } from './config/brand.js';
import { PARAMS } from './lib/env.js';
import { surveillerTypographie } from './lib/typographie.js';
import './index.css';

// Mode capture (?capture) : les animations d'interface sont instantanées, pour
// des images déterministes.
if (PARAMS.capture) {
  MotionGlobalConfig.skipAnimations = true;
  document.documentElement.classList.add('capture');
}

// La marque est appliquée avant le premier rendu : couleurs, titre, description.
appliquerMarque();

const racine = document.getElementById('racine');

// Espaces insécables devant « : ; ? ! » et dans les guillemets, sur tout le texte affiché.
surveillerTypographie(racine);

createRoot(racine).render(
  <StrictMode>
    {/* Si l'interface plante, un message lisible remplace l'écran noir. */}
    <LimiteErreur>
      <App />
    </LimiteErreur>
  </StrictMode>,
);
