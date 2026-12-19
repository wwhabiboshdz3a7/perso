// YB Sport Management — contenu de démonstration (données fictives, modifiables depuis le tableau de bord).
export const CLE = 'yb-module-v1';

export const POLICES = {
  sport: { nom: 'Sport (condensée)', titre: "'Barlow Condensed', 'Arial Narrow', sans-serif", poidsTitre: 800, texte: "'DM Sans', system-ui, sans-serif" },
  classique: { nom: 'Classique (serif)', titre: "'Lora', Georgia, serif", poidsTitre: 600, texte: "'DM Sans', system-ui, sans-serif" },
  moderne: { nom: 'Moderne (sans serif)', titre: "'DM Sans', system-ui, sans-serif", poidsTitre: 700, texte: "'DM Sans', system-ui, sans-serif" },
};

export const PALETTES = [
  { nom: 'Marine et or', fond: '#0F1B2D', accent: '#E4B43C', clair: '#F6F3EC' },
  { nom: 'Noir et vert terrain', fond: '#0E1411', accent: '#3FBF6A', clair: '#F2F5F1' },
  { nom: 'Bleu roi et blanc', fond: '#102A6B', accent: '#5FB3FF', clair: '#F3F6FB' },
  { nom: 'Bordeaux et crème', fond: '#2A0F17', accent: '#E07A5F', clair: '#FBF5EE' },
];

export const DEFAUT = {
  version: 1,
  identite: {
    prenom: 'Yannick',
    nomComplet: 'Yannick B.',
    agence: 'YB Sport Management',
    titre: 'Agent sportif licencié par la Fédération Française de Football',
    licenceFifa: false,
    ville: 'Aix-en-Provence',
    zone: 'Aix-Marseille et région Sud',
    site: 'ybsportmanagement.fr',
    instagram: '@ybsportmanagement',
    email: 'contact@ybsportmanagement.fr',
    telephone: '06 00 00 00 00',
    couleurs: { fond: '#0F1B2D', accent: '#E4B43C', clair: '#F6F3EC' },
    police: 'sport',
    logo: null,
    portrait: null,
  },
  site: {
    version: 'base',
    heroKicker: 'Agent sportif · Aix-Marseille',
    heroTitre: "L'agent licencié de proximité, vérifiable en une minute.",
    heroTexte: "J'accompagne les joueurs, leurs familles et les clubs de la région. Je vous explique tout : qui paie, combien au maximum, ce que je fais et ce que je ne fais pas.",
    licenceTexte: "Seul le titre « Agent sportif licencié par la Fédération Française de Football » est autorisé à côté de mon nom. Vous pouvez vérifier ma licence en trois étapes, comme celle de n'importe quel agent.",
    etapesLicence: [
      ['Le titre exact', "Un agent licencié ne peut afficher que ce titre. « Agent officiel », « agent certifié » : méfiance."],
      ['La liste officielle', 'La Fédération Française de Football publie la liste des agents licenciés sur fff.fr.'],
      ['La carte personnelle', "Demandez à voir la carte d'agent : elle est nominative et ne se prête pas."],
    ],
    methode: [
      ['On se rencontre', 'Un premier échange sans engagement, avec le joueur et sa famille.'],
      ['On écrit les règles', 'Un contrat écrit, une seule partie représentée, la rémunération et qui la paie noir sur blanc.'],
      ['Je vous accompagne', 'Recherche de club, négociation, suivi de la carrière et des contrats.'],
      ["Je confie ce que je ne fais pas", 'Droit, fiscalité, santé : je vous oriente vers des professionnels habilités.'],
    ],
    regles: [
      ['10 % maximum', 'La rémunération de l\'agent ne peut pas dépasser 10 % du montant du contrat (Code du sport, art. L222-17).'],
      ['Mineurs', "Pour un joueur mineur, l'agent ne peut être payé ni recevoir d'avantage. Les parents cosignent (règlement FFF, art. 6.2.3)."],
      ['Une seule partie', "J'agis pour une seule partie, sous contrat écrit : le joueur ou le club, jamais les deux."],
    ],
    parcours: [
      { titre: 'Milieu U19 · région Sud', depart: 'Centre de formation, fin de contrat aspirant', demarches: 'Six clubs contactés, deux essais organisés', resultat: 'Premier contrat stagiaire signé', accord: true },
      { titre: 'Défenseur · National 3', depart: 'Joueur libre en juin', demarches: "Vidéos de match, mise en relation avec trois clubs", resultat: 'Engagé en National 2', accord: true },
    ],
    faq: [
      ['Qui paie l\'agent ?', "C'est le contrat qui le dit : le joueur ou le club. Dans tous les cas, 10 % du montant du contrat au maximum."],
      ['Mon fils a 16 ans, combien ça coûte ?', "Rien. Pour un mineur, l'agent ne peut percevoir aucune rémunération. Vos deux signatures de parents sont nécessaires."],
      ['Comment vérifier votre licence ?', 'Sur la liste officielle des agents licenciés publiée par la Fédération Française de Football (fff.fr).'],
      ['Travaillez-vous avec les clubs ?', 'Oui, pour des recrutements, mais jamais en même temps pour le joueur et le club dans la même opération.'],
    ],
    pages: { licence: true, methode: true, parcours: true, actus: true, contact: true },
  },
  posts: [],
  creneaux: ['mardi 18:30', 'jeudi 18:30', 'samedi 11:00'],
};
