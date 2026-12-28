// LE PARCOURS DES RÉGLAGES. #3009
import { FENETRE, ecran, lieu, lire, marquer, molette, noter, nouvelEcran, session, waitFor } from '../pilotage/seance.mjs'
import { FIL_DE_LA_PAGE_MS } from '../servir.mjs'
import { CRAN_DE_MOLETTE, capturer, cliquerBouton, dans, presserAuMenu, recharger } from '../pilotage/gestes.mjs'
import { attendreLeBouton, ouvrirAuGroupe } from './partie.mjs'
import assert from 'node:assert/strict'

/** La valeur de chaque préférence de confort que dit le pont, par id. */
const preferences = async () => JSON.parse(await lire(`wfrpPont.appeler('preferences')`)).preferences
/** Attend que le pont dise la préférence `id` à `valeur`. */
const attendreLaPreference = (id, valeur) =>
  waitFor(session, `JSON.parse(wfrpPont.appeler('preferences')).preferences[${JSON.stringify(id)}] === ${JSON.stringify(valeur)}`, { timeoutMs: 30000, evaluerMs: FIL_DE_LA_PAGE_MS })
/** Règle par le pont la préférence de confort `id` à `valeur`. */
const reglerLaPreference = (id, valeur) => lire(`wfrpPont.appeler('reglages', ${JSON.stringify(JSON.stringify({ type: 'preference', args: [id, valeur] }))})`)
/** Les rangs de création des gains du graphe audio de la page (`wfrpGains`, `lieu.releverLesGains`) qui valent `valeur`. */
const gainsA = async (valeur) => JSON.parse(await lire(`JSON.stringify((globalThis.wfrpGains ?? []).flatMap((g, i) => Math.abs(g.gain.value - ${valeur}) < 1e-4 ? [i] : []))`))
/**
 * Le parcours `reglages` (#3009) : « Options » du menu ouvre le panneau des réglages ; la molette, tournée sur un curseur de
 * volume, défile le panneau sans régler ce volume, jusqu'à ce que ses quatre curseurs de volume tiennent ensemble
 * dans la fenêtre (`FENETRE`, #4081) ; « Oui » des dés fixés pressé, le pont dit la
 * préférence réglée ; la page rechargée, elle revient du stockage ; « Jouer », puis « Options » de la partie : le
 * même panneau, « Non » la remet, « Fermer » rend la partie. Le volume de la musique (#3949) réglé par le pont avant
 * le rechargement : il revient du stockage et, dans la page (`lieu.releverLesGains`), un gain de son graphe audio le
 * porte au lancement ; remis à 1 par le pont, le geste du panneau y remet ce gain.
 */
export async function parcoursReglages() {
  const oui = { element: 'bouton/preference/des-fixes/true' }
  const non = { element: 'bouton/preference/des-fixes/false' }
  const BAS = 0.35
  await cliquerBouton('Options')
  await attendreLeBouton(oui.element)
  const volumes = Object.keys(await preferences()).filter((id) => id.startsWith('volume-')).map((id) => `curseur/preference/${id}`)
  assert.equal(volumes.length, 4, 'un volume par canal de son')
  const curseursDeVolume = async () => (await ecran()).curseurs.filter((c) => volumes.includes(c.element))
  const avant = await preferences()
  const curseurs = await curseursDeVolume()
  assert.deepEqual(curseurs.map((c) => c.element).sort(), [...volumes].sort(), 'les quatre curseurs de volume dans le cadre à l’ouverture du panneau')
  for (const c of curseurs) assert.ok(dans(FENETRE, [c.gauche, c.y]) && dans(FENETRE, [c.droite, c.y]), `${c.element} dans la page : ${JSON.stringify(c)}`)
  await capturer('4081-reglages-volumes')
  const [premier] = curseurs
  const tourner = async (sens) => {
    await marquer()
    await molette(session, { surface: 'canvas', x: premier.gauche, y: premier.y }, sens * CRAN_DE_MOLETTE)
    await nouvelEcran()
  }
  await tourner(1)
  const defile = (await curseursDeVolume()).find((c) => c.element === premier.element)
  assert.ok(!defile || defile.y < premier.y, `la molette sur un curseur défile le panneau : ${JSON.stringify(defile)}`)
  assert.deepEqual(await preferences(), avant, 'la molette sur un curseur ne règle rien')
  await tourner(-1)
  await attendreLeBouton(oui.element)
  assert.equal((await preferences())['des-fixes'], false, 'les dés fixés à leur défaut')
  await capturer('3009-reglages-1-au-menu')
  await cliquerBouton(oui)
  await attendreLaPreference('des-fixes', true)
  noter('« Options » au menu : les dés fixés réglés au panneau')
  await reglerLaPreference('volume-musique', BAS)
  const graphe = await lieu.releverLesGains(session)
  await recharger()
  assert.equal((await preferences())['des-fixes'], true, 'la préférence réglée revient du stockage après le rechargement de la page')
  assert.equal((await preferences())['volume-musique'], BAS, 'le volume de la musique aussi')
  const [bus, ...autres] = graphe ? await gainsA(BAS) : []
  if (graphe) assert.ok(bus !== undefined && autres.length === 0, `au lancement, un seul gain du graphe audio de la page est au volume réglé (${[bus, ...autres]})`)
  await ouvrirAuGroupe()
  await presserAuMenu('reglages')
  await attendreLeBouton(non.element)
  await capturer('3009-reglages-2-en-partie')
  await reglerLaPreference('volume-musique', 1)
  await cliquerBouton(non)
  await attendreLaPreference('des-fixes', false)
  if (graphe) {
    await waitFor(session, `Math.abs(wfrpGains[${bus}].gain.value - 1) < 1e-4`, { timeoutMs: 30000, evaluerMs: FIL_DE_LA_PAGE_MS })
    noter(`le bus de la musique (gain ${bus} de la page) : ${BAS} au lancement, 1 après le geste du panneau`)
  }
  await cliquerBouton({ element: 'bouton/fermer' })
  await waitFor(session, `!wfrpEcran.boutons.some((b) => b.element === ${JSON.stringify(non.element)})`, { timeoutMs: 30000, evaluerMs: FIL_DE_LA_PAGE_MS })
  noter('page rechargée : la préférence revenue du stockage ; « Options » de la partie la remet, « Fermer » rend la partie')
  await capturer('3009-reglages-3-ferme')
}
