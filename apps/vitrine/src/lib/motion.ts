// Défilement doux (Lenis) piloté par l'horloge de GSAP, ScrollTrigger branché dessus.
// En mouvement réduit : défilement natif, aucune animation liée au défilement.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { reducedMotion } from './dom.ts';

gsap.registerPlugin(ScrollTrigger);
export { gsap, ScrollTrigger };

export function smoothScroll(): Lenis | null {
  if (reducedMotion()) return null;
  const lenis = new Lenis({ duration: 1.15, easing: (t: number) => 1 - Math.pow(1 - t, 4), touchMultiplier: 1.4 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  return lenis;
}

/**
 * Titre révélé ligne par ligne : chaque ligne (élément .l) monte dans son propre masque, une seule fois.
 * Les lignes sont écrites à la main dans le HTML (pas de découpe automatique qui casserait les mots).
 */
export function revealLines(el: Element, o: { delay?: number; trigger?: Element | null } = {}) {
  const lines = el.querySelectorAll<HTMLElement>('.l > span');
  if (reducedMotion()) return gsap.set(lines, { yPercent: 0 });
  gsap.set(lines, { yPercent: 135 });   // sous la boîte de ligne, jambages compris
  return gsap.to(lines, {
    yPercent: 0, duration: 1.3, ease: 'expo.out', stagger: 0.11, delay: o.delay ?? 0,
    scrollTrigger: o.trigger === null ? undefined : { trigger: o.trigger ?? el, start: 'top 78%', once: true },
  });
}
