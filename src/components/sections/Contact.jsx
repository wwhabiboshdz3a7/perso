// H. Contact — tout se calme. L'anneau halo encadre l'appel à l'action (à
// gauche sur grand écran, derrière le titre en une colonne) ; le formulaire
// tient à droite. Il est prérempli quand on arrive du bac à sable.
//
// Il est prérempli quand on arrive du bac à sable (la démo) ou de la section
// Formules (la formule).
//
// Envoi : vers le point d'envoi de brand.js s'il est défini, sinon ouverture
// d'un e-mail prérempli (voir src/lib/envoi.js).
import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, Copy, Mail, X } from 'lucide-react';
import { lienCourriel, marque } from '../../config/brand.js';
import { DEMOS, FORMULES, demoParId } from '../../data/demos.js';
import { composerCourriel, envoyerFormulaire } from '../../lib/envoi.js';
import { useSouhait } from '../../state/bacASable.js';
import Bouton from '../ui/Bouton.jsx';
import Chapitre from '../ui/Chapitre.jsx';
import Etiquette from '../ui/Etiquette.jsx';
import { Apparition, MotsReveles } from '../ui/Revelation.jsx';

const VIDE = { nom: '', entreprise: '', email: '', telephone: '', demo: '', formule: '', message: '' };
const DOUX = [0.16, 1, 0.3, 1];

const messageAuto = (demo) => `Bonjour, la démo « ${demo.nom} » m’a plu. J’aimerais un site dans cet esprit pour mon activité.`;
const messageFormule = (nom) => `Bonjour, la formule ${nom} m’intéresse pour mon activité.`;

function verifier(valeurs) {
  const erreurs = {};
  if (!valeurs.nom.trim()) erreurs.nom = 'Indiquez votre nom.';
  if (!valeurs.email.trim()) erreurs.email = 'Indiquez votre e-mail, pour que l’on puisse vous répondre.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(valeurs.email.trim())) erreurs.email = 'Cette adresse e-mail semble incomplète.';
  if (!valeurs.message.trim()) erreurs.message = 'Dites-nous quelques mots de votre projet.';
  return erreurs;
}

/** Un champ du formulaire : libellé en chasse fixe, saisie soulignée, message d'erreur. */
function Champ({ id, libelle, facultatif = false, erreur, large = false, children }) {
  return (
    <div className={`champ ${large ? 'sm:col-span-2' : ''}`} data-erreur={!!erreur}>
      <label htmlFor={id} className="champ__libelle meta">
        {libelle}
        {facultatif ? <span className="champ__option">facultatif</span> : null}
      </label>
      {children}
      {erreur ? (
        <p id={`${id}-erreur`} className="champ__erreur" role="alert">
          {erreur}
        </p>
      ) : null}
    </div>
  );
}

function Confirmation({ resultat, valeurs, surRetour }) {
  const [copie, setCopie] = useState(false);
  const titre = useRef(null);
  useEffect(() => titre.current?.focus({ preventScroll: true }), []);

  const copier = async () => {
    try {
      await navigator.clipboard.writeText(resultat.corps);
      setCopie(true);
      window.setTimeout(() => setCopie(false), 2400);
    } catch {
      setCopie(false);
    }
  };

  const parCourriel = resultat.mode === 'courriel';
  return (
    <motion.div className="formulaire__confirmation" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: DOUX }} role="status">
      <span className="formulaire__coche" aria-hidden="true">
        {parCourriel ? <Mail size={22} strokeWidth={1.6} /> : <Check size={24} strokeWidth={2} />}
      </span>
      <h3 ref={titre} tabIndex={-1} className="titre mt-7 text-[clamp(1.8rem,3vw,2.75rem)] outline-none">
        {parCourriel ? 'Votre message est prêt.' : 'Message envoyé.'}
      </h3>
      {parCourriel ? (
        <>
          <p className="mt-4 max-w-md leading-relaxed text-encre/75">
            Votre messagerie vient de s’ouvrir avec le message déjà rédigé, adressé à {marque.contact.email}. Il ne reste qu’à appuyer sur « Envoyer ».
          </p>
          <p className="mt-6 text-sm text-encre/60">Rien ne s’est ouvert ?</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <a className="bac__bouton" href={resultat.lien}>
              <Mail size={16} aria-hidden="true" />
              Rouvrir l’e-mail
            </a>
            <button type="button" className="bac__bouton" onClick={copier}>
              {copie ? <Check size={16} aria-hidden="true" className="text-ambre" /> : <Copy size={16} aria-hidden="true" />}
              <span aria-live="polite">{copie ? 'Message copié' : 'Copier le message'}</span>
            </button>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-encre/60">
            Vous pouvez aussi le coller dans un e-mail à{' '}
            <a href={lienCourriel()} className="text-encre underline decoration-white/30 underline-offset-4 hover:decoration-ambre">
              {marque.contact.email}
            </a>
            .
          </p>
        </>
      ) : (
        <p className="mt-4 max-w-md leading-relaxed text-encre/75">
          Merci {valeurs.nom.trim().split(/\s+/)[0]}. Nous avons bien reçu votre message et nous vous répondons par e-mail, à {valeurs.email.trim()}.
        </p>
      )}
      <button type="button" className="bouton-ligne mt-8" onClick={surRetour}>
        {parCourriel ? 'Modifier le message' : 'Écrire un autre message'}
      </button>
    </motion.div>
  );
}

function Formulaire() {
  const prefixe = useId();
  const id = (nom) => (nom === 'nom' ? 'contact-nom' : `${prefixe}-${nom}`);
  const [valeurs, setValeurs] = useState(VIDE);
  const [erreurs, setErreurs] = useState({});
  const [etat, setEtat] = useState('saisie'); // 'saisie' | 'envoi' | 'fait' | 'echec'
  const [resultat, setResultat] = useState(null);
  const formulaire = useRef(null);
  const aFocaliser = useRef(null); // champ à focaliser quand le formulaire réapparaît
  const dernierAuto = useRef('');
  const souhait = useSouhait();
  const { netlify, nom: nomFormulaire, pointEnvoi, formules } = marque.formulaire;

  // Amorce le message, tant que le visiteur n'a rien écrit lui-même.
  const amorcer = (amorce, autres) => {
    const ancienne = dernierAuto.current;
    dernierAuto.current = amorce;
    setValeurs((precedentes) => {
      const libre = !precedentes.message.trim() || precedentes.message === ancienne;
      return { ...precedentes, ...autres(precedentes), message: libre ? amorce : precedentes.message };
    });
  };

  // Sélectionne une démo. Sa formule est proposée si le visiteur n'en a pas choisi.
  const choisirDemo = (idDemo) => {
    const demo = idDemo ? demoParId(idDemo) : null;
    const formuleDemo = demo ? FORMULES[demo.formule].nom : '';
    amorcer(demo ? messageAuto(demo) : '', (precedentes) => ({
      demo: demo ? demo.id : '',
      formule: !precedentes.formule && formules.includes(formuleDemo) ? formuleDemo : precedentes.formule,
    }));
  };

  // Sélectionne une formule (section Formules).
  const choisirFormule = (nom) => {
    const connue = formules.includes(nom) ? nom : '';
    const precise = connue && connue !== formules[formules.length - 1];
    amorcer(precise ? messageFormule(connue) : '', () => ({ formule: connue }));
  };

  // Arrivée depuis le bac à sable (« Commander une architecture similaire ») ou la section Formules.
  useEffect(() => {
    if (!souhait.jeton) return;
    if (souhait.id) choisirDemo(souhait.id);
    else if (souhait.formule) choisirFormule(souhait.formule);
    else return;
    setEtat((precedent) => (precedent === 'fait' ? 'saisie' : precedent));
  }, [souhait]);

  const changer = (evenement) => {
    const { name, value } = evenement.target;
    if (name === 'demo') choisirDemo(value);
    else setValeurs((precedentes) => ({ ...precedentes, [name]: value }));
    if (erreurs[name]) setErreurs((precedentes) => ({ ...precedentes, [name]: undefined }));
  };

  const soumettre = async (evenement) => {
    evenement.preventDefault();
    // Champ piège : rempli par les robots, invisible pour les visiteurs.
    if (new FormData(evenement.currentTarget).get('bot-field')) return;
    const trouvees = verifier(valeurs);
    setErreurs(trouvees);
    const premiere = Object.keys(trouvees)[0];
    if (premiere) {
      document.getElementById(id(premiere))?.focus();
      return;
    }
    setEtat('envoi');
    try {
      const retour = await envoyerFormulaire(valeurs);
      setResultat(retour);
      setEtat('fait');
      if (retour.mode === 'courriel') window.location.href = retour.lien;
    } catch {
      setResultat(composerCourriel(valeurs));
      setEtat('echec');
    }
  };

  const demoChoisie = valeurs.demo ? demoParId(valeurs.demo) : null;
  const attributs = (nom) => ({
    id: id(nom),
    name: nom,
    value: valeurs[nom],
    onChange: changer,
    'aria-invalid': erreurs[nom] ? 'true' : undefined,
    'aria-describedby': erreurs[nom] ? `${id(nom)}-erreur` : undefined,
  });

  return (
    <div id="formulaire" className="formulaire">
      <AnimatePresence mode="wait" initial={false}>
        {etat === 'fait' && resultat ? (
          <Confirmation
            key="confirmation"
            resultat={resultat}
            valeurs={valeurs}
            surRetour={() => {
              // Le focus ne se perd pas : « Modifier le message » mène au message,
              // « Écrire un autre message » au premier champ.
              aFocaliser.current = resultat.mode === 'courriel' ? id('message') : id('nom');
              setEtat('saisie');
            }}
          />
        ) : (
          <motion.form
            key="saisie"
            ref={(element) => {
              formulaire.current = element;
              if (!element || !aFocaliser.current) return;
              const champ = document.getElementById(aFocaliser.current);
              aFocaliser.current = null;
              champ?.focus({ preventScroll: true });
            }}
            name={nomFormulaire}
            method="post"
            action={pointEnvoi || undefined}
            data-netlify={netlify ? 'true' : undefined}
            data-netlify-honeypot={netlify ? 'bot-field' : undefined}
            noValidate
            onSubmit={soumettre}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <input type="hidden" name="form-name" value={nomFormulaire} />
            <p className="hidden">
              <label>
                Ne remplissez pas ce champ : <input name="bot-field" tabIndex={-1} autoComplete="off" />
              </label>
            </p>

            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
              <h3 className="titre text-[clamp(1.5rem,2.2vw,2rem)]">Votre projet, en deux minutes</h3>
              <p className="meta text-gris">3 champs suffisent</p>
            </div>

            <AnimatePresence initial={false}>
              {demoChoisie ? (
                <motion.div
                  key={demoChoisie.id}
                  className="formulaire__demo"
                  initial={{ opacity: 0, height: 0, marginTop: 0 }}
                  animate={{ opacity: 1, height: 'auto', marginTop: 20 }}
                  exit={{ opacity: 0, height: 0, marginTop: 0 }}
                  transition={{ duration: 0.45, ease: DOUX }}
                >
                  <img src={demoChoisie.apercu} alt="" width="72" height="45" loading="lazy" decoding="async" />
                  <p className="min-w-0">
                    <span className="meta block text-ambre">La démo qui vous a plu</span>
                    <span className="titre mt-1 block truncate text-base">{demoChoisie.nom}</span>
                  </p>
                  <button
                    type="button"
                    className="formulaire__retirer"
                    onClick={() => choisirDemo('')}
                    aria-label={`Retirer la démo ${demoChoisie.nom}`}
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </motion.div>
              ) : null}
            </AnimatePresence>

            <div className="mt-7 grid gap-x-6 gap-y-6 sm:grid-cols-2">
              <Champ id={id('nom')} libelle="Nom" erreur={erreurs.nom}>
                <input type="text" autoComplete="name" required {...attributs('nom')} />
              </Champ>
              <Champ id={id('entreprise')} libelle="Entreprise" facultatif>
                <input type="text" autoComplete="organization" {...attributs('entreprise')} />
              </Champ>
              <Champ id={id('email')} libelle="E-mail" erreur={erreurs.email}>
                <input type="email" autoComplete="email" inputMode="email" required {...attributs('email')} />
              </Champ>
              <Champ id={id('telephone')} libelle="Téléphone" facultatif>
                <input type="tel" autoComplete="tel" inputMode="tel" {...attributs('telephone')} />
              </Champ>
              <Champ id={id('demo')} libelle="Démo qui vous a plu" facultatif>
                <select {...attributs('demo')}>
                  <option value="">Aucune en particulier</option>
                  {Object.values(FORMULES).map((formule) => (
                    <optgroup key={formule.cle} label={`Formule ${formule.nom}`}>
                      {DEMOS.filter((demo) => demo.formule === formule.cle).map((demo) => (
                        <option key={demo.id} value={demo.id}>
                          {demo.nom} — {demo.metier}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </Champ>
              <Champ id={id('formule')} libelle="Formule" facultatif>
                <select {...attributs('formule')}>
                  <option value="">Choisir</option>
                  {formules.map((nom) => (
                    <option key={nom} value={nom}>
                      {nom}
                    </option>
                  ))}
                </select>
              </Champ>
              <Champ id={id('message')} libelle="Message" erreur={erreurs.message} large>
                <textarea rows={4} required placeholder="Votre activité, votre ville, ce que le site doit vous apporter…" {...attributs('message')} />
              </Champ>
            </div>

            {etat === 'echec' && resultat ? (
              <p className="formulaire__echec" role="alert">
                L’envoi n’a pas abouti. Vous pouvez réessayer, ou{' '}
                <a href={resultat.lien} className="text-encre underline decoration-ambre underline-offset-4">
                  envoyer ce message par e-mail
                </a>
                .
              </p>
            ) : null}

            <div className="mt-8 flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
              <Bouton type="submit" icone={ArrowRight} disabled={etat === 'envoi'} aria-busy={etat === 'envoi'}>
                {etat === 'envoi' ? 'Envoi en cours…' : 'Envoyer le message'}
              </Bouton>
              <p className="max-w-[17rem] text-xs leading-relaxed text-gris">
                {pointEnvoi ? 'Vos coordonnées ne servent qu’à vous répondre.' : 'Le message part de votre propre messagerie : rien n’est enregistré sur ce site.'}
              </p>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function Contact() {
  const { email, telephone, villes } = marque.contact;
  return (
    <Chapitre id="contact" className="page">
      <div className="mx-auto max-w-[110rem] lg:grid lg:grid-cols-12 lg:gap-x-10">
        {/* L'appel à l'action, encadré par l'anneau halo de la scène 3D. */}
        <div className="contact__appel lg:col-span-6">
          <Etiquette id="contact" className="mb-6 justify-center">
            Contact
          </Etiquette>
          <h2 className="titre-geant mx-auto max-w-[9ch] text-[clamp(2.3rem,4.9vw,5.4rem)]">
            <MotsReveles texte="Parlons de votre projet." auDefilement chante={['projet.']} />
          </h2>
          <Apparition auDefilement as="p" className="mx-auto mt-5 max-w-[15.5rem] text-[0.95rem] leading-relaxed text-encre/75 text-pretty sm:mt-6 sm:max-w-[21rem] sm:text-base">
            Dites-nous ce que vous vendez, et à qui. {marque.equipe.map((personne) => personne.prenom).join(' ou ')} vous répond.
          </Apparition>
          <Apparition auDefilement delai={0.1} className="mt-6 flex flex-col items-center gap-2">
            <a href={lienCourriel({ objet: `Projet de site — ${marque.nomCourant}` })} className="meta text-encre underline decoration-white/25 underline-offset-[6px] transition-colors hover:decoration-ambre">
              {email}
            </a>
            {telephone ? (
              <a href={`tel:${telephone.replace(/\s+/g, '')}`} className="meta text-encre">
                {telephone}
              </a>
            ) : null}
            <span className="meta text-gris">{villes.join(' · ')}</span>
          </Apparition>
        </div>

        <div className="contact__formulaire lg:col-span-6">
          <Formulaire />
        </div>
      </div>
    </Chapitre>
  );
}
