// La supernova : noyau, couronne, particules, ondes de choc, anneau halo,
// étoile double et fluide visqueux. Chaque élément lit la pose courante
// (src/state/scene.js) : c'est le défilement qui met la scène en mouvement.
import AnneauHalo from './AnneauHalo.jsx';
import Couronne from './Couronne.jsx';
import EtoileDouble from './EtoileDouble.jsx';
import Fluide from './Fluide.jsx';
import Noyau from './Noyau.jsx';
import OndesDeChoc from './OndesDeChoc.jsx';
import Particules from './Particules.jsx';

export default function Supernova() {
  return (
    <>
      <Fluide />
      <Noyau />
      <Couronne />
      <Particules />
      <OndesDeChoc />
      <AnneauHalo />
      <EtoileDouble />
    </>
  );
}
