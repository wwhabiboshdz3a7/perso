/* NODEA — réseau 3D de l'accueil.
   Une sphère de nœuds reliés tourne autour du logo. Les nœuds de l'arrière passent derrière le logo,
   ceux de l'avant devant. Canvas 2D et projection en perspective : aucune bibliothèque, aucun WebGL.
   Activé seulement si les animations sont autorisées. */
(function () {
  'use strict';
  window.NODEA_RESEAU_3D = function (sig) {
    var arriere = document.createElement('canvas'), avant = document.createElement('canvas');
    arriere.className = 'sig-3d sig-3d--arriere'; avant.className = 'sig-3d sig-3d--avant';
    arriere.setAttribute('aria-hidden', 'true'); avant.setAttribute('aria-hidden', 'true');
    var plateau = sig.querySelector('.plateau');
    plateau.insertBefore(arriere, plateau.firstChild);
    plateau.appendChild(avant);
    var cA = arriere.getContext('2d'), cB = avant.getContext('2d');
    if (!cA || !cB) return false;
    sig.classList.add('en-3d');

    var COUL = { nuit: '20,50,74', bleu: '156,198,230', vert: '58,154,110', blanc: '255,255,255' };
    var N = 96, pts = [], liens = [];
    // Sphère de Fibonacci : répartition régulière des nœuds.
    var or = Math.PI * (3 - Math.sqrt(5));
    for (var i = 0; i < N; i++) {
      var y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), t = or * i;
      var type = i % 11 === 0 ? 'vert' : (i % 7 === 0 ? 'bleu' : 'blanc');
      pts.push({ x: Math.cos(t) * r, y: y, z: Math.sin(t) * r, type: type, gros: type !== 'blanc' });
    }
    // Chaque nœud est relié à ses trois plus proches voisins.
    for (i = 0; i < N; i++) {
      var d = [];
      for (var j = 0; j < N; j++) if (j !== i) {
        var dx = pts[i].x - pts[j].x, dy = pts[i].y - pts[j].y, dz = pts[i].z - pts[j].z;
        d.push([dx * dx + dy * dy + dz * dz, j]);
      }
      d.sort(function (a, b) { return a[0] - b[0]; });
      for (var k = 0; k < 3; k++) { var a = Math.min(i, d[k][1]), b = Math.max(i, d[k][1]); if (!liens.some(function (l) { return l[0] === a && l[1] === b; })) liens.push([a, b]); }
    }
    // Quatre nœuds portent une étiquette, comme sur la présentation.
    var etiquettes = [['Sites', 5], ['Sécurité', 33], ['IA', 60], ['Applications', 82]];
    etiquettes.forEach(function (e) { pts[e[1]].type = 'vert'; pts[e[1]].gros = true; pts[e[1]].lab = e[0]; });

    var impulsions = [], taille = 0, dpr = 1, rot = 0, incl = -0.32, cibleX = 0, cibleY = 0, inclX = 0, inclY = 0, debut = performance.now(), visible = true, proj = new Array(N);

    function dimensionner() {
      var r = plateau.getBoundingClientRect();
      taille = Math.max(200, Math.min(r.width, r.height));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      [arriere, avant].forEach(function (c) { c.width = Math.round(taille * dpr); c.height = Math.round(taille * dpr); });
    }
    dimensionner();
    window.addEventListener('resize', dimensionner);
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(sig);

    var zone = sig.closest('.heros') || sig;
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      zone.addEventListener('pointermove', function (e) {
        var r = sig.getBoundingClientRect();
        cibleX = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / r.width));
        cibleY = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / r.height));
      });
      zone.addEventListener('pointerleave', function () { cibleX = 0; cibleY = 0; });
    }

    function easeOut(x) { return 1 - Math.pow(1 - x, 3); }

    function image(t) {
      requestAnimationFrame(image);
      if (!visible || document.hidden) return;
      var ecoule = (t - debut) / 1000;
      var entree = easeOut(Math.min(1, ecoule / 1.8));
      inclX += (cibleX - inclX) * 0.05; inclY += (cibleY - inclY) * 0.05;
      rot += 0.0026 + inclX * 0.004;
      var ay = rot, ax = incl + inclY * 0.35;
      var cy = Math.cos(ay), sy = Math.sin(ay), cx = Math.cos(ax), sx = Math.sin(ax);
      var R = taille * 0.4 * (0.35 + 0.65 * entree), F = taille * 1.25, c = taille / 2;

      for (var i = 0; i < N; i++) {
        var p = pts[i];
        var x = p.x * cy + p.z * sy, z = -p.x * sy + p.z * cy, y = p.y;
        var y2 = y * cx - z * sx, z2 = y * sx + z * cx;
        var s = F / (F + z2 * R);
        proj[i] = { x: c + x * R * s, y: c + y2 * R * s, z: z2, s: s };
      }
      [cA, cB].forEach(function (ctx) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, taille, taille); });

      // Liens : plus clairs au fond, plus marqués devant.
      for (var l = 0; l < liens.length; l++) {
        var A = proj[liens[l][0]], B = proj[liens[l][1]], zm = (A.z + B.z) / 2;
        var ctx = zm > 0 ? cA : cB, al = (0.07 + 0.2 * (1 - (zm + 1) / 2)) * entree;
        ctx.strokeStyle = 'rgba(' + COUL.nuit + ',' + al.toFixed(3) + ')';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
      }

      // Impulsions le long des liens.
      if (ecoule > 2 && impulsions.length < 9 && Math.random() < 0.06) impulsions.push({ l: liens[Math.floor(Math.random() * liens.length)], t0: t, d: 1100 + Math.random() * 700 });
      impulsions = impulsions.filter(function (q) {
        var k = (t - q.t0) / q.d; if (k >= 1) return false;
        var A = proj[q.l[0]], B = proj[q.l[1]], x = A.x + (B.x - A.x) * k, y = A.y + (B.y - A.y) * k, z = A.z + (B.z - A.z) * k;
        var ctx = z > 0 ? cA : cB;
        ctx.fillStyle = 'rgba(' + COUL.vert + ',' + (Math.sin(Math.PI * k) * (z > 0 ? 0.5 : 1)).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(x, y, 2.6 * (A.s + B.s) / 2, 0, 6.2832); ctx.fill();
        return true;
      });

      // Nœuds, du fond vers l'avant.
      var ordre = proj.map(function (p, i) { return i; }).sort(function (a, b) { return proj[b].z - proj[a].z; });
      var labs = [];
      ordre.forEach(function (i) {
        var p = pts[i], q = proj[i], fond = q.z > 0, ctx = fond ? cA : cB;
        var prof = 1 - (q.z + 1) / 2, al = (0.35 + 0.65 * prof) * entree;
        var r = (p.gros ? 5.2 : 3.2) * q.s * (taille / 520) * 1.4;
        if (p.type === 'blanc') {
          ctx.fillStyle = 'rgba(' + COUL.blanc + ',' + al.toFixed(3) + ')';
          ctx.strokeStyle = 'rgba(' + COUL.nuit + ',' + (al * 0.3).toFixed(3) + ')';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, 6.2832); ctx.fill(); ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(' + COUL[p.type] + ',' + al.toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, 6.2832); ctx.fill();
        }
        if (p.lab && ecoule > 1.4) labs.push([p.lab, q, prof]);
      });

      // Étiquettes : toujours lisibles, plus discrètes quand leur nœud passe derrière.
      labs.forEach(function (e) {
        var q = e[1], ctx = q.z > 0 ? cA : cB, apparition = Math.min(1, (ecoule - 1.4) / 0.6);
        var al = (0.35 + 0.65 * e[2]) * apparition;
        ctx.font = '700 11px "DM Sans", sans-serif';
        var txt = e[0].toUpperCase(), w = ctx.measureText(txt).width + txt.length * 1.4 + 22, x = q.x + 12, y = q.y - 26;
        if (x + w > taille) x = q.x - 12 - w;
        ctx.globalAlpha = al;
        ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(233,221,200,1)'; ctx.lineWidth = 1;
        rondRect(ctx, x, y, w, 24, 12); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgb(' + COUL.nuit + ')';
        if ('letterSpacing' in ctx) ctx.letterSpacing = '1.4px';
        ctx.fillText(txt, x + 11, y + 16);
        if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
        ctx.globalAlpha = 1;
      });
    }
    function rondRect(ctx, x, y, w, h, r) {
      ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arc(x + w - r, y + r, r, -Math.PI / 2, 0);
      ctx.arc(x + w - r, y + h - r, r, 0, Math.PI / 2); ctx.lineTo(x + r, y + h); ctx.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
      ctx.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5); ctx.closePath();
    }
    requestAnimationFrame(image);
    return true;
  };
})();
