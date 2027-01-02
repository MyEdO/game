export const FACTION = 'clan-eshin'

/** L'écran du joueur que la page montre. */
export const JOUEUR = '.joueur-de-campagne:not([hidden])'
export const LANCER = `${JOUEUR} [data-id="commencer"]`
/** La scène où vit la bande, son geste qui ouvre la carte de sa semaine, et cette carte. */
export const SCENE = `${JOUEUR} .grande-scene:not([hidden])`
export const ORDRES = `${SCENE} .gs-carte[data-ouvrir="carte"]:not([data-quartier]):visible`

/** Les gestes qui mènent une fenêtre du groupe hors combat ; une bande croisée s'attaque ; une carte déjà retenue ne se represse pas. */
export const SUITE = [`${JOUEUR} .vue [data-jeu*='"attaquer"']:not(.armee):visible`, `${JOUEUR} .vue :is([data-zone], [data-place]) .plaque.armee:not(.carte)[data-jeu]:not([data-jeu*='"jetRegler"']):enabled:visible`,
  ...['jetValider', 'jetLancer', 'fenetreValider'].map((v) => `${JOUEUR} .vue [data-jeu*="${v}"]:enabled:visible`)].join(', ')

/** Une ligne du choix que la fenêtre du groupe laisse à trancher, quand rien d'autre ne la mène. */
export const CARTE = `${JOUEUR} .vue .gs-fenetre .gs-ligne[data-jeu]:visible`

/** Le geste qui passe la semaine, celui qui ferme le bilan, la fouille ou le moment lus, ou ramène au camp la bande entrée dans le quartier pris, et celui d'une fenêtre qui n'attend que d'être fermée. */
export const SEMAINE = `${SCENE} [data-semaine-passer]:not([aria-disabled="true"]):visible`
export const LUE = `${SCENE} :is([data-bilan-lu], [data-fouille-lue], [data-moment-lu], .gs-de-la-semaine [data-jeu*="passerChezSoi"]):visible`
export const FERMER = `${JOUEUR} .vue [data-jeu*="fenetreFermer"]:enabled:visible`

/** Tire l'entropie des pages de `contexte` (`src/hote/entropie.ts`) d'une suite à la graine `graine` : la même partie à
 *  chaque passage. */
export const tirerSous = (contexte, graine) => contexte.addInitScript((g) => { let n = g; Math.random = () => (n = n * 16807 % 2147483647) / 2147483647 }, graine)

/** Règle à l'écran titre la cadence de combat à `cadence`, chaque geste pressé par `clic`. */
export async function reglerLaCadence(clic, cadence) {
  await clic('.gs-accueil [data-id="reglages"]')
  await clic('[data-geste="section/combat"]')
  await clic(`[data-id="preference/combat-cadence/${cadence}"]`)
  await clic('[data-pause="fermer"]')
}

/** Quitte l'écran titre par son entrée `par` ; la partie s'ouvre sous le voile. */
export async function entrer(page, clic, par) {
  await clic(`.gs-au-menu [data-id="${par}"]`)
  await page.locator('.gs-au-menu').waitFor({ state: 'hidden' })
}

/** Fonde la bande de la faction `faction` : sa semaine 0 passée si elle est `due`, au niveau conseillé, les bulles du guide tues. MyEdO/game#5215 */
export async function fonderLaBande(clic, faction, due, auNiveau) {
  await clic(`${JOUEUR} .gs-offres [data-regarde="faction/${faction}"]`)
  await clic(`${JOUEUR} .gs-faction [data-id="choisir/${faction}"]`)
  if (due) await clic('.gs-guide [data-guide="passer"]')
  await auNiveau?.()
  await clic(`${JOUEUR} [data-geste="jouer-au-niveau"]`)
  await clic('.gs-guide [data-guide="passer"]')
}
