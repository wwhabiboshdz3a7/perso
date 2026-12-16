/* NODEA — comportements du site. Aucune dépendance, aucun traceur. */
(function () {
  'use strict';
  var doc = document.documentElement;
  var calme = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!calme) doc.classList.add('js-mouvement');

  function pret(fn) { if (document.readyState !== 'loading') fn(); else document.addEventListener('DOMContentLoaded', fn); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  pret(function () {
    try { demarrer(); } catch (err) { doc.classList.remove('js-mouvement'); }
  });

  function demarrer() {
    /* ---------- Titres découpés en mots ---------- */
    $$('.revele-titre').forEach(function (h) {
      if (calme) return;
      var i = 0;
      (function decoupe(noeud) {
        Array.prototype.slice.call(noeud.childNodes).forEach(function (n) {
          if (n.nodeType === 3) {
            var frag = document.createDocumentFragment();
            n.textContent.split(/(\s+)/).forEach(function (m) {
              if (!m) return;
              if (/^\s+$/.test(m)) { frag.appendChild(document.createTextNode(m)); return; }
              var w = document.createElement('span'); w.className = 'mot';
              var s = document.createElement('span'); s.textContent = m;
              s.style.setProperty('--retard', (i++ * 0.06).toFixed(2) + 's');
              w.appendChild(s); frag.appendChild(w);
            });
            n.parentNode.replaceChild(frag, n);
          } else if (n.nodeType === 1) decoupe(n);
        });
      })(h);
    });

    /* ---------- Apparition au défilement ---------- */
    var aReveler = $$('.revele, .revele-titre');
    aReveler.forEach(function (el) { if (el.dataset.retard) el.style.setProperty('--retard', el.dataset.retard + 's'); });
    if ('IntersectionObserver' in window && !calme) {
      var io = new IntersectionObserver(function (entrees) {
        entrees.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('est-visible'); io.unobserve(e.target); } });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
      aReveler.forEach(function (el) { io.observe(el); });
      // Filet de sécurité : si un navigateur ne déclenche pas l'observateur, le contenu s'affiche quand même.
      setTimeout(function () {
        aReveler.forEach(function (el) { var r = el.getBoundingClientRect(); if (r.top < window.innerHeight && r.bottom > 0) el.classList.add('est-visible'); });
      }, 2500);
      window.addEventListener('load', function () { setTimeout(function () { if (!document.querySelector('.est-visible')) aReveler.forEach(function (el) { el.classList.add('est-visible'); }); }, 1500); });
    } else aReveler.forEach(function (el) { el.classList.add('est-visible'); });

    /* ---------- En-tête ---------- */
    var entete = document.getElementById('entete');
    function etatEntete() { if (entete) entete.classList.toggle('est-defile', window.scrollY > 8); }
    etatEntete();

    /* ---------- Menu Services ---------- */
    var groupe = document.querySelector('.menu-groupe');
    if (groupe) {
      var bouton = groupe.querySelector('button'), minuterie;
      var ouvrir = function (v) { groupe.classList.toggle('ouvert', v); bouton.setAttribute('aria-expanded', v ? 'true' : 'false'); };
      bouton.addEventListener('click', function () { ouvrir(!groupe.classList.contains('ouvert')); });
      groupe.addEventListener('mouseenter', function () { clearTimeout(minuterie); ouvrir(true); });
      groupe.addEventListener('mouseleave', function () { minuterie = setTimeout(function () { ouvrir(false); }, 180); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { ouvrir(false); } });
      document.addEventListener('click', function (e) { if (!groupe.contains(e.target)) ouvrir(false); });
      groupe.addEventListener('focusout', function (e) { if (!groupe.contains(e.relatedTarget)) ouvrir(false); });
    }

    /* ---------- Menu mobile ---------- */
    var burger = document.querySelector('.burger'), tiroir = document.getElementById('tiroir');
    if (burger && tiroir) {
      burger.addEventListener('click', function () {
        var ouvert = !document.body.classList.contains('menu-ouvert');
        if (ouvert) tiroir.hidden = false;
        requestAnimationFrame(function () { document.body.classList.toggle('menu-ouvert', ouvert); });
        burger.setAttribute('aria-expanded', ouvert ? 'true' : 'false');
        burger.setAttribute('aria-label', ouvert ? 'Fermer le menu' : 'Ouvrir le menu');
        if (!ouvert) setTimeout(function () { if (!document.body.classList.contains('menu-ouvert')) tiroir.hidden = true; }, 420);
      });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.body.classList.contains('menu-ouvert')) burger.click(); });
    }

    /* ---------- Lueur des boutons ---------- */
    $$('.btn').forEach(function (b) {
      b.addEventListener('pointermove', function (e) {
        var r = b.getBoundingClientRect();
        b.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        b.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });

    /* ---------- Parallaxe des formes et frise de la méthode ---------- */
    var formes = calme ? [] : $$('[data-parallaxe]');
    var etapes = document.getElementById('etapes');
    var trait = etapes && etapes.querySelector('.trait');
    var listeEtapes = etapes ? $$('.etape', etapes) : [];
    var enAttente = false;
    function auDefilement() {
      enAttente = false;
      etatEntete();
      var y = window.scrollY;
      formes.forEach(function (f) { f.style.transform = 'translate3d(0,' + (y * parseFloat(f.dataset.parallaxe)).toFixed(1) + 'px,0)'; });
      if (etapes) {
        var r = etapes.getBoundingClientRect(), h = window.innerHeight;
        var p = Math.min(1, Math.max(0, (h * 0.78 - r.top) / (r.height + h * 0.2)));
        if (calme) p = 1;
        trait.style.setProperty('--p', p.toFixed(3));
        listeEtapes.forEach(function (e, i) { e.classList.toggle('atteinte', p >= (i / listeEtapes.length) + 0.02 || p === 1); });
      }
    }
    window.addEventListener('scroll', function () { if (!enAttente) { enAttente = true; requestAnimationFrame(auDefilement); } }, { passive: true });
    auDefilement();

    /* ---------- Signature animée ---------- */
    var sig = document.getElementById('signature');
    if (sig) signature(sig);

    /* ---------- Formulaire de contact ---------- */
    var form = document.getElementById('formulaire');
    if (form) {
      var objet = new URLSearchParams(location.search).get('objet');
      var select = form.querySelector('#f-objet');
      if (objet && select && select.querySelector('option[value="' + objet.replace(/[^a-z0-9-]/g, '') + '"]')) select.value = objet;
      form.addEventListener('submit', function (e) {
        if (!form.reportValidity()) return;
        e.preventDefault();
        var v = function (n) { return (form.elements[n] && form.elements[n].value || '').trim(); };
        var libelle = select ? select.options[select.selectedIndex].text : 'Demande';
        var corps = v('message') + '\n\n' + v('nom') + '\n' + v('contact');
        location.href = 'mailto:' + form.dataset.email + '?subject=' + encodeURIComponent('[Site NODEA] ' + libelle) + '&body=' + encodeURIComponent(corps);
      });
    }
  }

  function signature(sig) {
    var svg = sig.querySelector('svg');
    var liens = $$('.sig-lien', svg);
    $$('[data-d]', svg).forEach(function (el) { el.style.setProperty('--d', el.dataset.d + 's'); });
    if (calme) return;
    var en3d = false;
    try { en3d = typeof window.NODEA_RESEAU_3D === 'function' && window.NODEA_RESEAU_3D(sig); } catch (e) { en3d = false; }
    liens.forEach(function (l) { l.style.setProperty('--l', Math.ceil(l.getTotalLength ? l.getTotalLength() : 400)); });
    sig.classList.add('anime');
    // Deux images plus tard, on lance la composition.
    requestAnimationFrame(function () { requestAnimationFrame(function () { sig.classList.add('joue'); }); });

    // Impulsions : de petits points qui circulent le long des liens vers le cœur du logo.
    var NS = 'http://www.w3.org/2000/svg';
    var groupe = svg.querySelector('.sig-impulsions');
    var chemins = en3d ? [] : liens.filter(function (l) { return l.dataset.flux; }).map(function (l) {
      return { x1: +l.getAttribute('x1'), y1: +l.getAttribute('y1'), x2: +l.getAttribute('x2'), y2: +l.getAttribute('y2'), rayon: l.dataset.flux === 'rayon' };
    });
    var nPath = [[224.3, 295.7], [224.3, 224.3], [295.7, 295.7], [295.7, 224.3]];
    var impulsions = [];
    function nouvelle(t) {
      var c = chemins[Math.floor(Math.random() * chemins.length)];
      var el = document.createElementNS(NS, 'circle');
      el.setAttribute('r', c.rayon ? '3.6' : '2.6');
      el.setAttribute('class', 'sig-impulsion');
      groupe.appendChild(el);
      impulsions.push({ el: el, c: c, t0: t, duree: c.rayon ? 1500 : 2200, sens: c.rayon ? 1 : (Math.random() < .5 ? 1 : -1) });
    }
    var halo = svg.querySelector('.sig-halo');
    var nImp = document.createElementNS(NS, 'circle');
    nImp.setAttribute('r', '4.5'); nImp.setAttribute('class', 'sig-impulsion sig-impulsion--clair'); nImp.setAttribute('opacity', '0');
    svg.insertBefore(nImp, svg.querySelector('.sig-pt'));
    var debut = performance.now(), prochaine = 0, visible = true;
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(sig);
    function ease(x) { return x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; }

    function boucle(t) {
      requestAnimationFrame(boucle);
      if (!visible || document.hidden) return;
      var ecoule = t - debut;
      if (ecoule < 2600) return;
      if (chemins.length && t > prochaine && impulsions.length < 7) { nouvelle(t); prochaine = t + 420 + Math.random() * 520; }
      impulsions = impulsions.filter(function (p) {
        var k = (t - p.t0) / p.duree;
        if (k >= 1) { p.el.remove(); return false; }
        var e = ease(k), a = p.sens > 0 ? e : 1 - e;
        p.el.setAttribute('cx', (p.c.x1 + (p.c.x2 - p.c.x1) * a).toFixed(2));
        p.el.setAttribute('cy', (p.c.y1 + (p.c.y2 - p.c.y1) * a).toFixed(2));
        p.el.setAttribute('opacity', Math.sin(Math.PI * k).toFixed(3));
        return true;
      });
      // Une lumière parcourt le tracé du N toutes les 4,5 s, puis le point d'arrivée s'illumine.
      var periode = 4500, cyc = (ecoule - 2600) % periode, kN = cyc / 1600;
      if (kN <= 1) {
        var seg = Math.min(2, Math.floor(ease(kN) * 3)), loc = ease(kN) * 3 - seg;
        if (kN === 1) { seg = 2; loc = 1; }
        var A = nPath[seg], B = nPath[seg + 1];
        nImp.setAttribute('cx', (A[0] + (B[0] - A[0]) * loc).toFixed(2));
        nImp.setAttribute('cy', (A[1] + (B[1] - A[1]) * loc).toFixed(2));
        nImp.setAttribute('opacity', Math.min(1, Math.sin(Math.PI * kN) * 1.6).toFixed(3));
      } else nImp.setAttribute('opacity', '0');
      var kH = (cyc - 1600) / 1100;
      if (kH > 0 && kH < 1) { halo.setAttribute('r', (15 + kH * 22).toFixed(2)); halo.setAttribute('opacity', (1 - kH).toFixed(3)); }
      else halo.setAttribute('opacity', '0');
    }
    requestAnimationFrame(boucle);

    // Inclinaison douce selon la position du pointeur (souris uniquement).
    var plateau = sig.querySelector('.plateau');
    var zone = sig.closest('.heros') || sig;
    if (!en3d && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      zone.addEventListener('pointermove', function (e) {
        var r = sig.getBoundingClientRect();
        var x = (e.clientX - (r.left + r.width / 2)) / r.width, y = (e.clientY - (r.top + r.height / 2)) / r.height;
        x = Math.max(-1, Math.min(1, x)); y = Math.max(-1, Math.min(1, y));
        plateau.style.transform = 'rotateX(' + (-y * 7).toFixed(2) + 'deg) rotateY(' + (x * 9).toFixed(2) + 'deg)';
      });
      zone.addEventListener('pointerleave', function () { plateau.style.transform = ''; });
    }
  }
})();
