/**
 * Génère docs/ecrans.md — faire un écran ou un outil avec le kit des pièces en scène (MyEdO/game#7801).
 * La part FACTUELLE est DÉRIVÉE du kit, fail-fast si un en-tête manque : les écrans déjà faits (l'en-tête de chaque
 * `hotes/kit/*DeScene.ts`) et les pièces (les fonctions exportées de `hotes/kit/piecesDeScene.ts`). La part ÉDITORIALE
 * (les couches, la page de départ, comment ajouter) vit ICI, en dur ; chaque fichier qu'elle nomme doit exister.
 *
 * Le lanceur des dérivés applique le mode `--check` en CLI et depuis `build-all.mjs`.
 *
 *   node scripts/docs/build-ecrans.mjs
 */
import { existsSync, readFileSync } from 'node:fs'
import { listerDossier } from '../guards/lib/lister.mjs'
import { lancerDepuisCLI } from './lib/ecriture-derives.mjs'

const OUTIL = 'build-ecrans'
const OUT = 'docs/ecrans.md'
const KIT = 'hotes/kit'
const PIECES = 'piecesDeScene.ts'

function abandon(msg) {
  throw new Error(`${OUTIL} — ${msg}`)
}

/** Le premier commentaire de `fichier`, d'une ligne : « TITRE (réf) : ce qu'il montre. Le reste. » */
function enTete(fichier) {
  const brut = readFileSync(`${KIT}/${fichier}`, 'utf8').match(/^\/\*\*([\s\S]*?)\*\//m)?.[1]
  const lu = brut?.replace(/^\s*\* ?/gm, ' ').replace(/\s+/g, ' ').trim().match(/^([^(]+?) \([^)]*#\d+[^)]*\) : ([^.]+)/)
  if (!lu) abandon(`${KIT}/${fichier} : l'en-tête « TITRE (ticket) : ce qu'il montre. » est absent ou illisible`)
  const [, titre, montre] = lu
  return { titre: titre[0] + titre.slice(1).toLowerCase(), montre: montre.trim() }
}

function rendu() {
  const fichiers = listerDossier(KIT).filter((f) => f.endsWith('DeScene.ts') && f !== PIECES).sort()
  const ecrans = fichiers.map((f) => ({ f, ...enTete(f) }))
  const pieces = [...readFileSync(`${KIT}/${PIECES}`, 'utf8').matchAll(/^export (?:function|const) (\w+)/gm)].map((m) => m[1]).sort()
  if (!pieces.length) abandon(`${KIT}/${PIECES} n'exporte aucune pièce`)
  const out = `# Faire un écran

> ⚠️ Fichier GÉNÉRÉ par \`node scripts/docs/build-ecrans.mjs\` (\`npm run docs:ecrans\`) — NE PAS ÉDITER À LA MAIN.
> Sources : les en-têtes de \`${KIT}/*DeScene.ts\` et les exports de \`${KIT}/${PIECES}\`.

Tout écran d'un jeu ou d'un outil se compose des **pièces en scène** du kit (\`${KIT}/\`, fichiers en \`*DeScene.ts\`,
classes \`gs-…\`). Un écran neuf n'a pas d'autre modèle, et n'écrit ni balise ni style chez lui.

## Trois couches

1. **Le projet** (\`projets/<nom>/\`) fournit des données et des mots, jamais de disposition : sa partie, ses réglages, ses
   verbes. \`Bouton\`, \`Ligne\` et \`Entite\` (\`src/hote/elements.ts\`) les portent.
2. **L'hôte** (\`src/hote/\`, puis \`hotes/pions/\`) en fait la vue d'un écran (\`VueDe…\`), monte la page et joue les gestes.
3. **Le kit** (\`${KIT}/\`) dessine cette vue. Il n'importe que des types de \`src/hote\`.

## Choisir sa page

| Ce que l'on fait | Point de départ |
|---|---|
| Un jeu avec sa partie | \`pageDeCampagne\` (\`hotes/pions/pageDeCampagne.ts\`), ses mots, ses touches et sa barre dans \`enScene\` ; exemple complet : \`projets/malepierre/page.ts\` |
| Un outil qui liste, ouvre et règle des personnages ou des rencontres | \`pageDAtelier\` (\`hotes/pions/pageDAtelier.ts\`) ; exemple : \`projets/atelier-pnj/page.ts\` |
| Un autre outil | sa page à \`hotes/pions/\`, composée des pièces ci-dessous |

Le projet construit sa page par \`construireUnePage\` (\`scripts/web/construire-une-page.mjs\`), au thème \`campagne\` ou, pour un
outil, \`atelier\`. Tout autre dossier d'écrans que \`${KIT}\` et \`hotes/pions\` lui est refusé à l'import et à la construction.

## Écrans déjà faits

Avant d'en dessiner un, chercher celui qui montre déjà la même chose. Chacun est une fonction du kit, qui reçoit sa vue.

| Fichier du kit | Écran | Ce qu'il montre |
|---|---|---|
${ecrans.map(({ f, titre, montre }) => `| \`${f}\` | ${titre} | ${montre.replaceAll('|', '\\|')} |`).join('\n')}

## Pièces

\`${KIT}/${PIECES}\` les porte toutes : ${pieces.map((p) => `\`${p}\``).join(', ')}.

- Une somme : \`argentEnPieces\` (\`hotes/kit/argent.ts\`).
- Une touche ou un outil du pied : \`COMMANDES\` (\`hotes/kit/commandes.ts\`), où une icône hors du registre ne se compile pas.
- Une icône : son dessin peint naît à \`hotes/pions/objetsPeints.ts\` ou \`hotes/pions/signesPeints.ts\`.
- Le détail : au survol (\`data-bulle\`, \`hotes/kit/survols.ts\`), jamais en phrase permanente.

## Ajouter

1. Une pièce qui manque s'ajoute à \`${PIECES}\`, ses états à la planche (\`hotes/kit/planche.ts\`), et tout écran la reçoit.
2. Un écran qui manque : sa fonction dans un fichier \`<sujet>DeScene.ts\` du kit, son en-tête « TITRE (ticket) : ce qu'il
   montre. », sa vue typée, son entrée à la table \`Gabarits\` (\`hotes/kit/gabarits.ts\`) que \`monterLeGabarit\` lit, puis sa
   pose (\`poserLEcran\`, \`hotes/kit/pose.ts\`).
3. L'écran se regarde construit, à 1280 × 720 et à 390 × 844, à côté d'un écran déjà fait (\`.claude/rules/maquettes.md\`).

**Périmètre mesuré / angles morts** — sont DÉRIVÉS à chaque génération : les ${ecrans.length} écrans, un par \`${KIT}/*DeScene.ts\`, et les
${pieces.length} exports de \`${PIECES}\` ; chaque fichier que ce texte nomme existe. Ne sont PAS mesurés : ce que dessine chaque écran (seule
la première phrase de son en-tête est lue), les états d'une pièce (\`hotes/kit/planche.ts\`), et la part éditoriale
(couches, page de départ, comment ajouter), écrite dans le script.
`
  for (const [, chemin] of out.matchAll(/`((?:src|hotes|projets|scripts|\.claude)\/[\w./-]+\.(?:ts|mjs|md))`/g)) if (!existsSync(chemin)) abandon(`« ${chemin} » introuvable (renommé ou déplacé ?)`)
  return {
    out,
    path: OUT,
    staleMsg: `docs:ecrans — ${OUT} est PÉRIMÉ (diverge des en-têtes du kit ou du script).`,
    rerunMsg: '  → relancer `npm run docs:ecrans` (dérivé jamais commité, #2203).',
    okMsg: `docs:ecrans — OK (${OUT} à jour)`,
    writeMsg: `${OUT} — ${ecrans.length} écrans, ${pieces.length} pièces.`,
  }
}

/** Contrat `rendre()` de `GENERATORS` (scripts/docs/build-all.mjs) : cible → texte, sans écrire. */
export function rendre() {
  const { path, out } = rendu()
  return new Map([[path, out]])
}

export function* produire() {
  yield rendu()
}

if (import.meta.main) await lancerDepuisCLI(import.meta, produire)
