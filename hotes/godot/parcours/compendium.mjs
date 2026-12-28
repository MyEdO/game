// LE PARCOURS DU COMPENDIUM. #4020
import { attendreALEcran, attendreLaListe, bouton, capturer, choisirLaValeur, cliquerBouton, taperDans } from '../pilotage/gestes.mjs'
import { FICHIERS_DE_L_ATELIER, depot, ecran, noter, session, waitFor } from '../pilotage/seance.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Le parcours `compendium` (#4020), servi avec une copie des fichiers de l'atelier du Compendium (`servir.mjs`, `depot`) : « Compendium » ouvre ses familles ; les talents choisis à la liste de leur famille, leur première entrée à la
 * liste des entrées, la fiche la montre ; « Modifier », le libellé tapé au formulaire de l'atelier, « Enregistrer »
 * ferme l'atelier, la fiche dit le libellé neuf et la copie du dépôt le porte ; « Fermer » rend l'accueil.
 */
export async function parcoursCompendium() {
  await cliquerBouton('Compendium')
  await waitFor(session, `(globalThis.wfrpEcran?.compendium?.zones?.['compendium.familles'] ?? []).length > 0`, { timeoutMs: 120000 })
  const zones = async () => (await ecran()).compendium.zones
  const offreLesTalents = (z) => z['compendium.categories'].find((c) => c.valeurs.some((b) => b.id === 'talents'))
  let z = await zones()
  for (const famille of z['compendium.familles'][0].valeurs) {
    if (offreLesTalents(z)) break
    await cliquerBouton(bouton(famille))
    z = await zones()
  }
  const categories = offreLesTalents(z)
  assert.ok(categories, `une famille offre les talents : ${z['compendium.familles'][0].valeurs.map((b) => b.id).join(', ')}`)
  const deroulante = (liste) => attendreLaListe({ element: `liste/${liste}` }, () => true, 'est à l’écran')
  await choisirLaValeur(await deroulante(categories.id), categories.id, categories.valeurs, 'talents', `(globalThis.wfrpEcran?.compendium?.zones['compendium.liste'] ?? []).length > 0`)
  const entrees = (await zones())['compendium.liste'][0]
  const premiere = entrees.valeurs[0]
  await choisirLaValeur(await deroulante(entrees.id), entrees.id, entrees.valeurs, premiere.id, `globalThis.wfrpEcran?.compendium?.zones['compendium.fiche'][0]?.nom === ${JSON.stringify(premiere.libelle)}`)
  noter(`les talents choisis à la liste de leur famille, « ${premiere.libelle} » montré à la fiche`)
  await capturer('compendium-fiche')
  await cliquerBouton({ element: 'bouton/modifier' })
  await waitFor(session, `((atelier) => atelier.some((el) => el.id === 'valeur/label') && !atelier.some((el) => el.texte === 'Chargement du chapitre…'))(globalThis.wfrpEcran?.compendium?.zones['compendium.atelier'] ?? [])`)
  const LIBELLE = 'Compendium'
  const champ = 'saisieTexte/valeur/label/valeur'
  const [e, saisie] = await attendreALEcran((e) => e.saisies.find((x) => x.element === champ))
  assert.ok(saisie, `le libellé au formulaire de l’atelier ; saisies : ${e.saisies.map((x) => x.element).join(' | ')}`)
  await taperDans(saisie, champ, LIBELLE)
  await cliquerBouton({ element: 'formulaire/valeur/label' })
  await waitFor(session, `globalThis.wfrpEcran?.compendium?.zones['compendium.atelier'].find((el) => el.id === 'valeur/label')?.champs.some((c) => c.valeur === ${JSON.stringify(LIBELLE)})`)
  await capturer('compendium-atelier')
  await cliquerBouton({ element: 'bouton/enregistrer' })
  await waitFor(session, `JSON.stringify(globalThis.wfrpEcran?.compendium?.zones['compendium.atelier'].map((el) => el.id)) === '["modifier","creer"]' && wfrpEcran.compendium.zones['compendium.fiche'][0]?.nom === ${JSON.stringify(LIBELLE)}`, { timeoutMs: 30000 })
  const ecrit = JSON.parse(readFileSync(join(depot, FICHIERS_DE_L_ATELIER['talents.json']), 'utf8')).find((t) => t.id === premiere.id)
  assert.equal(ecrit?.label, LIBELLE, `la copie du dépôt porte le libellé neuf de ${premiere.id}`)
  noter(`« Modifier », le libellé « ${LIBELLE} » tapé, « Enregistrer » : l’atelier fermé, la fiche et la copie du dépôt le disent`)
  await capturer('compendium-enregistre')
  await cliquerBouton({ element: 'bouton/compendium/fermer' })
  const [, accueil] = await attendreALEcran((e) => e.boutons.some((b) => b.texte === 'Compendium'))
  assert.ok(accueil, '« Fermer » rend l’accueil')
  noter('« Fermer » rend l’accueil')
}
