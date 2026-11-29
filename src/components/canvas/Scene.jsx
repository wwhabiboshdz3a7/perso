// Canevas 3D fixe, plein écran, derrière tout le site. Chargé à la demande
// (import dynamique) pour que le texte s'affiche sans attendre la 3D.
import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { marque } from '../../config/brand.js';
import { REGLAGES } from '../../config/choregraphie.js';
import { usePalier } from '../../hooks/usePalier.js';
import { MOUVEMENT_REDUIT } from '../../lib/env.js';
import { forcerPalier, palierForce } from '../../lib/qualite.js';
import { abonner, scene } from '../../state/scene.js';
import PostTraitement from './PostTraitement.jsx';
import Regie from './Regie.jsx';
import Supernova from './Supernova.jsx';

// Essais depuis la console du navigateur : `__vitrine.forcerPalier('haute')`.
scene.forcerPalier = (cle) => {
  forcerPalier(cle);
  scene.diagnostic.force = palierForce();
};

/** Signale la première image rendue, puis (mouvement réduit) fige la scène. */
function Temoin({ surPremiereImage, surImageStable }) {
  const compteur = useRef(0);
  const stable = useRef(false);
  useFrame(() => {
    compteur.current += 1;
    if (compteur.current === 2) surPremiereImage?.();
    if (!stable.current && scene.pret) {
      stable.current = true;
      surImageStable?.();
    }
  });
  return null;
}

/** En cas de perte du contexte WebGL, on bascule sur le fond de secours. */
function Garde({ surErreur }) {
  const gl = useThree((etat) => etat.gl);
  useEffect(() => {
    const toile = gl.domElement;
    const perdu = (evenement) => {
      evenement.preventDefault();
      // Le contexte est déjà perdu : au démontage du canevas, inutile (et bruyant)
      // de demander à nouveau sa perte.
      gl.forceContextLoss = () => {};
      surErreur?.();
    };
    toile.addEventListener('webglcontextlost', perdu);
    return () => toile.removeEventListener('webglcontextlost', perdu);
  }, [gl, surErreur]);
  return null;
}

export default function Scene({ surPremiereImage, surErreur }) {
  const reglages = usePalier();
  const [visible, setVisible] = useState(() => !document.hidden);
  const [pause, setPause] = useState(scene.pause);
  const [fige, setFige] = useState(false);

  // Réglages réellement appliqués, lisibles dans la console (`__vitrine.diagnostic`).
  useEffect(() => {
    Object.assign(scene.diagnostic, { palier: reglages.cle, force: palierForce(), particules: reglages.particules, grilleFluide: reglages.fluide.grille });
  }, [reglages]);

  useEffect(() => {
    const changer = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', changer);
    const desabonner = abonner('pause', () => setPause(scene.pause));
    return () => {
      document.removeEventListener('visibilitychange', changer);
      desabonner();
    };
  }, []);

  // Rendu continu tant que l'onglet est visible ; à la demande (image fixe)
  // en mouvement réduit, une fois l'image composée.
  let boucle = 'always';
  if (!visible || pause) boucle = 'never';
  else if (MOUVEMENT_REDUIT && fige) boucle = 'demand';

  return (
    <Canvas
      className="scene-3d"
      dpr={[1, reglages.dpr]}
      frameloop={boucle}
      flat
      gl={{ antialias: false, alpha: false, stencil: false, depth: true, powerPreference: 'high-performance' }}
      camera={{ fov: REGLAGES.champ, near: 0.05, far: 90, position: [0, 0, 12] }}
      resize={{ scroll: false, debounce: { scroll: 0, resize: 0 } }}
      style={{ position: 'absolute', inset: 0 }}
      aria-hidden="true"
    >
      <color attach="background" args={[marque.couleurs.fond]} />
      <Regie />
      <Supernova key={reglages.cle} />
      <PostTraitement />
      <Temoin surPremiereImage={surPremiereImage} surImageStable={() => setFige(true)} />
      <Garde surErreur={surErreur} />
    </Canvas>
  );
}
