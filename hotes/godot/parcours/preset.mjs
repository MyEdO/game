// LE PARCOURS D'UN PRESET DE PERSONNAGE.
import { attendreLAtelier, choisirDansLaListe, cliquerAmene } from '../pilotage/atelier.mjs'
import { DOSSIER_SERVI, atelier, clic, geste, molette, noter, o, session } from '../pilotage/seance.mjs'
import { chargerAssets, chargerEvaluateur } from '../asset/charger.mjs'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { CRAN_DE_MOLETTE, capturer, cliquerBouton, enHauteDefinition } from '../pilotage/gestes.mjs'

/** Les vues capturées par le parcours `preset` : le lacet de l'orbite, en radians depuis la face (trois quarts, profil,
 *  dos, puis de nouveau la face), et, pour le gros plan, le zoom avant à fond. */
const VUES_DU_PRESET = [['face', 0], ['trois-quarts', -Math.PI / 4], ['profil', -Math.PI / 2], ['dos', Math.PI], ['gros-plan', 0, true]]
/** Les crans de molette qui portent l'orbite de son cadre à son zoom minimal, où le zoom se borne
 *  (`MiseEnPage.echelle_zoomee`) : plus qu'il n'en faut, un cran de trop n'y change rien. */
const CRANS_DU_ZOOM_MINIMAL = 20
/** Le point de la scène de l'atelier, hors du panneau, où la molette zoome et autour duquel glisse l'orbite. */
const SCENE_DE_L_ATELIER = { surface: 'canvas', x: 850, y: 360 }
/** La course d'un glissé de l'orbite, en pixels, centrée sur `SCENE_DE_L_ATELIER` : elle tient entre le panneau, qui
 *  prend le mouvement de la souris, et le bord de la fenêtre. */
const COURSE_DE_L_ORBITE = 400
/** Chaque élément de la composition (`composition.montes`) monté dans la scène (`montes` et `lignes` de l'atelier), ses
 *  GLB lus : une capture plus tôt montre les premiers objets seuls. */
const TOUT_EST_MONTE = `JSON.stringify(a.composition.montes.filter((m) => m.element).map((m) => m.element).sort())
  === JSON.stringify([...Object.values(a.montes), ...Object.values(a.lignes)].sort())`
/** Les radians de lacet par pixel d'un glissé de l'orbite (`MiseEnPage.RADIANS_PAR_PIXEL`). */
const RADIANS_PAR_PIXEL = 0.005

/** L'écart relatif admis entre un compte du bilan de la pile que porte la fusion de Godot et celui de l'évaluateur : Godot
 *  quantifie les poids de peau sur 16 bits et cuit les formes par son propre calcul, ce qui déplace quelques points d'un
 *  côté à l'autre d'un seuil de la pile. */
const TOLERANCE_DE_LA_PILE = 0.01

/** La fusion de l'atelier porte la pile des couches de l'évaluateur (#3842) : le bilan que l'atelier publie (`pile`,
 *  `MontageDeComposition.pile_posee`) est, à `TOLERANCE_DE_LA_PILE` près, celui que l'évaluateur mesure
 *  (`mesures.pile`) sur les mêmes éléments montés, aux formes de la composition (`composition.morphes`). */
async function prouverLaPile() {
  await attendreLAtelier('Object.keys(a.pile).length > 0', 120000)
  const a = await atelier()
  const { fichiersDuModele } = await chargerAssets(["export { fichiersDuModele } from '/hotes/godot/asset/modeles.ts';"])
  const lu = (id) => { const f = fichiersDuModele(id); return { glb: readFileSync(join(DOSSIER_SERVI, f.glb)), manifeste: JSON.parse(readFileSync(join(DOSSIER_SERVI, f.manifeste), 'utf8')) } }
  const base = lu(a.base)
  const elements = [...Object.values(a.montes), ...Object.values(a.lignes)].map(lu)
  const { evaluer } = await chargerEvaluateur()
  const { mesures } = await evaluer({
    base: base.glb, manifeste: base.manifeste, elements: elements.map((e) => e.glb),
    couches: elements.map(({ manifeste: { couche, couvre = [], categorie } }) => (couche ? { couche, couvre, categorie } : null)),
    silhouettes: a.composition.morphes, clips: [base.manifeste.clips.repos],
  })
  noter(`pile : fusion ${JSON.stringify(a.pile)} ; évaluateur ${JSON.stringify(mesures.pile)}`)
  for (const [compte, attendu] of Object.entries(mesures.pile)) {
    assert.ok(Math.abs(a.pile[compte] - attendu) <= TOLERANCE_DE_LA_PILE * Math.max(attendu, 1 / TOLERANCE_DE_LA_PILE), `pile, ${compte} : ${a.pile[compte]} dans la fusion, ${attendu} à l'évaluateur`)
  }
  assert.ok(mesures.pile.couverts > 0, 'la tenue du preset empile des couches')
}

/** Le clip `clip` posé en pause à l'instant `instant` (s) : choisi à l'onglet Animation, mis en pause, puis avancé
 *  image par image jusqu'à l'image la plus proche, le clip bouclé. Rend l'instant posé. */
async function poserLInstant(clip, instant) {
  await cliquerBouton('Animation')
  await choisirDansLaListe('clip', clip)
  await attendreLAtelier(`a.clip === ${JSON.stringify(clip)} && a.lecture`)
  await cliquerAmene('Pause', 1)
  await attendreLAtelier('a.lecture === false')
  const { duree } = await atelier()
  assert.ok(instant <= duree, `--instant ${instant} : au plus la durée du clip ${clip}, ${duree} s`)
  const tour = (ecart) => ((ecart % duree) + duree) % duree
  const suivante = async () => { const avant = (await atelier()).instant; await cliquerAmene('Image suivante', 1); await attendreLAtelier(`a.instant !== ${avant}`); return (await atelier()).instant }
  const depart = (await atelier()).instant
  let posee = await suivante()
  const pas = tour(posee - depart)
  assert.ok(pas > 0, `l'image suivante avance le clip ${clip} : ${depart} → ${posee}`)
  while (tour(instant - posee) >= pas / 2 && tour(instant - posee) <= duree - pas / 2) posee = await suivante()
  noter(`${clip} posé à ${posee} s (demandé ${instant} s)`)
  return posee
}

/**
 * Le parcours `preset` (`--preset <id>`) : sur le dossier des modèles du projet, à deviceScaleFactor 2, la base du preset choisie
 * en tête du panneau, puis le preset à l'onglet Personnage ; le personnage composé sans erreur, chaque chose qu'il porte
 * montée dans la scène ou nommée manquante ; la fusion porte la pile des couches (#3842), au bilan de l'évaluateur
 * sur les mêmes éléments et les mêmes formes ; avec `--instant <s>`, posé au clip `--clip` à cet instant, en pause
 * (onglet Animation, image par image) ; puis capturé de face, de trois quarts, de profil et de dos (glissés au bouton
 * droit de l'orbite), enfin de face en gros plan, la molette tournée jusqu'au zoom minimal de l'orbite, qui monte
 * sa visée sur la tête : ce que le jeu montrera d'un preset.
 */
export async function parcoursPreset() {
  const preset = JSON.parse(readFileSync(new URL('../../../src/data/presets-de-personnage.json', import.meta.url), 'utf8')).find((x) => x.id === o.preset)
  assert.ok(preset, `--preset ${o.preset} : un preset de src/data/presets-de-personnage.json`)
  await enHauteDefinition()
  await cliquerBouton('Atelier')
  await attendreLAtelier('b.some((x) => x.cle === "modele/corps")', 120000)
  await choisirDansLaListe('modele/corps', 'humanoide')
  await attendreLAtelier('a.base === "humanoide"', 120000)
  await cliquerBouton('Personnage')
  await cliquerAmene(preset.label, -1)
  await attendreLAtelier(`a.composition.preset === ${JSON.stringify(preset.id)}`, 120000)
  await attendreLAtelier(TOUT_EST_MONTE, 120000)
  const a = await atelier()
  assert.deepEqual(a.erreurs, [], `${preset.label} composé sans erreur`)
  noter(`${preset.label} : montés ${a.composition.montes.filter((m) => m.element).map((m) => m.element).join(', ')} ; manquants ${a.composition.manquants.map((m) => m.label).join(', ') || 'aucun'}`)
  await prouverLaPile()
  const pose = o.instant === undefined ? '' : `-${o.clip}-${(await poserLInstant(o.clip, Number(o.instant))).toFixed(2)}s`
  let lacet = 0
  for (const [nom, cible, dePres] of VUES_DU_PRESET) {
    for (let reste = -Math.round((cible - lacet) / RADIANS_PAR_PIXEL); reste;) {
      const dx = Math.sign(reste) * Math.min(Math.abs(reste), COURSE_DE_L_ORBITE)
      const pas = Math.ceil(Math.abs(dx) / 10)
      await geste(session, { ...SCENE_DE_L_ATELIER, x: SCENE_DE_L_ATELIER.x - Math.round(dx / 2) }, { qui: `orbite ${nom}` }, clic({ bouton: 'right', trajet: Array.from({ length: pas }, (_, i) => ({ x: Math.round((dx * (i + 1)) / pas), y: 0 })) }))
      reste -= dx
    }
    lacet = cible
    if (dePres) await molette(session, SCENE_DE_L_ATELIER, -CRAN_DE_MOLETTE, { crans: CRANS_DU_ZOOM_MINIMAL })
    await capturer(`preset-${preset.id}${pose}-${nom}`)
  }
}
