// LES PARCOURS DU VOYAGE.
import { amenerAuGroupe, amenerAuService, bouton, capturer, cliquerBouton, corps, element, zone } from '../pilotage/gestes.mjs'
import { attendreLaVue, marquer, noter, nouvelEcran, realKey, session, vue, waitFor } from '../pilotage/seance.mjs'
import assert from 'node:assert/strict'
import { choisirDansLaListe } from '../pilotage/atelier.mjs'

/**
 * Le parcours `voyage` (`--scenario voyage`) : l'entrée de la scène poursuivie, « Carte du monde » ouvre la carte, chaque trajet
 * et ses modes, le plan de ses lieux ; « À pied » vers Steinbruck part, les journées et la halte passent jusqu'au
 * récit de l'arrivée, puis l'écran du lieu, ses services et ses trajets.
 */
export async function parcoursVoyage() {
  await cliquerBouton('Combat')
  await waitFor(session, '!!globalThis.wfrpEcran?.cases', { timeoutMs: 120000 })
  /** Joue le geste que l'Entrée jouerait, sinon le premier bouton ouvert, sinon le jet qu'une carte du groupe attend, tant
   *  qu'une fenêtre autre que `jusqua` tient la main. */
  const avancer = async (jusqua) => {
    for (let v = await vue(), pas = 0; v.projection.fenetre && v.projection.fenetre.cle !== jusqua; v = await vue(), pas++) {
      assert.ok(pas < 80, `les fenêtres se vident jusqu'à ${jusqua} : ${corps(v)}`)
      const gestes = zone(v, 'fenetre.gestes')
      if (gestes.some((b) => b.type === 'bouton' && b.focus)) {
        await marquer()
        await realKey(session, { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
        await nouvelEcran()
        continue
      }
      const ouvert = gestes.find((b) => b.type === 'bouton' && !b.refus)
      if (!ouvert) await amenerAuGroupe('Lancer')
      await cliquerBouton(ouvert ? bouton(ouvert) : 'Lancer')
    }
  }
  await avancer()
  await cliquerBouton('Carte du monde')
  await attendreLaVue("v.projection.fenetre?.cle === 'carteDuMonde'")
  let v = await vue()
  const points = zone(v, 'fenetre.corps').find((e) => e.type === 'plan').points
  const trajets = zone(v, 'fenetre.corps').filter((e) => e.id.startsWith('trajet/'))
  noter(`carte : ${points.map((p) => `${p.nom} [${p.ton}]`).join(' | ')} ; trajets : ${trajets.map((tr) => `${tr.nom} (${tr.elements.map((x) => `${x.libelle} : ${x.valeurs.map((b) => b.libelle).join(', ')}`).join(' ; ')})`).join(' | ')}`)
  await capturer('3328-l1-1-carte')
  await cliquerBouton('À pied · 2 j')
  await attendreLaVue("v.disposition === 'voyage'")
  v = await vue()
  noter(`voyage : ${corps(v)}`)
  await capturer('3534-voyage-1-jets')
  const jets = zone(v, 'groupe.heros').flatMap((h) => h.elements).filter((e) => e.type === 'jet')
  assert.ok(jets.length > 0, `des héros ont un jet au voyage : ${zone(v, 'groupe.heros').map((h) => h.nom).join(', ')}`)
  for (const k of jets.keys()) {
    await amenerAuGroupe('Lancer')
    await cliquerBouton('Lancer')
    await attendreLaVue(`v.zones['groupe.heros'].flatMap((h) => h.elements).filter((e) => e.type === 'jet' && e.resultat).length > ${k}`)
  }
  noter(`jets tombés : ${zone(await vue(), 'groupe.heros').map((h) => `${h.nom} (${h.elements.map((e) => e.verdict ?? e.libelle).join(', ')})`).join(' | ')}`)
  await capturer('3534-voyage-2-tombes')
  await avancer('recitDeVoyage')
  await attendreLaVue("v.projection.fenetre?.cle === 'recitDeVoyage'")
  v = await vue()
  noter(`récit : ${corps(v)}`)
  await capturer('3328-l1-2-recit')
  await avancer('ecranDuLieu')
  await attendreLaVue("v.projection.fenetre?.cle === 'ecranDuLieu'")
  v = await vue()
  noter(`lieu : ${zone(v, 'fenetre.titre')[0].texte} ; ${zone(v, 'fenetre.corps').map((e) => e.nom ?? e.texte).join(' | ')}`)
  await capturer('3534-l2-lieu')
  const forge = bouton(zone(v, 'fenetre.corps').find((e) => e.id === 'service/forgeron').elements.find((e) => e.type === 'bouton'))
  await amenerAuService(v, forge)
  await cliquerBouton(forge)
  await attendreLaVue("v.projection.fenetre?.cle === 'marchand'")
  v = await vue()
  noter(`échoppe : ${zone(v, 'fenetre.corps').map((e) => `${e.id} (${(e.elements ?? []).map((b) => b.libelle).join(', ')})`).join(' | ')}`)
  await capturer('3534-echoppe-1-etal')
  const article = zone(v, 'fenetre.corps').filter((e) => e.id.startsWith('etal/')).flatMap((e) => e.elements).find((b) => !b.refus)
  await cliquerBouton(bouton(article))
  await attendreLaVue("v.zones['fenetre.corps'].find((e) => e.id === 'panier').elements.length > 1")
  noter(`panier : ${zone(await vue(), 'fenetre.corps').find((e) => e.id === 'panier').elements.map((b) => b.libelle).join(', ')}`)
  await capturer('3534-echoppe-2-panier')
}

/**
 * Le parcours `marche` (`--scenario commerce-fluvial`, #3534) : les fenêtres passées à l'Entrée, « Le lieu » ouvre l'écran du
 * lieu, son service de marché la halle (`marcheDeTerre`) et ses offres ; « Acheter » compose l'achat, « Conclure
 * l'achat » montre le lot.
 */
export async function parcoursMarche() {
  await cliquerBouton('Combat')
  await waitFor(session, '!!globalThis.wfrpEcran?.boutons', { timeoutMs: 120000 })
  /** L'Entrée tant qu'une fenêtre autre que `jusqua` tient la main. */
  const entrer = async (jusqua) => {
    for (let v = await vue(), pas = 0; v.projection.fenetre && v.projection.fenetre.cle !== jusqua; v = await vue(), pas++) {
      assert.ok(pas < 20, `l'Entrée mène à ${jusqua} : ${corps(v)}`)
      await marquer()
      await realKey(session, { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
      await nouvelEcran()
    }
  }
  await entrer()
  await cliquerBouton('Le lieu')
  await attendreLaVue("v.projection.fenetre?.cle === 'ecranDuLieu'")
  await cliquerBouton(bouton(zone(await vue(), 'fenetre.corps').find((e) => e.id === 'service/marche').elements.find((e) => e.type === 'bouton')))
  await entrer('marcheDeTerre')
  await attendreLaVue("v.projection.fenetre?.cle === 'marcheDeTerre'")
  let v = await vue()
  noter(`halle : ${zone(v, 'fenetre.corps').map((e) => `${e.id} (${(e.elements ?? []).map((x) => x.libelle ?? x.id).join(', ')})`).join(' | ')}`)
  await capturer('3534-halle-1-offres')
  await cliquerBouton('Acheter')
  await attendreLaVue("v.zones['fenetre.reglages'].some((e) => e.id === 'fenetreChoisir@marcheDeTerre#acheter')")
  await cliquerBouton('Conclure l’achat')
  await attendreLaVue("v.zones['fenetre.reglages'].some((e) => e.id === 'jetRegler@cascade#choix')")
  await cliquerBouton(bouton(zone(await vue(), 'fenetre.reglages').find((e) => e.id === 'jetRegler@cascade#choix').valeurs.at(-1)))
  await entrer('marcheDeTerre')
  await attendreLaVue("v.zones['fenetre.corps'].some((e) => e.id.startsWith('lot/'))")
  v = await vue()
  noter(`lot : ${zone(v, 'fenetre.corps').filter((e) => e.id.startsWith('lot/')).map((e) => `${e.nom} (${e.elements.map((x) => x.valeur ?? x.libelle).join(', ')})`).join(' | ')}`)
  await capturer('3534-halle-2-lot')
}

/**
 * Le parcours `repos` (`--scenario voyage`, #3328) : « Carte du monde », « À pied » part, les fenêtres passent à l'Entrée jusqu'à
 * la nuit de repos ; le couchage de Bjorn, dans la première chambre sur sa carte, passe à « Dehors », puis la nuit se clôt.
 */
export async function parcoursRepos() {
  await cliquerBouton('Combat')
  await waitFor(session, '!!globalThis.wfrpEcran?.cases', { timeoutMs: 120000 })
  /** L'Entrée tant qu'une fenêtre autre que `jusqua` tient la main. */
  const entrer = async (jusqua) => {
    for (let v = await vue(), pas = 0; v.projection.fenetre && v.projection.fenetre.cle !== jusqua; v = await vue(), pas++) {
      assert.ok(pas < 40, `l'Entrée mène à ${jusqua} : ${corps(v)}`)
      await marquer()
      await realKey(session, { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
      await nouvelEcran()
    }
  }
  await entrer()
  await cliquerBouton('Carte du monde')
  await attendreLaVue("v.projection.fenetre?.cle === 'carteDuMonde'")
  await cliquerBouton('À pied · 2 j')
  await entrer('repos')
  let v = await vue()
  noter(`repos : ${corps(v)}`)
  await capturer('3328-r1-1-nuit')
  /** Le couchage que Bjorn a pris sur sa carte, par la valeur que son geste choisit. */
  const couchageDeBjorn = (v) => element(v, 'groupe.heros', 'heros/bjorn').elements.find((x) => x.id === 'couchage').valeurs.filter((b) => b.presse).map((b) => b.jeu.args[2]).join(' ')
  assert.equal(couchageDeBjorn(v), 'chambre-1', 'Bjorn dans la première chambre, sur sa carte')
  await choisirDansLaListe(undefined, 'Dehors')
  await attendreLaVue("v.zones['groupe.heros'].find((e) => e.id === 'heros/bjorn').elements.find((x) => x.id === 'couchage').valeurs.find((b) => b.jeu.args[2] === 'dehors').presse")
  v = await vue()
  noter(`Bjorn : ${couchageDeBjorn(v)}`)
  await capturer('3328-r1-2-dehors')
  await entrer()
  noter(`après « Dormir » : ${(await vue()).disposition}`)
}
