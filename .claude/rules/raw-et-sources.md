---
paths:
  - "Source/**/*.md"
  - "docs/raw/**"
  - "scripts/raw/**"
  - "scripts/source/**"
  - "src/data/raw.manifest.json"
---

# RAW, Source/ et Atlas

- Deux passages qui se contredisent se départagent sans cérémonie : la règle spécifique l'emporte sur la règle générale (l'Exténué de la Surcharge, CRB 085 l.51, sur le texte de l'État, CRB 042 l.97), et la description sur son résumé (table, appendice, rappel : Surpris, CRB 042 l.123 sur CRB 036 l.168) ; cite les deux verbatims. `user-arbitrage-preseance-specifique-et-description`
- Quand un livre B glose une règle que le livre A définit (Trait, Talent, chute, calcul), applique la définition de A sans cérémonie et cite les deux verbatims ; une glose dont la réf ne pointe pas l'entrée de A est présumée fautive. La cérémonie reste pour une règle propre à B, une lecture ambiguë de A ou un silence du RAW. Vérifie le code avant de déclarer une dette. #700 `docs/raw/4e/combat.md` (« COLLISION — LDB 15 l.82 »)
- Le guide des règles du site (`scripts/docs/guide/`) se construit de l'Atlas et du Compendium : une fiche ou une donnée se corrige, jamais la page. Chaque section `## ` de l'Atlas s'écrit pour un lecteur entre `### Règle` et `### Preuves`, au format de `regles.mjs`, comparée au livre ligne à ligne, puis se range dans `sommaire.json` : `sections`, ou `dites` si un sujet la dit déjà ou si elle ne porte aucune règle. La PR qui ajoute une section la range (`page.test.mjs`). Un terme anglais neuf va dans `termes.json`, le français d'une entrée en VO dans `vf.json`.
- Avant de citer une table de statbloc, vérifie qu'elle suit l'ordre de sa section (Compétences → Talents → Traits) et ne duplique pas la section voisine. Sinon, ou sur une contradiction interne, ouvre le PDF à la page (Read natif `pages`, ou `scripts/raw/lib/pdf-extract.py`) et cite PDF + ligne.
- Un artefact d'extraction (table dupliquée, fichier coupé, espace de coupure d'italique) se corrige DANS `Source/*.md` : vérifie au folio imprimé (`npm run raw:check-folio-continuity`), ré-ancre par `npm run raw:reanchor -- --apply` (jamais à la main), puis retire les contournements posés en aval (donnée, convention de réf, classement de garde), et corrige dans le même geste tout doc porteur du faux. `scripts/raw/reanchor.mjs`
- Toute lecture Markdown passe par `readText` (`scripts/raw/_lib.mjs`), qui normalise les fins de ligne : un parseur ancré en fin de ligne lit un fichier CRLF comme une seule section, sans erreur.
- Le doc communautaire « Fourth to Fifth Edition (rev 3) » (`https://drive.google.com/uc?export=download&id=1JG09TQJ06C7SycW5dWYFTbe66Ypfoq6Z`) est une CARTE du delta 4e→5e (#1818), jamais une source citable : re-vérifie chaque écart au `Source/` (son §11 contredit LDB 16 l.13). Il sert pour ses §19-20 (reprises d'AA et de VDM) et ses errata candidats. Ses réfs sont en pages LIVRE (folio imprimé), pas en index PDF ; il se lit par `scripts/raw/lib/pdf-extract.py` (index pypdf 0-based). Il n'a pas comparé sorts, talents, miracles ni bestiaire ligne à ligne : son silence sur ces domaines ne prouve aucune absence d'écart.
- Avant de corriger un chapitre à la main, vérifie que son livre est au format canonique (`docs/ajouter-un-livre-source.md` § 0) ; sinon le livre se ré-extrait, et la correction manuelle au PDF ne porte que sur le résidu que la chaîne canonique ne produit pas. Le texte ne se réécrit jamais ; un défaut d'extraction (tronqué, mélangé) se répare. Un défaut de format vu depuis un autre chantier se dépose en faits sur #1739, qui tranche. `user-doctrine-format-unifie-reextraction-permise`
- Un défaut dont le sens ne se lit qu'à la pièce (PDF, contexte) se traite site par site, chacun prouvé (folio ou PDF au message), en trains par zone, stock nominatif décroissant ; une bibliothèque n'absorbe que le neutre en sens (forme imprimée conservée), quelle que soit la famille de défaut, et la durée n'est pas un argument contre. `user-doctrine-objectif-propre-meme-un-par-un`
