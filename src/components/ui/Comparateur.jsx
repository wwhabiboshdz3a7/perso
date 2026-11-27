// Comparateur avant / après : à gauche un site sur gabarit (schéma), à droite
// la même enseigne en architecture sur mesure (l'une de nos démos). On déplace
// la séparation à la souris, au doigt ou au clavier.
import { useEffect, useRef, useState } from 'react';
import { animate, useInView } from 'framer-motion';
import { ChevronsLeftRight } from 'lucide-react';
import { MOUVEMENT_REDUIT, PARAMS } from '../../lib/env.js';
import { borner } from '../../lib/maths.js';

const DEPART = 42; // part du cadre occupée par le gabarit, en %

/** Le site « sur gabarit » : un schéma volontairement générique. */
function MaquetteGabarit({ demo }) {
  return (
    <div className="maquette maquette--gabarit">
      <div className="mg__nav">
        <b>{demo.nom}</b>
        <span>Accueil</span>
        <span>À propos</span>
        <span>Services</span>
        <span>Contact</span>
      </div>
      <div className="mg__hero">
        <p className="mg__titre">Bienvenue sur notre site</p>
        <p className="mg__texte">Découvrez nos produits et nos services.</p>
        <span className="mg__bouton">En savoir plus</span>
      </div>
      <div className="mg__colonnes">
        {['Qualité', 'Savoir-faire', 'Proximité'].map((mot) => (
          <div key={mot}>
            <i />
            <b>{mot}</b>
            <em />
            <em />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Le site « sur mesure » : composition tirée de la démo réelle. */
function MaquetteMesure({ demo, exemple }) {
  return (
    <div className="maquette maquette--mesure" style={{ '--teinte': demo.accent }}>
      <img src={demo.apercu.replace('.webp', '-grand.webp')} alt="" loading="lazy" decoding="async" />
      <span className="mm__voile" />
      <div className="mm__nav">
        <b>{demo.nom}</b>
        {exemple.menu.map((entree) => (
          <span key={entree}>{entree}</span>
        ))}
        <span className="mm__pastille">{exemple.action}</span>
      </div>
      <div className="mm__bas">
        <p className="mm__meta">{demo.metier}</p>
        <p className="mm__titre">
          {exemple.titre} <em>{exemple.chante}</em>
        </p>
        <p className="mm__detail">{exemple.detail}</p>
      </div>
      <span className="mm__anneau">3D</span>
    </div>
  );
}

/**
 *   <Comparateur demo={demoParId('aurele')} exemple={{ menu, action, titre, chante, detail }} />
 * `exemple` : les textes de la maquette « sur mesure », tirés de la démo.
 */
export default function Comparateur({ demo, exemple }) {
  const racine = useRef(null);
  const glisse = useRef(false);
  const [coupe, setCoupe] = useState(DEPART);
  const vu = useInView(racine, { once: true, amount: 0.55 });

  // À l'arrivée dans l'écran, la séparation fait un aller-retour : on comprend qu'elle se déplace.
  useEffect(() => {
    if (!vu || MOUVEMENT_REDUIT || PARAMS.capture) return undefined;
    const animation = animate(DEPART, [DEPART, 70, 26, DEPART], {
      duration: 2.4,
      ease: [0.65, 0, 0.35, 1],
      delay: 0.25,
      onUpdate: (valeur) => {
        if (!glisse.current) setCoupe(valeur);
      },
    });
    return () => animation.stop();
  }, [vu]);

  const placer = (evenement) => {
    const cadre = racine.current.getBoundingClientRect();
    setCoupe(borner(((evenement.clientX - cadre.left) / cadre.width) * 100, 4, 96));
  };

  const surTouche = (evenement) => {
    const pas = { ArrowLeft: -4, ArrowRight: 4, PageDown: -12, PageUp: 12 }[evenement.key];
    if (pas) setCoupe((valeur) => borner(valeur + pas, 4, 96));
    else if (evenement.key === 'Home') setCoupe(4);
    else if (evenement.key === 'End') setCoupe(96);
    else return;
    evenement.preventDefault();
  };

  return (
    <figure className="m-0">
      <div
        ref={racine}
        className="comparateur"
        style={{ '--coupe': `${coupe.toFixed(2)}%` }}
        data-curseur="Glisser"
        onPointerDown={(evenement) => {
          glisse.current = true;
          evenement.currentTarget.setPointerCapture(evenement.pointerId);
          placer(evenement);
        }}
        onPointerMove={(evenement) => glisse.current && placer(evenement)}
        onPointerUp={() => (glisse.current = false)}
        onPointerCancel={() => (glisse.current = false)}
      >
        <div className="comparateur__vue" aria-hidden="true">
          <MaquetteMesure demo={demo} exemple={exemple} />
        </div>
        <div className="comparateur__vue comparateur__vue--avant" aria-hidden="true">
          <MaquetteGabarit demo={demo} />
        </div>

        <span className="comparateur__nom comparateur__nom--avant meta" data-masque={coupe < 20} aria-hidden="true">
          Sur gabarit
        </span>
        <span className="comparateur__nom comparateur__nom--apres meta" data-masque={coupe > 80} aria-hidden="true">
          Sur mesure
        </span>

        <div
          className="comparateur__poignee"
          role="slider"
          tabIndex={0}
          aria-label="Déplacer la séparation entre le site sur gabarit et le site sur mesure"
          aria-orientation="horizontal"
          aria-valuemin={4}
          aria-valuemax={96}
          aria-valuenow={Math.round(coupe)}
          aria-valuetext={`${Math.round(coupe)} % du cadre montre le site sur gabarit`}
          onKeyDown={surTouche}
        >
          <span className="comparateur__bouton">
            <ChevronsLeftRight size={18} strokeWidth={1.75} aria-hidden="true" />
          </span>
        </div>
      </div>
      <figcaption className="mt-4 flex flex-wrap justify-between gap-x-8 gap-y-1 text-sm text-encre/60">
        <span>À gauche : un gabarit, tel qu’on le remplit (schéma).</span>
        <span>
          À droite : {demo.nom}, l’une de nos démos {demo.formule === 'premium' ? 'Premium' : 'Éco'}.
        </span>
      </figcaption>
    </figure>
  );
}
