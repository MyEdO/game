// Exécuter npm run malepierre:construire puis npm run malepierre:recette. MyEdO/game#5742, MyEdO/game#5215
// Une campagne jouée à la souris sur la page construite, sans serveur : la faction, le chef et ses recrues, l'entrée dans
// la cité, la reprise, une bataille et le tour suivant ; puis le monde observé, un tour ; les écrans d'ouverture et
// la table en ligne à chaque taille de fenêtre, bandes de un à vingt et noms les plus longs (`etats-de-malepierre.ts`) ;
// enfin la partie en ligne de deux joueurs, chacun son navigateur, sur le relay local (`server/` installé) : deux
// fondations de front, une semaine chacun, un rechargement au milieu, la semaine suivante ; ses écrans sont photographiés
// sous `dist/recette-malepierre/`. MyEdO/game#5325
import assert from 'node:assert/strict'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { construireUnePage } from '../web/construire-une-page.mjs'
import { lancerSousLesPolices, pageServie } from './navigateur.mjs'
import { leRelayLocal } from './relayLocal.mjs'

const racine = dirname(fileURLToPath(new URL('../../dist/malepierre/index.html', import.meta.url)))
/** La page des états montrés, et les écrans photographiés. */
const ETATS = fileURLToPath(new URL('../../dist/recette-malepierre', import.meta.url))
const origine = 'http://malepierre.recette'
/** La faction jouée, et le quartier gardé voisin de son départ. */
const FACTION = 'clan-eshin'
const QUARTIER = 'La Fosse'

/** L'écran du joueur que la page montre. */
const JOUEUR = '.joueur-de-campagne:not([hidden])'
const LANCER = `${JOUEUR} [data-geste="commencer"]`
const TOUR = `${JOUEUR} [data-tour]:enabled:visible`
/** Le geste mis en avant de la fenêtre qui tient la main au combat, sa fin, et les cartes d'un choix qu'elle laisse à trancher. */
const GESTE_ARME = '.main [data-zone="fenetre.gestes"] .plaque.armee[data-jeu], .main .ecran-plein :is(#fin, [data-piece="issue"]) [data-jeu]'
const CARTE_A_CHOISIR = '.main #jet [data-place^="fenetre/carte-"] [data-jeu]'
/** Le rond qui saute à la fin de ce qui se déroule, redessiné à chaque pas du combat. */
const PASSER = `${JOUEUR} .combat :is(.chrome-du-combat, .attente-du-tour) #fin [data-jeu]`
/** Les gestes qui mènent une fenêtre du groupe hors combat. */
const SUITE = [`${JOUEUR} .vue :is([data-zone], [data-place]) .plaque.armee[data-jeu]:enabled:visible`,
  ...['jetValider', 'jetLancer', 'fenetreValider'].map((v) => `${JOUEUR} .vue [data-jeu*="${v}"]:enabled:visible`)].join(', ')

/** Le geste qui joue d'un coup toute la bande de Tests ouverte. */
const TOUT_RESOUDRE = `${JOUEUR} .vue [data-jeu*='"jetLancer","args":["cascade"]']:enabled:visible`

/** Les vues où les écrans d'ouverture tiennent entiers : celle de référence, les deux d'un téléphone, une large. */
const VUES = [[1280, 720], [1920, 1080], [390, 820], [568, 320], [320, 568]]

const navigateur = await lancerSousLesPolices()

/** Ce qui déborde de l'écran entier affiché : une page ou un cadre qui défile, un texte coupé, hors de son cadre ou de la
 *  vue, deux textes l'un sur l'autre. Les textes d'un membre se mesurent quand sa plaque se montre. */
const debordements = (page) => page.evaluate(() => {
  const scene = document.querySelector('.scene-fixe.entiere')
  if (!scene) return ['aucun écran entier']
  const k = scene.getBoundingClientRect().width / 1280, jeu = 1.5
  const maux = []
  const { scrollWidth, scrollHeight } = document.documentElement
  if (scrollWidth > innerWidth || scrollHeight > innerHeight) maux.push(`la page défile : ${scrollWidth}×${scrollHeight}`)
  const textes = []
  for (const cadre of scene.querySelectorAll(':scope > [data-rect]')) {
    const c = cadre.getBoundingClientRect()
    const marche = document.createTreeWalker(cadre, NodeFilter.SHOW_TEXT)
    for (let n = marche.nextNode(); n; n = marche.nextNode()) {
      const e = n.parentElement
      if (!n.data.trim() || e.closest('svg, .hors-vue')) continue
      if ([...function* () { for (let p = e; p !== scene; p = p.parentElement) yield p }()].some((p) => getComputedStyle(p).opacity === '0')) continue
      const etendue = document.createRange()
      etendue.selectNodeContents(n)
      // La boîte d'une ligne porte les blancs de sa police : on n'en mesure que le corps des lettres.
      const boite = etendue.getBoundingClientRect(), dit = n.data.trim().slice(0, 40)
      const blanc = Math.max(0, etendue.getClientRects()[0].height - parseFloat(getComputedStyle(e).fontSize) * k) / 2
      const r = { left: boite.left, right: boite.right, top: boite.top + blanc, bottom: boite.bottom - blanc }
      if (r.left < -jeu || r.top < -jeu || r.right > innerWidth + jeu || r.bottom > innerHeight + jeu) maux.push(`« ${dit} » hors de la vue`)
      if (r.left < c.left - jeu * k || r.right > c.right + jeu * k || r.top < c.top - jeu * k || r.bottom > c.bottom + jeu * k) maux.push(`« ${dit} » hors de son cadre`)
      for (let p = e; p !== cadre; p = p.parentElement) if (getComputedStyle(p).overflow !== 'visible' && p.scrollWidth > p.clientWidth + 1) maux.push(`« ${dit} » coupé`)
      textes.push({ dit, r, e: n.parentElement })
    }
  }
  const mordre = 3 * k
  textes.forEach((a, i) => textes.slice(i + 1).forEach((b) => {
    const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top)
    if (x > mordre && y > mordre && !a.e.contains(b.e) && !b.e.contains(a.e)) maux.push(`« ${a.dit} » sur « ${b.dit} »`)
  }))
  return maux
})

/** L'écran entier affiché ne déborde à aucune des `VUES`, ni, une plaque sortie, aucun de ses membres à la première. */
async function toutTient(page, quoi) {
  for (const [width, height] of VUES) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => new Promise((pose) => { requestAnimationFrame(() => requestAnimationFrame(pose)) }))
    await page.evaluate(() => document.fonts.ready)
    assert.deepEqual(await debordements(page), [], `${quoi} à ${width}×${height}`)
  }
  await page.setViewportSize({ width: 1280, height: 720 })
  const fiches = page.locator('.membre .nom-du-membre')
  for (let i = 0; i < await fiches.count(); i++) {
    await fiches.nth(i).focus()
    assert.deepEqual(await debordements(page), [], `${quoi}, la plaque du membre ${i + 1}`)
  }
}

/** La page neuve, son écran titre posé, que `jouer` mène ; aucune erreur de page. */
async function partie(jouer) {
  const erreurs = []
  const page = await pageServie(navigateur, { sortie: racine, origine, erreurs }, [1280, 720], {}, '[data-piece="entrees"]')
  try {
    page.setDefaultTimeout(60_000)
    const clic = async (selecteur) => {
      await page.locator(selecteur).first().click()
      assert.equal(await page.locator(`${JOUEUR} .refus`).count(), 0, `un geste a été refusé : ${selecteur}`)
    }
    await jouer(page, clic)
    assert.deepEqual(erreurs, [])
  } finally {
    await page.context().close()
  }
}

/** Mène les fenêtres du groupe, et la bataille ouverte, jusqu'à ce que « Tour suivant » se presse ; rend les batailles jouées. */
async function menerAuTourSuivant(page, clic) {
  const combat = page.locator(`${JOUEUR} .combat`)
  let batailles = 0
  for (let n = 0; n < 300; n++) {
    await page.locator(`${TOUR}, ${SUITE}, ${JOUEUR} .combat:visible`).first().waitFor()
    if (await combat.isVisible()) {
      batailles++
      for (let k = 0; k < 200 && await combat.isVisible(); k++) {
        if (await page.evaluate((s) => { const b = document.querySelector(s); b?.click(); return b !== null }, PASSER)) continue
        const main = await page.locator(GESTE_ARME).count() ? GESTE_ARME : CARTE_A_CHOISIR
        if (await combat.isVisible()) await clic(main)
      }
      assert.equal(await combat.isVisible(), false, 'la bataille reste ouverte')
    } else if (await page.locator(TOUR).count()) return batailles
    else await clic(await page.locator(TOUT_RESOUDRE).count() ? TOUT_RESOUDRE : SUITE)
  }
  throw new Error('le tour ne se clôt pas')
}

/** Engage des recrues jusqu'à `n` membres : celle qui part avec son avance se remplace, sa fuite dite. AA 09 l.465 */
async function engagerJusqua(page, n) {
  const membres = page.locator(`${JOUEUR} .membre`)
  while (await membres.count() < n) {
    const avant = await membres.count()
    await page.locator(`${JOUEUR} [data-id^="engager/"]:enabled`).first().click()
    if (await membres.count() === avant) assert.match(await page.locator(`${JOUEUR} .refus`).innerText(), /a disparu avec l’argent reçu/)
  }
}

async function campagne(page, clic) {
  await clic('[data-piece="outils"] [data-id="reglages"]')
  await clic('.vue [data-id="preference/combat-cadence/auto"]')
  await clic('.vue [data-piece="fermer"]')
  await clic('[data-piece="entrees"] [data-id="jouer"]')
  const ecus = page.locator(`${JOUEUR} .rang-des-ecus button`)
  assert.equal(await ecus.count(), 8, 'les huit factions')
  for (let i = 0; i < 8; i++) {
    await ecus.nth(i).click()
    await toutTient(page, `la faction ${i + 1}`)
  }
  await clic(`${JOUEUR} [data-id="faction/bande-de-mordheim"]`)
  await clic(`${JOUEUR} .fonder [data-id="choisir/bande-de-mordheim"]`)
  await page.keyboard.press('Escape')
  await clic(`${JOUEUR} [data-id="faction/${FACTION}"]`)
  await clic(`${JOUEUR} .fonder [data-id="choisir/${FACTION}"]`)
  assert.equal(await page.locator(LANCER).count(), 0, 'sans chef, la cité ne s’offre pas')
  await toutTient(page, 'les chefs')
  await clic(`${JOUEUR} [data-id^="recruter/chef-pret/"]:enabled`)
  await engagerJusqua(page, 4)
  assert.equal(await page.locator(LANCER).isDisabled(), true, 'quatre membres ne partent pas')
  await page.reload()
  await clic('[data-piece="entrees"] [data-id="continuer"]')
  assert.equal(await page.locator(`${JOUEUR} .membre`).count(), 4, 'la fondation reprise')
  await engagerJusqua(page, 5)
  await toutTient(page, 'la bande de cinq')
  await clic(`${LANCER}:enabled`)
  await page.reload()
  await clic('[data-piece="entrees"] [data-id="continuer"]')
  await page.locator(`${JOUEUR} .lieu-ouvert [data-id^="trajet/"]`).filter({ hasText: QUARTIER }).locator('button:enabled').first().click()
  await clic(TOUR)
  assert.ok(await menerAuTourSuivant(page, clic) > 0, `aucune bataille à ${QUARTIER}`)
}

async function observation(page, clic) {
  await clic('[data-piece="entrees"] [data-id="observer"]')
  const tour = page.locator('.monde .cartouche .etiquette')
  await tour.filter({ hasText: 'Tour 1' }).waitFor()
  await clic('.monde [data-tour]:enabled')
  await tour.filter({ hasText: 'Tour 2' }).waitFor()
}

/** Mène au relay local `url` ce que la page demande au relay du jeu en ligne : une room, et sa socket. */
async function brancherLeRelay(contexte, url) {
  const local = (demandee) => { const { pathname, search } = new URL(demandee); return url + pathname + search }
  await contexte.route(/\/rooms$/, async (r) => {
    const reponse = await fetch(local(r.request().url()), { method: r.request().method() })
    await r.fulfill({ status: reponse.status, headers: Object.fromEntries(reponse.headers), body: await reponse.text() })
  })
  await contexte.routeWebSocket(/\/room\//, (dePage) => {
    const duRelay = new WebSocket(local(dePage.url()).replace(/^http/, 'ws'))
    const ouvert = new Promise((pret) => { duRelay.onopen = pret })
    dePage.onMessage((m) => { void ouvert.then(() => duRelay.send(m)) })
    dePage.onClose((code, reason) => duRelay.close(code === 1005 || code === 1001 ? 1000 : code, reason))
    duRelay.onmessage = ({ data }) => dePage.send(data)
    duRelay.onclose = ({ code, reason }) => { void dePage.close({ code: code === 1006 || code === 1005 ? 1000 : code, reason }) }
  })
}

/** Marc héberge, Anna le rejoint ; chacun sa page, son contexte et sa bande. */
async function enLigne() {
  const relay = await leRelayLocal()
  const erreurs = []
  const joueurs = []
  try {
    assert.deepEqual(relay.erreurs, [])
    const ouvrir = async (nom) => {
      const page = await pageServie(navigateur, { sortie: racine, origine, erreurs }, [1280, 720], {}, '[data-piece="entrees"]')
      page.setDefaultTimeout(60_000)
      await brancherLeRelay(page.context(), relay.url)
      const clic = async (selecteur) => {
        await page.locator(selecteur).first().click()
        assert.deepEqual(await page.locator(`${JOUEUR} .refus`).allTextContents(), [], `${nom} : un geste a été refusé : ${selecteur}`)
      }
      const j = {
        nom, page, clic,
        salon: () => clic('[data-piece="entrees"] [data-id="salon"]'),
        ecrire: (id, texte) => page.locator(`[data-id="${id}"] input`).fill(texte),
        presser: (libelle) => page.locator(`${JOUEUR} .gestes-de-la-table`).getByRole('button', { name: libelle, exact: true }).click(),
        choisir: async (faction) => {
          await clic(`${JOUEUR} .rang-des-ecus [data-id="faction/${faction}"]`)
          await clic(`${JOUEUR} .fonder [data-id="choisir/${faction}"]:enabled`)
        },
        fonder: async () => {
          await clic(`${JOUEUR} [data-id^="recruter/chef-pret/"]:enabled`)
          await engagerJusqua(page, 5)
          return page.locator(`${JOUEUR} .nom-du-membre`).allTextContents()
        },
        attendre: (texte) => page.locator(`${JOUEUR} .table-en-ligne`).filter({ hasText: texte }).waitFor({ state: 'attached' }),
        photo: async (ecran) => {
          await page.evaluate(() => document.fonts.ready)
          assert.deepEqual(await debordements(page), [], `${nom} : ${ecran}`)
          await page.screenshot({ path: `${ETATS}/en-ligne-${ecran}.png`, animations: 'disabled' })
        },
      }
      joueurs.push(j)
      return j
    }
    const [marc, anna] = [await ouvrir('Marc'), await ouvrir('Anna')]
    await marc.salon()
    await marc.page.screenshot({ path: `${ETATS}/en-ligne-salon.png` })
    await marc.ecrire('heberger/nom', 'Marc')
    await marc.clic('[data-verbe="heberger"] [data-a="formulaire"]')
    const code = await marc.page.locator('.comptes.code [role="img"]').getAttribute('aria-label')
    await anna.salon()
    await anna.ecrire('rejoindre/code', code)
    await anna.ecrire('rejoindre/nom', 'Anna')
    await anna.clic('[data-verbe="rejoindre"] [data-a="formulaire"]')
    await marc.presser('Choisir ma faction')
    await marc.choisir('repurgateurs')
    await anna.page.locator(`${JOUEUR} .rang-des-ecus .prise`).filter({ hasText: 'Marc' }).waitFor()
    await anna.clic(`${JOUEUR} .rang-des-ecus [data-id="faction/soeurs-de-sigmar"]`)
    await anna.photo('faction')
    await anna.choisir('soeurs-de-sigmar')
    await marc.page.locator(`${JOUEUR} .siege.pret`).nth(1).waitFor()
    await marc.photo('table')
    await marc.presser('Fonder les bandes')
    const [deMarc, dAnna] = await Promise.all([marc.fonder(), anna.fonder()])
    await anna.photo('fondation')
    await marc.clic(`${JOUEUR} [data-geste="commencer"]:enabled`)
    await marc.attendre('Fonde sa bande')
    await marc.photo('fondations')
    await anna.clic(`${JOUEUR} [data-geste="commencer"]:enabled`)
    await marc.page.locator(`${JOUEUR} .siege.pret`).nth(1).waitFor()
    await marc.presser('Entrer dans la cité')

    // Anna recharge au milieu de sa semaine : la table revient, sa partie avec elle.
    await menerAuTourSuivant(anna.page, anna.clic)
    await anna.page.screenshot({ path: `${ETATS}/en-ligne-semaine.png` })
    await anna.page.reload()
    await anna.salon()
    await anna.clic('[data-verbe="rejoindre"] [data-a="formulaire"]')
    await menerAuTourSuivant(anna.page, anna.clic)
    await anna.clic(TOUR)
    await anna.attendre('A donné ses ordres')
    await anna.photo('attente')
    await menerAuTourSuivant(marc.page, marc.clic)
    await marc.clic(TOUR)
    // Le tour se joue chez Marc, puis la semaine suivante s'ouvre à chacun.
    await menerAuTourSuivant(marc.page, marc.clic)
    await menerAuTourSuivant(anna.page, anna.clic)
    await marc.clic(TOUR)
    await marc.attendre('Semaine 2')
    await marc.photo('attente-de-l-hote')
    for (const [j, autres] of [[marc, dAnna], [anna, deMarc]]) {
      const dit = await j.page.locator('body').textContent()
      assert.deepEqual(autres.filter((nom) => dit.includes(nom)), [], `${j.nom} lit la bande de l’autre`)
    }
    assert.deepEqual(erreurs, [])
  } finally {
    for (const { page } of joueurs) await page.context().close()
    assert.deepEqual(await relay.arreter(), [])
  }
}

/** Les états que la campagne n'atteint pas, montrés par la page `etats-de-malepierre.ts`. */
async function etats() {
  await construireUnePage({
    racine: dirname(fileURLToPath(import.meta.url)), sortie: ETATS, facade: '../../projets/malepierre/partie.ts',
    entree: 'etats-de-malepierre.ts', titre: 'Malepierre', theme: 'campagne',
  })
  const erreurs = []
  const page = await pageServie(navigateur, { sortie: ETATS, origine, erreurs }, [1280, 720], {}, '.vue')
  await page.waitForFunction(() => window.montrer)
  const cas = [
    ...[1, 5, 9, 15, 20].flatMap((n) => [4, 7, 10].map((offres) => ['bande', { n, offres }])),
    ['faction', { longue: true }], ['faction', { pressee: 'soeurs-de-sigmar', prises: { repurgateurs: 'Marc', 'peaux-vertes': 'Karl' } }],
    ...['avant', 'semaine', 'longue'].map((quand) => ['table', { quand }]),
  ]
  for (const [ecran, etat] of cas) {
    await page.evaluate(([e, x]) => window.montrer(e, x), [ecran, etat])
    await toutTient(page, `${ecran} ${JSON.stringify(etat)}`)
  }
  assert.deepEqual(erreurs, [])
}

try {
  await etats()
  console.log('Écrans d’ouverture et table en ligne : rien ne déborde, de un à vingt membres, aux noms les plus longs.')
  await partie(campagne)
  console.log('Faction choisie, bande fondée et reprise, cité ouverte, bataille rendue au monde et tour clos vérifiés.')
  await partie(observation)
  console.log('Monde observé, un tour joué.')
  const debut = performance.now()
  await enLigne()
  console.log(`Partie en ligne de deux joueurs, deux semaines et un rechargement vérifiés en ${Math.round((performance.now() - debut) / 1000)} s.`)
} finally {
  await navigateur.close()
}
