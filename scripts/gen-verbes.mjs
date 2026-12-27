// scripts/gen-verbes.mjs — LES VERBES DE LA PARTIE et leurs paramètres (#2898 lot C), dérivés du TYPE que
// `Partie.envoyer` accepte (`partieLue`), la forme de la valeur de chaque réglage de jet (`REGLAGES`) et de chaque
// choix de fenêtre (`CHOIX`), et celle de chaque type récursif qu'une forme référence (`FORMES`) : une cible de CODE de
// `GENERATORS` (scripts/docs/build-all.mjs),
// `src/hote/verbes.generated.ts`, jamais commitée. Les hôtes du noyau y lisent les paramètres qu'ils contrôlent
// (`argumentsDuVerbe`, src/hote/geste.ts) ; le doc `docs/hote-texte.md` écrit sa table par la même lecture. Sa
// seconde cible, `src/i18n/nomsDeParametre.generated.ts`, porte les noms que les libellés `parametre.*` typent
// (src/i18n/messages/fr.ts), dans la couche que le catalogue importe.
//
//   node scripts/gen-verbes.mjs            écrit les cibles
//   node scripts/gen-verbes.mjs --check    compare sans écrire
import { tableTotale } from '../src/lib/tableTotale.ts'
import { SORTIE_VERBES as SORTIE, SORTIE_NOMS_DE_PARAMETRE } from './docs/lib/cibles-registres.mjs'
import { lancerDepuisCLI } from './docs/lib/ecriture-derives.mjs'
import { partieLue } from './docs/lib/verbesDeLaPartie.mjs'
import { parUnitesDeCode } from './guards/lib/lister.mjs'

/** En deçà de cette longueur, une forme répétée s'écrit à chaque place : la nommer coûterait autant. */
const COURTE = 120

/** L'écriture des `tables`, chaque forme longue qu'elles répètent nommée une fois : `ecrire` rend le texte d'une valeur,
 *  `partagees` celui des formes nommées, chacune après celles qu'elle cite. */
function ecritureAuxFormesPartagees(tables) {
  const texteDe = new Map(), fois = new Map()
  const compter = (v) => {
    if (typeof v !== 'object' || v === null) return
    if ('genre' in v) {
      const texte = JSON.stringify(v)
      texteDe.set(v, texte)
      fois.set(texte, (fois.get(texte) ?? 0) + 1)
      if (fois.get(texte) > 1) return
    }
    Object.values(v).forEach(compter)
  }
  tables.forEach(compter)
  const noms = new Map(), partagees = []
  const corps = (v) => Array.isArray(v) ? `[${v.map(ecrire).join(',')}]` : `{${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}:${ecrire(x)}`).join(',')}}`
  const ecrire = (v) => {
    if (typeof v !== 'object' || v === null) return JSON.stringify(v)
    const texte = texteDe.get(v)
    if (texte === undefined || texte.length < COURTE || fois.get(texte) === 1) return corps(v)
    if (!noms.has(texte)) {
      const forme = corps(v)
      noms.set(texte, `F${noms.size}`)
      partagees.push(`const ${noms.get(texte)}: Forme = ${forme};\n`)
    }
    return noms.get(texte)
  }
  return { ecrire, partagees }
}

/** Le texte de la cible : un verbe par ligne, ses paramètres en JSON ; un flux de jet par ligne, la forme de la valeur
 *  de chacun de ses réglages ; une fenêtre par ligne, la forme de la valeur de chacun de ses choix ; un type récursif
 *  par ligne, sa forme ; en tête, les formes que plusieurs lignes partagent. */
const texteDeSortie = ({ verbes, reglages, choix, formes }) => {
  const { ecrire, partagees } = ecritureAuxFormesPartagees([verbes, reglages, choix, formes])
  const lignes = (table) => Object.entries(table).map(([cle, valeur]) => `  ${JSON.stringify(cle)}: ${ecrire(valeur)},\n`).join('')
  const [lesVerbes, lesReglages, lesChoix, lesFormes] = [verbes, reglages, choix, formes].map(lignes)
  return `// GÉNÉRÉ par scripts/gen-verbes.mjs (#2898) — jamais édité, jamais commité.\n`
    + `import type { Forme, ParametreDeVerbe } from './formes';\n\n`
    + `${partagees.join('')}\n`
    + `/** Les paramètres de chaque verbe de la partie, lus du type de \`ActionsDuNoyau\`. */\n`
    + `export const VERBES: Readonly<Record<string, readonly ParametreDeVerbe[]>> = {\n`
    + lesVerbes
    + `};\n\n`
    + `/** Les noms des verbes de la partie, lus du type de \`ActionsDuNoyau\`. */\n`
    + `export const NOM_DE_VERBE = {\n`
    + lignes(tableTotale(Object.keys(verbes), (nom) => nom))
    + `} as const;\n\n`
    + `/** La forme de la valeur de chaque réglage de chaque flux de jet, lue du type de \`ReglagesDuJet\`. */\n`
    + `export const REGLAGES: Readonly<Record<string, Readonly<Record<string, Forme>>>> = {\n`
    + lesReglages
    + `};\n\n`
    + `/** La forme de la valeur de chaque choix de chaque fenêtre, lue du type de \`ChoixDesFenetres\`. */\n`
    + `export const CHOIX: Readonly<Record<string, Readonly<Record<string, Forme>>>> = {\n`
    + lesChoix
    + `};\n\n`
    + `/** La forme de chaque type récursif qu'une forme référence (\`{ genre: 'ref' }\`), par nom. */\n`
    + `export const FORMES: Readonly<Record<string, Forme>> = {\n`
    + lesFormes
    + `};\n`
}

/** Les noms de champ que la forme `f` porte, à toute profondeur, à travers les types récursifs de `formes`. */
function nomsDesChamps(f, formes, vus = new Set()) {
  switch (f.genre) {
    case 'objet': return f.champs.flatMap((c) => [c.nom, ...nomsDesChamps(c.forme, formes, vus)])
    case 'dictionnaire': return [...(f.champs ?? []).flatMap((c) => [c.nom, ...nomsDesChamps(c.forme, formes, vus)]), ...nomsDesChamps(f.valeur, formes, vus)]
    case 'tableau': return nomsDesChamps(f.element, formes, vus)
    case 'tuple': return f.elements.flatMap((e) => nomsDesChamps(e, formes, vus))
    case 'union': return f.membres.flatMap((m) => nomsDesChamps(m, formes, vus))
    case 'ref': return vus.has(f.type) ? [] : nomsDesChamps(formes[f.type], formes, new Set(vus).add(f.type))
    default: return []
  }
}

/** L'union TypeScript des chaînes `noms`, triées, une par ligne. */
const unionEcrite = (noms) => [...new Set(noms)].sort(parUnitesDeCode).map((n) => `\n  | ${JSON.stringify(n)}`).join('')

/** Le texte de la seconde cible : chaque nom de paramètre, de champ (à toute profondeur) et d'axe des verbes, réglages
 *  et choix (`NomDeParametre`), et chaque paire `<verbe>.<nom>` d'un verbe et d'un nom qu'il porte
 *  (`ParametreDuVerbe`). */
function texteDesNoms({ verbes, reglages, choix, formes }) {
  const duVerbe = Object.entries(verbes).flatMap(([verbe, parametres]) => parametres.flatMap((p) => [p.nom, ...nomsDesChamps(p.forme, formes)]).map((nom) => `${verbe}.${nom}`))
  const desAxes = [reglages, choix].flatMap((table) => Object.values(table).flatMap((axes) => Object.entries(axes).flatMap(([axe, f]) => [axe, ...nomsDesChamps(f, formes)])))
  return `// GÉNÉRÉ par scripts/gen-verbes.mjs (#3613) — jamais édité, jamais commité.\n\n`
    + `/** Chaque nom de paramètre, de champ et d'axe des verbes de la partie (\`VERBES\`, \`REGLAGES\`, \`CHOIX\`, \`FORMES\`). */\n`
    + `export type NomDeParametre =${unionEcrite([...duVerbe.map((c) => c.slice(c.indexOf('.') + 1)), ...desAxes])};\n\n`
    + `/** Chaque \`<verbe>.<nom>\` d'un verbe et d'un nom de paramètre ou de champ qu'il porte. */\n`
    + `export type ParametreDuVerbe =${unionEcrite(duVerbe)};\n`
}

/** Chaque cible de la partie `partie`, avec son texte. */
const cibles = (partie) => [[SORTIE, texteDeSortie(partie)], [SORTIE_NOMS_DE_PARAMETRE, texteDesNoms(partie)]]

/** Contrat `rendre()` de `GENERATORS` (scripts/docs/build-all.mjs) : cible → texte, sans écrire. */
export function rendre() {
  return new Map(cibles(partieLue()))
}

export function* produire() {
  const partie = partieLue()
  console.log(`gen-verbes — ${Object.keys(partie.verbes).length} verbes`)
  for (const [path, out] of cibles(partie)) {
    yield {
      out,
      path,
      staleMsg: `gen-verbes — ${path} est PÉRIMÉ (diverge du type des verbes).`,
      rerunMsg: '  → relancer `npm run gen`.',
    }
  }
}

if (import.meta.main) await lancerDepuisCLI(import.meta, produire)
