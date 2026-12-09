// Séquence d'images pré-calculées dessinée sur un canvas (pas de 3D temps réel).
// Chargement réel suivi image par image ; sur mobile, résolution divisée par deux.
export type Sequence = { images: HTMLImageElement[]; draw(i: number): void; ready: Promise<void>; resize(): void };

const small = () => Math.min(innerWidth, innerHeight * 1.4) < 900;

export function frameUrls(root: string, dir: string, count: number, step = 1, start = 0): string[] {
  const d = small() ? `${dir}-m` : dir;
  const out: string[] = [];
  for (let i = start; i < start + count; i += step) out.push(`${root}renders/${d}/${String(i).padStart(2, '0')}.webp`);
  return out;
}

/** Charge une liste d'images ; `onProgress` reçoit la part chargée (0..1), erreurs comprises. */
export function preload(urls: string[], onProgress?: (p: number) => void): { images: HTMLImageElement[]; done: Promise<void> } {
  let n = 0;
  const images = urls.map((u) => { const im = new Image(); im.decoding = 'async'; im.src = u; return im; });
  const done = Promise.all(images.map((im) => (im.complete ? Promise.resolve() : new Promise<void>((r) => { im.onload = im.onerror = () => r(); })).then(() => {
    n++; onProgress?.(n / images.length);
  }))).then(() => undefined);
  return { images, done };
}

/** fit « contain » (objet détouré) ou « cover » (plein cadre). */
export function sequence(canvas: HTMLCanvasElement, images: HTMLImageElement[], fit: 'contain' | 'cover' = 'contain'): Sequence {
  const ctx = canvas.getContext('2d')!;
  let last = -1;
  const resize = () => {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    const i = last; last = -1; if (i >= 0) draw(i);
  };
  const draw = (i: number) => {
    i = Math.max(0, Math.min(images.length - 1, Math.round(i)));
    if (i === last) return;
    const im = images[i];
    if (!im.complete || !im.naturalWidth) return;
    last = i;
    const cw = canvas.width, ch = canvas.height, s = fit === 'contain' ? Math.min(cw / im.naturalWidth, ch / im.naturalHeight) : Math.max(cw / im.naturalWidth, ch / im.naturalHeight);
    const w = im.naturalWidth * s, h = im.naturalHeight * s;
    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(im, (cw - w) / 2, (ch - h) / 2, w, h);
  };
  resize();
  addEventListener('resize', resize);
  return { images, draw, resize, ready: Promise.resolve() };
}
