// LES PARCOURS ENTRE DEUX AVENTURES ET DE LA BATAILLE.
import { amenerDansLaListe, capturer, cliquerBouton, corps, trouver, zone } from '../pilotage/gestes.mjs'
import { attendreLaVue, ecran, geste, marquer, noter, nouvelEcran, realKey, session, sleep, vue, waitFor } from '../pilotage/seance.mjs'
import assert from 'node:assert/strict'
import { choisirDansLaListe, cliquerAmene } from '../pilotage/atelier.mjs'

/**
 * Le parcours `repit` (`--scenario bataille-de-masse`) : les dés d'Événement tombent, l'entre-deux-aventures montre un onglet par
 * héros, ses Activités restantes et la liste de l'Activité à composer, chacune fermée par sa raison ; « Revenus »
 * choisi dans la liste au clavier, « Entreprendre » ouvre son jet, lancé à l'Entrée puis appliqué : l'onglet du héros
 * compte une Activité de moins.
 */
export async function parcoursRepit() {
  await cliquerBouton('Combat')
  await waitFor(session, '!!globalThis.wfrpEcran?.boutons', { timeoutMs: 120000 })
  /** Les puces de l'onglet du premier héros, et ses Activités restantes sur celles qu'il a reçues. */
  const heros = (v) => zone(v, 'fenetre.corps').find((e) => e.type === 'entite').elements
  const puces = (v) => heros(v).filter((x) => x.type === 'puce').map((x) => x.libelle)
  const restantes = (v) => { const j = heros(v).find((x) => x.id === 'restantes'); return `${j.courant} / ${j.max}` }
  await entrerDansLInterlude()
  let v = await vue()
  noter(`répit : ${zone(v, 'fenetre.corps').find((e) => e.id === 'repit/semaines').texte} ; ${puces(v).join(' ; ')}`)
  assert.equal(restantes(v), '3 / 3')
  await capturer('3328-m1-1-repit')
  await choisirDansLaListe(undefined, 'Revenus')
  await cliquerAmene('Entreprendre', 1)
  await attendreLaVue("v.disposition === 'cascade'")
  await capturer('3328-m1-2-revenus')
  await marquer()
  await realKey(session, { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
  await nouvelEcran()
  await cliquerBouton('Appliquer')
  await attendreLaVue("v.zones['fenetre.corps'][0]?.libelle?.startsWith('Revenus de ')")
  await entrerDansLInterlude()
  v = await vue()
  assert.equal(restantes(v), '2 / 3', 'une Activité de moins')
  await capturer('3328-m1-3-repit-apres')
}

/** L'écart de deux rangées d'un choix en boutons, et le délai où la bulle du survol paraît. */
const RANGEE_DE_VALEURS = 37
const BULLE_MS = 1500
/** Les dés d'Événement à l'Entrée, tout choix qu'ils ouvrent refusé, jusqu'à l'interlude. */
async function entrerDansLInterlude() {
  for (let v = await vue(), pas = 0; v.disposition !== 'interlude'; v = await vue(), pas++) {
    assert.ok(pas < 12, `les dés d'Événement mènent à l'interlude : ${corps(v)}`)
    if (zone(v, 'fenetre.gestes').some((b) => b.type === 'bouton' && b.focus)) {
      await marquer()
      await realKey(session, { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
      await nouvelEcran()
    } else {
      await cliquerBouton('Non')
      await attendreLaVue("v.zones['fenetre.gestes'].some((b) => b.type === 'bouton' && b.focus)")
    }
  }
}

/**
 * Le parcours `ouvrage` (`--scenario entre-deux-aventures`) : les dés d'Événement tombent ; dans l'onglet du forgeron,
 * « Artisanat » choisi dans la liste de l'Activité, puis le deuxième ouvrage ouvert et l'Atout « Solide » dans les leurs,
 * « Entreprendre » l'engage : l'ouvrage ne s'offre plus, l'Artisanat en cours se poursuit ; dans l'onglet du graveur,
 * « Graver une rune » montre ses objets et ses runes, la fermée avec sa raison, puis engage la gravure (#7464).
 */
export async function parcoursOuvrage() {
  await cliquerBouton('Combat')
  await waitFor(session, '!!globalThis.wfrpEcran?.boutons', { timeoutMs: 120000 })
  await entrerDansLInterlude()
  await capturer('3328-o1-1-forgeron')
  /** « Entreprendre » amené à l'écran dans l'onglet qui défile, puis cliqué. */
  const entreprendre = async () => {
    await amenerDansLaListe('Entreprendre', (b) => b.choix, "l'onglet du héros")
    await cliquerBouton('Entreprendre')
  }
  /** Les éléments de l'onglet du forgeron. */
  const durin = async () => zone(await vue(), 'fenetre.corps').find((e) => e.id === 'repit/durin').elements
  await choisirDansLaListe(undefined, 'Artisanat')
  await capturer('3328-o1-2-composition')
  const ouvrage = (await durin()).find((x) => x.id === 'ouvrage').valeurs.filter((v) => !v.refus)[1].libelle
  await choisirDansLaListe(undefined, ouvrage)
  await choisirDansLaListe(undefined, 'Solide')
  await entreprendre()
  await attendreLaVue("!v.zones['fenetre.corps'].find((e) => e.id === 'repit/durin').elements.some((x) => x.id === 'ouvrage')")
  noter(`ouvrage engagé : ${ouvrage} ; l'Artisanat se poursuit : ${(await durin()).find((x) => x.id === 'pratiquer').refus ?? 'ouvert'}`)
  await capturer('3328-o1-3-ouvrage-engage')

  /** Les éléments de l'onglet du graveur. */
  const snorri = async () => zone(await vue(), 'fenetre.corps').find((e) => e.id === 'repit/snorri').elements
  /** Le bouton fermé à `rangs` rangées du bouton ouvert `voisin`, survolé et capturé sous `nom`, sa raison en bulle. */
  const montrerLaRaison = async (voisin, rangs, nom) => {
    const { x, y } = trouver((await ecran()).boutons, voisin)
    await geste(session, { surface: 'canvas', x, y: y + rangs * RANGEE_DE_VALEURS }, { qui: `le bouton fermé près de ${voisin}` }, (p, emettre) => emettre('souris', { type: 'mouseMoved', x: p.x, y: p.y }))
    await sleep(BULLE_MS)
    await capturer(nom)
  }
  const onglet = { onglet: zone(await vue(), 'fenetre.corps').find((e) => e.id === 'repit/snorri').nom }
  await amenerDansLaListe(onglet, (b) => b.choix, "l'onglet du héros", -1)
  await cliquerBouton(onglet)
  await choisirDansLaListe(undefined, 'Graver une rune')
  const fermee = async (axe, libelle) => (await snorri()).find((x) => x.id === axe).valeurs.find((v) => v.libelle === libelle).refus
  assert.match(await fermee('objet', 'Hache naine'), /plus de 3 runes/, "l'objet plein dit sa raison")
  await montrerLaRaison('Marteau nain', 1, '7464-1-objets')
  await cliquerBouton('Marteau nain')
  await attendreLaVue("v.zones['fenetre.corps'].find((e) => e.id === 'repit/snorri').elements.some((x) => x.id === 'ajouterLaQualite')")
  const runes = (await snorri()).find((x) => x.id === 'ajouterLaQualite')
  noter(`${runes.libelle} : ${runes.valeurs.map((v) => `${v.libelle}${v.refus ? ` (${v.refus})` : ''}`).join(' ; ')}`)
  assert.match(await fermee('ajouterLaQualite', 'Rune de Pierre'), /ni sa forme ni sa matière/, 'la rune fermée dit sa raison')
  await montrerLaRaison('Rune maîtresse de Bris', runes.valeurs.findIndex((v) => v.refus) - runes.valeurs.findIndex((v) => !v.refus), '7464-2-runes')
  await cliquerBouton('Rune maîtresse de Bris')
  await capturer('7464-3-composition')
  await entreprendre()
  await attendreLaVue("!v.zones['fenetre.corps'].find((e) => e.id === 'repit/snorri').elements.some((x) => x.id === 'ajouterLaQualite')")
  noter(`gravure engagée : ${JSON.stringify((await snorri()).find((x) => x.id === 'chantier'))}`)
  await capturer('7464-4-gravure-engagee')
}

/**
 * Le parcours `bataille` (`--scenario bataille-de-masse`) : l'interlude clos, la bataille montre ses armées et les Scènes du
 * Round ; un héros posté à la première Scène à postes, « Résoudre » en ouvre le Test
 * opposé, chaque jet lancé à l'Entrée puis validé : la Scène se ferme ; le Test spectaculaire ouvre
 * l'entre-deux-Rounds, « Round suivant » le Round 2.
 */
export async function parcoursBataille() {
  await cliquerBouton('Combat')
  await waitFor(session, '!!globalThis.wfrpEcran?.boutons', { timeoutMs: 120000 })
  await entrerDansLInterlude()
  await cliquerBouton('Clore l’interlude')
  await attendreLaVue("v.disposition === 'batailleDeMasse'")
  /** L'élément `id` du corps de la fenêtre. */
  const element = (v, id) => zone(v, 'fenetre.corps').find((e) => e.id === id)
  /** Les Tests de `jeteurs`, dans l'ordre, lancés à l'Entrée puis validés. */
  const jouerLesJets = async (...jeteurs) => {
    for (const jeteur of jeteurs) {
      assert.notEqual((await vue()).disposition, 'batailleDeMasse', `le Test ${jeteur} tient la main`)
      await marquer()
      await realKey(session, { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
      await nouvelEcran()
      await cliquerBouton({ element: 'bouton/jetValider@cascade' })
    }
  }
  let v = await vue()
  noter(`bataille : ${element(v, 'bataille/round').texte} ; ${zone(v, 'fenetre.corps').filter((e) => e.id.startsWith('scene/')).map((e) => e.nom).join(', ')}`)
  await capturer('3328-n1-1-bataille')
  const [scene] = zone(v, 'fenetre.corps').filter((e) => e.id.startsWith('scene/') && e.elements.some((x) => x.id === 'postes'))
  await cliquerBouton(scene.elements.find((x) => x.id === 'postes').valeurs[0].libelle)
  await attendreLaVue(`!v.zones['fenetre.corps'].find((e) => e.id === '${scene.id}').elements.find((x) => x.id === 'engager').refus`)
  await cliquerBouton('Résoudre')
  await attendreLaVue("v.disposition !== 'batailleDeMasse'")
  await capturer('3328-n1-1b-scene')
  await jouerLesJets('du héros posté', 'de l’armée ennemie')
  await attendreLaVue("v.disposition === 'batailleDeMasse'")
  v = await vue()
  assert.equal(element(v, scene.id).elements.find((x) => x.id === 'engager').refus, 'Cette Scène est déjà résolue.', `${scene.nom} se ferme`)
  await cliquerBouton('Test spectaculaire de Puissance')
  await jouerLesJets('de l’armée alliée', 'de l’armée ennemie')
  await attendreLaVue("v.zones['fenetre.corps'].some((e) => e.libelle === 'Round suivant')")
  await capturer('3328-n1-2-entre-deux-rounds')
  await cliquerBouton('Round suivant')
  await attendreLaVue("v.zones['fenetre.corps'].some((e) => e.texte === 'Round de bataille 2 / 3')")
  await capturer('3328-n1-3-round-2')
}
