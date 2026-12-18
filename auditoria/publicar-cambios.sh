#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -lt 2 ]; then
  echo "Uso: publicar-cambios.sh \"mensaje\" ruta1 [ruta2 ...]" >&2
  exit 1
fi

MENSAJE="$1"
shift

git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"

git add "$@"
if git diff --cached --quiet; then
  echo "Sin cambios que publicar"
  exit 0
fi

git commit -m "$MENSAJE"

for intento in 1 2 3 4 5; do
  if git push origin HEAD:main; then
    echo "Publicado en el intento $intento"
    exit 0
  fi
  echo "Push rechazado (intento $intento). Actualizando con main..."
  git fetch origin main
  if ! git rebase origin/main; then
    echo "Conflicto al integrar cambios remotos. Se cancela el rebase."
    git rebase --abort || true
    exit 1
  fi
  sleep $((intento * 3))
done

echo "No se pudo publicar tras varios intentos" >&2
exit 1
