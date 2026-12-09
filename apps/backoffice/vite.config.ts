// Back-office : application à part (sous-domaine distinct en production), jamais liée depuis la vitrine.
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { resolve } from 'node:path';

function csp(supabase: string): Plugin {
  const host = supabase ? new URL(supabase).origin : '';
  const ws = host.replace(/^https/, 'wss');
  const policy = [
    "default-src 'self'", "script-src 'self'", "style-src 'self'", `img-src 'self' data: blob: ${host}`.trim(), "font-src 'self'",
    `connect-src 'self' ${host} ${ws}`.trim(), "frame-src 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "worker-src 'self'", 'upgrade-insecure-requests',
  ].join('; ');
  return {
    name: 'csp', apply: 'build',
    transformIndexHtml: (html) => html.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n  <meta http-equiv="Content-Security-Policy" content="${policy}">`),
  };
}
const env = loadEnv('production', resolve(import.meta.dirname, '../..'), 'VITE_');

export default defineConfig({
  base: './',
  plugins: [csp(env.VITE_SUPABASE_URL ?? '')],
  envDir: resolve(import.meta.dirname, '../..'),
  resolve: { alias: { '@core': resolve(import.meta.dirname, '../../supabase/functions/_shared/core') } },
  build: { target: 'es2022', assetsInlineLimit: 0 },
});
