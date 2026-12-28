// LE PANNEAU DE L'ÉDITEUR, sous les gestes d'une recette : ses boutons, ses listes et ses saisies amenés à la molette, son inspecteur lu et rempli.
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MANUSCRITS, depot, ecran, geste, molette, session, waitFor } from '../../pilotage/seance.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import { encoderPng } from '../../../../scripts/qc/lib/pngEncode.mjs'
import { CRAN_DE_MOLETTE, auMonde, choisirLaValeur, cliquerBouton, taperDans, trouver,  } from '../../pilotage/gestes.mjs'
import assert from 'node:assert/strict'
import { dossierDesProjetsLivres } from '../../../../scripts/guards/lib/projetsLivres.mjs'

/** La racine du dépôt, d'où se lisent ses données. */
export const racineDuDepot = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..')

/** L'éditeur publié (`wfrpEcran.editeur`) : ses zones et sa surcouche. */
export const editeur = async () => (await ecran()).editeur
/** Le bouton d'id `id` des zones de l'éditeur publié, posé seul ou parmi les valeurs d'un choix. */
export const boutonDeLEditeur = (e, id) => Object.values(e.zones).flat().flatMap((el) => (el.type === 'bouton' ? [el] : el.valeurs ?? [])).find((b) => b.id === id)

/** Écrit au chemin `chemin` une planche PNG de `cote` pixels de côté : un fond clair quadrillé de sombre tous les
 *  `pas` pixels. */
export function ecrirePlanche(chemin, cote = 400, pas = 40) {
  const data = Buffer.alloc(cote * cote * 4, 255)
  for (let y = 0; y < cote; y++) {
    for (let x = 0; x < cote; x++) data.fill(x % pas < 2 || y % pas < 2 ? 40 : 225, (y * cote + x) * 4, (y * cote + x) * 4 + 3)
  }
  writeFileSync(chemin, encoderPng({ w: cote, h: cote, data }))
}

/** Le pas d'un cran de molette sur le panneau, en pixels de défilement, relevé au premier cran qui n'en touche pas un
 *  bout : les crans suivants, tournés d'un geste, s'attendent jusqu'à la position qu'ils donnent. */
let pasDuCran = null
/** Le bouton, ou pour `sorte` `saisies` le champ, `quoi` du panneau d'outils, rendu tel que l'écran le publie : un
 *  bouton à l'écran l'est tel quel, sinon, comme un champ, il est amené au milieu du cadre du panneau par la molette
 *  sur le panneau : son point au défilement publié (`panneau`) dit les crans à tourner, d'un geste, jusqu'à ce qu'il
 *  tienne dans la moitié centrale du cadre ou que la course s'achève. */
export async function amenerAuPanneau(quoi, sorte = 'boutons') {
  for (let n = 0; ; n++) {
    const publie = await ecran()
    const { panneau } = publie
    const cible = trouver(panneau[sorte], quoi)
    assert.ok(cible, `${JSON.stringify(quoi)} au panneau ; ${sorte} : ${panneau[sorte].map((b) => b.element ?? b.texte).join(' | ')}`)
    const ecart = cible.y - (panneau.haut + panneau.bas) / 2
    const fin = Math.max(panneau.contenu - panneau.page, 0)
    const course = ecart < 0 ? panneau.valeur : fin - panneau.valeur
    const visible = trouver(publie[sorte], quoi)
    if (visible && (sorte === 'boutons' || Math.abs(ecart) <= (panneau.bas - panneau.haut) / 4 || course <= 0)) return visible
    assert.ok(n < 6 && course > 0, `${JSON.stringify(quoi)} amené par la molette au milieu du panneau : à ${Math.round(cible.y)} px, défilé de ${panneau.valeur} sur ${fin}`)
    const sens = Math.sign(ecart)
    if (!pasDuCran) {
      await molette(session, { surface: 'canvas', x: 160, y: 400 }, sens * CRAN_DE_MOLETTE)
      await waitFor(session, `globalThis.wfrpEcran?.panneau?.valeur !== ${panneau.valeur}`)
      const parcouru = Math.abs((await ecran()).panneau.valeur - panneau.valeur)
      if (parcouru < course) pasDuCran = parcouru
      continue
    }
    const crans = Math.max(1, Math.round(Math.min(Math.abs(ecart), course) / pasDuCran))
    const attendu = Math.min(Math.max(panneau.valeur + sens * crans * pasDuCran, 0), fin)
    await molette(session, { surface: 'canvas', x: 160, y: 400 }, sens * CRAN_DE_MOLETTE, { crans })
    await waitFor(session, `Math.abs(globalThis.wfrpEcran?.panneau?.valeur - ${attendu}) < 0.5`)
  }
}
export async function cliquerAuPanneau(quoi) {
  await amenerAuPanneau(quoi)
  await cliquerBouton(quoi)
}
/** La valeur `id` de la liste déroulante `liste` des options de l'outil choisie, la liste amenée sur le panneau
 *  (`choisirLaValeur`) ; l'écran attendu ensuite : la valeur pressée, sinon la condition `attendu`. */
export async function choisirALaListe(liste, id, zone = 'editeur.options', attendu = null) {
  const valeurs = (await editeur()).zones[zone].find((el) => el.id === liste).valeurs
  const fait = attendu ?? `globalThis.wfrpEcran?.editeur?.zones['${zone}'].find((el) => el.id === '${liste}')?.valeurs.find((b) => b.id === '${id}')?.presse === true`
  await choisirLaValeur(await amenerAuPanneau({ element: `liste/${liste}` }), liste, valeurs, id, fait)
}
/** Tape `texte` dans la saisie d'élément `element` (`amenerAuPanneau`), à la place du sien (`taperDans`). */
export const taper = async (element, texte) => taperDans(await amenerAuPanneau({ element }, 'saisies'), element, texte)
export const inspecte = (e, id) => e.zones['editeur.inspecteur'].find((el) => el.id === id)
/** L'inspecteur publié montre-t-il l'élément d'id `id` ? */
export const montre = (id) => `(globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'] ?? []).some((l) => l.id === '${id}')`
/** La valeur du champ `id` de l'inspecteur dont la valeur jouée satisfait `voulue`, choisie en liste ou au clic,
 *  jusqu'à l'état `attendu`. */
export async function choisirAuChamp(id, voulue, attendu) {
  const champ = inspecte(await editeur(), id)
  const valeur = champ.valeurs.find((b) => voulue(b.jeu.args[2]))
  if (champ.type === 'liste') await choisirALaListe(id, valeur.id, 'editeur.inspecteur', attendu)
  else await cliquerAuPanneau({ element: `bouton/${valeur.id}` })
  await waitFor(session, attendu, { timeoutMs: 30000 })
}
/** La saisie de texte publiée au panneau dont l'élément contient `morceau`. */
export const saisieDu = async (morceau) => (await ecran()).panneau.saisies.find((x) => x.element?.includes(morceau))
/** Les cases d'un écran publié. */
export const casesDe = (carte) => Object.keys(carte.cases).map((k) => k.split(',').map(Number))
/** Les cases de `carte` qui montrent le monde, sans repère de l'éditeur publié `e` à deux cases d'elles : aucun décor posé ne les couvre. */
export const caseLibre = (carte, e) => ([x, y]) => carte.cases[`${x},${y}`] && auMonde(carte, carte.cases[`${x},${y}`]) && !e.surcouche.reperes.some((r) => Math.abs(r.x - x) <= 2 && Math.abs(r.y - y) <= 2)
/** L'ordre des cases de `carte`, de la plus proche du centre de l'écran à la plus lointaine. */
export const duCentre = ({ cases }) => {
  const ecart = ([x, y]) => Math.hypot(cases[`${x},${y}`][0] - 800, cases[`${x},${y}`][1] - 380)
  return (a, b) => ecart(a) - ecart(b)
}
/** Les textes du dépôt jetable, un par projet manuscrit. */
export const lus = () => MANUSCRITS.map((rel) => readFileSync(join(dossierDesProjetsLivres(depot), rel), 'utf8'))
/** Le libellé de la valeur pressée du choix `id` de l'inspecteur de l'éditeur publié `e`. */
export const choisi = (e, id) => inspecte(e, id).valeurs.find((b) => b.presse).libelle
/** Glisse le pointeur de la case `de` à la case `a` de l'écran publié, bouton tenu. */
export const glisserDe = async ({ cases }, de, a, qui) => geste(session, { surface: 'canvas', x: cases[de][0], y: cases[de][1] }, { qui }, async ({ x, y }, emettre) => {
  await emettre('souris', { type: 'mouseMoved', x, y })
  await emettre('souris', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 })
  await emettre('souris', { type: 'mouseMoved', x: cases[a][0], y: cases[a][1], button: 'left', buttons: 1 })
  await emettre('souris', { type: 'mouseReleased', x: cases[a][0], y: cases[a][1], button: 'left', clickCount: 1 })
})
/** L'id du bouton qui joue la valeur `valeur` du choix `choix` de l'inspecteur (`{ type: 'valeur', args: [porteur, chemin, valeur] }`). */
export const idDeLaValeur = (e, choix, valeur) => inspecte(e, choix).valeurs.find((b) => b.jeu.args[2] === valeur).id
/** L'id de la valeur du choix `choix` qui pose la variante de discriminant `kind`. */
export const idDeLaVariante = (e, choix, kind) => inspecte(e, choix).valeurs.find((b) => b.jeu.args[2]?.kind === kind).id
/** Le pas neuf ajouté au rang `n` de la séquence du flux d'id `flux`, sa branche `kind` choisie, l'élément `attendu`
 *  montré. */
export async function ajouterLePas(flux, n, kind, attendu) {
  await cliquerAuPanneau({ element: `bouton/${flux}/etapes/ajouter` })
  await waitFor(session, montre(`${flux}/etapes/${n}/kind`))
  const e = await editeur()
  await cliquerAuPanneau({ element: `bouton/${idDeLaVariante(e, `${flux}/etapes/${n}/kind`, kind)}` })
  await waitFor(session, montre(attendu))
}
/** Le texte `texte` écrit au champ `champ` du flux d'id `flux`, sa saisie tapée puis jouée. */
export async function ecrireAuFlux(flux, champ, texte) {
  await taper(`saisieTexte/${flux}/${champ}/valeur`, texte)
  await cliquerAuPanneau({ element: `formulaire/${flux}/${champ}` })
  await waitFor(session, `globalThis.wfrpEcran?.editeur?.zones['editeur.inspecteur'].find((el) => el.id === '${flux}/${champ}')?.champs[2].valeur === ${JSON.stringify(texte)}`)
}
export async function presserTour(...ids) {
  for (const id of ids) await cliquerAuPanneau({ element: `bouton/${id}` })
}
