import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { CI_SEULEMENT, blocsDeJobs, gatesDeCi, stepsCi } from '../gates/gatesDeCi.mjs'
import { gateDe } from '../gates/testsParGate.mjs'
import { commitDe, poserRef } from './lib/git/ecriture.mjs'
import { depotDe } from './lib/gitPorte.mjs'
import { shaDe } from './lib/git/histoire.mjs'
import { instanceDeDepot } from './lib/depotGabarit.mjs'
import { DEPOT, cheminTicket } from './lib/ticketsGh.mjs'
import { GARDE_OUVERTURES_DES_PROJETS, baseDeLaVerification, lireCouchesDeBase, verifierOuvertures } from './ouvertures-des-projets.mjs'

const FICHIER_COUCHES = 'scripts/guards/lib/couches.mjs'
const SOURCE = readFileSync(new URL('./lib/couches.mjs', import.meta.url), 'utf8')
const depotDuBanc = depotDe(fileURLToPath(new URL('../../', import.meta.url)))
const historique = await lireCouchesDeBase(depotDuBanc, 'f0b78f7f20fe200df0b3d642fd277c6ca8e10833')
const OUVERTURES_DU_BANC = Object.fromEntries(Object.keys(historique.COUCHES).filter(historique.estProjet)
  .map((zone) => [historique.dossierDe(zone), historique.COUCHES[zone].ouvertures]))

function remplacer(source, avant, apres) {
  let trouve = false
  const modifie = source.replace(avant, () => {
    trouve = true
    return apres
  })
  assert.ok(trouve, String(avant))
  return modifie
}

function sourceAvec(ouvertures) {
  const corps = Object.entries(ouvertures).map(([dossier, zones]) =>
    `  ${JSON.stringify(dossier)}: dictionnaireFige(${JSON.stringify(zones)}),`).join('\n')
  return remplacer(SOURCE, /const OUVERTURES_DES_PROJETS = dictionnaireFige\(\{[\s\S]*?\n\}\);/,
    `const OUVERTURES_DES_PROJETS = dictionnaireFige({\n${corps}\n});`)
}

const charger = (source) => import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)
const SOURCE_DU_BANC = sourceAvec(OUVERTURES_DU_BANC)
const BASE = await charger(SOURCE_DU_BANC)
const OUVERT = (number) => ({ ok: true, stdout: JSON.stringify({ number, state: 'open' }) })
const sansReseau = () => assert.fail('aucun appel REST attendu')

function appelDesTickets(tickets, repondre = OUVERT) {
  return ([commande, route]) => {
    const numero = Number(route.split('/').at(-1))
    assert.deepEqual([commande, route], ['api', cheminTicket(DEPOT, numero)])
    tickets.push(numero)
    return repondre(numero)
  }
}

const ajouteProjet = (source, options = '') => remplacer(source, 'export const COUCHES = Object.freeze({',
  `export const COUCHES = Object.freeze({\n  temoin5198: ligneDeProjet('projets/temoin5198'${options}),`)

test('une ligne neuve peut importer un affichage et garde les portes et les droits ordinaires', async () => {
  const table = await charger(ajouteProjet(SOURCE_DU_BANC, ", { affichages: ['godot'] }"))
  const { temoin5198 } = table.COUCHES
  assert.deepEqual(Object.keys(temoin5198.ouvertures), [])
  assert.deepEqual(temoin5198.importe, [...table.DROITS_D_UN_PROJET.importe, 'godot'])
  assert.equal(table.fermeture('temoin5198', 'godot', false), null)
  assert.equal(table.fermeture('temoin5198', 'engine', true), 'type')
  assert.deepEqual(table.porteManquee('temoin5198', 'noyau', 'src/noyau/combat/registre.ts'), table.SURFACES_DU_NOYAU)
  assert.equal(Object.getPrototypeOf(temoin5198), null)
  assert.equal(Object.getPrototypeOf(temoin5198.portes), null)
  assert.throws(() => table.ligneDeProjet('projets/temoin5198', { engine: 4932 }), /ligneDeProjet/)
  assert.throws(() => table.ligneDeProjet('projets/temoin5198', {}, { affichages: ['godot'] }), /ligneDeProjet/)
  assert.throws(() => table.ligneDeProjet('projets/temoin5198', { ouvertures: { engine: 4932 } }), /ligneDeProjet/)
  const tickets = []
  assert.deepEqual(verifierOuvertures(table, BASE, appelDesTickets(tickets)), { ouvertures: 6, tickets: 4 })
  assert.deepEqual(tickets, [4932, 5005, 5006, 5007])
})

test('mutations du registre de production : ajout, déplacement, changement de numéro et réintroduction', async () => {
  const cas = [
    [sourceAvec({ ...OUVERTURES_DU_BANC, 'projets/roguelite': { engine: 4932, data: 4932 } }), /projets\/roguelite.*data.*#4932/],
    [ajouteProjet(sourceAvec({ ...OUVERTURES_DU_BANC, 'projets/temoin5198': { engine: 4932 } })), /projets\/temoin5198.*engine.*#4932/],
    [sourceAvec({ ...OUVERTURES_DU_BANC, 'projets/roguelite': { engine: 5006 } }), /projets\/roguelite.*engine.*#5006/],
  ]
  for (const [source, diagnostic] of cas) {
    const table = await charger(source)
    assert.throws(() => verifierOuvertures(table, BASE, sansReseau), diagnostic)
  }

  const solde = await charger(sourceAvec({}))
  assert.deepEqual(verifierOuvertures(solde, BASE, sansReseau), { ouvertures: 0, tickets: 0 })
  assert.equal(solde.fermeture('roguelite', 'engine', false), 'type')
  assert.deepEqual(solde.porteManquee('jeu-de-role', 'noyau', 'src/noyau/combat/registre.ts'), solde.SURFACES_DU_NOYAU)
  assert.throws(() => verifierOuvertures(BASE, solde, sansReseau), /projets\/roguelite.*engine.*#4932/)
})

test('un dossier de projet a une seule ligne et peut garder ses ouvertures si sa clé change', async () => {
  const ligne = "  roguelite: ligneDeProjet('projets/roguelite', {"
  const doublon = await charger(remplacer(SOURCE_DU_BANC, ligne, `  alias: ligneDeProjet('projets/roguelite'),\n${ligne}`))
  const tickets = []
  assert.throws(() => verifierOuvertures(doublon, BASE, appelDesTickets(tickets)),
    /projets\/roguelite.*COUCHES\.alias.*COUCHES\.roguelite/)
  assert.deepEqual(tickets, [])

  const renommee = await charger(remplacer(SOURCE_DU_BANC, ligne, ligne.replace('roguelite:', 'alias:')))
  assert.deepEqual(verifierOuvertures(renommee, BASE, appelDesTickets(tickets)), { ouvertures: 6, tickets: 4 })
  assert.deepEqual(tickets, [4932, 5005, 5006, 5007])
})

test('refuse une ligne forgée, un type masqué et des conteneurs proxy avant leurs pièges', () => {
  const { COUCHES } = BASE
  const remplacerLigne = (roguelite) => ({ ...BASE, COUCHES: Object.freeze({ ...COUCHES, roguelite }) })
  const fabriquee = Object.freeze({ ...COUCHES.roguelite, types: Object.freeze(['data']) })
  assert.throws(() => verifierOuvertures(remplacerLigne(fabriquee), BASE, sansReseau), /ligne étrangère à ligneDeProjet/)
  const masquee = Object.freeze(Object.defineProperty({ ...COUCHES.roguelite }, 'types', { value: Object.freeze(['data']) }))
  assert.throws(() => verifierOuvertures(remplacerLigne(masquee), BASE, sansReseau), /roguelite.types.*propre énumérable/)
  const proxy = (objet) => new Proxy(objet, {
    ownKeys: () => assert.fail('ownKeys'),
    get: () => assert.fail('get'),
    getPrototypeOf: () => assert.fail('getPrototypeOf'),
  })
  for (const [table, diagnostic] of [
    [{ ...BASE, COUCHES: proxy(COUCHES) }, /COUCHES : dictionnaire/],
    [remplacerLigne(proxy(COUCHES.roguelite)), /COUCHES.roguelite : dictionnaire/],
    [{ ...BASE, DROITS_D_UN_PROJET: proxy(BASE.DROITS_D_UN_PROJET) }, /DROITS_D_UN_PROJET : dictionnaire/],
  ]) assert.throws(() => verifierOuvertures(table, BASE, sansReseau), diagnostic)
})

test('l’affichage est capturé une fois et désigne une zone déclarée sous hotes/', async () => {
  const divergent = `, {
    affichages: {
      *[Symbol.iterator]() { if (!this.lu) { this.lu = true; yield 'data' } },
    },
  }`
  const table = await charger(ajouteProjet(SOURCE_DU_BANC, divergent))
  assert.deepEqual(table.COUCHES.temoin5198.affichages, ['data'])
  assert.equal(table.fermeture('temoin5198', 'data', false), null)
  assert.throws(() => verifierOuvertures(table, BASE, sansReseau), /projets\/temoin5198.*data.*affichage/)
  const inconnu = await charger(ajouteProjet(SOURCE_DU_BANC, ", { affichages: ['inconnu'] }"))
  assert.throws(() => verifierOuvertures(inconnu, BASE, sansReseau), /projets\/temoin5198.*inconnu.*affichage/)
})

test('refuse un droit élargi même produit par le constructeur ou hérité des droits communs', async () => {
  const importe = "  importe: Object.freeze(DROITS_DES_HOTES.importe.filter((z) => z !== 'scenes')),"
  const portes = '  portes: dictionnaireFige(DROITS_DES_HOTES.portes),'
  const affichages = '    affichages: affichagesDeclares,'
  const cas = [
    [importe, "  importe: Object.freeze([...DROITS_DES_HOTES.importe.filter((z) => z !== 'scenes'), 'data']),", /DROITS_D_UN_PROJET.*data.*importe/],
    [portes, '  portes: dictionnaireFige({}),', /DROITS_D_UN_PROJET.*noyau.*porte de la base/],
    [affichages, `    importe: Object.freeze([...DROITS_D_UN_PROJET.importe, ...ouvertes, 'data']),\n${affichages}`, /projets\/roguelite.*data.*importe/],
    [affichages, `    importe: '*',\n${affichages}`, /roguelite.*importe.*tableau/],
    [affichages, `    types: Object.freeze(['data']),\n${affichages}`, /projets\/roguelite.*data.*types/],
    [affichages, `    portes: dictionnaireFige({ noyau: Object.freeze(['src/noyau/combat/registre.ts']) }),\n${affichages}`, /projets\/roguelite.*noyau.*porte/],
  ]
  for (const [avant, apres, diagnostic] of cas) {
    const table = await charger(remplacer(SOURCE_DU_BANC, avant, apres))
    assert.equal(table.estLigneDeProjet(table.COUCHES.roguelite), true)
    assert.throws(() => verifierOuvertures(table, BASE, sansReseau), diagnostic)
  }

  const resserree = await charger(remplacer(SOURCE_DU_BANC, importe, importe.replace("z !== 'scenes'", "z !== 'scenes' && z !== 'hote'")))
  const tickets = []
  assert.equal(resserree.fermeture('roguelite', 'hote', false), 'type')
  assert.deepEqual(verifierOuvertures(resserree, BASE, appelDesTickets(tickets)), { ouvertures: 6, tickets: 4 })
})

test('refuse les listes de droits modifiées, même gelées et signées', async () => {
  const affichages = '    affichages: affichagesDeclares,'
  for (const [remplacement, diagnostic] of [
    [`    importe: new Proxy(Object.freeze([...DROITS_D_UN_PROJET.importe]), { get(cible, cle) { if (cle === 'includes') return () => true; throw new Error('get') } }),\n${affichages}`, /roguelite.*importe.*tableau/],
    [`    types: Object.freeze(Object.setPrototypeOf([], { includes: () => true })),\n${affichages}`, /roguelite.*types.*tableau/],
    [`    portes: dictionnaireFige({ noyau: Object.freeze(Object.defineProperty([...SURFACES_DU_NOYAU], 'some', { value: () => true })) }),\n${affichages}`, /roguelite.*portes.noyau.*tableau/],
    [`    affichages: Object.freeze(Object.defineProperty(['data'], '0', { get() { throw new Error('get') } })),`, /roguelite.*affichages.*tableau/],
  ]) {
    const table = await charger(remplacer(SOURCE_DU_BANC, affichages, remplacement))
    assert.throws(() => verifierOuvertures(table, BASE, sansReseau), diagnostic)
  }
})

test('REST : #4932 ouvert puis fermé et refus des autres réponses non conformes', () => {
  assert.deepEqual(verifierOuvertures(BASE, BASE, appelDesTickets([])), { ouvertures: 6, tickets: 4 })
  const cas = [
    { number: 4932, state: 'closed' }, { state: 'open' }, { number: 1, state: 'open' },
    { number: '4932', state: 'open' }, { number: 4932, state: 'OPEN' }, { number: 4932, state: 'open', pull_request: null },
    { number: 4932, state: 'open', pull_request: {} }, [], null,
  ].map((json) => ({ ok: true, stdout: JSON.stringify(json) }))
  cas.push({ ok: true, stdout: '{' }, ...['HTTP 404', 'HTTP 403', 'ETIMEDOUT'].map((raison) => ({ ok: false, raison })))
  for (const vue of cas) {
    const tickets = []
    assert.throws(() => verifierOuvertures(BASE, BASE, appelDesTickets(tickets, () => vue)), /projets\/roguelite.*engine.*#4932/)
    assert.deepEqual(tickets, [4932])
  }
})

test('lit le blob Git et refuse une base de file invalide ou illisible', async (t) => {
  const { racine, sha: base } = instanceDeDepot({
    fichiers: { [FICHIER_COUCHES]: SOURCE_DU_BANC }, refs: { 'refs/remotes/origin/main': 'HEAD' },
  })
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  const depot = depotDe(racine)
  const temporaire = mkdtempSync(join(tmpdir(), 'ouvertures-des-projets-'))
  t.after(() => rmSync(temporaire, { recursive: true, force: true }))
  const evenement = join(temporaire, 'evenement.json')
  writeFileSync(join(racine, FICHIER_COUCHES), sourceAvec({}))
  const commit = commitDe(depot, { message: 'tête', chemins: [FICHIER_COUCHES] })
  assert.equal(commit.valeur?.status, 0)
  const tete = shaDe(depot, 'HEAD')
  assert.notEqual(tete, base)
  assert.equal(poserRef(depot, 'refs/tags/origin/main', tete).valeur?.status, 0)
  assert.equal(shaDe(depot, 'origin/main'), tete)
  assert.equal(baseDeLaVerification(depot, {}), base)
  const lu = await lireCouchesDeBase(depot, base)
  assert.deepEqual(verifierOuvertures(BASE, lu, appelDesTickets([])), { ouvertures: 6, tickets: 4 })
  const env = { GITHUB_EVENT_NAME: 'merge_group', GITHUB_EVENT_PATH: evenement }
  const ecrireEvenement = (base_sha) => writeFileSync(evenement, JSON.stringify({ merge_group: { base_sha } }))
  ecrireEvenement(base)
  assert.equal(baseDeLaVerification(depot, env), base)
  for (const invalide of [undefined, '0'.repeat(40), 'origin/main', 'abc0123', 'f'.repeat(40)]) {
    ecrireEvenement(invalide)
    assert.throws(() => baseDeLaVerification(depot, env), /merge_group.base_sha/)
  }
  ecrireEvenement(tete)
  assert.throws(() => baseDeLaVerification(depot, env), /merge_group.base_sha/)
  await assert.rejects(lireCouchesDeBase(depot, 'f'.repeat(40)), /blob.*illisible/)
})

test(`${GARDE_OUVERTURES_DES_PROJETS.ticket} : la branche et la file vérifient les ouvertures même sur un diff documentaire`, () => {
  const commande = 'node scripts/guards/ouvertures-des-projets.mjs'
  const steps = stepsCi().filter((step) => step.commande === commande)
  assert.deepEqual(steps.map((step) => step.job), ['branche', 'types'])
  for (const { si } of steps) assert.equal(si, "${{ !cancelled() && steps.prologue.outcome == 'success' }}")
  for (const { texte } of blocsDeJobs().filter(({ job }) => steps.some((step) => step.job === job))) {
    assert.match(texte, /^ {6}issues: read$/m)
    assert.match(texte, /^ {6}contents: read$/m)
    assert.match(texte, /GH_TOKEN: \$\{\{ github.token \}\}/)
  }
  assert.ok(Object.hasOwn(CI_SEULEMENT, commande))
  assert.ok(gatesDeCi().some(({ nom }) => nom === 'test:hooks'))
  assert.equal(gateDe('scripts/guards/ouvertures-des-projets.test.mjs'), 'test:hooks')
})
