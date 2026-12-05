// CRÉER UN PROJET PAR LE GESTE OUTILLÉ (#5233, plan `docs/plans/2026-11-24-restructuration-multi-projets.md` L9) :
// `npm run ops:projet -- <nom> --epique <N>` pose sous `projets/<nom>/` le point d'entrée d'une partie du noyau dont la
// sauvegarde est le seul état durable et sa recette en suite, écrit la ligne du projet dans `COUCHES` (`ligneDeProjet`,
// sans ouverture), sa ligne de la table des zones de `docs/architecture.md` et sa règle d'agent
// `.claude/rules/<nom>.md`, qui renvoie au contrat commun et nomme l'épique `N` du projet (#5581). Rien d'autre.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { ast, typescript } from '../guards/lib/dialecte.mjs'

export const CHEMIN_DES_COUCHES = 'scripts/guards/lib/couches.mjs'
export const CHEMIN_DE_L_ARCHITECTURE = 'docs/architecture.md'

const NOM = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/
const EPIQUE = /^[1-9][0-9]*$/
const LIGNE_DE_PROJET = "ligneDeProjet('projets/"
const RANGEE_DE_PROJET = /^\| `[^`]+` \(`projets\/[^`]+\/`\) \| projet : .*$/gm

/** Le point d'entrée du projet `nom`. @param {string} nom */
const partieDuProjet = (nom) => `/** Le point d'entrée du projet ${nom} : sa partie du noyau, dont la sauvegarde (\`SaveGame\`) est le seul état durable. */
import { entreesDuJeu, ouvrirAuGroupe, rouvrirLaSauvegarde, type JeuOuvert, type PartieAuGroupe } from '../../src/hote/partie';
import { snapshotSave, type SaveGame } from '../../src/noyau';

/** Ce que le projet déclare à l'ouverture de sa partie : les héros qu'engage son groupe, aucun contenu de projet, aucune succession de patron, aucune réserve, aucune richesse de départ de compagnie, et sa composition, sans règle maison ni modification. */
const JEU: JeuOuvert = { tailleDuGroupe: 4, formatDuContenu: null, successionDuPatron: null, offreLesPretires: true, tientUneReserve: false, richesseDeDepartDeCompagnie: null, profilsDeCompagnie: {}, reglageDuTour: null, composition: { regles: {} } };
/** Le projet ne garde aucun héros hors de sa sauvegarde. */
const sansPersistance = (): void => {};

/** Une partie neuve aux dés de la graine \`graine\`. */
export const ouvrir = (graine: number): PartieAuGroupe => ouvrirAuGroupe(entreesDuJeu(graine, JEU.composition.regles), JEU, sansPersistance);

/** La sauvegarde de la partie \`o\`, datée de \`date\`. */
export const sauver = (o: PartieAuGroupe, date: string): SaveGame => snapshotSave(o.partie.etat(), date);

/** La partie de la sauvegarde \`save\`, rouverte aux dés que la sauvegarde a gardés. */
export const recharger = (save: SaveGame): PartieAuGroupe => rouvrirLaSauvegarde(save, JEU, sansPersistance);
`

/** La recette du projet `nom`. @param {string} nom */
const recetteDuProjet = (nom) => `import { describe, expect, it } from 'vitest';
import { exporterLaSauvegarde, lireSave } from '../../../src/noyau';
import { ouvrir, recharger, sauver } from '../partie';

const DATE = '2026-01-01T00:00:00.000Z';

describe('recette du projet ${nom}', () => {
  it('la partie jouée, sauvée puis rechargée par son point d’entrée garde son état par sa seule sauvegarde', () => {
    const o = ouvrir(1);
    expect(o.partie.envoyer({ type: 'laisserPasserLeTemps', args: [60] }).issue).toBe('appliquee');
    const avant = sauver(o, DATE);
    const lue = lireSave(exporterLaSauvegarde(avant), null);
    if (typeof lue === 'string') throw new Error(\`sauvegarde refusée : \${lue}\`);
    const rechargee = recharger(lue);
    expect(rechargee.partie.etat().tailleDuGroupe).toBe(o.partie.etat().tailleDuGroupe);
    expect(sauver(rechargee, DATE).data).toEqual({ ...avant.data, screen: 'campaign' });
  });
});
`

/** La règle d'agent du projet `nom`, d'épique `epique`. @param {string} nom @param {string} epique */
export const regleDuProjet = (nom, epique) => `---
paths:
  - "projets/${nom}/**"
---

# Projet ${nom} (\`projets/${nom}/\`)

- Contrat commun : \`.claude/rules/projets.md\`.
- Épique #${epique} (label \`projet:${nom}\`).
`

/** L'index qui suit la dernière ligne de projet de `COUCHES` (propriété dont la valeur est un appel de `ligneDeProjet`),
 *  sa virgule et son retour à la ligne, lu sur l'arbre syntaxique de `source`. @param {string} source */
function apresLaDerniereLigneDeProjet(source) {
  const ts = typescript()
  const table = ast({ rel: CHEMIN_DES_COUCHES, text: source }).statements
    .filter(ts.isVariableStatement).flatMap((s) => s.declarationList.declarations)
    .find((d) => ts.isIdentifier(d.name) && d.name.text === 'COUCHES')?.initializer
  const objet = table && ts.isCallExpression(table) ? table.arguments[0] : undefined
  const lignes = objet && ts.isObjectLiteralExpression(objet)
    ? objet.properties.filter((p) => ts.isPropertyAssignment(p) && ts.isCallExpression(p.initializer) && ts.isIdentifier(p.initializer.expression) && p.initializer.expression.text === 'ligneDeProjet')
    : []
  const derniere = lignes.at(-1)
  if (!derniere || source[derniere.end] !== ',') throw new Error(`${CHEMIN_DES_COUCHES} : aucune ligne de projet dans COUCHES`)
  return source.indexOf('\n', derniere.end) + 1
}

/**
 * Ce que le geste pose pour le projet `nom`, sans rien écrire : ses fichiers sous `projets/<nom>/`, et les sources
 * réécrites de `COUCHES` et de `docs/architecture.md`. Lève sur un nom qui n'est pas en kebab-case, une zone déjà
 * déclarée ou un projet déjà présent.
 * @param {string} nom
 * @param {string} epique
 * @param {{ couches: string, architecture: string, zones: readonly string[], present: boolean }} depot
 * @returns {{ fichiers: Record<string, string>, couches: string, architecture: string }}
 */
export function planDUnProjet(nom, epique, { couches, architecture, zones, present }) {
  if (!NOM.test(nom)) throw new Error(`projet « ${nom} » : un nom en kebab-case (${NOM})`)
  if (!EPIQUE.test(epique)) throw new Error(`projet « ${nom} » : l'épique est un numéro de ticket (${EPIQUE}), reçu « ${epique} »`)
  if (zones.includes(nom)) throw new Error(`projet « ${nom} » : la zone ${nom} existe déjà dans COUCHES`)
  if (present) throw new Error(`projet « ${nom} » : projets/${nom}/ ou .claude/rules/${nom}.md existe déjà`)
  const fin = apresLaDerniereLigneDeProjet(couches)
  const cle = /^[a-z][a-z0-9]*$/.test(nom) ? nom : `'${nom}'`
  const rangees = [...architecture.matchAll(RANGEE_DE_PROJET)]
  if (rangees.length === 0) throw new Error(`${CHEMIN_DE_L_ARCHITECTURE} : aucune rangée de projet dans la table des zones`)
  const apres = rangees.at(-1).index + rangees.at(-1)[0].length
  return {
    fichiers: {
      [`projets/${nom}/partie.ts`]: partieDuProjet(nom),
      [`projets/${nom}/suites/recette.test.ts`]: recetteDuProjet(nom),
      [`.claude/rules/${nom}.md`]: regleDuProjet(nom, epique),
    },
    couches: `${couches.slice(0, fin)}  ${cle}: ${LIGNE_DE_PROJET}${nom}'),\n${couches.slice(fin)}`,
    architecture: `${architecture.slice(0, apres)}\n| \`${nom}\` (\`projets/${nom}/\`) | projet : ${nom} | les droits d'un projet (\`DROITS_D_UN_PROJET\`) |${architecture.slice(apres)}`,
  }
}

/**
 * Pose le projet `nom`, d'épique `epique`, dans le dépôt de racine `racine` (`planDUnProjet`) ; rend les chemins écrits,
 * relatifs à `racine`.
 * @param {string} racine
 * @param {string} nom
 * @param {string} epique
 * @returns {Promise<string[]>}
 */
export async function poserLeProjet(racine, nom, epique) {
  const lire = (chemin) => readFileSync(join(racine, chemin), 'utf8')
  const { COUCHES } = await import(pathToFileURL(join(racine, CHEMIN_DES_COUCHES)).href)
  const plan = planDUnProjet(nom, epique, {
    couches: lire(CHEMIN_DES_COUCHES),
    architecture: lire(CHEMIN_DE_L_ARCHITECTURE),
    zones: Object.keys(COUCHES),
    present: existsSync(join(racine, 'projets', nom)) || existsSync(join(racine, '.claude/rules', `${nom}.md`)),
  })
  const ecrits = { ...plan.fichiers, [CHEMIN_DES_COUCHES]: plan.couches, [CHEMIN_DE_L_ARCHITECTURE]: plan.architecture }
  for (const [chemin, texte] of Object.entries(ecrits)) {
    mkdirSync(dirname(join(racine, chemin)), { recursive: true })
    writeFileSync(join(racine, chemin), texte)
  }
  return Object.keys(ecrits)
}

if (import.meta.main) {
  const [nom, option, epique, ...reste] = process.argv.slice(2)
  if (!nom || option !== '--epique' || !epique || reste.length > 0) {
    console.error('usage : npm run ops:projet -- <nom> --epique <N>')
    process.exit(2)
  }
  const racine = fileURLToPath(new URL('../../', import.meta.url))
  for (const chemin of await poserLeProjet(racine, nom, epique)) console.log(`[ops:projet] ${chemin}`)
}
