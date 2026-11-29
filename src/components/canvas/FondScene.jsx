// Fond du site : la scène 3D quand WebGL est disponible, sinon un fond CSS.
// Le module 3D est chargé à la demande ; toute erreur bascule sur le repli.
import { Component, Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { webglDisponible } from '../../lib/env.js';
import { valider } from '../../state/chargement.js';
import { passerEnSecours } from '../../state/scene.js';
import FondSecours from './FondSecours.jsx';

const Scene = lazy(() =>
  import('./Scene.jsx').then((module) => {
    valider('moteur');
    return module;
  }),
);

class Limite extends Component {
  state = { erreur: false };

  static getDerivedStateFromError() {
    return { erreur: true };
  }

  componentDidCatch() {
    this.props.surErreur?.();
  }

  render() {
    return this.state.erreur ? null : this.props.children;
  }
}

export default function FondScene() {
  const [secours, setSecours] = useState(() => !webglDisponible());

  const basculer = useCallback(() => {
    setSecours(true);
    valider('moteur');
    valider('image');
  }, []);

  useEffect(() => {
    if (secours) {
      valider('moteur');
      valider('image');
      document.documentElement.classList.add('sans-webgl');
      passerEnSecours(); // plus de mesure 3D affichée, la boucle d'interface peut dormir
    }
  }, [secours]);

  return (
    <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none" data-fond={secours ? 'secours' : 'webgl'}>
      {secours ? (
        <FondSecours />
      ) : (
        <Limite surErreur={basculer}>
          <Suspense fallback={null}>
            <Scene surPremiereImage={() => valider('image')} surErreur={basculer} />
          </Suspense>
        </Limite>
      )}
    </div>
  );
}
