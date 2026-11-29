import { useEffect } from 'react';
import { marque } from './config/brand.js';
import FondScene from './components/canvas/FondScene.jsx';
import Hero from './components/sections/Hero.jsx';
import PiedDePage from './components/sections/PiedDePage.jsx';
import Contact from './components/sections/Contact.jsx';
import Equipe from './components/sections/Equipe.jsx';
import Formules from './components/sections/Formules.jsx';
import FormulesHalo from './components/sections/FormulesHalo.jsx';
import Manifeste from './components/sections/Manifeste.jsx';
import Methode from './components/sections/Methode.jsx';
import Showroom from './components/sections/Showroom.jsx';
import Curseur from './components/ui/Curseur.jsx';
import BacASable from './components/ui/BacASable.jsx';
import EnTete from './components/ui/EnTete.jsx';
import FiltreGluant from './components/ui/FiltreGluant.jsx';
import Prechargeur from './components/ui/Prechargeur.jsx';
import RailChapitres from './components/ui/RailChapitres.jsx';
import { DEMOS_PHARES } from './data/demos.js';
import { useDefilementFluide } from './hooks/useDefilementFluide.js';
import { MOUVEMENT_REDUIT } from './lib/env.js';
import { prechargerImages, valider } from './state/chargement.js';
import { allerVers } from './state/scene.js';

export default function App() {
  useDefilementFluide();

  useEffect(() => {
    document.documentElement.classList.toggle('mouvement-reduit', MOUVEMENT_REDUIT);
    valider('interface');
    document.fonts?.ready.then(() => valider('polices')) ?? valider('polices');
    prechargerImages(DEMOS_PHARES.map((demo) => demo.apercu.replace('.webp', '-grand.webp'))).then(() => valider('apercus'));
  }, []);

  // Ancres internes : défilement fluide vers la section, adresse mise à jour.
  useEffect(() => {
    const surClic = (evenement) => {
      const lien = evenement.target.closest?.('a[href^="#"]');
      if (!lien || evenement.defaultPrevented || evenement.metaKey || evenement.ctrlKey) return;
      const ancre = lien.getAttribute('href');
      if (ancre.length < 2 || ancre.startsWith('#demo=')) return;
      const cible = document.getElementById(ancre.slice(1));
      if (!cible) return;
      evenement.preventDefault();
      window.history.pushState(null, '', ancre);
      // À l'image suivante : si le clic referme aussi le menu mobile, la page
      // est alors libérée (défilement et focus).
      requestAnimationFrame(() => {
        allerVers(cible);
        // Le focus suit le défilement : au clavier, la tabulation reprend dans la
        // section visée, et un lecteur d'écran annonce où l'on arrive.
        if (!cible.hasAttribute('tabindex')) cible.setAttribute('tabindex', '-1');
        cible.focus({ preventScroll: true });
      });
    };
    document.addEventListener('click', surClic);
    return () => document.removeEventListener('click', surClic);
  }, []);

  return (
    <>
      <FiltreGluant />
      {/* Tout le site vit dans #page : le bac à sable le rend inerte quand il s'ouvre. */}
      <div id="page">
        <FondScene />
        <div className="grilles" aria-hidden="true" />
        <a href="#contenu" className="evitement">
          Aller au contenu
        </a>
        <EnTete />
        <RailChapitres />
        <main id="contenu" className="relative z-10">
          <Hero />
          <Manifeste />
          <Showroom />
          {/* Une seule section « Formules » : Éco et Premium, ou la grille interne du préréglage halo. */}
          {marque.sections.formules === 'halo' ? <FormulesHalo /> : marque.sections.formules ? <Formules /> : null}
          <Methode />
          <Equipe />
          <Contact />
        </main>
        <PiedDePage />
      </div>
      <div className="grain" aria-hidden="true" />
      <BacASable />
      <Curseur />
      <Prechargeur />
    </>
  );
}
