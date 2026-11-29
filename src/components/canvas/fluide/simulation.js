// Simulation de fluide visqueux en temps réel sur le GPU.
//
// Méthode des fluides stables : à chaque pas,
//   1. advection de la vitesse par elle-même ;
//   2. injection des forces (pointeur, défilement, astres) ;
//   3. diffusion visqueuse (itérations de Jacobi) ;
//   4. projection de pression : le champ redevient incompressible ;
//   5. tourbillon du trou noir (rotation et chute vers l'horizon) ;
//   6. advection de la teinture (la chaleur visible), puits de l'horizon,
//      puis injection.
// Chaque champ vit dans deux textures qu'on échange après chaque passe.
import * as THREE from 'three';
import {
  NB_ECLATS,
  advectionFragment,
  diffusionFragment,
  divergenceFragment,
  effacementFragment,
  injectionFragment,
  pleinEcranVertex,
  pressionFragment,
  projectionFragment,
  puitsFragment,
  tourbillonFragment,
} from '../../../shaders/fluide.js';

function cible(largeur, hauteur, filtre) {
  return new THREE.WebGLRenderTarget(largeur, hauteur, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: filtre,
    magFilter: filtre,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    depthBuffer: false,
    stencilBuffer: false,
    generateMipmaps: false,
  });
}

function paire(largeur, hauteur, filtre) {
  return { lecture: cible(largeur, hauteur, filtre), ecriture: cible(largeur, hauteur, filtre) };
}

function echanger(champ) {
  const lecture = champ.lecture;
  champ.lecture = champ.ecriture;
  champ.ecriture = lecture;
}

function materiau(fragmentShader, uniforms) {
  return new THREE.ShaderMaterial({
    vertexShader: pleinEcranVertex,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
}

const tableau = () => Array.from({ length: NB_ECLATS }, () => new THREE.Vector4());

export class SimulationFluide {
  constructor(gl, reglages) {
    this.gl = gl;
    this.reglages = reglages;
    this.aspect = 0;
    this.eclats = [];

    // Un seul grand triangle couvre tout l'écran.
    const geometrie = new THREE.BufferGeometry();
    geometrie.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.scene = new THREE.Scene();
    this.camera = new THREE.Camera();
    this.plan = new THREE.Mesh(geometrie, null);
    this.plan.frustumCulled = false;
    this.scene.add(this.plan);

    this.texel = new THREE.Vector2();
    this.passes = {
      advection: materiau(advectionFragment, {
        uVitesse: { value: null },
        uSource: { value: null },
        uPas: { value: 0 },
        uAspect: { value: 1 },
        uPersistance: { value: 1 },
      }),
      injection: materiau(injectionFragment, {
        uSource: { value: null },
        uAspect: { value: 1 },
        uNombre: { value: 0 },
        uPoints: { value: tableau() },
        uValeurs: { value: tableau() },
        uPlafond: { value: 0 },
      }),
      diffusion: materiau(diffusionFragment, {
        uCourant: { value: null },
        uDepart: { value: null },
        uTexel: { value: this.texel },
        uAlpha: { value: 0 },
      }),
      divergence: materiau(divergenceFragment, { uVitesse: { value: null }, uTexel: { value: this.texel } }),
      pression: materiau(pressionFragment, {
        uPression: { value: null },
        uDivergence: { value: null },
        uTexel: { value: this.texel },
      }),
      projection: materiau(projectionFragment, {
        uVitesse: { value: null },
        uPression: { value: null },
        uTexel: { value: this.texel },
        uPersistance: { value: 1 },
      }),
      effacement: materiau(effacementFragment, { uSource: { value: null }, uFacteur: { value: 0 } }),
      tourbillon: materiau(tourbillonFragment, {
        uVitesse: { value: null },
        uCentre: { value: new THREE.Vector2(0.5, 0.5) },
        uAspect: { value: 1 },
        uRs: { value: 0.02 },
        uAplati: { value: 1 },
        uAxe: { value: new THREE.Vector2(1, 0) },
        uTourbillon: { value: 0 },
        uChute: { value: 0 },
        uPortee: { value: 20 },
        uPrise: { value: 0 },
      }),
      puits: materiau(puitsFragment, {
        uSource: { value: null },
        uCentre: { value: new THREE.Vector2(0.5, 0.5) },
        uAspect: { value: 1 },
        uOmbre: { value: 0.05 },
        uAvale: { value: 0 },
      }),
    };
  }

  /** (Re)crée les textures quand le format de l'écran change. */
  dimensionner(aspect) {
    const arrondi = Math.round(aspect * 50) / 50;
    if (arrondi === this.aspect) return;
    this.liberer(false);
    this.aspect = arrondi;
    const { grille, teinture } = this.reglages;
    // Cellules carrées à l'écran ; le grand côté porte la résolution demandée.
    const dimensions = (resolution) =>
      arrondi >= 1
        ? [Math.round(resolution * Math.min(arrondi, 2.4)), resolution]
        : [resolution, Math.round(resolution / Math.max(arrondi, 0.42))];
    const [lv, hv] = dimensions(grille);
    const [lt, ht] = dimensions(teinture);
    this.largeur = lv;
    this.hauteur = hv;
    this.texel.set(1 / lv, 1 / hv);
    this.vitesse = paire(lv, hv, THREE.LinearFilter);
    this.tampon = cible(lv, hv, THREE.LinearFilter); // troisième texture pour la diffusion
    this.pression = paire(lv, hv, THREE.NearestFilter);
    this.divergence = cible(lv, hv, THREE.NearestFilter);
    this.teinture = paire(lt, ht, THREE.LinearFilter);
    this.texelTeinture = new THREE.Vector2(1 / lt, 1 / ht);
    this.vider();
  }

  get textureTeinture() {
    return this.teinture.lecture.texture;
  }

  get textureVitesse() {
    return this.vitesse.lecture.texture;
  }

  rendre(passe, sortie) {
    this.plan.material = passe;
    this.gl.setRenderTarget(sortie);
    this.gl.render(this.scene, this.camera);
  }

  /** Remet le fluide au repos (textures à zéro). */
  vider() {
    const gl = this.gl;
    const couleur = gl.getClearColor(new THREE.Color());
    const alpha = gl.getClearAlpha();
    gl.setClearColor(0x000000, 0);
    for (const tampon of [
      this.vitesse.lecture,
      this.vitesse.ecriture,
      this.tampon,
      this.pression.lecture,
      this.pression.ecriture,
      this.divergence,
      this.teinture.lecture,
      this.teinture.ecriture,
    ]) {
      gl.setRenderTarget(tampon);
      gl.clear(true, false, false);
    }
    gl.setRenderTarget(null);
    gl.setClearColor(couleur, alpha);
    this.eclats.length = 0;
  }

  /**
   * Prépare une injection pour le prochain pas.
   *   x, y    : position à l'écran (0 → 1, y vers le haut)
   *   fx, fy  : force (hauteurs d'écran par seconde²… ajoutée telle quelle à la vitesse)
   *   chaleur : quantité de teinture
   *   rayon   : rayon de la tache, en hauteurs d'écran
   */
  eclabousser(x, y, fx, fy, chaleur, rayon) {
    if (this.eclats.length < NB_ECLATS) this.eclats.push({ x, y, fx, fy, chaleur, rayon });
  }

  injecter(champ, composer, plafond) {
    const passe = this.passes.injection;
    const u = passe.uniforms;
    let nombre = 0;
    for (const eclat of this.eclats) {
      const valeur = composer(eclat);
      if (!valeur) continue;
      u.uPoints.value[nombre].set(eclat.x, eclat.y, eclat.rayon, 0);
      u.uValeurs.value[nombre].set(valeur[0], valeur[1], valeur[2], 0);
      nombre += 1;
    }
    if (!nombre) return;
    u.uNombre.value = nombre;
    u.uAspect.value = this.aspect;
    u.uPlafond.value = plafond;
    u.uSource.value = champ.lecture.texture;
    this.rendre(passe, champ.ecriture);
    echanger(champ);
  }

  /**
   * Avance la simulation d'un pas de temps. `trou` (facultatif) décrit le trou
   * noir à l'écran : { x, y (0 → 1), rs, ombre (hauteurs d'écran), aplati,
   * axeX, axeY, tourbillon, chute, portee, force }.
   */
  pas(dt, { viscosite, dissipationVitesse, dissipationTeinture, trou = null }) {
    if (!this.vitesse) return;
    const gl = this.gl;
    const cibleInitiale = gl.getRenderTarget();
    const { advection, diffusion, divergence, pression, projection, effacement } = this.passes;
    const { vitesse, teinture } = this;

    // 1. Advection de la vitesse.
    advection.uniforms.uPas.value = dt;
    advection.uniforms.uAspect.value = this.aspect;
    advection.uniforms.uVitesse.value = vitesse.lecture.texture;
    advection.uniforms.uSource.value = vitesse.lecture.texture;
    advection.uniforms.uPersistance.value = 1;
    this.rendre(advection, vitesse.ecriture);
    echanger(vitesse);

    // 2. Forces.
    this.injecter(vitesse, (e) => (e.fx || e.fy ? [e.fx, e.fy, 0] : null), 0);

    // 3. Diffusion visqueuse.
    const alpha = viscosite * dt * this.hauteur * this.hauteur;
    if (alpha > 1e-4 && this.reglages.diffusion > 0) {
      diffusion.uniforms.uAlpha.value = alpha;
      diffusion.uniforms.uDepart.value = vitesse.lecture.texture;
      // Trois textures : le champ de départ (u₀) reste intact, les deux autres alternent.
      const depart = vitesse.lecture;
      const tampons = [vitesse.ecriture, this.tampon];
      let lecture = depart;
      for (let i = 0; i < this.reglages.diffusion; i += 1) {
        const sortie = tampons[i % 2];
        diffusion.uniforms.uCourant.value = lecture.texture;
        this.rendre(diffusion, sortie);
        lecture = sortie;
      }
      vitesse.lecture = lecture;
      vitesse.ecriture = depart;
      this.tampon = tampons.find((tampon) => tampon !== lecture);
    }

    // 4. Projection de pression.
    divergence.uniforms.uVitesse.value = vitesse.lecture.texture;
    this.rendre(divergence, this.divergence);

    // On repart de la pression précédente, atténuée : la convergence est plus rapide.
    effacement.uniforms.uSource.value = this.pression.lecture.texture;
    effacement.uniforms.uFacteur.value = 0.7;
    this.rendre(effacement, this.pression.ecriture);
    echanger(this.pression);

    pression.uniforms.uDivergence.value = this.divergence.texture;
    for (let i = 0; i < this.reglages.pression; i += 1) {
      pression.uniforms.uPression.value = this.pression.lecture.texture;
      this.rendre(pression, this.pression.ecriture);
      echanger(this.pression);
    }

    projection.uniforms.uVitesse.value = vitesse.lecture.texture;
    projection.uniforms.uPression.value = this.pression.lecture.texture;
    projection.uniforms.uPersistance.value = Math.exp(-dissipationVitesse * dt);
    this.rendre(projection, vitesse.ecriture);
    echanger(vitesse);

    // 5. Tourbillon du trou noir. Appliqué après la projection : la chute vers
    //    l'horizon (un puits, donc une divergence) est conservée.
    const { tourbillon, puits } = this.passes;
    if (trou && trou.force > 0.001) {
      const u = tourbillon.uniforms;
      u.uVitesse.value = vitesse.lecture.texture;
      u.uCentre.value.set(trou.x, trou.y);
      u.uAspect.value = this.aspect;
      u.uRs.value = trou.rs;
      u.uAplati.value = trou.aplati;
      u.uAxe.value.set(trou.axeX, trou.axeY);
      u.uTourbillon.value = trou.tourbillon;
      u.uChute.value = trou.chute;
      u.uPortee.value = trou.portee;
      u.uPrise.value = (1 - Math.exp(-dt * 3.2)) * Math.min(1, trou.force);
      this.rendre(tourbillon, vitesse.ecriture);
      echanger(vitesse);
    }

    // 6. Teinture : transportée par le courant, avalée par l'horizon, puis réalimentée.
    advection.uniforms.uVitesse.value = vitesse.lecture.texture;
    advection.uniforms.uSource.value = teinture.lecture.texture;
    advection.uniforms.uPersistance.value = Math.exp(-dissipationTeinture * dt);
    this.rendre(advection, teinture.ecriture);
    echanger(teinture);
    if (trou && trou.ombre > 0.002) {
      const u = puits.uniforms;
      u.uSource.value = teinture.lecture.texture;
      u.uCentre.value.set(trou.x, trou.y);
      u.uAspect.value = this.aspect;
      u.uOmbre.value = trou.ombre;
      u.uAvale.value = 1 - Math.exp(-dt * 9);
      this.rendre(puits, teinture.ecriture);
      echanger(teinture);
    }
    this.injecter(teinture, (e) => (e.chaleur ? [e.chaleur, 0, 0] : null), 1.3);

    this.eclats.length = 0;
    gl.setRenderTarget(cibleInitiale);
  }

  liberer(tout = true) {
    for (const champ of [this.vitesse, this.pression, this.teinture]) {
      champ?.lecture.dispose();
      champ?.ecriture.dispose();
    }
    this.tampon?.dispose();
    this.divergence?.dispose();
    this.vitesse = this.pression = this.teinture = this.tampon = this.divergence = null;
    if (tout) {
      for (const passe of Object.values(this.passes)) passe.dispose();
      this.plan.geometry.dispose();
    }
  }
}
