// Curseur personnalisé : un point précis et un anneau qui le suit avec retard.
// L'anneau change d'état au survol des éléments interactifs et du trou noir.
// Désactivé sur écran tactile.
//
// Attributs reconnus sur n'importe quel élément :
//   data-curseur="Ouvrir"   → pastille pleine avec ce libellé
//   data-curseur="lien"     → état « lien » (comme un <a> ou un <button>)
//   data-curseur="aucun"    → état neutre, même à l'intérieur d'un lien
import { useEffect, useRef } from 'react';
import { surImage } from '../../lib/boucle.js';
import { TACTILE } from '../../lib/env.js';
import { amortir } from '../../lib/maths.js';
import { curseur } from '../../state/curseur.js';
import { scene } from '../../state/scene.js';

const INTERACTIFS = '[data-curseur], a[href], button, [role="button"], summary, label[for], select, input, textarea';
const SAISIE = /^(text|email|tel|search|url|password|number)$/;

function lireCible(element) {
  const cible = element?.closest?.(INTERACTIFS);
  if (!cible) return { mode: 'defaut', libelle: '' };
  const consigne = cible.dataset.curseur;
  if (consigne === 'aucun') return { mode: 'defaut', libelle: '' };
  if (consigne && consigne !== 'lien') return { mode: 'libelle', libelle: consigne };
  if (cible.tagName === 'TEXTAREA' || (cible.tagName === 'INPUT' && SAISIE.test(cible.type))) return { mode: 'texte', libelle: '' };
  if (cible.disabled) return { mode: 'defaut', libelle: '' };
  return { mode: 'lien', libelle: '' };
}

export default function Curseur() {
  const racine = useRef(null);
  const point = useRef(null);
  const cercle = useRef(null);
  const libelle = useRef(null);

  useEffect(() => {
    if (TACTILE) return undefined;
    const html = document.documentElement;
    html.classList.add('curseur-perso');

    const etat = { x: -100, y: -100, pose: false, survol: { mode: 'defaut', libelle: '' }, mode: '', absorbe: false, visible: false, dehors: false, dansCadre: false };

    const surSurvol = (evenement) => {
      etat.survol = lireCible(evenement.target);
      // Dans une iframe (démo du bac à sable), le pointeur appartient à la démo :
      // le curseur personnalisé s'efface et laisse le curseur natif.
      etat.dansCadre = evenement.target?.tagName === 'IFRAME';
    };
    const surMouvement = () => {
      etat.dehors = false;
    };
    const surAppui = () => racine.current?.setAttribute('data-appui', 'true');
    const surRelache = () => racine.current?.setAttribute('data-appui', 'false');
    const surSortie = () => {
      etat.dehors = true;
    };

    document.addEventListener('pointerover', surSurvol, { passive: true });
    document.addEventListener('pointermove', surMouvement, { passive: true });
    document.addEventListener('pointerdown', surAppui, { passive: true });
    document.addEventListener('pointerup', surRelache, { passive: true });
    html.addEventListener('pointerleave', surSortie);

    const retirer = surImage((dt) => {
      const p = scene.pointeur;
      if (!p.present || !racine.current) return;
      const visible = p.px >= 0 && !etat.dehors && !etat.dansCadre;
      if (visible !== etat.visible) {
        etat.visible = visible;
        racine.current.setAttribute('data-visible', String(visible));
      }
      if (!etat.pose) {
        etat.x = p.px;
        etat.y = p.py;
        etat.pose = true;
      }
      // Le point colle au pointeur ; l'anneau le rejoint avec un léger retard.
      etat.x = amortir(etat.x, p.px, 16, dt);
      etat.y = amortir(etat.y, p.py, 16, dt);
      point.current.style.transform = `translate3d(${p.px}px, ${p.py}px, 0)`;
      cercle.current.style.transform = `translate3d(${etat.x.toFixed(2)}px, ${etat.y.toFixed(2)}px, 0)`;

      // État : élément survolé, sinon le trou noir si le pointeur passe dessus.
      let { mode } = etat.survol;
      if (mode === 'defaut') {
        // Seulement quand le trou noir est un astre à l'écran, pas le grand cadre du contact.
        const trou = scene.ecran.trou;
        const portee = Math.max(trou.rayon * 1.3, 56);
        if (trou.visible && trou.rayon < 170 && scene.allumage > 0.9 && Math.hypot(p.px - trou.x, p.py - trou.y) < portee) mode = 'astre';
      }
      if (mode !== etat.mode) {
        etat.mode = mode;
        racine.current.setAttribute('data-mode', mode);
        libelle.current.textContent = mode === 'libelle' ? etat.survol.libelle : '';
      } else if (mode === 'libelle' && libelle.current.textContent !== etat.survol.libelle) {
        libelle.current.textContent = etat.survol.libelle;
      }
      const absorbe = !!curseur.absorbePar;
      if (absorbe !== etat.absorbe) {
        etat.absorbe = absorbe;
        racine.current.setAttribute('data-absorbe', String(absorbe));
      }
    }, 30);

    return () => {
      retirer();
      html.classList.remove('curseur-perso');
      document.removeEventListener('pointerover', surSurvol);
      document.removeEventListener('pointermove', surMouvement);
      document.removeEventListener('pointerdown', surAppui);
      document.removeEventListener('pointerup', surRelache);
      html.removeEventListener('pointerleave', surSortie);
    };
  }, []);

  if (TACTILE) return null;
  return (
    <div ref={racine} className="curseur" data-mode="defaut" data-visible="false" aria-hidden="true">
      <div ref={cercle} className="curseur__cercle">
        <div className="curseur__forme">
          <span ref={libelle} className="curseur__libelle" />
        </div>
      </div>
      <div ref={point} className="curseur__point" />
    </div>
  );
}
