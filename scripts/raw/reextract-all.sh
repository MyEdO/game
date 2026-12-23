#!/usr/bin/env bash
# Ré-extrait à Marker (--disable_ocr, paginé) les livres dont l'id (`src/data/books.json`) est passé en
# argument, puis découpe en chapitres NN-Titre.md vers un STAGING (Source/_marker/split/<id>/ de l'arbre
# principal). NE promeut PAS (revue manuelle avant d'écraser Source/). Chemins : CLI
# `scripts/raw/pdf-de.mjs` (#1739). Lancer en arrière-plan : bash scripts/raw/reextract-all.sh <id>...
# `--tranches` (#7482) : par morceaux de 40 pages sous `<sortie Marker>/slices/<a>-<b>/`, sans rien effacer. Un
# morceau déjà écrit est sauté, donc la même commande reprend un arrêt ; un morceau absent à la fin sort en
# erreur. Seule forme admise pour un livre HORS REGISTRE (chemin `.json` de sa description, `livreExtraitDe`),
# qui s'arrête après l'extraction : sa découpe est `scripts/raw/split-livre.mjs`. Demande `pdfinfo` (poppler).
USAGE="usage : bash scripts/raw/reextract-all.sh [--tranches] <id du livre>..."
TRANCHES=""
if [ "$1" = "--tranches" ]; then TRANCHES=1; shift; fi
if [ "$#" -eq 0 ]; then echo "$USAGE"; exit 1; fi
cles=()
for cle in "$@"; do
  case "$cle" in
    *.json)
      if [ -z "$TRANCHES" ]; then echo "LIVRE HORS REGISTRE sans --tranches : $cle"; echo "$USAGE"; exit 1; fi
      cles+=("$(realpath "$cle")") || exit 1 ;;
    *) cles+=("$cle") ;;
  esac
done
cd "$(dirname "$0")/../.." || exit 1
CFG="scripts/raw/marker-paginate.json"
PAS=40

# Le `.md` non vide d'un morceau : Marker l'écrit à la fin de son run.
morceau() { find "$1" -mindepth 2 -maxdepth 2 -name "*.md" -size +0 2>/dev/null | head -1; }

# Extrait les morceaux absents de `$1` (PDF) sous `$2` ; échoue si l'un manque encore.
extraire_par_tranches() {
  local n a b dir manque=0
  n=$(pdfinfo "$1" | awk '/^Pages:/{print $2}')
  if [ -z "$n" ]; then echo "NOMBRE DE PAGES ILLISIBLE : $1"; return 1; fi
  for ((a = 0; a < n; a += PAS)); do
    b=$((a + PAS - 1)); if ((b >= n)); then b=$((n - 1)); fi
    dir="$2/$a-$b"
    if [ -n "$(morceau "$dir")" ]; then echo "morceau $a-$b présent, sauté"; continue; fi
    marker_single "$1" --output_format markdown --config_json "$CFG" --disable_ocr --page_range "$a-$b" --output_dir "$dir" --disable_image_extraction 2>&1 | tail -1
    if [ -z "$(morceau "$dir")" ]; then echo "MORCEAU MANQUANT : $a-$b"; manque=1; fi
  done
  return "$manque"
}

i=0
echecs=0
for id in "${cles[@]}"; do
  i=$((i+1))
  echo "######## [$i/$#] $id ########"
  pdf=$(node scripts/raw/pdf-de.mjs --copie-marker "$id") || { echo "PDF INDISPONIBLE: $id"; echecs=1; continue; }
  out=$(node scripts/raw/pdf-de.mjs --sortie-marker "$id") || exit 1
  if [ -n "$TRANCHES" ]; then
    md="$out/slices"
    extraire_par_tranches "$pdf" "$md" || { echo "ÉCHEC EXTRACTION: $id (relancer la même commande reprend aux morceaux absents)"; echecs=1; continue; }
    case "$id" in *.json) echo "OK $id"; continue ;; esac
  else
    rm -rf "$out"
    marker_single "$pdf" --output_format markdown --config_json "$CFG" --disable_ocr --output_dir "$out" --disable_image_extraction 2>&1 | tail -1
    md=$(find "$out" -name "*.md" | head -1)
    if [ -z "$md" ]; then echo "ÉCHEC EXTRACTION: $id"; continue; fi
  fi
  split=$(node scripts/raw/pdf-de.mjs --marker "split/$id") || exit 1
  node scripts/raw/marker-split.mjs "$id" "$md" "$split" 2>&1 | tail -3
  echo "OK $id"
done
echo "######## DRIVER TERMINÉ ########"
if [ -n "$TRANCHES" ]; then exit "$echecs"; fi
