// YB Sport Management : contenu repris du site actuel de Yannick (ybsm.agency, relevé le 20/12/2026).
// Tout est modifiable depuis le tableau de bord. Nouvelle clé : les anciennes données fictives sont ignorées.
export const CLE = 'ybsm-module-v3';

export const POLICES = {
  archivo: { nom: 'Archivo large (noir et blanc)', titre: "'Archivo', 'Helvetica Neue', Arial, sans-serif", poidsTitre: 800, texte: "'Archivo', 'Helvetica Neue', Arial, sans-serif", large: true },
  ybsm: { nom: 'YBSM (Montserrat, charte du site)', titre: "'Montserrat', 'Helvetica Neue', Arial, sans-serif", poidsTitre: 700, texte: "'Montserrat', 'Helvetica Neue', Arial, sans-serif" },
  sport: { nom: 'Sport (condensée)', titre: "'Barlow Condensed', 'Arial Narrow', sans-serif", poidsTitre: 800, texte: "'DM Sans', system-ui, sans-serif" },
  classique: { nom: 'Classique (serif)', titre: "'Lora', Georgia, serif", poidsTitre: 600, texte: "'DM Sans', system-ui, sans-serif" },
};

export const PALETTES = [
  { nom: 'Noir et blanc', fond: '#000000', accent: '#FFFFFF', clair: '#FFFFFF' },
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
    couleurs: { fond: '#000000', accent: '#FFFFFF', clair: '#FFFFFF' },
    police: 'archivo',
    logo: null,      // null = logo officiel YB/SM (commun/marque)
    portrait: null,
  },
  site: {
    version: 'base',
    heroKicker: 'Agent de football licencié FIFA à Aix-en-Provence',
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
      {
        slug: 'representation-joueurs', titre: 'Représentation de joueurs', texte: 'Recherche de clubs et négociation des contrats.',
        intro: "Je représente le joueur auprès des clubs. Je cherche ceux qui correspondent à son niveau et à son projet, je le présente aux directions sportives, puis je négocie son contrat.",
        points: ['La recherche de clubs en France et dans les championnats que je suis à l\'étranger', 'La présentation du joueur aux directions sportives et aux cellules de recrutement', 'La négociation du contrat : durée, salaire, clauses', 'La relecture du contrat avec le joueur et sa famille avant la signature'],
      },
      {
        slug: 'accompagnement-carriere', titre: 'Accompagnement de carrière', texte: 'Projet sportif, choix du club, suivi au quotidien et vie personnelle.',
        intro: "Une carrière se joue sur plusieurs saisons. Je construis le projet sportif avec le joueur, je l'aide à choisir entre les offres et je reste présent pendant la saison, pas seulement pendant le mercato.",
        points: ['Le projet sportif : niveau visé, temps de jeu, étapes', 'La comparaison des offres et le choix du club', 'Le suivi pendant la saison, avec un seul interlocuteur', 'Les questions personnelles qui pèsent sur la carrière : déménagement, famille, nouveau pays'],
      },
      {
        slug: 'relations-clubs', titre: 'Relations avec les clubs', texte: 'Des échanges directs avec les directions sportives et les cellules de recrutement.',
        intro: "Je parle directement avec les directions sportives et les cellules de recrutement. Les clubs qui cherchent un profil précis peuvent m'écrire, et je travaille avec des agences étrangères pour atteindre de plus grands clubs.",
        points: ['Des contacts directs avec les directions sportives en France et à l\'étranger', 'Des profils proposés aux clubs qui cherchent un joueur précis', 'Des agences partenaires à l\'étranger', 'Chaque échange avec un club partagé avec le joueur'],
      },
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
    faq: [
      ['Êtes-vous agent licencié ?', "Oui. Je suis agent de football licencié FIFA depuis 2023, licence n° 202305-1767."],
      ['Où se trouve l\'agence ?', "À Aix-en-Provence. Je suis des joueurs en France, en Espagne, en Italie, en Belgique, en Suisse, en Allemagne, aux Pays-Bas et en Grèce, et sur d'autres marchés selon le projet du joueur."],
      ['Quelles langues parlez-vous ?', "Le français (langue maternelle) et l'anglais (niveau professionnel). Je comprends bien l'espagnol et l'italien à l'oral."],
      ['Qui peut vous contacter ?', "Les joueurs, leurs familles et les clubs. J'ai lancé YB Sport Management en 2026 et j'accompagne des joueurs depuis 2017. Je réponds personnellement à chaque message."],
      ['Quel transfert avez-vous accompagné ?', "En 2018, j'ai accompagné Rod Fanni, défenseur international français, lors de son transfert de l'Olympique de Marseille à l'Impact de Montréal, en MLS."],
    ],
    contactTitre: 'Parlons de votre projet',
    contactTexte: 'Joueurs, familles, clubs : écrivez-moi. Je réponds personnellement.',
    pages: { engagements: true, services: true, parcours: true, transfert: true, reseau: true, actus: true, contact: true },
  },
  posts: [],
  creneaux: ['mardi 18:30', 'jeudi 18:30', 'samedi 11:00'],
};
