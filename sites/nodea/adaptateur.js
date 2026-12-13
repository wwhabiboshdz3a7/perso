/* NODEA Manager, version navigateur et tablette.
   Cette coquille ne contient aucune donnée : tout est lu dans le dépôt privé
   wwhabiboshdz3a7/nodea avec le jeton saisi sur l'appareil. Elle fournit à
   l'interface (ui/app.js) les mêmes fonctions que l'app de bureau. */
'use strict';

(function () {
  const DEPOT = { owner: 'wwhabiboshdz3a7', repo: 'nodea' };
  const API = `https://api.github.com/repos/${DEPOT.owner}/${DEPOT.repo}`;
  const CACHE = 'nodea-blobs-v1';
  const INTERVALLE = 5 * 60 * 1000;

  const cfg = () => JSON.parse(localStorage.getItem('nodeaConfig') || '{}');
  const setCfg = (c) => localStorage.setItem('nodeaConfig', JSON.stringify(c));

  const etat = {
    enCours: false, derniereSynchro: null, commit: null, dateCommit: null, erreur: null, progres: null, majApp: null,
    arbre: JSON.parse(localStorage.getItem('nodeaArbre') || 'null') // { commit, date, fichiers: { chemin: [sha, taille] } }
  };
  if (etat.arbre) { etat.commit = etat.arbre.commit; etat.dateCommit = etat.arbre.date; }

  const ecouteursEtat = []; const ecouteursContenu = [];

  function entetes(accept) {
    return { Authorization: `Bearer ${cfg().token}`, Accept: accept || 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  }

  async function json(url) {
    const r = await fetch(url, { headers: entetes(), cache: 'no-store' });
    if (r.status === 401) throw Object.assign(new Error('Jeton GitHub refusé ou expiré.'), { code: 'jeton' });
    if (r.status === 404 || r.status === 403) throw Object.assign(new Error('Accès refusé : le jeton doit avoir « Contents » sur le dépôt nodea.'), { code: 'jeton' });
    if (!r.ok) throw Object.assign(new Error(`GitHub a répondu ${r.status}.`), { code: 'http' });
    return r.json();
  }

  async function blob(sha) {
    const cle = new Request(`https://nodea.local/blob/${sha}`);
    const cache = await caches.open(CACHE);
    const deja = await cache.match(cle);
    if (deja) return deja.arrayBuffer();
    const r = await fetch(`${API}/git/blobs/${sha}`, { headers: entetes('application/vnd.github.raw') });
    if (!r.ok) throw new Error(`Téléchargement impossible (${r.status}).`);
    const buf = await r.arrayBuffer();
    await cache.put(cle, new Response(buf));
    return buf;
  }

  function entree(chemin) {
    const e = etat.arbre && etat.arbre.fichiers[chemin];
    if (!e) throw new Error('Fichier introuvable : ' + chemin);
    return e;
  }

  const lireDepot = async (chemin) => new TextDecoder().decode(await blob(entree(chemin)[0]));

  function etatPublic() {
    const c = cfg();
    return {
      enCours: etat.enCours, derniereSynchro: etat.derniereSynchro, commit: etat.commit, dateCommit: etat.dateCommit,
      erreur: etat.erreur, progres: etat.progres, majApp: null,
      version: 'web', plateforme: 'web', local: false, depot: `${DEPOT.owner}/${DEPOT.repo}`,
      ref: c.ref || 'main', utilisateur: c.utilisateur || '', jetonPresent: Boolean(c.token),
      interface: { source: 'synchronisee', version: window.NODEA_UI_VERSION || '?' }
    };
  }
  const diffuser = () => ecouteursEtat.forEach(f => f(etatPublic()));

  let enVol = null;
  function synchroniser() {
    if (!enVol) enVol = synchroniserVraiment().finally(() => { enVol = null; });
    return enVol;
  }

  async function synchroniserVraiment() {
    if (!cfg().token) { etat.erreur = { code: 'jeton', message: 'Ajoutez votre jeton GitHub dans Réglages.' }; diffuser(); return etatPublic(); }
    etat.enCours = true; etat.erreur = null; diffuser();
    try {
      const ref = cfg().ref || 'main';
      const commit = await json(`${API}/commits/${encodeURIComponent(ref)}`);
      if (!etat.arbre || etat.arbre.commit !== commit.sha) {
        const arbre = await json(`${API}/git/trees/${commit.commit.tree.sha}?recursive=1`);
        const fichiers = {};
        for (const e of arbre.tree) if (e.type === 'blob' && /^(ui|contenu|donnees)\//.test(e.path)) fichiers[e.path] = [e.sha, e.size];
        const avant = etat.arbre ? etat.arbre.fichiers : {};
        const modifies = Object.keys(fichiers).filter(p => !avant[p] || avant[p][0] !== fichiers[p][0]);
        const supprimes = Object.keys(avant).filter(p => !fichiers[p]);
        const premier = !etat.arbre;
        etat.arbre = { commit: commit.sha, date: commit.commit.committer && commit.commit.committer.date, fichiers };
        localStorage.setItem('nodeaArbre', JSON.stringify(etat.arbre));
        etat.commit = commit.sha; etat.dateCommit = etat.arbre.date;
        if (!premier && modifies.concat(supprimes).some(p => p.startsWith('ui/'))) { location.reload(); return etatPublic(); }
        if (!premier) ecouteursContenu.forEach(f => f({ modifies, supprimes }));
      }
      etat.derniereSynchro = Date.now();
    } catch (e) {
      etat.erreur = { code: e.code || 'reseau', message: e.code ? e.message : 'Connexion impossible. Les documents déjà ouverts restent lisibles.' };
    } finally {
      etat.enCours = false; diffuser();
    }
    return etatPublic();
  }

  const MIME = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml',
    md: 'text/markdown;charset=utf-8', txt: 'text/plain;charset=utf-8', json: 'application/json', csv: 'text/csv;charset=utf-8',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    html: 'text/plain;charset=utf-8' };
  const urls = new Map();
  async function urlDepot(chemin) {
    const [sha] = entree(chemin);
    if (urls.has(sha)) return urls.get(sha);
    const ext = chemin.split('.').pop().toLowerCase();
    const u = URL.createObjectURL(new Blob([await blob(sha)], { type: MIME[ext] || 'application/octet-stream' }));
    urls.set(sha, u);
    return u;
  }

  function fichiers() {
    if (!etat.arbre) return [];
    return Object.entries(etat.arbre.fichiers)
      .filter(([p]) => p.startsWith('contenu/') && !/(^|\/)\./.test(p.slice(8)))
      .map(([p, [, taille]]) => ({ chemin: p.slice(8), taille, modifie: 0, ext: (p.includes('.') ? p.split('.').pop() : '').toLowerCase() }))
      .sort((a, b) => a.chemin.localeCompare(b.chemin, 'fr'));
  }

  const TEXTE = new Set(['md', 'txt', 'json', 'csv']);
  async function rechercher(requete) {
    const q = String(requete || '').trim().toLowerCase();
    if (q.length < 2) return [];
    const res = [];
    for (const f of fichiers()) {
      if (!TEXTE.has(f.ext)) { if (f.chemin.toLowerCase().includes(q)) res.push({ chemin: f.chemin, occurrences: 0, extraits: [] }); continue; }
      const t = await lireDepot('contenu/' + f.chemin); const bas = t.toLowerCase();
      let i = bas.indexOf(q), n = 0; const ex = [];
      while (i !== -1) {
        n++;
        if (ex.length < 3) { const d = Math.max(0, i - 70), fin = Math.min(t.length, i + q.length + 70); ex.push((d ? '…' : '') + t.slice(d, fin).replace(/\s+/g, ' ') + (fin < t.length ? '…' : '')); }
        i = bas.indexOf(q, i + q.length);
      }
      if (n || f.chemin.toLowerCase().includes(q)) res.push({ chemin: f.chemin, occurrences: n, extraits: ex });
    }
    return res.sort((a, b) => b.occurrences - a.occurrences);
  }

  async function ecrire({ chemin, base64, message }) {
    try {
      const rel = String(chemin || '');
      if (!/^(notes|clients)\//.test(rel) || rel.split('/').some(p => !p || p === '.' || p === '..')) throw new Error('Emplacement refusé.');
      const url = `${API}/contents/contenu/${rel.split('/').map(encodeURIComponent).join('/')}`;
      const ref = cfg().ref || 'main';
      let sha;
      const avant = await fetch(`${url}?ref=${encodeURIComponent(ref)}`, { headers: entetes(), cache: 'no-store' });
      if (avant.ok) sha = (await avant.json()).sha;
      const qui = cfg().utilisateur || 'NODEA Manager';
      const r = await fetch(url, {
        method: 'PUT', headers: { ...entetes(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: message || `${qui} : ${rel}`, content: base64, branch: ref, sha,
          author: { name: qui, email: `${qui.toLowerCase().replace(/[^a-z0-9]+/g, '-')}@manager.nodea` } })
      });
      if (r.status === 403 || r.status === 404) throw new Error('Votre jeton ne permet pas d\'écrire. Dans GitHub, donnez-lui « Contents : Read and write ».');
      if (r.status === 409 || r.status === 422) throw new Error('Le fichier a changé entre-temps. Réessayez.');
      if (!r.ok) throw new Error(`GitHub a répondu ${r.status}.`);
      setTimeout(synchroniser, 800);
      return { ok: true };
    } catch (e) { return { ok: false, erreur: e.message }; }
  }

  function telecharger(url, nom) { const a = document.createElement('a'); a.href = url; a.download = nom; document.body.appendChild(a); a.click(); a.remove(); }

  window.nodea = {
    etat: async () => etatPublic(),
    fichiers: async () => fichiers(),
    lireTexte: async (c) => lireDepot('contenu/' + c),
    urlFichier: async (c) => urlDepot('contenu/' + c),
    donnees: async () => { try { return JSON.parse(await lireDepot('donnees/tableau-de-bord.json')); } catch { return null; } },
    ouvrir: async (c) => { window.open(await urlDepot('contenu/' + c), '_blank'); },
    montrer: async (c) => telecharger(await urlDepot('contenu/' + c), c.split('/').pop()),
    rechercher,
    synchroniser,
    installerMaj: async () => {},
    ecrire,
    lienExterne: async (u) => { if (/^https:\/\//.test(u)) window.open(u, '_blank', 'noopener'); },
    enregistrerReglages: async (r) => {
      const c = cfg();
      if (typeof r.token === 'string' && r.token.trim()) c.token = r.token.trim();
      if (r.effacerJeton) { delete c.token; localStorage.removeItem('nodeaArbre'); await caches.delete(CACHE); etat.arbre = null; }
      if (typeof r.ref === 'string' && r.ref.trim()) c.ref = r.ref.trim();
      if (typeof r.utilisateur === 'string') c.utilisateur = r.utilisateur;
      setCfg(c);
      synchroniser();
      return etatPublic();
    },
    surEtat: (f) => ecouteursEtat.push(f),
    surContenu: (f) => ecouteursContenu.push(f),
    // Pour le chargeur
    _lireDepot: lireDepot, _urlDepot: urlDepot, _entree: (c) => etat.arbre && etat.arbre.fichiers[c], _synchroniser: synchroniser,
    _aUnArbre: () => Boolean(etat.arbre)
  };

  setInterval(synchroniser, INTERVALLE);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && (!etat.derniereSynchro || Date.now() - etat.derniereSynchro > 60000)) synchroniser();
  });
})();
