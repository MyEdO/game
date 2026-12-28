// LES RECETTES DE L'HÔTE GODOT (#2928, #3086), jouées au clic et au clavier comme un joueur, dans l'un de deux lieux
// qui portent les mêmes noms (`pilotage/`) :
// - `--natif` (#3945, `pilotage/natif.mjs`) : sans export ni navigateur, le jeu lancé sur une copie importée du projet,
//   sans rendu, son pont et son serveur dans ce processus ; `--rendu <méthode>` le lance en rendu réel sur un écran
//   virtuel, ce qu'attend un parcours qui lit l'image (`RENDUS_EN_NATIF`, `lot-de-recettes.mjs`). `--statique` s'y
//   refuse ; sans rendu, une capture se saute, notée ; `--entree <module>` y nomme l'entrée du jeu dont le pont
//   démarre (`poserLEntree`, `construire.mjs`), hors d'une préparation de lot, qui porte la sienne ;
// - `--web <export>` (`pilotage/page.mjs`) : l'export Web (`node hotes/godot/construire.mjs --export --sortie <web>`)
//   servi par `servir.mjs`, Chromium piloté sur le canevas.
// Godot publie ce que l'écran porte (`globalThis.wfrpEcran`, `pont/CONTRAT.md`, section « Écran publié ») : le texte et
// le centre de chaque bouton, le point de chaque case, l'état de l'atelier. Aucun geste ne passe par le pont : chaque
// intention part d'un clic, d'un cran de molette ou d'une frappe.
// Chaque parcours s'ouvre depuis le menu d'entrée ; ce qu'il joue se lit à sa fonction (`parcours/`), ses arguments à `JEUX_DU_PARCOURS`
// (`lot-de-recettes.mjs`). Chaque étape est assertée ; une assertion fausse, une erreur relevée par le pont (`erreursGlobales`) ou une erreur de
// console rendent un code non nul.
//
//   node hotes/godot/recette.mjs --natif --captures <dossier> [--parcours editeur] [--scenario dome] [--graine 7]
//   node hotes/godot/recette.mjs --web <dossier de l'export> --captures <dossier> [--scenario dome] [--graine 7]
//   node hotes/godot/recette.mjs --web <export> --captures <dossier> --statique
//   node hotes/godot/recette.mjs --scenario embleme-au-combat --web <export> --captures <dossier> --modeles <dossier neuf>
//     --element <production d'un élément à surface blason>
//   node hotes/godot/recette.mjs --scenario teinte-au-combat --web <export> --captures <dossier>
//   node hotes/godot/recette.mjs --natif --rendu gl_compatibility --parcours cadrages --scenario <id> --vues <fichier>
//     --captures <dossier>
//   node hotes/godot/recette.mjs --parcours atelier --web <export> --captures <dossier> --modeles <dossier neuf>
//     --base <production> --element <production> --reexport <production> [--clip Sword_Attack]
//   node hotes/godot/recette.mjs --parcours composition --web <export> --captures <dossier> --modeles <dossier neuf>
//     --base <production> --piece <production skinnée>
//   node hotes/godot/recette.mjs --parcours preset --preset sorcier [--clip <clip> --instant <s>] --web <export> --captures <dossier>
//   node hotes/godot/recette.mjs --parcours bord --scenario a-bord-de-la-caraque --web <export> --captures <dossier>
//     --route <route.json de hotes/godot/recettes/route-a-bord.hors-store.test.ts>
/**
 * Les recettes de `hotes/godot/recette.mjs` partent du menu et ne jouent aucun geste par le pont. Avec `--statique`,
 * l'export se sert tel que le site le publie, ses modèles en scènes fabriquées (section « Atelier 3D », `forme`). Le tour complet
 * clique « Combat », puis y lit où cliquer ; il observe la partie par `vue`. L'atelier (`--parcours atelier`) clique
 * « Atelier », lit ses boutons et son état dans `wfrpEcran`, et sert un dossier de modèles neuf que la recette remplit
 * par `importer.mjs --sans-publier` ; sans `--modeles`, il sert le dossier des modèles du projet et y pose un véhicule,
 * qu'il compare à la réponse de `vehicule`, appelée de la page pour l'observer. La page s'ouvre sous `?recette=1`
 * (`PontDuNoyau.en_recette`) : Godot y publie `wfrpEcran`, une image ne se dessine que si l'écran a changé, sans anticrénelage
 * multiéchantillon ; une lecture de la page n'attend plus le dessin d'une image, et un geste en attend un moins long. Un cran de molette de l'atelier attend
 * que `atelier.defilement` change, jamais une publication quelconque.
 * Le parcours des cadrages (`--parcours cadrages --vues <fichier>`) attend que le monde soit posé, le modèle de
 * chaque coque de la vue (`coques`) et la base de chaque corps dessiné (`corps`), puis prend le regard de chaque
 * vue nommée du fichier à la touche du regard, la pose par `wfrpCadrer`, écrit au journal le plan de sa couche, l'œil
 * posé marqué (`plan`), et la capture sous son nom ; les vues de la caraque sont
 * `hotes/godot/cadrages/a-bord-de-la-caraque.json`.
 * L'éditeur (`--parcours editeur`) sert un dépôt
 * jetable dont le paquet de test du commun est le projet manuscrit, clique « Éditeur », puis ses boutons, les cases de la carte et les points du
 * cadre du plan de la carte du monde (`wfrpEcran.editeur.plan`), lit son état
 * dans `wfrpEcran.editeur`, et le fichier que « Enregistrer » écrit à ce dépôt ; il amène chaque bouton et chaque champ
 * du panneau par la molette, aux crans que dit son point au défilement publié (`wfrpEcran.panneau`) ; il intercepte le choix de fichier de
 * la page (`Page.setInterceptFileChooserDialog`) et remplit l'`input[data-fichier]` d'une planche qu'il écrit.
 * En natif (`--natif`), les mêmes parcours se jouent sans export : `wfrpEcran` et `wfrpPont` vivent dans le processus de
 * la recette, chaque geste est une commande du pilote (`projet/recettes/pilote.gd`), et le choix de fichier rend le
 * chemin de la planche.
 * @contrat Écran publié
 */
import { parcoursReglages } from './parcours/reglages.mjs'
import { parcoursCombat, parcoursCritique, parcoursFin } from './parcours/combat.mjs'
import {
  parcoursBrume,
  parcoursDialogue,
  parcoursDocument,
  parcoursEtage,
  parcoursExploration,
  parcoursMeteo,
  parcoursRegards,
  parcoursRelief,
} from './parcours/exploration.mjs'
import { parcoursIncantation, parcoursSoin } from './parcours/magie.mjs'
import { parcoursMarche, parcoursRepos, parcoursVoyage } from './parcours/voyage.mjs'
import { parcoursBataille, parcoursOuvrage, parcoursRepit } from './parcours/interlude.mjs'
import { parcoursBord, parcoursCadrages, parcoursPlanche, parcoursVehicule } from './parcours/cadrages.mjs'
import { parcoursFiche, parcoursInventaire } from './parcours/fiche.mjs'
import { parcoursCampagne, parcoursCarte, parcoursCreation, parcoursPartie5e, parcoursRoster } from './parcours/partie.mjs'
import { parcoursEditeur } from './parcours/editeur.mjs'
import { parcoursCompendium } from './parcours/compendium.mjs'
import { parcoursAtelier } from './parcours/atelier.mjs'
import { parcoursComposition } from './parcours/composition.mjs'
import { parcoursPreset } from './parcours/preset.mjs'
import { parcoursMurs, parcoursVision } from './parcours/vision.mjs'
import { attendreLeMenu, depot, garde, lire, noter, o, session, srv } from './pilotage/seance.mjs'
import assert from 'node:assert/strict'
import { JEUX_DU_PARCOURS } from './lot-de-recettes.mjs'
import { chronometrer } from './construire.mjs'
import { prendreLaCapture } from './pilotage/gestes.mjs'
import { rmSync } from 'node:fs'

const PARCOURS = {
  reglages: parcoursReglages,
  combat: parcoursCombat,
  critique: parcoursCritique,
  fin: parcoursFin,
  dialogue: parcoursDialogue,
  document: parcoursDocument,
  incantation: parcoursIncantation,
  soin: parcoursSoin,
  voyage: parcoursVoyage,
  marche: parcoursMarche,
  repos: parcoursRepos,
  repit: parcoursRepit,
  ouvrage: parcoursOuvrage,
  bataille: parcoursBataille,
  exploration: parcoursExploration,
  relief: parcoursRelief,
  etage: parcoursEtage,
  regards: parcoursRegards,
  meteo: parcoursMeteo,
  vehicule: parcoursVehicule,
  cadrages: parcoursCadrages,
  bord: parcoursBord,
  brume: parcoursBrume,
  fiche: parcoursFiche,
  inventaire: parcoursInventaire,
  creation: parcoursCreation,
  campagne: parcoursCampagne,
  carte: parcoursCarte,
  roster: parcoursRoster,
  'partie-5e': parcoursPartie5e,
  editeur: parcoursEditeur,
  compendium: parcoursCompendium,
  atelier: parcoursAtelier,
  composition: parcoursComposition,
  preset: parcoursPreset,
  vision: parcoursVision,
  murs: parcoursMurs,
  planche: parcoursPlanche,
}
if (!(o.parcours in PARCOURS)) throw new Error(`--parcours ${o.parcours} : ${Object.keys(PARCOURS).join(' ou ')} attendu`)
assert.deepEqual(Object.keys(PARCOURS).filter((parcours) => !(parcours in JEUX_DU_PARCOURS)), [], 'chaque parcours déclare ses jeux au lot (`JEUX_DU_PARCOURS`)')

let echec = null
try {
  if (!o.planche) await attendreLeMenu()
  if (o.natif) await chronometrer('parcours', PARCOURS[o.parcours])
  else await PARCOURS[o.parcours]()
  const releve = JSON.parse(await lire(`wfrpPont.appeler('erreursGlobales')`))
  assert.deepEqual(releve, { ok: true, erreurs: [] }, 'aucune erreur de la page relevée par le pont')
  noter('erreursGlobales : aucune')
} catch (e) {
  echec = e
  console.error('ÉCHEC', e.message)
  try {
    noter(`état à l’échec : ${await lire(`JSON.stringify(globalThis.wfrpEcran?.[${JSON.stringify(o.parcours)}] ?? globalThis.wfrpEcran?.atelier?.composition ?? null)`)}`)
  } catch (diagnostic) {
    console.error('ÉCHEC DE LA LECTURE DE DIAGNOSTIC', diagnostic.message)
  }
  try {
    await prendreLaCapture('echec')
  } catch (diagnostic) {
    console.error('ÉCHEC DE LA CAPTURE DE DIAGNOSTIC', diagnostic.message)
  }
} finally {
  await session.close()
  const erreurs = garde.errors()
  console.log(`console : ${garde.entries.length} entrée(s), ${erreurs.length} erreur(s), ${garde.warnings().length} avertissement(s)`)
  for (const e of [...erreurs, ...garde.warnings()]) console.log(' ', e.type, e.text)
  srv.fermer()
  if (depot) rmSync(depot, { recursive: true, force: true })
}
process.exitCode = echec || garde.errors().length ? 1 : 0
