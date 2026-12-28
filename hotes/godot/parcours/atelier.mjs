// LES PARCOURS DE L'ATELIER 3D.
import { atelier, clic, ecran, evaluate, geste, marquer, noter, nouvelEcran, o, realKey, session, srv } from '../pilotage/seance.mjs'
import {
  AUCUN,
  RECHARGER,
  SONDER_LA_PAGE,
  amener,
  appels,
  attendreLAtelier,
  choisirDansLaListe,
  cliquerAmene,
  importer,
  listesDuPanneau,
  production,
} from '../pilotage/atelier.mjs'
import assert from 'node:assert/strict'
import { capturer, cliquerBouton, enHauteDefinition } from '../pilotage/gestes.mjs'
import { LISTAGE } from '../listage.mjs'
import { chargerAssets } from '../asset/charger.mjs'
import { tableTotale } from '../../../src/lib/tableTotale.ts'

/** Le nombre de requêtes du GLB de l'élément `id` (`modeles/<id>.glb`) relevées par la page. */
const requetesDuGlb = (id) =>
  evaluate(session, `performance.getEntriesByType('resource').filter((e) => new URL(e.name).pathname.endsWith(${JSON.stringify(`/modeles/${id}.glb`)})).length`)
/** Les requêtes du GLB de `elementId` et les appels `composer` relevés. */
export const releve = async (elementId) => ({ glb: await requetesDuGlb(elementId), composer: await appels('composer') })

/** L'emblème de libellé `texte` choisi dans la liste de la prise `main` (« Aucun » pour aucun), l'état publié qui le
 *  porte, ou une erreur, attendu ; aucune erreur publiée. L'id de l'emblème posé, `undefined` sous « Aucun ». */
async function choisirLEmbleme(texte) {
  await choisirDansLaListe('main/embleme', texte)
  await attendreLAtelier(`a.erreurs.length > 0 || ${texte === AUCUN ? '!("main" in a.emblemes)' : '"main" in a.emblemes'}`)
  const { erreurs, emblemes } = await atelier()
  assert.deepEqual(erreurs, [], `l’emblème « ${texte} » posé sans erreur`)
  return emblemes.main
}
/** À la prise `main`, où l'élément `elementId` monté porte une surface `blason` : la liste des emblèmes relevée, le
 *  premier puis le second posés et capturés, puis « Aucun » ; le premier reposé, ces quatre choix sans requête du GLB
 *  ni appel `composer`. Les libellés des emblèmes offerts. */
async function poserLesEmblemes(elementId) {
  await attendreLAtelier('b.some((x) => x.cle === "main/embleme")')
  assert.deepEqual((await atelier()).emblemes, {}, 'monté sans emblème')
  const offerts = (await listesDuPanneau())['main/embleme'].filter((texte) => texte !== AUCUN)
  assert.ok(offerts.length >= 2, `deux emblèmes offerts au moins : ${offerts.join(', ')}`)
  const [a, b] = offerts
  const avant = await releve(elementId)
  await choisirLEmbleme(a)
  noter(`emblème « ${a} » posé à la prise « main »`)
  await capturer('3111-1-embleme-a')
  const idB = await choisirLEmbleme(b)
  assert.deepEqual((await atelier()).emblemes, { main: idB }, 'le second emblème remplace le premier')
  noter(`emblème « ${b} » posé à sa place`)
  await capturer('3111-2-embleme-b')
  await choisirLEmbleme(AUCUN)
  noter('emblème « Aucun » : la surface rendue à son matériau')
  await choisirLEmbleme(a)
  const apres = await releve(elementId)
  const delta = { glb: apres.glb - avant.glb, composer: apres.composer - avant.composer }
  noter(`emblèmes « ${a} », « ${b} », « Aucun », « ${a} » : GLB de « ${elementId} » requis ${avant.glb} → ${apres.glb}, \`composer\` appelé ${avant.composer} → ${apres.composer}`)
  assert.deepEqual(delta, { glb: 0, composer: 0 }, 'un changement d’emblème seul ne recharge pas le GLB et ne compose pas')
  return offerts
}

/** L'id de la fiche du véhicule que le parcours `atelier` pose sans `--modeles`, et les Améliorations qu'il installe,
 *  le Sabord en tête : il change les places de tribord et de bâbord. */
const VEHICULE_DE_L_ATELIER = 'caraque'
const AMELIORATIONS_DE_L_ATELIER = ['sabord', 'figure-de-proue', 'ancre', 'nid-de-pie', 'clinfoc', 'embarcation-de-bord', 'safran', 'fourquines']
/** Les places de poste que le parcours arme d'une pièce, par clé de leur liste (`poste/<bord>/<rang>`). */
const PLACES_ARMEES = ['poste/tribord/0', 'poste/tribord/1', 'poste/babord/0', 'poste/babord/1', 'poste/proue/0']
/** Le glissé au bouton droit qui tourne l'orbite de l'atelier de trois quarts sur le véhicule. */
const TROIS_QUARTS = { x: 900, y: 360, dx: -220 }

/** Le véhicule de l'atelier publié conforme à ce que le pont compose pour son entrée (`vehicule`, appelé de la page sur
 *  la fiche, les pièces et les Améliorations demandées, la palette de la composition courante et l'emblème posé) : son
 *  élément, son emblème, les éléments de ses pièces et de ses Améliorations, et les nœuds cachés, ceux de `caches`
 *  compris, sans erreur. Le corps composé. */
async function prouverLeVehicule() {
  const a = await atelier()
  const entree = { definition: a.vehicule.definition, ...a.vehicule.demande, ...(a.composition.courante.couleurs ? { couleurs: a.composition.courante.couleurs } : {}), ...(a.vehicule.embleme ? { embleme: { id: a.vehicule.embleme } } : {}) }
  const { vehicule: corps } = JSON.parse(await evaluate(session, `wfrpPont.appeler('vehicule', ${JSON.stringify(JSON.stringify(entree))})`))
  assert.deepEqual(a.erreurs, [], 'le véhicule posé sans erreur')
  assert.deepEqual([a.vehicule.element, a.vehicule.embleme, a.vehicule.postes, a.vehicule.ameliorations], [corps.element, corps.embleme?.id ?? null, corps.postes.map((x) => x.element), corps.ameliorations.map((x) => x.element)], 'le véhicule posé est celui que le pont compose')
  assert.ok(corps.caches.every((nom) => a.vehicule.caches.includes(nom)), `les nœuds ${corps.caches.join(', ')} cachés : ${a.vehicule.caches.join(', ')}`)
  noter(`« ${corps.element} » : ${corps.postes.length} pièces de poste, ${corps.ameliorations.length} pièces d’Amélioration, emblème ${corps.embleme?.id ?? 'aucun'}, cachés ${a.vehicule.caches.join(', ') || 'aucun'} ; boîte ${a.vehicule.taille.map((x) => x.toFixed(1)).join(' × ')} m, orbite ×${a.cadre.toFixed(2)}`)
  return corps
}

/** Le bouton `quoi` du panneau de l'atelier amené à l'écran, la molette tournée vers le bas, puis vers le haut : le
 *  panneau d'un véhicule se repose à chaque corps reçu. */
async function chercher(quoi) {
  try {
    return await amener(quoi, 1)
  } catch {
    return amener(quoi, -1)
  }
}

/** L'atelier publié quand son véhicule a reçu le corps que `condition` (une expression sur `v`, le véhicule publié) attend. */
const attendreLeVehicule = (condition) => attendreLAtelier(`(() => { const v = a.vehicule; return !!v && !!(${condition}) })()`, 180000)

/** Sans `--modeles`, le véhicule dans l'atelier (#2987), sur le dossier des modèles du projet, la page à
 *  deviceScaleFactor 2 : la caraque choisie à la liste de tête « Véhicule ou engin », posée et cadrée à sa taille ; à l'onglet
 *  Équipement, une pièce à chaque place de `PLACES_ARMEES`, puis chaque Amélioration de `AMELIORATIONS_DE_L_ATELIER`
 *  installée ; une couleur à l'onglet Couleurs et un emblème sur ses voiles ; puis le Sabord retiré. À chaque étape, le
 *  véhicule publié est celui que le pont compose (`prouverLeVehicule`), capturé de trois quarts. */
async function parcoursAtelierDuVehicule() {
  await enHauteDefinition()
  await cliquerBouton('Atelier')
  await attendreLAtelier("Array.isArray(a.erreurs) && b.some((x) => x.cle === 'modele/vehicule')", 120000)
  await choisirDansLaListe('modele/vehicule', { id: VEHICULE_DE_L_ATELIER })
  await attendreLeVehicule(`v.element !== null && v.definition === ${JSON.stringify(VEHICULE_DE_L_ATELIER)}`)
  const nue = await prouverLeVehicule()
  assert.deepEqual([nue.postes, nue.ameliorations], [[], []], 'la coque nue, sans pièce ni Amélioration')
  assert.ok(Math.max(...(await atelier()).vehicule.taille) > 30 && (await atelier()).cadre > 5, 'la coque d’une trentaine de mètres cadrée à sa taille')
  await geste(session, { surface: 'canvas', x: TROIS_QUARTS.x, y: TROIS_QUARTS.y }, { qui: 'orbite de trois quarts' }, clic({ bouton: 'right', trajet: [{ x: TROIS_QUARTS.dx, y: 0 }] }))
  await capturer('2987-atelier-1-caraque-nue')

  await cliquerBouton('Équipement')
  for (const [n, cle] of PLACES_ARMEES.entries()) {
    const liste = await chercher({ cle })
    await choisirDansLaListe(cle, liste.choix.find((texte) => /moyen/i.test(texte)))
    await attendreLeVehicule(`v.postes.length === ${n + 1}`)
  }
  await prouverLeVehicule()
  await capturer('2987-atelier-2-canons-au-pont')
  for (const [n, amelioration] of AMELIORATIONS_DE_L_ATELIER.entries()) {
    await chercher({ cle: `amelioration/${amelioration}` })
    await cliquerBouton({ cle: `amelioration/${amelioration}` })
    await attendreLeVehicule(`v.demande.ameliorations.length === ${n + 1} && v.ameliorations.length > 0`)
    if (amelioration === 'sabord') {
      const corps = await prouverLeVehicule()
      assert.ok(corps.caches.includes('sans-sabord') && corps.ameliorations.some((x) => x.poste?.montre === 'ouvert'), 'le Sabord installé : le pont du canon caché, les canons aux sabords ouverts')
      await capturer('2987-atelier-3-sabords')
    }
  }
  await prouverLeVehicule()
  await capturer('2987-atelier-4-ameliorations')

  await cliquerBouton('Couleurs')
  const { nuancier } = JSON.parse(await evaluate(session, `wfrpPont.appeler('catalogues')`))
  await choisirDansLaListe('couleur/vet1', nuancier.at(-1).label)
  await attendreLeVehicule(`v.couleurs.toile === ${JSON.stringify(nuancier.at(-1).couleur.toLowerCase())}`)
  await cliquerBouton('Équipement')
  const emblemes = await chercher({ cle: 'vehicule/embleme' })
  await choisirDansLaListe('vehicule/embleme', emblemes.choix[1])
  await attendreLeVehicule('v.embleme !== null')
  await prouverLeVehicule()
  await capturer('2987-atelier-5-voiles-et-pavillon')

  await chercher({ cle: 'amelioration/sabord' })
  await cliquerBouton({ cle: 'amelioration/sabord' })
  await attendreLeVehicule(`!v.demande.ameliorations.includes('sabord') && v.caches.includes('avec-sabord')`)
  const sans = await prouverLeVehicule()
  assert.ok(sans.caches.includes('avec-sabord') && !sans.ameliorations.some((x) => x.poste), 'le Sabord retiré : ses pièces démontées, les canons rendus au pont')
  await capturer('2987-atelier-6-sabord-retire')
}

/**
 * Le parcours `atelier` : `--base` importé seul (`importer.mjs --sans-publier`) dans `--modeles`, dossier neuf servi sous
 * `modeles/` ; la base choisie à la liste de tête « Corps », aucun emplacement à l'onglet Équipement ; `--element` importé puis
 * « Recharger les modèles » : l'élément, tenu, offert par la liste de chaque prise, de chaque emplacement dont l'os le
 * porte (`osDesRigides` du listage) et de chaque emplacement où se range sa forme (`emplacementsDeRangement`), et de
 * ceux-là seuls (`CONTRAT.md`, « Atelier 3D ») ; les aides, l'élément monté puis démonté (« Aucun ») ; si une surface de `--element` porte
 * `blason: true` (#3111), deux emblèmes posés tour à tour à la prise `main`, chacun sans erreur publiée, puis
 * « Aucun » et le premier reposé, ces quatre choix sans requête du GLB de l'élément (`performance`, page) ni appel
 * `composer` de Godot (`appelerEnOctets` enveloppé, témoins : le GLB requis au montage, `modeles` appelé au premier
 * rechargement) ; puis « Aucun » : l'emblème effacé au démontage, l'élément remonté sans emblème (le défaut de la
 * composition), le premier reposé avant le rechargement (sans surface `blason`, une ligne du journal dit la preuve non
 * jouée) ; à l'onglet Animation, un clip joué, mis en pause, avancé et reculé d'une image (au clic puis à l'Entrée),
 * sa vitesse réglée ; puis `--reexport` importé à la place de la base (`importer.mjs --remplacer`), l'élément qui la
 * référence revalidé contre elle et laissé en place, « Recharger les modèles » sans relancer la page : l'empreinte
 * publiée devient celle du manifeste réimporté, l'état (clip, instant, pause, vitesse, montés, emblèmes, aides) est
 * gardé. Sans `--modeles`, le véhicule (#2987) sur le dossier des modèles du projet, à deviceScaleFactor 2 : la
 * caraque choisie à côté des bases, cadrée à sa taille, capturée de trois quarts ; un canon moyen à deux places de
 * tribord, deux de bâbord et une de proue (onglet Équipement), le Sabord installé, puis d'autres Améliorations, une
 * couleur et l'emblème de ses voiles, enfin le Sabord retiré : à chaque geste, le véhicule publié est celui que le pont
 * compose pour la même entrée (`vehicule`).
 */
export async function parcoursAtelier() {
  if (!o.modeles) return parcoursAtelierDuVehicule()
  const [p0, element, p1] = [production(o.base), production(o.element), production(o.reexport)]
  const base = p0.manifeste.base
  const elementId = element.manifeste.cle.apparence
  assert.notEqual(p0.model_sha256, p1.model_sha256, 'la réexportation change les octets de la base')
  importer(o.base, base)
  await cliquerBouton('Atelier')
  noter('menu : bouton « Atelier » cliqué')
  await attendreLAtelier(`a.base === ${JSON.stringify(base)}`, 120000)
  await choisirDansLaListe('modele/corps', base)
  let a = await atelier()
  assert.deepEqual([a.base, a.empreinte, a.erreurs], [base, p0.model_sha256, []], 'la base choisie, à l’empreinte de son import, sans erreur')
  await cliquerBouton('Équipement')
  assert.deepEqual((await ecran()).boutons.filter((b) => b.cle), [], 'sans élément indexé, aucun emplacement n’a de liste')
  noter(`base « ${base} » choisie, empreinte ${a.empreinte.slice(0, 12)} ; aucun emplacement à l’onglet Équipement`)
  await capturer('3086-a1-1-base-sans-element')

  importer(o.element, elementId)
  await evaluate(session, SONDER_LA_PAGE)
  await cliquerBouton('Outils')
  await cliquerAmene(RECHARGER, 1)
  await cliquerBouton('Équipement')
  await attendreLAtelier('b.some((x) => x.cle === "main")')
  const { osDesRigides } = await (await fetch(`${srv.url}modeles/${LISTAGE}`)).json()
  const pend = (attache) => osDesRigides[elementId].includes(attache.os)
  const tenu = Object.values(p0.manifeste.prises).some(pend)
  const { emplacementsDeRangement } = await chargerAssets(["export { emplacementsDeRangement } from '/src/noyau/index.ts';"])
  const rangements = tenu ? emplacementsDeRangement(element.manifeste.cle.apparence) : []
  const porteurs = [...Object.entries(p0.manifeste.emplacements).filter(([point, attache]) => pend(attache) || rangements.includes(point)).map(([point]) => point), ...(tenu ? Object.keys(p0.manifeste.prises) : [])]
  const listages = await appels('modeles')
  assert.ok(listages > 0, 'témoin : l’appel `modeles` de Godot au pont relevé par l’enveloppe')
  assert.ok(tenu, `l’os d’une prise porte « ${elementId} » (${osDesRigides[elementId].join(', ')}) : il est offert à la prise « main »`)
  const listes = await listesDuPanneau()
  const libelle = listes.main[1]
  const desPoints = Object.fromEntries(Object.entries(listes).filter(([cle]) => !cle.includes('/')))
  assert.deepEqual(desPoints, tableTotale(porteurs, () => [AUCUN, libelle]), `« ${elementId} » offert à chaque prise, aux emplacements dont l’os le porte et à ceux où se range sa forme`)
  noter(`« ${RECHARGER} » : « ${elementId} » (« ${libelle} ») offert aux points ${porteurs.join(', ')} (os ${osDesRigides[elementId].join(', ')}) ; les autres n’ont pas de rangée`)
  await cliquerBouton('Outils')
  for (const aide of ['Os', 'Prises']) await cliquerAmene(aide, 1)
  a = await atelier()
  assert.deepEqual(a.aides, { os: true, emplacements: false, prises: true }, 'les aides cochées sont montrées')

  await cliquerBouton('Équipement')
  const avantLeMontage = await requetesDuGlb(elementId)
  await choisirDansLaListe('main', libelle)
  await attendreLAtelier(`a.montes.main === ${JSON.stringify(elementId)}`)
  const auMontage = await requetesDuGlb(elementId)
  assert.ok(auMontage > avantLeMontage, `témoin : le GLB de « ${elementId} » requis au montage relevé par la page (${avantLeMontage} → ${auMontage})`)
  noter(`« ${elementId} » monté à la prise « main » ; témoins : GLB requis ${avantLeMontage} → ${auMontage}, \`modeles\` appelé ${listages} fois`)
  await capturer('3086-a1-2-element-monte')
  const blason = element.manifeste.surfaces.some((s) => s.blason === true)
  if (!blason) noter(`« ${elementId} » sans surface \`blason\` : preuve des emblèmes non jouée`)
  const emblemes = blason ? await poserLesEmblemes(elementId) : []
  await choisirDansLaListe('main', AUCUN, -1)
  await attendreLAtelier('!("main" in a.montes)')
  assert.deepEqual((await atelier()).emblemes, {}, 'démonter efface l’emblème')
  noter('« Aucun » : la prise « main » démontée, sans emblème')
  await choisirDansLaListe('main', libelle, -1)
  await attendreLAtelier(`a.montes.main === ${JSON.stringify(elementId)}`)
  if (emblemes.length) {
    await attendreLAtelier('b.some((x) => x.cle === "main/embleme")')
    assert.deepEqual((await atelier()).emblemes, {}, 'remonté sans emblème')
    noter(`« ${elementId} » remonté sans emblème`)
    await choisirLEmbleme(emblemes[0])
    noter(`« ${emblemes[0]} » reposé avant « ${RECHARGER} »`)
  }

  await cliquerBouton('Animation')
  await choisirDansLaListe('clip', o.clip)
  await attendreLAtelier(`a.clip === ${JSON.stringify(o.clip)} && a.lecture`)
  await cliquerAmene('Pause', 1)
  await attendreLAtelier('a.lecture === false')
  a = await atelier()
  assert.deepEqual([a.clip, a.lecture], [o.clip, false], 'la pause arrête le clip')
  const { instant: enPause, duree } = a
  const ecart = (depart, arrivee) => (((arrivee - depart) % duree) + duree) % duree
  await cliquerAmene('Image suivante', 1)
  const suivante = (await atelier()).instant
  await marquer()
  await realKey(session, { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
  await nouvelEcran()
  const encore = (await atelier()).instant
  const image = ecart(suivante, encore)
  assert.ok(ecart(enPause, suivante) > 0 && ecart(enPause, suivante) < duree / 2 && image > 0 && image < duree / 2, `chaque image suivante avance l’instant sur le clip bouclé de ${duree} s : ${enPause} → ${suivante} → ${encore}`)
  await cliquerBouton('Image précédente')
  a = await atelier()
  const precedente = a.instant
  assert.ok(Math.min(ecart(suivante, precedente), ecart(precedente, suivante)) < 1e-6, `l’image précédente revient d’une image : ${encore} → ${precedente}`)
  noter(`pause à ${enPause} s sur ${duree} s ; image suivante (clic) ${suivante}, (Entrée) ${encore}, précédente ${precedente} : une image ${image.toFixed(4)} s`)
  await cliquerAmene('×0.5', 1)
  a = await atelier()
  assert.deepEqual([a.vitesse, a.lecture, a.instant], [0.5, false, precedente], 'la vitesse se règle, la pause tient l’instant')
  await cliquerBouton('Lecture')
  await attendreLAtelier(`a.lecture && a.instant !== ${precedente}`)
  await cliquerBouton('Pause')
  await attendreLAtelier('a.lecture === false')
  const avant = await atelier()
  assert.ok(avant.instant !== precedente && avant.lecture === false, `la lecture a avancé le clip : ${precedente} → ${avant.instant}`)
  noter(`×0.5, lecture puis pause : ${avant.instant} s`)
  await capturer('3086-a1-3-clip-en-pause')

  importer(o.reexport, base, ['--remplacer'])
  noter(`« ${base} » remplacée par sa réexportation (--remplacer) : « ${elementId} », qui la référence, revalidé contre elle et laissé en place`)
  await evaluate(session, '(globalThis.recetteSansRelance = true)')
  await cliquerBouton('Outils')
  await cliquerAmene(RECHARGER, -1)
  await attendreLAtelier(`a.empreinte === ${JSON.stringify(p1.model_sha256)} && a.montes.main === ${JSON.stringify(elementId)} && a.clip !== null`, 120000)
  const apres = await atelier()
  assert.equal(await evaluate(session, 'globalThis.recetteSansRelance === true'), true, 'la page n’a pas été relancée')
  assert.ok(Math.abs(apres.instant - avant.instant) < 1e-6, `l’instant gardé : ${avant.instant} → ${apres.instant}`)
  const etat = ({ base: b, clip, lecture, vitesse, montes, emblemes: e, aides, erreurs }) => ({ b, clip, lecture, vitesse, montes, e, aides, erreurs })
  assert.deepEqual(etat(apres), etat(avant), 'clip, pause, vitesse, montés, emblèmes, aides gardés')
  noter(`« ${RECHARGER} » sans relance : empreinte ${avant.empreinte.slice(0, 12)} → ${apres.empreinte.slice(0, 12)} ; ${apres.clip} à ${apres.instant} s en pause, ×${apres.vitesse}, montés ${JSON.stringify(apres.montes)}, emblèmes ${JSON.stringify(apres.emblemes)}, aides ${JSON.stringify(apres.aides)}`)
  await capturer('3086-a1-4-reexport-recharge')
}
