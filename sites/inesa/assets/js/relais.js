/* Relais entre l'appli téléphone et le poste PC.
   Démo : relais public ntfy.sh (messages d'exemple uniquement, aucune donnée réelle),
   plus BroadcastChannel quand les deux fenêtres sont sur le même ordinateur.
   Version réelle : le relais tourne sur le serveur en ligne d'INESA, avec authentification. */
(function () {
  'use strict';
  var HOTE = 'https://ntfy.sh/';

  function nouveauCode() {
    var a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', c = '';
    var r = new Uint32Array(8); crypto.getRandomValues(r);
    for (var i = 0; i < 8; i++) c += a[r[i] % a.length];
    return c.slice(0, 4) + '-' + c.slice(4);
  }
  function sujet(code) { return 'inesa-demo-' + code.toLowerCase().replace(/[^a-z0-9]/g, ''); }

  function ouvrir(code, moi, surMessage, surEtat) {
    var vus = {}, bc = null, es = null, fermé = false;
    function recevoir(m) {
      if (!m || !m.id || vus[m.id] || m.de === moi) return;
      vus[m.id] = true; surMessage(m);
    }
    try { bc = new BroadcastChannel(sujet(code)); bc.onmessage = function (ev) { recevoir(ev.data); }; } catch (e) { /* navigateur ancien */ }
    function connecter() {
      if (fermé) return;
      try {
        es = new EventSource(HOTE + sujet(code) + '/sse');
        es.onopen = function () { surEtat && surEtat('ok'); };
        es.onmessage = function (ev) {
          try { var d = JSON.parse(ev.data); if (d.event === 'message' && d.message) recevoir(JSON.parse(d.message)); } catch (e) { /* message étranger */ }
        };
        es.onerror = function () { surEtat && surEtat(bc ? 'local' : 'ko'); };
      } catch (e) { surEtat && surEtat(bc ? 'local' : 'ko'); }
    }
    connecter();
    return {
      envoyer: function (m) {
        m.id = m.id || (Date.now().toString(36) + Math.random().toString(36).slice(2, 8));
        m.de = moi; vus[m.id] = true;
        if (bc) bc.postMessage(m);
        return fetch(HOTE + sujet(code), { method: 'POST', body: JSON.stringify(m) }).catch(function () { /* hors ligne : le canal local suffit sur le même PC */ });
      },
      fermer: function () { fermé = true; if (es) es.close(); if (bc) bc.close(); }
    };
  }

  window.INESA_RELAIS = { nouveauCode: nouveauCode, ouvrir: ouvrir };
})();
