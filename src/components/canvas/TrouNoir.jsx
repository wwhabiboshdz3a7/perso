// Le trou noir : la lentille (horizon, disque d'accrétion, anneau de photons,
// étoiles déviées), le fluide visqueux qui y tombe, la matière en spirale et
// l'anneau halo. Chaque calque lit la pose courante (src/state/scene.js) et la
// géométrie du système (partage.js) : c'est le défilement qui met la scène en
// mouvement.
import { PARAMS } from '../../lib/env.js';
import AnneauHalo from './AnneauHalo.jsx';
import Fluide from './Fluide.jsx';
import Lentille from './Lentille.jsx';
import Particules from './Particules.jsx';
import Prechauffage from './Prechauffage.jsx';

// `?seul=lentille,halo` n'affiche que les calques nommés (réglage et diagnostic).
const montrer = (calque) => !PARAMS.seul.length || PARAMS.seul.includes(calque);

export default function TrouNoir() {
  return (
    <>
      {montrer('lentille') ? <Lentille /> : null}
      {montrer('fluide') ? <Fluide /> : null}
      {montrer('particules') ? <Particules /> : null}
      {montrer('halo') ? <AnneauHalo /> : null}
      {/* En dernier : il compile les shaders de tous les calques déclarés avant lui. */}
      <Prechauffage />
    </>
  );
}
