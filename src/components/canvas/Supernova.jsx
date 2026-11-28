// La supernova : noyau, couronne, particules, ondes de choc, anneau halo,
// étoile double et fluide visqueux. Chaque élément lit la pose courante
// (src/state/scene.js) : c'est le défilement qui met la scène en mouvement.
import { PARAMS } from '../../lib/env.js';
import AnneauHalo from './AnneauHalo.jsx';
import Couronne from './Couronne.jsx';
import EtoileDouble from './EtoileDouble.jsx';
import Fluide from './Fluide.jsx';
import Noyau from './Noyau.jsx';
import OndesDeChoc from './OndesDeChoc.jsx';
import Particules from './Particules.jsx';
import Prechauffage from './Prechauffage.jsx';

// `?seul=noyau,halo` n'affiche que les calques nommés (réglage et diagnostic).
const montrer = (calque) => !PARAMS.seul.length || PARAMS.seul.includes(calque);

export default function Supernova() {
  return (
    <>
      {montrer('fluide') ? <Fluide /> : null}
      {montrer('noyau') ? <Noyau /> : null}
      {montrer('couronne') ? <Couronne /> : null}
      {montrer('particules') ? <Particules /> : null}
      {montrer('ondes') ? <OndesDeChoc /> : null}
      {montrer('halo') ? <AnneauHalo /> : null}
      {montrer('binaire') ? <EtoileDouble /> : null}
      {/* En dernier : il compile les shaders de tous les calques déclarés avant lui. */}
      <Prechauffage />
    </>
  );
}
