// Pages légales. Ce qui dépend du propriétaire (identité, SIRET, conditions d'annulation) n'est pas
// inventé : la page le signale « à compléter » tant que ce n'est pas saisi.
import './styles/base.css';
import './styles/pages.css';
import { api } from './lib/api.ts';
import { $, h, put, siteRoot } from './lib/dom.ts';
import { chrome } from './lib/chrome.ts';
import { L } from './lib/i18n.ts';

chrome();
const main = $('#main');
const todo = (s: string) => h('span', { class: 'todo' }, `[${L('à compléter', 'to be completed')} : ${s}]`);
const kind = main.dataset.page ?? location.pathname.split('/').filter(Boolean).at(-1) ?? '';
const sec = (t: string, ...p: unknown[]) => [h('h2', {}, t), ...(p as Node[])];

async function render() {
  if (kind === '404') {
    put(main, h('section', { class: 'state' },
      h('h1', { class: 'title' }, h('span', { class: 'l' }, h('span', { class: 'serif' }, L('Pas à cette heure.', 'Not at this hour.')))),
      h('a', { href: siteRoot() }, L('Retour à l’accueil', 'Back to the home page'))));
    return;
  }
  if (kind === 'mentions-legales') {
    put(main, h('article', { class: 'legal' }, h('h1', {}, L('Mentions légales', 'Legal notice')),
      sec(L('Éditeur', 'Publisher'), h('p', {}, todo(L('nom ou raison sociale, adresse, SIRET, e-mail de contact', 'name or company, address, company number, contact e-mail')))),
      sec(L('Hébergement du site', 'Site hosting'), h('p', {}, todo(L('hébergeur du site (GitHub Pages pour la démo ; Netlify, Vercel ou Cloudflare ensuite)', 'site host (GitHub Pages for the demo; Netlify, Vercel or Cloudflare later)')))),
      sec(L('Données et paiements', 'Data and payments'), h('p', {}, L('Base de données : Supabase (région choisie à la création du projet). Paiements : Stripe ; aucune donnée de carte ne transite par ce site.', 'Database: Supabase (region chosen when the project is created). Payments: Stripe; no card data passes through this site.'))),
      sec(L('Images', 'Images'), h('p', {}, L('Les images marquées « Image de synthèse » sont des rendus d’une maquette, pas des photographies du logement.', 'Images marked “Computer-generated image” are renders of a model, not photographs of the property.'))),
    ));
  } else if (kind === 'confidentialite') {
    put(main, h('article', { class: 'legal' }, h('h1', {}, L('Confidentialité', 'Privacy')),
      sec(L('Ce que nous gardons', 'What we keep'), h('ul', {},
        h('li', {}, L('Pour réserver : nom, e-mail, téléphone, message, dates et nombre de voyageurs.', 'To book: name, e-mail, phone, message, dates and number of guests.')),
        h('li', {}, L('Pendant le séjour, si vous les remplissez : formulaire d’arrivée, photos et signature de l’état des lieux, messages, avis.', 'During the stay, if you fill them in: arrival form, inventory photos and signature, messages, review.')),
        h('li', {}, L('« Je suis arrivé » : votre position sert une seule fois à vérifier que vous êtes devant le logement ; seule la distance est notée.', '“I have arrived”: your location is used once to check you are at the property; only the distance is recorded.')),
        h('li', {}, L('Aucun cookie de mesure d’audience ni de publicité. Le navigateur garde la langue choisie.', 'No analytics or advertising cookies. The browser keeps your language choice.')))),
      sec(L('Combien de temps', 'How long'), h('ul', {},
        h('li', {}, L('Photos d’état des lieux : effacées 60 jours après le départ.', 'Inventory photos: deleted 60 days after check-out.')),
        h('li', {}, L('Coordonnées : effacées 36 mois après le séjour (les montants restent pour la comptabilité).', 'Contact details: deleted 36 months after the stay (amounts stay for accounting).')))),
      sec(L('Vos droits', 'Your rights'), h('p', {}, L('Accès, rectification, effacement : écrivez à ', 'Access, correction, deletion: write to '), todo(L('e-mail de contact', 'contact e-mail')), '. ',
        L('Réclamation possible auprès de la CNIL.', 'You may complain to the CNIL (French data authority).'))),
      sec(L('Sous-traitants', 'Processors'), h('p', {}, 'Supabase (', L('base de données', 'database'), '), Stripe (', L('paiement', 'payment'), '), Resend (', L('e-mails, si activé', 'e-mails, if enabled'), ').')),
    ));
  } else {
    let policy: string | null = null;
    try { const c = await api.catalog(); policy = (L('fr', 'en') === 'en' ? c.policy?.cancellation_en : c.policy?.cancellation_fr) || null; } catch { /* hors ligne */ }
    put(main, h('article', { class: 'legal' }, h('h1', {}, L('Conditions de location', 'Rental terms')),
      sec(L('Réservation', 'Booking'), h('p', {}, L('La réservation est ferme à réception du paiement (ou à l’acceptation de la demande par le propriétaire). Le prix est celui calculé et affiché par le site au moment de réserver.', 'The booking is confirmed on payment (or when the owner accepts the request). The price is the one calculated and shown by the site at booking time.'))),
      sec(L('Annulation', 'Cancellation'), h('p', {}, policy ?? todo(L('conditions d’annulation et de remboursement, saisies dans le back-office', 'cancellation and refund terms, entered in the back-office')))),
      sec(L('Arrivée et départ', 'Check-in and check-out'), h('p', {}, L('Les heures sont indiquées sur la confirmation et dans l’espace séjour.', 'Times are given on the confirmation and on the stay page.'))),
      sec(L('Taxe de séjour', 'Tourist tax'), h('p', {}, L('Incluse dans le total lorsqu’elle s’applique, au tarif fixé par la commune.', 'Included in the total where it applies, at the rate set by the town.'))),
      sec(L('Le logement', 'The property'), h('p', {}, todo(L('règlement de la maison, dépôt de garantie éventuel, numéro d’enregistrement en mairie', 'house rules, any security deposit, town registration number')))),
    ));
  }
}
render();
