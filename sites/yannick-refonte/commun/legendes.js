// Propositions de légendes. Démo : textes types, sans connexion.
// En production : la même fonction appelle l'IA Claude (Anthropic) via une fonction serveur, clé au nom du client.
const TAGS = '#football #agentsportif #aixenprovence #marseille #footballfrancais';

const TYPES = {
  match: (c, i) => [`${c.titre}. ${c.texte}.`, `Toujours au bord du terrain pour suivre nos joueurs. Fier du travail du groupe aujourd'hui.`, `📍 ${i.zone}`],
  parcours: (c) => [`Le parcours · ${c.titre}`, `Départ : ${c.depart}.`, `Démarches : ${c.demarches}.`, `Résultat : ${c.resultat}.`, `Publié avec l'accord du joueur. Chaque parcours est différent, aucun n'est garanti : c'est le travail qui paie.`],
  avant: (c) => [`${c.titre}`, c.texte, `Une question avant de signer ? Posez-la en commentaire, je réponds à tout le monde.`],
  verifiez: (c, i) => [`${c.titre}.`, `1. Le titre exact : « ${i.titre} ».`, `2. Le numéro de licence${i.licence ? ` : ${i.licence}` : ''}.`, `3. Le registre public des agents FIFA.`, c.texte],
  conseil: (c) => [`« ${c.titre} »`, `Un conseil que je donne à chaque jeune joueur que je rencontre.`],
  annonce: (c) => [`${c.titre} · ${c.date}`, `📍 ${c.texte}`, `Infos et inscriptions : lien en bio.`],
};

export function proposerLegende(modeleId, champs, ident, variante = 0) {
  const corps = (TYPES[modeleId] || TYPES.conseil)(champs, ident).filter(Boolean);
  const fins = [`${ident.agence} · ${ident.titre}.`, `${ident.titre} · ${ident.site}`, `Plus d'infos sur ${ident.site} (lien en bio).`];
  return [...corps, '', fins[variante % fins.length], TAGS].join('\n');
}

export function versionLinkedIn(legende) {
  return legende.replace(/#\w+/g, '').replace(/📍\s?/g, '').replace(/\n{3,}/g, '\n\n').trim();
}
