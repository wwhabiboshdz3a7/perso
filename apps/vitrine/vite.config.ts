// Vitrine : site statique multipage. Base relative : le même build sert sur un domaine, un
// sous-dossier (démo GitHub Pages) ou Netlify / Vercel sans reconstruction.
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { resolve } from 'node:path';

const page = (p: string) => resolve(import.meta.dirname, p);

/** CSP posée à la construction seulement (le serveur de dev injecte des styles en ligne). */
function csp(supabase: string): Plugin {
  const host = supabase ? new URL(supabase).origin : '';
  const policy = [
    "default-src 'self'", "script-src 'self'", "style-src 'self'", `img-src 'self' ${host}`.trim(), "font-src 'self'",
    `connect-src 'self' ${host}`.trim(), "frame-src 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", 'upgrade-insecure-requests',
  ].join('; ');
  return {
    name: 'csp', apply: 'build',
    transformIndexHtml: (html) => html.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n  <meta http-equiv="Content-Security-Policy" content="${policy}">`),
  };
}

const env = loadEnv('production', resolve(import.meta.dirname, '../..'), 'VITE_');

export default defineConfig({
  plugins: [csp(env.VITE_SUPABASE_URL ?? '')],
  base: './',
  resolve: { alias: { '@core': resolve(import.meta.dirname, '../../supabase/functions/_shared/core') } },
  envDir: resolve(import.meta.dirname, '../..'),
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,          // aucune ressource en data: (CSP stricte)
    rollupOptions: {
      input: {
        home: page('index.html'),
        logement: page('logement/index.html'),
        reservation: page('reservation/index.html'),
        booking_en: page('en/booking/index.html'),
        sejour: page('sejour/index.html'),
        mentions: page('mentions-legales/index.html'),
        confidentialite: page('confidentialite/index.html'),
        conditions: page('conditions/index.html'),
        notfound: page('404.html'),
      },
    },
  },
});
