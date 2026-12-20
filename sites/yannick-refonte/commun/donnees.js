// YB Sport Management : contenu repris du site actuel de Yannick (ybsm.agency, relevé le 20/12/2026).
// Tout est modifiable depuis le tableau de bord. Nouvelle clé : les anciennes données fictives sont ignorées.
export const CLE = 'ybsm-module-v2';

export const POLICES = {
  ybsm: { nom: 'YBSM (Montserrat, charte du site)', titre: "'Montserrat', 'Helvetica Neue', Arial, sans-serif", poidsTitre: 700, texte: "'Montserrat', 'Helvetica Neue', Arial, sans-serif" },
  sport: { nom: 'Sport (condensée)', titre: "'Barlow Condensed', 'Arial Narrow', sans-serif", poidsTitre: 800, texte: "'DM Sans', system-ui, sans-serif" },
  classique: { nom: 'Classique (serif)', titre: "'Lora', Georgia, serif", poidsTitre: 600, texte: "'DM Sans', system-ui, sans-serif" },
};

export const PALETTES = [
  { nom: 'YBSM (charte officielle)', fond: '#0D1926', accent: '#C6A664', clair: '#F5F2EA' },
  { nom: 'YBSM nuit', fond: '#080F18', accent: '#C6A664', clair: '#FFFFFF' },
  { nom: 'YBSM clair', fond: '#F5F2EA', accent: '#A8884A', clair: '#0D1926' },
];

export const DEFAUT = {
  version: 2,
  identite: {
    prenom: 'Yannick',
    nomComplet: 'Yannick Bouguima',
    agence: 'YB Sport Management',
    sigle: 'YBSM',
    titre: 'Agent de football licencié FIFA',
    licence: '202305-1767',
    licenceFifa: true,
    ville: 'Aix-en-Provence',
    zone: 'Aix-en-Provence · réseau international',
    site: 'ybsm.agency',
    instagram: '@ybsportmanagement',
    linkedin: 'https://www.linkedin.com/in/yannick-bouguima-87003311a',
    email: 'y.bouguima@ybsm.agency',
    telephone: '',
    couleurs: { fond: '#0D1926', accent: '#C6A664', clair: '#F5F2EA' },
    police: 'ybsm',
    logo: null,      // null = logo officiel YB/SM (commun/marque)
    portrait: null,
  },
  site: {
    version: 'base',
    heroKicker: 'Agent de football licencié FIFA · Aix-en-Provence',
    heroTitre: 'Un agent proche, un réseau ouvert',
    heroTexte: "J'accompagne les joueurs et leurs familles dans leurs choix de carrière : recherche de club, transfert, suivi. Avec la même approche depuis le début : être humain avant tout, honnête dans les conseils et disponible.",
    engagementsTitre: 'Cinq engagements envers vous',
    engagements: [
      ['Transparence', 'Je partage avec le joueur les contacts et les échanges avec les clubs.'],
      ['Proximité', 'Un accompagnement de terrain, au plus près du joueur et de sa famille.'],
      ['Suivi personnel', 'Un seul interlocuteur qui vous connaît, jamais un suivi anonyme.'],
      ['Disponibilité', 'Joignable au quotidien, pas seulement pendant le mercato.'],
      ['Réseau', 'En relation avec des agences internationales, pour atteindre de plus grands clubs.'],
    ],
    servicesTitre: 'Trois services, un seul interlocuteur',
    services: [
      ['Représentation de joueurs', 'Recherche de clubs et négociation des contrats.'],
      ['Accompagnement de carrière', 'Projet sportif, choix du club, suivi au quotidien et vie personnelle.'],
      ['Relations avec les clubs', 'Des échanges directs avec les directions sportives et les cellules de recrutement.'],
    ],
    parcoursTitre: 'Plusieurs années auprès des joueurs, une agence depuis 2026',
    parcours: [
      { annee: '2017', titre: 'Premiers joueurs accompagnés', texte: 'En indépendant.' },
      { annee: '2018', titre: 'Rod Fanni, de Marseille à Montréal', texte: "Accompagnement de son transfert de l'Olympique de Marseille vers l'Impact de Montréal, en MLS." },
      { annee: '2023', titre: "Licence d'agent FIFA", texte: 'Licence n° 202305-1767.' },
      { annee: '2026', titre: 'Lancement de YB Sport Management', texte: 'À Aix-en-Provence.' },
    ],
    transfert: {
      kicker: 'Un transfert réalisé',
      titre: 'Rod Fanni, de Marseille à Montréal',
      texte: "Défenseur international français, passé par l'OGC Nice, le Stade Rennais et l'Olympique de Marseille. En 2018, je l'ai accompagné lors de son transfert vers l'Impact de Montréal, en MLS.",
      legende: 'Le jour de sa présentation à Montréal.',
      photo: null, // null = photo fournie (commun/marque/rod-fanni-montreal-2018.jpg)
      etapes: [['OGC Nice', ''], ['Stade Rennais', ''], ['Olympique de Marseille', ''], ['Impact de Montréal', 'MLS · 2018']],
    },
    reseauTitre: 'Les marchés que je suis',
    reseauTexte: "Les championnats où je propose et suis des joueurs. Et d'autres marchés selon le projet du joueur.",
    marches: ['France', 'Espagne', 'Italie', 'Belgique', 'Suisse', 'Allemagne', 'Pays-Bas', 'Grèce'],
    reseauNote: 'Liste non exhaustive : le marché se choisit selon le projet du joueur.',
    langues: [['Français', 'Langue maternelle'], ['Anglais', 'Professionnel'], ['Espagnol', 'Bonne compréhension orale'], ['Italien', 'Bonne compréhension orale']],
    contactTitre: 'Parlons de votre projet',
    contactTexte: 'Joueurs, familles, clubs : écrivez-moi. Je réponds personnellement.',
    pages: { engagements: true, services: true, parcours: true, transfert: true, reseau: true, actus: true, contact: true },
  },
  posts: [],
  creneaux: ['mardi 18:30', 'jeudi 18:30', 'samedi 11:00'],
};
