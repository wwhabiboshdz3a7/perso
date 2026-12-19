// Vérification avant publication : règles de la FFF et prudence. Le code a le dernier mot.
export function verifier(texte, { ident, modele, accord }) {
  const t = String(texte || '').toLowerCase();
  const pb = [];
  if (/agent\s+(officiel|certifi|agr[ée]{1,2})/.test(t)) pb.push(['bloquant', 'Titre non autorisé : seul « Agent sportif licencié par la Fédération Française de Football » est permis (FFF, art. 3.5).']);
  if (!ident.licenceFifa && /agent\s+fifa|licence\s+fifa|licenci[ée]+\s+fifa/.test(t)) pb.push(['bloquant', "Vous n'avez pas déclaré de licence FIFA : ne pas écrire « agent FIFA »."]);
  if (/\b\d[\d\s.,]*\s?(€|euros?|k€|m€)/.test(t)) pb.push(['bloquant', 'Montant détecté : aucun montant de contrat ne doit être publié.']);
  if (/(garanti|promets|promis|assur[ée]{1,2}).{0,40}(contrat|club|pro|signature|carri)/.test(t)) pb.push(['attention', 'Promesse de résultat : à éviter, rien ne peut être garanti.']);
  if (/(écris|ecris|envoie|contacte)[- ]moi.{0,30}(\b1[0-7]\s?ans|jeune|mineur)|\b(1[0-7])\s?ans\b.{0,40}(contacte|écris|ecris|dm|message)/.test(t)) pb.push(['bloquant', "Ressemble à une sollicitation d'un mineur : interdit."]);
  if (modele?.accord && !accord) pb.push(['bloquant', "« Le parcours » : cochez que vous avez l'accord écrit du joueur (et des parents s'il est mineur)."]);
  if (!/f[ée]d[ée]ration|fff|licenci/.test(t) && modele?.id === 'verifiez') pb.push(['attention', 'Pensez à rappeler le titre exact dans la légende.']);
  return pb;
}
