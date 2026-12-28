// LES PARCOURS DE LA MAGIE ET DU SOIN.
import {
  DIGIT1,
  amenerDansLaListe,
  bouton,
  capturer,
  caseDeLaCible,
  cliquerBouton,
  cliquerCase,
  corps,
  element,
  enFocus,
  fermerLesFenetres,
  finirLeTour,
  offre,
  ouvrirLaPastilleDe,
  presserLOffre,
  zone,
} from '../pilotage/gestes.mjs'
import { attendreLaVue, marquer, noter, nouvelEcran, realKey, session, vue, waitFor } from '../pilotage/seance.mjs'
import { engagerLeCombat } from '../pilotage/monde.mjs'
import assert from 'node:assert/strict'

/**
 * Le parcours `incantation` (`--scenario magie`) : le groupe franchit la ligne d'engagement à sa case la plus proche, la liste des sorts de la Haute
 * Sorcière : le sort de l'emplacement rapide du rang 0, lu dans `combat.rapides`, armé à la touche 1 puis désarmé par elle ;
 * la liste des sorts ouverte par sa pastille, Sang de la Terre sur soi-même : son NI et sa Zone d'Effet, puis l'annulation ;
 * Fléchette amenée à la molette puis cliquée, sa cible cliquée : la fenêtre dit son NI avant et après le jet à l'Entrée ;
 * un pas de Surincantation alloué à la Portée par son bouton, puis « Appliquer » à l'Entrée passe au contre-sort du
 * mage adverse, et la fenêtre se referme.
 */
export async function parcoursIncantation() {
  await cliquerBouton('Combat')
  await waitFor(session, '!!globalThis.wfrpEcran?.cases', { timeoutMs: 120000 })
  await fermerLesFenetres()
  await engagerLeCombat()
  await attendreLaVue('!!v.projection.combat')
  await fermerLesFenetres()
  let v = await vue()
  assert.equal(zone(v, 'combat.actif')[0]?.nom, 'Aelindra, Haute Sorcière', 'la Haute Sorcière ouvre le combat')
  const sorts = zone(v, 'combat.offres').find((c) => c.id === 'offre/incantation')
  assert.ok(sorts, `les sorts de l’actif sont un choix : ${zone(v, 'combat.offres').map((c) => c.id).join(' | ')}`)
  noter(`« ${sorts.libelle} » : ${sorts.valeurs.length} sorts en ${sorts.type}`)
  await capturer('3328-j1-1-sorts')
  const [premiere] = zone(v, 'combat.rapides')
  assert.equal(premiere?.type, 'bouton', `la case du rang 0 porte un sort : ${zone(v, 'combat.rapides').map((e) => e.libelle ?? e.texte).join(' | ')}`)
  assert.equal(premiere.touche, 'rapide_1', 'sa case porte la touche de son rang')
  await realKey(session, DIGIT1)
  await attendreLaVue("v.zones['combat.rapides'][0]?.presse === true")
  v = await vue()
  assert.equal(zone(v, 'combat.offres').find((c) => c.id === 'offre/incantation').valeurs.find((b) => b.presse)?.libelle, premiere.libelle, 'la touche 1 arme le sort de sa case')
  noter(`touche 1 : ${premiere.libelle} armé, ${v.projection.combat.cibles.liste.length} cibles`)
  await realKey(session, DIGIT1)
  await attendreLaVue("v.zones['combat.rapides'][0]?.presse === false")
  noter(`touche 1 de nouveau : ${premiere.libelle} désarmé`)
  const valeurs = new Set(sorts.valeurs.map((b) => bouton(b).element))
  const amenerLeSort = async (nom) => {
    const sort = sorts.valeurs.find((b) => b.libelle === nom)
    assert.ok(sort, `${nom} est offert : ${sorts.valeurs.map((b) => b.libelle).join(', ')}`)
    const geste = bouton(sort)
    await ouvrirLaPastilleDe(sorts, geste)
    await amenerDansLaListe(geste, (b) => valeurs.has(b.element), 'la liste des sorts')
    return geste
  }
  const corpsDeLIncantation = (v, id) => element(v, 'fenetre.corps', id)
  await cliquerBouton(await amenerLeSort('Sang de la Terre'))
  await attendreLaVue('!!v.projection.fenetre')
  v = await vue()
  assert.equal(corpsDeLIncantation(v, 'sort')?.texte, 'Sang de la Terre sur soi-même')
  const zoneDEffet = corpsDeLIncantation(v, 'zone')
  assert.equal(zoneDEffet?.libelle, 'Zone')
  assert.equal(zoneDEffet?.valeur, '3 × 3 cases')
  assert.equal(corpsDeLIncantation(v, 'ni')?.texte, 'Sort · Niveau d’incantation 6')
  noter(`${corps(v)} · ${zoneDEffet.libelle} ${zoneDEffet.valeur}`)
  await capturer('4519-sang-de-la-terre')
  const annuler = zone(v, 'fenetre.gestes').find((b) => b.type === 'bouton' && b.libelle === 'Annuler')
  assert.ok(annuler, 'Sang de la Terre peut être annulé avant le jet')
  await cliquerBouton(bouton(annuler))
  await attendreLaVue('!v.projection.fenetre')

  const flechette = await amenerLeSort('Fléchette')
  await capturer('3328-j1-2-liste-ouverte')
  await cliquerBouton(flechette)
  v = await vue()
  noter(`Fléchette choisie : ${v.projection.combat.cibles.liste.length} cibles`)
  const [cible] = v.projection.combat.cibles.liste
  await cliquerCase(caseDeLaCible(v, cible))
  await attendreLaVue('!!v.projection.fenetre')
  v = await vue()
  assert.equal(corpsDeLIncantation(v, 'sort')?.texte, 'Fléchette sur Loup')
  assert.equal(corpsDeLIncantation(v, 'ni')?.texte, 'Sort · Niveau d’incantation 0')
  noter(`clic sur la case de ${cible} : ${corps(v)}`)
  await capturer('3328-j1-3-incantation')
  await marquer()
  await realKey(session, { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
  await nouvelEcran()
  v = await vue()
  assert.equal(corpsDeLIncantation(v, 'ni')?.texte, 'Sort · Niveau d’incantation 0')
  const portee = zone(v, 'fenetre.reglages').find((c) => c.libelle === 'Surincantation : Portée')
  assert.ok(portee, `le jet tombé ouvre la Surincantation : ${corps(v)} ; réglages ${zone(v, 'fenetre.reglages').map((c) => c.libelle).join(' | ')}`)
  noter(`jet à l'Entrée : ${corps(v)}`)
  await capturer('3328-j1-4-jet')
  const [, budget] = /^\d+ pas sur (\d+)$/.exec(corpsDeLIncantation(v, 'surincantation').valeur)
  await cliquerBouton(bouton(portee.valeurs[1]))
  await attendreLaVue(`v.zones['fenetre.corps'].find((e) => e.id === 'surincantation')?.valeur === '${budget - 1} pas sur ${budget}'`)
  noter(`un pas alloué à la Portée : ${budget - 1} pas sur ${budget}`)
  await capturer('3328-j1-5-surincantation')
  assert.equal(enFocus(await vue()).libelle, 'Appliquer', 'l’Entrée applique l’incantation')
  await marquer()
  await realKey(session, { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
  await nouvelEcran()
  await attendreLaVue("!v.zones['fenetre.corps'].some((e) => e.id === 'surincantation')")
  noter(`« Appliquer » : ${corps(await vue())}`)
  await fermerLesFenetres()
  await capturer('3328-j1-6-appliquee')
}

/**
 * Le parcours `soin` (`--scenario magie`) : le groupe franchit la ligne d'engagement à sa case la plus proche à l'écran, les tours passent jusqu'au Tueur, son offre
 * « Soigner » cliquée puis son patient : la fenêtre du soin nomme le patient, l'acte et le Test en choix ; le jet à
 * l'Entrée.
 */
export async function parcoursSoin() {
  await cliquerBouton('Combat')
  await waitFor(session, '!!globalThis.wfrpEcran?.cases', { timeoutMs: 120000 })
  await fermerLesFenetres()
  await engagerLeCombat()
  await attendreLaVue('!!v.projection.combat')
  await fermerLesFenetres()
  /** La main à un héros : sa barre offre la fin du tour ouverte, toute fenêtre vidée. */
  const aUnHeros = async () => {
    for (;;) {
      await attendreLaVue("!!v.projection.fenetre || v.zones['combat.offres'].flatMap((c) => c.valeurs).some((b) => b.id === 'fin-de-tour' && !b.refus)", 120000)
      if (!(await vue()).projection.fenetre) return
      await fermerLesFenetres()
    }
  }
  for (let tours = 0; (await aUnHeros(), zone(await vue(), 'combat.actif')[0]?.nom !== 'Tueur'); tours++) {
    assert.ok(tours < 5, `Le Tueur prend la main : ${zone(await vue(), 'combat.actif')[0]?.nom}`)
    await finirLeTour()
  }
  let v = await vue()
  const soigner = offre(v, 'soins')
  assert.ok(soigner && !soigner.refus, `Le Tueur soigne : ${JSON.stringify(soigner)}`)
  await presserLOffre(soigner)
  v = await vue()
  const [patient] = v.projection.combat.cibles.liste
  const ou = caseDeLaCible(v, patient)
  noter(`« Soigner » : intention ${JSON.stringify(v.projection.combat.intention)}, patients ${v.projection.combat.cibles.liste.join(', ')} ; ${patient} en ${ou.x},${ou.y},${ou.z}`)
  await cliquerCase(ou)
  noter(`clic : fenêtre ${JSON.stringify((await vue()).projection.fenetre?.cle ?? null)}`)
  await attendreLaVue("v.zones['fenetre.corps'].some((e) => e.id === 'soin')")
  v = await vue()
  noter(`clic sur la case de ${patient} : ${corps(v)} ; réglages ${zone(v, 'fenetre.reglages').map((c) => c.libelle).join(' | ')}`)
  await capturer('3328-k1-1-soin')
  await marquer()
  await realKey(session, { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
  await nouvelEcran()
  v = await vue()
  noter(`jet à l'Entrée : ${corps(v)}`)
  await capturer('3328-k1-2-jet')
}
