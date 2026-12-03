// LE LOT DES RECETTES DU PROJET CHRONIQUES (#5631), entrée de `npm run chroniques:recette` : les jeux des parcours de
// `hotes/godot/recette.mjs` qui ouvrent son contenu, de même forme que `JEUX_DU_PARCOURS`, joués en natif sur l'entrée
// du projet par `jouerLeLot` (`hotes/godot/lot-de-recettes.mjs`), en rendu réel avec `--rendu` (ses captures montrent
// l'écran), journaux et captures sous `dist/chroniques-recettes/` (ignoré par git). Rend 1 si un jeu est rouge.
import { jouerLeLot } from '../../../hotes/godot/lot-de-recettes.mjs'

/** Les jeux du lot, `{ parcours: { nom du jeu: arguments après --parcours <parcours> } }` : la carte du Reikland. */
const JEUX = {
  carte: { carte: ['--campagne', 'chroniques'] },
}

process.exitCode = await jouerLeLot(JEUX, { natif: true, rendu: process.argv.includes('--rendu'), entree: 'projets/chroniques/godot.ts', captures: 'dist/chroniques-recettes' })
