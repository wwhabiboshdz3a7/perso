/* Poste INESA : la page qui tourne sur le PC du bureau et reçoit les demandes de l'appli. */
(function () {
  'use strict';
  var I = window.INESA, e = I.echapper;
  var racine = document.getElementById('poste');
  var code = localStorage.getItem('inesa-poste-code');
  if (!code) { code = INESA_RELAIS.nouveauCode(); localStorage.setItem('inesa-poste-code', code); }
  var lienAppli = new URL('../appli/?poste=' + code, location.href).href;
  var auto = localStorage.getItem('inesa-poste-auto') !== 'non';
  var flux = [];

  function qrSvg(txt) { var q = qrcode(0, 'M'); q.addData(txt); q.make(); return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); }

  racine.innerHTML =
    '<div class="pile">' +
      '<div class="carte"><h1 style="font-size:1.6rem">Poste du bureau</h1><p class="discret" style="margin:0 0 .8rem">Cette page joue le rôle de l\'extension installée sur le PC de Sihem. Laissez-la ouverte.</p>' +
      '<p class="etat-relais" id="etat"><i></i><span>Connexion au serveur…</span></p></div>' +
      '<div class="carte"><h2 style="font-size:1.15rem">Relier le téléphone</h2><p style="font-size:.97rem">Scannez ce code avec l\'appareil photo du téléphone. L\'appli s\'ouvre déjà reliée à ce poste. Ensuite, installez-la : menu du navigateur, « Ajouter à l\'écran d\'accueil ».</p>' +
      '<div class="qr">' + qrSvg(lienAppli) + '</div><p style="margin:.8rem 0 .2rem" class="discret">Ou tapez ce code dans l\'appli :</p><p class="code-poste" style="margin:0">' + code + '</p>' +
      '<p style="font-size:.9rem;word-break:break-all"><a href="' + e(lienAppli) + '" target="_blank" rel="noopener">Ouvrir l\'appli dans une autre fenêtre de ce PC</a></p>' +
      '<p class="case" style="font-size:.95rem"><input type="checkbox" id="auto"' + (auto ? ' checked' : '') + '><label for="auto">Enregistrer chaque PDF dans Téléchargements</label></p>' +
      '<button class="btn lien" type="button" id="nouveau-code">Changer de code</button></div>' +
    '</div>' +
    '<div class="pile"><div class="carte"><h2 style="font-size:1.15rem">Demandes reçues</h2><ul class="flux" id="flux"><li class="discret">Aucune demande pour l\'instant. Envoyez-en une depuis le téléphone.</li></ul></div>' +
      '<div class="carte"><h2 style="font-size:1.15rem">Dernier PDF généré</h2><p class="discret" id="pdf-vide">Le PDF s\'affiche ici dès qu\'une demande arrive.</p><iframe class="apercu-pdf" id="apercu" title="Aperçu du PDF généré" hidden></iframe></div></div>';

  var etat = document.getElementById('etat');
  function majEtat(s) {
    etat.className = 'etat-relais ' + (s === 'ok' ? 'ok' : s === 'ko' ? 'ko' : '');
    etat.querySelector('span').textContent = s === 'ok' ? 'Relié au serveur, en attente de demandes' : s === 'local' ? 'Serveur injoignable : seules les fenêtres de ce PC sont reliées' : 'Serveur injoignable';
  }

  function afficherFlux() {
    document.getElementById('flux').innerHTML = flux.map(function (f, i) {
      return '<li class="' + (i === 0 && f.neuf ? 'nouveau' : '') + '"><span><strong>' + e(f.libelle) + '</strong><br><span class="discret">' + e(f.fichier) + ', ' + f.pages + ' page' + (f.pages > 1 ? 's' : '') + '</span></span><time>' + f.heure + '</time></li>';
    }).join('');
    flux.forEach(function (f) { f.neuf = false; });
  }

  var relais = INESA_RELAIS.ouvrir(code, 'poste', function (m) {
    if (m.type === 'bonjour') { relais.envoyer({ type: 'present', nom: 'PC du bureau INESA' }); return; }
    if (m.type !== 'demande') return;
    var db = I.charger();
    var r;
    try { r = INESA_PDF.generer(m, db); } catch (err) { relais.envoyer({ type: 'erreur', ref: m.id, txt: 'Le PDF n\'a pas pu être créé : ' + err.message }); return; }
    var url = URL.createObjectURL(r.doc.output('blob'));
    var ifr = document.getElementById('apercu'); ifr.src = url; ifr.hidden = false; document.getElementById('pdf-vide').hidden = true;
    if (auto) { var a = document.createElement('a'); a.href = url; a.download = r.fichier; document.body.appendChild(a); a.click(); a.remove(); }
    db.journal.unshift({ t: new Date().toISOString().slice(0, 16), qui: 'Poste du bureau', quoi: 'PDF généré à la demande du téléphone : ' + r.fichier });
    I.enregistrer(db);
    flux.unshift({ libelle: m.libelle || 'Demande', fichier: r.fichier, pages: r.pages, heure: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }), neuf: true });
    afficherFlux();
    relais.envoyer({ type: 'fait', ref: m.id, fichier: r.fichier, pages: r.pages });
    document.title = '(' + flux.length + ') Poste INESA';
  }, majEtat);

  relais.envoyer({ type: 'present', nom: 'PC du bureau INESA' });

  document.getElementById('auto').addEventListener('change', function (ev) { auto = ev.target.checked; localStorage.setItem('inesa-poste-auto', auto ? 'oui' : 'non'); });
  document.getElementById('nouveau-code').addEventListener('click', function () { localStorage.removeItem('inesa-poste-code'); location.reload(); });
})();
