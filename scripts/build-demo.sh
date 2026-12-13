#!/usr/bin/env bash
# Démo publiable sur GitHub Pages (via Quai) : vitrine à la racine, console sous un chemin non lié.
# Aucune base reliée : les deux sites tournent en mode démo, signalé à l'écran, données dans le navigateur.
# En production, la console vit sur son propre sous-domaine (voir docs/DEPLOIEMENT.md).
set -euo pipefail
cd "$(dirname "$0")/.."
CONSOLE_PATH="${CONSOLE_PATH:-console-98r1aq3x}"
export VITE_SUPABASE_URL= VITE_SUPABASE_ANON_KEY= VITE_VAPID_PUBLIC_KEY=
rm -rf demo
npx vite build apps/vitrine --outDir "$PWD/demo" --emptyOutDir --logLevel warn
npx vite build apps/backoffice --outDir "$PWD/demo/$CONSOLE_PATH" --emptyOutDir --logLevel warn
# Garde-fou : aucune clé ni adresse Supabase ne doit se retrouver dans la démo.
if grep -rqE "https://[a-z0-9]{20}\.supabase\.(co|in)|eyJhbGciOi[A-Za-z0-9_-]{20}|[sr]k_(live|test)_[A-Za-z0-9]{10}" demo; then echo "ÉCHEC : la démo contient une clé ou une adresse Supabase"; exit 1; fi
# La démo ne doit jamais apparaître dans un moteur de recherche (« aucune réservation réelle »).
printf 'User-agent: *\nDisallow: /\n' > demo/robots.txt
find demo -name '*.html' -print0 | xargs -0 grep -L 'name="robots"' | while read -r f; do
  sed -i.bak 's#<head>#<head>\n  <meta name="robots" content="noindex, nofollow">#' "$f" && rm -f "$f.bak"
done
echo "Démo prête : demo/ (console : demo/$CONSOLE_PATH/)"
