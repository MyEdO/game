// LES ESSAIS ÉCARTÉS D'UN PUSH (#5041) : un essai long ne se joue que si le push touche son SUJET ; le reste de la suite
// se joue toujours. Le sujet d'un essai de projet est le dossier du projet, celui de quelques autres se déclare
// (`SUJETS`). Les TÉMOINS d'un projet se jouent à tout push. `.github/workflows/filet-de-main.yml` rejoue la suite
// entière après la fusion (`filetDuPush`, scripts/gates/filetDeMain.mjs) : un raté y rougit.
import { dossierDe, estProjet, zoneDe } from '../guards/lib/couches.mjs'
import { TETE_DE_LA_SUITE } from './partition.mjs'
import { TOOLCHAIN } from './perimetreDerivation.mjs'

/** Ce qui bâtit une maison et la juge. */
const BATI = ['src/noyau/monde/', 'src/geometry/', 'src/scenes/villes/', 'src/data/buildings.json', 'src/data/props.json', 'src/data/structures.json']

/** Les villes elles-mêmes : ce qui bâtit une maison se juge à la seule première part des secteurs. */
const VILLES = ['src/scenes/villes/']

/** Ce qui décide des champs d'un formulaire d'édition et de leur écriture. */
const FORMULAIRE = ['src/data/schemas/', 'src/noyau/codex/', 'src/noyau/edition/', 'src/hote/elements', 'src/hote/formulaire', 'src/formulaireJoue', 'scripts/guards/lib/editabilite']

/** Ce qui décide des écritures de l'éditeur de scène, de carte et de narratif. */
const EDITEUR = [...FORMULAIRE, 'src/hote/editeur', 'src/noyau/monde/scene.ts', 'src/noyau/worldMap', 'src/noyau/sceneEdit', 'src/noyau/narratifEdit', 'src/ecriture']

/** Essai → ses sujets, préfixes de chemin, quand le dossier de son projet ne le dit pas. */
export const SUJETS = Object.freeze({
  'src/compendium-field-editability-guard.test.ts': [...FORMULAIRE, 'src/hote/compendium', 'src/compendiumJoue'],
  'src/scene-field-editability-guard.test.ts': [...EDITEUR, 'src/scene-field'],
  'src/scene-field-credit-guard.test.ts': [...EDITEUR, 'src/scene-field'],
  'src/eslint-ordre-total-et-purete.test.ts': ['scripts/guards/', 'oxlint', 'src/eslint-ordre'],
  'src/hote/signalement.hors-store.test.ts': ['src/hote/signalement', 'scripts/recette/'],
  'hotes/godot/asset/element.hors-store.test.ts': ['hotes/godot/asset/', 'scripts/personnage-3d/'],
  'hotes/godot/asset/tenue.hors-store.test.ts': ['hotes/godot/asset/', 'src/data/presets-de-personnage', 'src/data/schemas/', 'scripts/personnage-3d/'],
  'hotes/texte/serveur.hors-store.test.ts': ['hotes/texte/', 'scripts/hote-texte'],
  'scripts/personnage-3d/base/sources.test.ts': ['scripts/personnage-3d/', 'hotes/godot/asset/'],
  'src/scenes/villes/interieurs-1.test.ts': BATI,
  'src/scenes/villes/interieurs-2.test.ts': VILLES,
  'src/scenes/villes/interieurs-3.test.ts': VILLES,
  'src/scenes/villes/interieurs-4.test.ts': VILLES,
  'src/scenes/villes/interieurs-5.test.ts': VILLES,
  'src/scenes/villes/interieurs-6.test.ts': VILLES,
  'src/scenes/villes/interieurs-7.test.ts': VILLES,
  'src/scenes/villes/interieurs-8.test.ts': VILLES,
  'projets/ubersreik/suites/visite.test.ts': ['projets/ubersreik/', 'hotes/immersion/', 'hotes/pions/immersion'],
})

/** Les essais longs qui jouent une partie de bout en bout de leur projet. Mesurés sur les 315 têtes rouges du 22 au
 *  27 décembre 2026 : sans eux, 18 rouges d'un projet que la tête ne touchait pas passaient ; avec eux, 2. */
export const TEMOINS = Object.freeze([
  'projets/atelier-pnj/suites/rencontre.test.ts',
  'projets/chroniques/suites/page.test.ts',
  'projets/chroniques/suites/recette.test.ts',
  'projets/lustrie/suites/accueil.test.ts',
  'projets/lustrie/suites/cycle.test.ts',
  'projets/malepierre/suites/page.test.ts',
  'projets/malepierre/suites/recette.test.ts',
  'projets/ubersreik/suites/recette.test.ts',
])

/** Le relevé qui range les essais en parties : le remettre à jour n'en change aucun. */
const DUREES = 'scripts/test/durees-de-la-suite.json'
const estOutillage = (fichier) => TOOLCHAIN.includes(fichier) || (fichier.startsWith('scripts/test/') && fichier !== DUREES)

/** Les sujets de l'essai `chemin`, `null` quand il se joue à tout push. */
const sujetsDe = (chemin) => {
  if (SUJETS[chemin]) return SUJETS[chemin]
  const zone = zoneDe(chemin)
  return zone !== null && estProjet(zone) && !TEMOINS.includes(chemin) ? [`${dossierDe(zone)}/`] : null
}

/**
 * Les essais longs (`tete`) que le diff `fichiers` écarte de la suite, triés ; aucun quand le diff est vide, inconnu, ou
 * touche l'outillage des essais (`estOutillage`). PURE.
 * @param {readonly string[]} fichiers chemins relatifs POSIX
 * @param {Readonly<Record<string, number>>} [tete]
 * @returns {string[]}
 */
export function essaisEcartes(fichiers, tete = TETE_DE_LA_SUITE) {
  if (!fichiers.length || fichiers.some(estOutillage)) return []
  return Object.keys(tete).filter((t) => {
    const sujets = sujetsDe(t)
    return sujets !== null && !fichiers.some((f) => sujets.some((s) => f.startsWith(s)))
  }).sort()
}
