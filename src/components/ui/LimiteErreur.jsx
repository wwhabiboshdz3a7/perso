// Dernier filet de sécurité : si l'interface plante, le visiteur ne reste pas
// devant un écran noir. Il voit le nom de l'agence, un bouton pour recharger
// la page (sans l'ancre qui a pu causer l'erreur) et l'e-mail de l'agence.
import { Component } from 'react';
import { lienCourriel, marque } from '../../config/brand.js';

export default class LimiteErreur extends Component {
  state = { erreur: false };

  static getDerivedStateFromError() {
    return { erreur: true };
  }

  componentDidCatch(erreur) {
    console.error('Erreur de l’interface :', erreur);
    // La page a pu rester figée (préchargeur, bac à sable) : on la libère.
    document.documentElement.classList.remove('defilement-fige');
    document.getElementById('page')?.removeAttribute('inert');
  }

  render() {
    if (!this.state.erreur) return this.props.children;
    const recharger = () => {
      window.location.replace(window.location.pathname + window.location.search);
    };
    return (
      <main className="limite-erreur" role="alert">
        <p className="meta text-ambre">{marque.nom}</p>
        <h1 className="titre mt-5 text-[clamp(2rem,5vw,3.5rem)]">Un incident empêche l’affichage du site.</h1>
        <p className="mt-5 max-w-xl leading-relaxed text-encre/75">Rechargez la page : tout devrait rentrer dans l’ordre. Si le problème persiste, écrivez-nous directement.</p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button type="button" className="bac__bouton" onClick={recharger}>
            Recharger la page
          </button>
          <a className="bac__bouton" href={lienCourriel()}>
            {marque.contact.email}
          </a>
        </div>
      </main>
    );
  }
}
