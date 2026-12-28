// LE PARCOURS DE LA COMPOSITION D'UN PERSONNAGE.
import assert from 'node:assert/strict'
import { AUCUN, COPIER, PAR_DEFAUT, RECHARGER, amener, attendreLAtelier, choisirDansLaListe, cliquerAmene, importer, production } from '../pilotage/atelier.mjs'
import { atelier, evaluate, noter, o, realKeyDown, realKeyUp, session } from '../pilotage/seance.mjs'
import { capturer, cliquerBouton, cliquerPoint, proche } from '../pilotage/gestes.mjs'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { chargerAssets } from '../asset/charger.mjs'

const horizontal = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2])

async function choisirAxe(catalogues, champ, id) {
  const axe = catalogues.axes.find((x) => x.champ === champ)
  assert.ok(axe && axe.forme !== 'plage', `sélecteur ${champ} publié`)
  const offert = id === null ? undefined : catalogues[axe.liste].find((x) => x.id === id)
  assert.ok(id === null || offert, `${id} offert sur ${champ}`)
  await choisirDansLaListe(`axe/${champ}`, offert?.label ?? AUCUN, -1)
  const courante = (await atelier()).composition.courante[champ]
  assert.equal(courante?.id ?? courante ?? null, id, `axe ${champ} choisi au clavier`)
}

/** À l'onglet Couleurs, l'emplacement de palette de la première surface de la pièce `piece` montée à la ligne `ligne`
 *  coloré de la dernière couleur du nuancier : la composition courante le porte et le matériau de cette surface la prend
 *  (`couleurs` de l'atelier publié) ; puis « Par défaut » l'en retire et rend à la surface le matériau du GLB. */
async function colorerLaPiece(catalogues, ligne, piece) {
  const { nom, palette } = piece.manifeste.surfaces[0]
  const couleur = catalogues.nuancier.at(-1)
  const emplacement = `ligne/${ligne}`
  await cliquerBouton('Couleurs')
  await choisirDansLaListe(`couleur/${palette}`, couleur.label)
  await attendreLAtelier(`a.couleurs[${JSON.stringify(emplacement)}]?.[${JSON.stringify(nom)}] === ${JSON.stringify(couleur.couleur)}`)
  let a = await atelier()
  assert.deepEqual([a.composition.courante.couleurs[palette], a.composition.palette[palette], a.erreurs], [{ id: couleur.id }, couleur.couleur, []], `couleur « ${couleur.label} » posée à « ${palette} »`)
  noter(`« ${couleur.label} » à « ${palette} » : la surface « ${nom} » de « ${ligne} » en ${couleur.couleur}`)
  await capturer('3086-r1-1c-couleur')
  await choisirDansLaListe(`couleur/${palette}`, PAR_DEFAUT, -1)
  await attendreLAtelier(`a.couleurs[${JSON.stringify(emplacement)}]?.[${JSON.stringify(nom)}] === undefined`)
  a = await atelier()
  assert.ok(!(palette in (a.composition.courante.couleurs ?? {})), `« ${PAR_DEFAUT} » retire « ${palette} » de la composition`)
  noter(`« ${PAR_DEFAUT} » à « ${palette} » : la surface « ${nom} » rendue au matériau du GLB`)
}

const OS_DU_TORSE = ['spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r']
// Quatre poses distinctes vérifient le gabarit pendant le clip courtaud.
const POSES_COURTAUDES_DISTINCTES_MINIMALES = 4
// Huit images donnent plusieurs observations du gabarit courtaud.
const IMAGES_COURTAUDES = 8
// Trois secondes laissent publier les huit images du clip courtaud.
const DELAI_COURTAUD_MS = 3000

function verifierLaPeau(a, ligne) {
  const peau = a.peaux[`ligne/${ligne}`]
  assert.ok(peau, `boîte skinnée publiée à ligne/${ligne}`)
  const torse = OS_DU_TORSE.map((nom) => {
    assert.ok(a.os[nom], `os du torse publié : ${nom}`)
    return a.os[nom]
  })
  const hauteur = Math.max(...Object.values(a.os).map((p) => p[1])) - Math.min(...Object.values(a.os).map((p) => p[1]))
  // Calibration d’ingénierie : écart sain 1,26 % de la hauteur, skin sans noms de liaison 68,7 % ; marge retenue 10 %.
  const tolerance = hauteur * 0.1
  const ecarts = peau.centre.map((v, k) => Math.max(Math.min(...torse.map((p) => p[k])) - v, v - Math.max(...torse.map((p) => p[k])), 0))
  noter(`écart torse ${ligne} : ${JSON.stringify(ecarts)} m ; maximum ${Math.max(...ecarts)} m ; hauteur ${hauteur} m ; marge ${tolerance} m (${Math.max(...ecarts) / hauteur * 100} %)`)
  for (let k = 0; k < 3; k++) {
    const min = Math.min(...torse.map((p) => p[k])) - tolerance
    const max = Math.max(...torse.map((p) => p[k])) + tolerance
    assert.ok(peau.centre[k] >= min && peau.centre[k] <= max, `skin suit le torse, axe ${k} : centre ${peau.centre[k]}, enveloppe [${min}, ${max}]`)
  }
  assert.ok(peau.taille.every((v) => Number.isFinite(v) && v > 0 && v <= hauteur), `boîte du plastron : ${JSON.stringify(peau)}`)
  const g = a.gabarit
  assert.ok(g.neutre && g.repos && g.image, 'mesures du gabarit publiées')
  proche(a.cadre, g.repos.sommet / g.neutre.sommet, 1e-4, 'cadre au gabarit')
  proche(g.image.pied, g.image.piedSansGabarit, 1e-4, 'pied à sa hauteur sans gabarit')
  assert.deepEqual(a.erreurs, [], 'pose sans erreur')
}

async function verifierLeCouplage(images, racine, manifeste, assets, reposLocal, reposMonde) {
  assert.ok(images.length > 1, 'plusieurs publications de marche')
  const premier = images[0], dernier = images.at(-1), clip = premier.clip
  proche(premier.vitesse, 2, 1e-6, 'fenêtre de couplage au cran ×2')
  assert.equal(clip, manifeste.clips.marche, 'le clip joué est celui du rôle marche')
  const vitesse = manifeste.appuis.vitesseAuSol
  assert.ok(Number.isFinite(vitesse) && vitesse > 0, 'vitesse au sol déclarée pour le clip joué')
  const fiche = await assets.evaluer({ base: readFileSync(join(o.base, production(o.base).model)), manifeste, clips: [clip] })
  const appuis = fiche.mesures.clips[0].appuis
  assert.ok(appuis?.pieds.length && appuis.pieds.every((p) => p.duree > 0), 'durées d’appui mesurées sur la base')
  const dureeDAppui = Math.max(...appuis.pieds.map((p) => p.duree))
  const glissementMax = Math.max(...appuis.pieds.map((p) => p.glissementMax))
  // glissement total ≤ glissementMax + écart de vitesse × durée ; tolérance = (SOL_TOLERANCE_M − glissementMax) / durée maximale.
  const tolerance = (assets.SOL_TOLERANCE_M - glissementMax) / dureeDAppui
  assert.ok(tolerance > 0, 'budget de glissement disponible pour le couplage')
  const lateral = (os) => {
    const a = os.clavicle_l, b = os.clavicle_r, norme = horizontal(a, b)
    assert.ok(norme > 0, 'repère latéral au repos pour le lacet de la racine')
    return [(b[0] - a[0]) / norme, (b[2] - a[2]) / norme]
  }
  const local = lateral(reposLocal), monde = lateral(reposMonde)
  const cos = local[0] * monde[0] + local[1] * monde[1]
  const sin = local[0] * monde[1] - local[1] * monde[0]
  const direction = [cos * appuis.direction[0] - sin * appuis.direction[1], sin * appuis.direction[0] + cos * appuis.direction[1]]
  const attendue = vitesse
  const intervalles = []
  let tempsDeClip = 0
  for (let i = 1; i < images.length; i++) {
    const a = images[i - 1], b = images[i]
    assert.equal(b.clip, clip, 'même clip pendant la fenêtre de couplage')
    assert.equal(b.duree, premier.duree, 'longueur de clip constante')
    proche(b.vitesse, premier.vitesse, 1e-6, 'cran de vitesse constant')
    proche(b.gabarit.image.echelle, premier.gabarit.image.echelle, 1e-6, 'échelle constante')
    const dt = (b.instant - a.instant + b.duree) % b.duree
    assert.ok(dt > 0, 'intervalle de temps de clip positif')
    const dx = b.os[racine][0] - a.os[racine][0], dz = b.os[racine][2] - a.os[racine][2]
    const distance = Math.hypot(dx, dz)
    const mesuree = distance / dt
    intervalles.push({ mesuree, rapport: mesuree / attendue, cosinusSigne: (dx * direction[0] + dz * direction[1]) / distance })
    tempsDeClip += dt
  }
  assert.ok(tempsDeClip >= premier.duree * 8, 'fenêtre de couplage de huit cycles de marche')
  const mesuree = horizontal(premier.os[racine], dernier.os[racine]) / tempsDeClip
  const rapportMaximal = Math.max(...intervalles.map((p) => p.rapport))
  const rapportBudgetMaximal = Math.max(...intervalles.map((p) => Math.abs(p.mesuree - attendue) / tolerance))
  const cosinusSigne = Math.min(...intervalles.map((p) => p.cosinusSigne))
  const imagesParSeconde = (images.length - 1) * 1000 / (dernier.observeeA - premier.observeeA)
  const mesure = { clip, cran: premier.vitesse, mesuree, rapportMaximal, rapportBudgetMaximal, attendue, tolerance, cosinusSigne, direction, glissementMax, dureeDAppui, tempsDeClip, cycles: tempsDeClip / premier.duree, images: images.length, imagesParSeconde }
  noter('couplage racine/clip : ' + JSON.stringify(mesure))
  writeFileSync(join(o.captures, 'couplage.json'), JSON.stringify(mesure, null, 2))
  proche(mesuree, attendue, tolerance, 'couplage racine/clip en m/s de temps de clip')
  assert.ok(rapportBudgetMaximal <= 1, `couplage par intervalle : rapport maximal au budget de glissement ${rapportBudgetMaximal}`)
  assert.ok(cosinusSigne >= 1 - 1e-4, `sens de marche porté par le lacet de la racine : cosinus signé ${cosinusSigne}`)
}

function verifierLeMorphe(a, nom, attendu, emplacement = null) {
  const meshes = emplacement === null ? a.morphes.corps : a.morphes.montes[emplacement]
  const porteurs = Object.entries(meshes ?? {}).filter(([, morphes]) => nom in morphes)
  assert.ok(porteurs.length, `morphe ${nom} publié sur ${emplacement ?? 'le corps'}`)
  for (const [mesh, morphes] of porteurs) proche(morphes[nom], attendu, 1e-6, `${nom} sur ${emplacement ?? 'corps'}/${mesh}`)
  noter(`morphe ${nom} ${emplacement ?? 'corps'} : ${JSON.stringify(porteurs)} ; composer ${attendu}`)
}

async function observerLesImages(nombre, dureeMs) {
  return JSON.parse(await evaluate(session, `(async () => {
    const images = [], debut = performance.now(); let precedent;
    while (images.length < ${nombre} && performance.now() - debut < ${dureeMs}) {
      await new Promise(requestAnimationFrame);
      const e = globalThis.wfrpEcran;
      if (e === precedent || !e?.atelier?.lecture) continue;
      precedent = e;
      images.push({ ...e.atelier, observeeA: performance.now() });
    }
    return JSON.stringify(images);
  })()`))
}

/**
 * Le parcours `composition` : Soldat, manquants et copie validée côté Node ; une couleur changée à l'onglet Couleurs, posée dans
 * la composition et sur les matériaux de la pièce ; pièce skinnée montée et démontée, courtaud, corpulence aux
 * bornes, marche au clavier au corps neutre et couplage de la racine au temps du clip, puis repos.
 */
export async function parcoursComposition() {
  mkdirSync(o.captures, { recursive: true })
  const assets = await chargerAssets([
    "export { schema as schemaDesPresets } from '/src/data/schemas/defs/personnages/presets-de-personnage.ts';",
    "export { validateDocument } from '/src/data/schemas/validate.ts';",
    "export { catalogueDuProcessus } from '/src/data/catalogueDuProcessus.ts';",
    "export { FEMININ, CORPULENCE } from '/hotes/godot/asset/silhouettes.ts';",
    "export { evaluer } from '/hotes/godot/asset/evaluateur/evaluer.ts';",
    "export { SOL_TOLERANCE_M } from '/hotes/godot/asset/evaluateur/gardes/piedsAuSol.ts';",
  ])
  const { schemaDesPresets, validateDocument, catalogueDuProcessus, FEMININ, CORPULENCE } = assets
  const p = production(o.base)
  const piece = production(o.piece)
  const base = p.manifeste.base
  const pieceId = basename(resolve(o.piece))
  assert.ok(piece.manifeste.cle.piece, 'la pièce porte sa clé de garde-robe')
  const ligne = `piece/${piece.manifeste.cle.piece}`
  assert.equal(piece.manifeste.liaison.mode, 'squelette', 'la pièce de recette est skinnée')
  importer(o.base, base)
  await cliquerBouton('Atelier')
  await attendreLAtelier(`a.base === ${JSON.stringify(base)}`, 120000)
  await choisirDansLaListe('modele/corps', base)
  const reposDeLaBase = await atelier()
  assert.deepEqual([reposDeLaBase.empreinte, reposDeLaBase.erreurs], [p.model_sha256, []])
  assert.deepEqual([reposDeLaBase.clip, reposDeLaBase.lecture], [p.manifeste.clips.repos, true], 'la base seule joue son clip de repos')
  assert.deepEqual(Object.keys(reposDeLaBase.os).sort(), [...p.manifeste.os].sort(), 'tous les os natifs de la base sont présents dans la référence')
  await cliquerBouton('Personnage')
  const catalogues = JSON.parse(await evaluate(session, "wfrpPont.appeler('catalogues')"))
  assert.equal((await atelier()).composition.copie, '', 'avant Copier : aucune entrée copiée')
  const plageInitiale = catalogues.axes.find((x) => x.forme === 'plage')
  await cliquerAmene({ cle: `axe/${plageInitiale.champ}/neutre` }, 1)
  await attendreLAtelier('a.composition.refus !== null')
  await cliquerAmene(COPIER, 1)
  await attendreLAtelier('a.erreurs.some((x) => x.includes("presetDeComposition"))')
  assert.equal((await atelier()).composition.copie, '', 'Copier refusé : aucune entrée copiée')
  noter('Copier avant toute copie et après refus : entrée vide')
  await cliquerAmene('Soldat', -1)
  await attendreLAtelier('a.composition.preset === "soldat" && a.composition.manquants.length > 0')
  let a = await atelier()
  assert.equal(a.composition.refus, null)
  assert.equal(a.composition.courante.sex, 'F', 'Soldat féminin')
  verifierLeMorphe(a, FEMININ, 1)
  assert.deepEqual(a.erreurs, [])
  assert.ok(a.composition.montes.length > 0, 'emplacements de composition publiés')
  assert.ok(a.composition.manquants.every((m) => m.ligne && m.id && m.label), 'manquants identifiés et libellés')
  for (const axe of catalogues.axes.filter((x) => x.forme === 'plage')) {
    await amener({ cle: `axe/${axe.champ}/neutre` }, 1)
    assert.ok((await atelier()).plages[axe.champ], `plage ${axe.champ} publiée`)
  }
  noter(`Soldat : ${JSON.stringify(a.composition)}`)
  await amener(COPIER, 1)
  await capturer('3086-r1-1-soldat-manquants')
  await cliquerAmene(COPIER, 1)
  await attendreLAtelier('a.composition.copie !== ""')
  const copie = (await atelier()).composition.copie
  noter(`Copier publié : ${copie}`)
  await capturer('3086-r1-1b-copier')
  let entree
  try { entree = JSON.parse(copie) } catch {
    assert.fail(`Copier ne publie pas une entrée JSON de presetsDePersonnage : ${JSON.stringify(copie)}`)
  }
  assert.deepEqual(validateDocument(schemaDesPresets, [entree], catalogueDuProcessus()) ?? [], [], 'copie valide au schéma de la collection presetsDePersonnage côté Node')
  const soldat = JSON.parse(readFileSync(new URL('../../../src/data/presets-de-personnage.json', import.meta.url), 'utf8')).find((x) => x.id === 'soldat')
  assert.ok(soldat, 'entrée Soldat présente dans les presets app-owned')
  assert.deepEqual(entree, soldat, 'Copier restitue exactement l’entrée Soldat app-owned')

  importer(o.piece, pieceId)
  await cliquerBouton('Outils')
  await cliquerAmene(RECHARGER, -1)
  await cliquerBouton('Équipement')
  const cle = { cle: `ligne/${ligne}` }
  await cliquerAmene(cle, 1)
  await attendreLAtelier(`a.lignes[${JSON.stringify(ligne)}] === ${JSON.stringify(pieceId)}`, 120000)
  await cliquerAmene(cle, 1)
  await attendreLAtelier(`!(${JSON.stringify(ligne)} in a.lignes)`)
  assert.ok(!(`ligne/${ligne}` in (await atelier()).peaux), 'démontée : sa peau retirée')
  await cliquerBouton(cle)
  await attendreLAtelier(`a.lignes[${JSON.stringify(ligne)}] === ${JSON.stringify(pieceId)}`)
  await colorerLaPiece(catalogues, ligne, piece)
  await cliquerBouton('Personnage')
  await choisirAxe(catalogues, 'gabarit', 'courtaud')
  await attendreLAtelier('!!a.gabarit.image')
  a = await atelier()
  assert.equal(a.composition.copie, '', 'recomposition : entrée copiée effacée')
  verifierLaPeau(a, ligne)
  assert.ok(a.lecture, `la composition joue son clip de repos : ${a.clip}`)
  const clipDeRepos = a.clip
  await capturer('3086-r1-2-courtaud')
  const touche = { key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 }
  const auRepos = `a.clip === ${JSON.stringify(clipDeRepos)} && a.lecture`
  let imagesCourtaudes
  try {
    await realKeyDown(session, touche)
    await attendreLAtelier(`a.clip !== ${JSON.stringify(clipDeRepos)} && a.lecture`)
    imagesCourtaudes = await observerLesImages(IMAGES_COURTAUDES, DELAI_COURTAUD_MS)
    assert.ok(new Set(imagesCourtaudes.map((x) => x.instant)).size >= POSES_COURTAUDES_DISTINCTES_MINIMALES, 'courtaud : plusieurs images distinctes du clip')
    for (const image of imagesCourtaudes) {
      assert.ok(Math.abs(image.gabarit.image.echelle - 1) > 1e-4, 'courtaud : échelle effectivement différente de 1')
      proche(image.gabarit.image.pied, image.gabarit.image.piedSansGabarit, 1e-4, 'courtaud animé : hauteur du pied conservée')
    }
    writeFileSync(join(o.captures, 'courtaud.json'), JSON.stringify(imagesCourtaudes))
    noter(`courtaud animé : ${JSON.stringify(imagesCourtaudes.map(({ instant, gabarit }) => ({ instant, image: gabarit.image })))}`)
    await capturer('3086-r1-2b-courtaud-anime')
  } finally {
    await realKeyUp(session, touche)
  }
  await attendreLAtelier(auRepos)
  await cliquerBouton('Animation')
  await choisirDansLaListe('clip', 'A_TPose')
  await attendreLAtelier('a.clip === "A_TPose" && a.lecture')
  await cliquerAmene('Pause', 1)
  await attendreLAtelier('a.lecture === false')
  await cliquerBouton('Personnage')
  const corpulence = catalogues.axes.find((x) => x.champ === 'build' && x.forme === 'plage')
  assert.ok(corpulence, 'axe de corpulence borné')
  for (const [bord, valeur] of [['gauche', corpulence.min], ['droite', corpulence.max]]) {
    await amener({ cle: 'axe/build/neutre' }, 1)
    const plage = (await atelier()).plages.build
    assert.ok(plage, 'bords de corpulence publiés')
    await cliquerPoint(bord === 'droite' ? plage.droite - 1 : plage.gauche, plage.y)
    await attendreLAtelier(`a.plages.build?.valeur === ${valeur}`)
    a = await atelier()
    assert.equal(a.composition.courante.build, valeur)
    verifierLaPeau(a, ligne)
    const attendu = a.composition.morphes[CORPULENCE]
    assert.ok(Number.isFinite(attendu), 'poids corpulence retourné par composer')
    if (bord === 'droite') assert.ok(attendu > 0, 'corpulence non nulle à droite')
    verifierLeMorphe(a, CORPULENCE, attendu)
    verifierLeMorphe(a, CORPULENCE, attendu, `ligne/${ligne}`)
    verifierLeMorphe(a, FEMININ, 1)
    await capturer(`3086-r1-3-corpulence-${valeur}`)
  }

  await choisirAxe(catalogues, 'gabarit', null)
  await cliquerAmene({ cle: 'axe/build/neutre' }, 1)
  await choisirAxe(catalogues, 'sex', 'M')
  await cliquerBouton('Animation')
  await cliquerAmene('×2', 1)
  proche((await atelier()).vitesse, 2, 1e-4, 'marche au cran ×2')
  // #3104 — vérification du couplage limitée au corps neutre.
  const repos = await atelier()
  proche(repos.cadre, 1, 1e-4, 'marche au corps neutre')
  const poidsNeutres = Object.values(repos.composition.morphes)
  assert.ok(poidsNeutres.length > 0 && poidsNeutres.every((poids) => poids === 0), 'couplage : tous les poids de silhouette sont nuls')
  verifierLeMorphe(repos, FEMININ, 0)
  const racine = p.manifeste.gabarit.racine
  const images = []
  try {
    await realKeyDown(session, touche)
    await attendreLAtelier(`a.clip !== "A_TPose" && a.lecture`)
    images.push(...JSON.parse(await evaluate(session, `(async () => {
      const images = [], debut = performance.now(); let precedent, temps = 0;
      while (performance.now() - debut < 14000) {
        await new Promise(requestAnimationFrame);
        const e = globalThis.wfrpEcran;
        if (e === precedent || !e?.atelier?.lecture) continue;
        precedent = e;
        const a = e.atelier;
        if (images.length) temps += (a.instant - images.at(-1).instant + a.duree) % a.duree;
        images.push({ ...a, observeeA: performance.now() });
        if (temps >= a.duree * 8) break;
      }
      return JSON.stringify(images);
    })()`)))
    writeFileSync(join(o.captures, 'marche.json'), JSON.stringify(images))
    await capturer('3086-r1-4-marche')
  } finally {
    await realKeyUp(session, touche)
  }
  await attendreLAtelier(auRepos)
  const arret = await atelier()
  noter(`marche : ${images.length} poses, instants ${JSON.stringify(images.map((x) => x.instant))}`)
  await verifierLeCouplage(images, racine, p.manifeste, assets, reposDeLaBase.os, arret.os)
  assert.deepEqual(arret.erreurs, [], 'marche et arrêt sans erreur')
}
