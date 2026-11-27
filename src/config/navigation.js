// Plan du site : les chapitres dans l'ordre, pour l'en-tête et le rail latéral.
// La section « Pourquoi 10 000 € ? » et la section « Formules » dépendent de la marque.
import { marque } from './brand.js';

export const CHAPITRES = [
  { id: 'hero', libelle: 'Ouverture', menu: false },
  { id: 'manifeste', libelle: 'Manifeste', menu: false },
  { id: 'showroom', libelle: 'Showroom', menu: true },
  marque.sections.pourquoi ? { id: 'pourquoi', libelle: 'Pourquoi 10 000 €', court: 'Pourquoi', menu: true } : null,
  marque.sections.formules ? { id: 'formules', libelle: 'Formules', menu: true } : null,
  { id: 'methode', libelle: 'Méthode', menu: true },
  { id: 'equipe', libelle: 'Équipe', menu: true },
  { id: 'contact', libelle: 'Contact', menu: true },
].filter(Boolean);

export const numeroChapitre = (id) => {
  const indice = CHAPITRES.findIndex((chapitre) => chapitre.id === id);
  return indice < 0 ? '' : String(indice + 1).padStart(2, '0');
};
