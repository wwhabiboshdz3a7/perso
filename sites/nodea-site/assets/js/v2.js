/* NODEA — accueil : curseur et trace, inspecteur, sections épinglées, vitesse de défilement, scène 3D. */
(function () {
  'use strict';
  var doc = document.documentElement;
  var calme = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var souris = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!calme) doc.classList.add('js');

  function pret(fn) { if (document.readyState !== 'loading') fn(); else document.addEventListener('DOMContentLoaded', fn); }
  function $(s) { return document.querySelector(s); }
  function $$(s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }
  function borne(v) { return Math.min(1, Math.max(0, v)); }

  pret(function () {
    try { demarrer(); } catch (e) { doc.classList.remove('js'); if (window.console) console.warn(e); }
  });

  // Progression d'une section épinglée : 0 quand elle arrive en haut, 1 quand elle part.
  function progression(el) {
    var r = el.getBoundingClientRect(), course = r.height - window.innerHeight;
    return course > 0 ? borne(-r.top / course) : (r.top < window.innerHeight * 0.5 ? 1 : 0);
  }

  function demarrer() {
    var heros = $('.heros');
    requestAnimationFrame(function () { requestAnimationFrame(function () { heros.classList.add('pret'); }); });
    setTimeout(function () { heros.classList.add('pret'); }, 1200);

    function scene() { if (!calme && window.NODEA_SCENE) window.NODEA_SCENE(document.getElementById('scene')); }
    if (window.NODEA_SCENE) scene(); else window.addEventListener('load', scene);

    // Couleurs et positions portées par des attributs (la politique de sécurité interdit le style en ligne).
    $$('[data-fond]').forEach(function (el) { el.style.background = el.dataset.fond; });
    $$('.apercu').forEach(function (el) { el.style.setProperty('--a', el.dataset.a); el.style.setProperty('--b', el.dataset.b); });
    $$('.pl-tache').forEach(function (el) { var a = +el.dataset.a, b = +el.dataset.b; el.style.left = (a * 25) + '%'; el.style.width = ((b - a) * 25) + '%'; });

    inspecteur();
    minis();

    var tete = $('.tete'), vitesseEl = $('.vitesse');
    var notes = $$('#notes span'), studio = $('.studio');
    var disciplines = $$('.discipline'), index = $$('.index-services li');
    var projets = $('.projets'), dossiers = $$('.dossier'), liste = $$('.liste-projets li'), numProjet = $('#projet-num');
    var methode = $('.methode'), cartes = $$('.etape-carte'), taches = $$('.pl-tache'), plCurseur = $('#pl-curseur'), piste = $('.pl-piste');
    var mobile = window.matchMedia('(max-width: 900px)');

    function majDefilement() {
      var y = window.scrollY, h = window.innerHeight;
      tete.classList.toggle('defile', y > 40);
      if (vitesseEl) vitesseEl.classList.toggle('visible', y > h * 0.6 && y < doc.scrollHeight - h * 2.2);

      if (notes.length && studio) {
        var rs = studio.getBoundingClientRect(), pn = calme ? 1 : borne((h * 0.7 - rs.top) / (h * 0.9));
        notes.forEach(function (m, i) { m.classList.toggle('vu', i < pn * notes.length + 0.5); });
      }

      var actif = -1;
      disciplines.forEach(function (d, i) { var r = d.getBoundingClientRect(); if (r.top < h * 0.75) d.classList.add('vu'); if (r.top < h * 0.5 && r.bottom > h * 0.5) actif = i; });
      index.forEach(function (li, i) { li.classList.toggle('actif', i === actif); });

      if (projets && !mobile.matches) {
        var pp = progression(projets), n = dossiers.length, k = Math.min(n - 1, Math.floor(pp * n * 0.999));
        dossiers.forEach(function (d, i) { d.classList.toggle('actif', i === k); d.classList.toggle('passe', i < k); });
        liste.forEach(function (li, i) { li.classList.toggle('actif', i === k); });
        if (numProjet) numProjet.textContent = '0' + Math.min(6, k + 1);
      }

      if (methode) {
        var pm = calme ? 1 : (methode.offsetHeight > h * 1.5 ? progression(methode) : borne((h * 0.8 - methode.getBoundingClientRect().top) / h));
        var pos = pm * 4; // 0..4 étapes
        var e = Math.min(3, Math.floor(pos));
        cartes.forEach(function (c, i) { c.classList.toggle('actif', i === e); });
        taches.forEach(function (t) { var a = +t.dataset.a, b = +t.dataset.b; t.style.setProperty('--f', borne((pos - a) / (b - a)).toFixed(3)); });
        if (plCurseur && piste) {
          var rp = piste.getBoundingClientRect(), rb = plCurseur.parentNode.getBoundingClientRect();
          plCurseur.style.left = (rp.left - rb.left + rp.width * pm) + 'px';
        }
      }
    }
    window.addEventListener('scroll', majDefilement, { passive: true });
    window.addEventListener('resize', majDefilement);
    majDefilement();

    // Vitesse de défilement
    var compteur = document.getElementById('vitesse'), dernierY = window.scrollY, dernierT = performance.now(), vitesse = 0;
    (function boucle(t) {
      requestAnimationFrame(boucle);
      var y = window.scrollY, dt = (t - dernierT) / 1000;
      if (dt > 0) vitesse += (Math.abs(y - dernierY) / dt - vitesse) * 0.12;
      dernierY = y; dernierT = t;
      if (compteur) compteur.textContent = ('0000' + Math.min(9999, Math.round(vitesse))).slice(-4);
    })(performance.now());

    // Curseur personnalisé et trace peinte
    if (souris && !calme) {
      doc.classList.add('curseur-actif');
      var curseur = $('.curseur'), point = curseur.querySelector('.point'), anneau = curseur.querySelector('.anneau');
      var mx = -100, my = -100, ax = -100, ay = -100;
      var trace = document.getElementById('trace'), ctx = trace.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1), pts = [];
      window.addEventListener('pointermove', function (e) {
        mx = e.clientX; my = e.clientY;
        if (window.NODEA_TRACE !== false && !e.target.closest('.carte-form, .inspecteur, .formule')) pts.push({ x: mx, y: my + window.scrollY, t: performance.now() });
      }, { passive: true });
      document.addEventListener('pointerover', function (e) { curseur.classList.toggle('survol', !!e.target.closest('a, button, label, input, textarea, summary')); });
      function taille() { trace.width = innerWidth * dpr; trace.height = innerHeight * dpr; }
      taille(); window.addEventListener('resize', taille);
      (function anime(t) {
        requestAnimationFrame(anime);
        ax += (mx - ax) * 0.18; ay += (my - ay) * 0.18;
        point.style.transform = 'translate(' + mx + 'px,' + my + 'px)';
        anneau.style.transform = 'translate(' + ax + 'px,' + ay + 'px)';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, innerWidth, innerHeight);
        var vie = 1600; pts = pts.filter(function (p) { return t - p.t < vie; });
        var oy = window.scrollY;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (var i = 1; i < pts.length; i++) {
          var a = pts[i - 1], b = pts[i], age = (t - b.t) / vie;
          if (b.t - a.t > 80) continue;
          ctx.strokeStyle = 'rgba(143,211,175,' + (0.5 * (1 - age)).toFixed(3) + ')';
          ctx.lineWidth = 2 + 24 * (1 - age);
          ctx.beginPath(); ctx.moveTo(a.x, a.y - oy); ctx.lineTo(b.x, b.y - oy); ctx.stroke();
          if (i % 6 === 0) { ctx.fillStyle = 'rgba(156,198,230,' + (0.8 * (1 - age)).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(b.x, b.y - oy, 2.5, 0, 6.3); ctx.fill(); }
        }
      })(performance.now());
    }

    // Formulaire : prépare un e-mail
    var form = document.getElementById('formulaire');
    if (form) form.addEventListener('submit', function (e) {
      if (!form.reportValidity()) return;
      e.preventDefault();
      var v = function (n) { var el = form.elements[n]; return (el && el.value || '').trim(); };
      location.href = 'mailto:' + form.dataset.email + '?subject=' + encodeURIComponent('[Site NODEA] ' + v('objet')) + '&body=' + encodeURIComponent(v('message') + '\n\nDélai : ' + v('quand') + '\n\n' + v('nom') + '\n' + v('contact'));
    });
  }

  // Panneau d'inspection : modifie le titre du manifeste en direct.
  function inspecteur() {
    var titre = document.getElementById('titre-edit'); if (!titre) return;
    var sel = $('.cadre-sel'), zone = $('.plan-zone'), minuterie;
    titre.classList.add('g600');
    function montrer() {
      if (!sel) return;
      var rz = zone.getBoundingClientRect(), rt = titre.getBoundingClientRect();
      sel.style.left = (rt.left - rz.left - 8) + 'px'; sel.style.top = (rt.top - rz.top - 8) + 'px';
      sel.style.width = (rt.width + 16) + 'px'; sel.style.height = (rt.height + 16) + 'px';
      sel.classList.add('on'); clearTimeout(minuterie); minuterie = setTimeout(function () { sel.classList.remove('on'); }, 1800);
    }
    function segment(attr, appliquer) {
      $$('[data-' + attr + ']').forEach(function (b) {
        b.addEventListener('click', function () {
          $$('[data-' + attr + ']').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
          appliquer(b.dataset[attr]); setTimeout(montrer, 380);
        });
      });
    }
    segment('police', function (v) { titre.classList.toggle('serif', v === 'serif'); });
    segment('graisse', function (v) { titre.classList.toggle('g400', v === '400'); titre.classList.toggle('g600', v === '600'); });
    segment('couleur', function (v) { titre.style.setProperty('--accent', v); var o = $('#o-couleur'); if (o) o.textContent = v.toUpperCase(); });
    function curseur(id, sortie, appliquer) {
      var el = document.getElementById(id), out = document.getElementById(sortie); if (!el) return;
      el.addEventListener('input', function () { out.textContent = appliquer(+el.value); montrer(); });
    }
    curseur('i-taille', 'o-taille', function (v) { titre.style.setProperty('--taille', v / 100); return v + ' %'; });
    curseur('i-espace', 'o-espace', function (v) { titre.style.setProperty('--espace', (v / 100) + 'em'); return v + ' %'; });
    curseur('i-ligne', 'o-ligne', function (v) { titre.style.setProperty('--ligne', v / 100); return (v / 100).toFixed(2).replace('.', ','); });
    var bascule = document.getElementById('i-trace');
    if (bascule) bascule.addEventListener('click', function () {
      var on = bascule.getAttribute('aria-checked') !== 'true';
      bascule.setAttribute('aria-checked', on ? 'true' : 'false'); window.NODEA_TRACE = on;
    });
    var taille = document.getElementById('plan-taille');
    function dims() { if (taille) taille.textContent = window.innerWidth + ' × ' + window.innerHeight; }
    dims(); window.addEventListener('resize', dims);
  }

  // Petites animations des cartes de formules.
  function minis() {
    var barres = $$('.mini-barres i'), jour = $('.mini-jour b'), mods = $$('.mini-grille span');
    if (calme) { barres.forEach(function (b, i) { b.classList.toggle('on', i < 11); }); return; }
    var n = 0, m = 0;
    setInterval(function () {
      n = (n + 1) % 24;
      barres.forEach(function (b, i) { b.classList.toggle('on', i < n); });
      if (jour) jour.textContent = Math.min(4, Math.floor(n / 5) + 1);
      m = (m + 1) % (mods.length + 2);
      mods.forEach(function (s, i) { s.classList.toggle('on', i < m); });
    }, 420);
  }
})();
