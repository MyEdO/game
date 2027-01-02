// UNE PARTIE TENUE OUVERTE, jouée par commandes : un joueur d'essai (un agent, un profil) joue la page construite sans écrire de
// script. MyEdO/game#7875
//   node scripts/recette/partie-tenue.mjs ouvrir <dossier> <port> [largeur hauteur]   ouvre et reste ouverte (en tâche de fond)
//   node scripts/recette/partie-tenue.mjs <port> <commande> [arguments]               joue une commande, rend ce que la page montre
// `PAGE` : la page construite, `dist/malepierre` par défaut ; `REPRISE` : une partie gardée par `garder`, à rouvrir ; `GRAINE` :
// celle des dés de la page ; `CHROMIUM` : le navigateur, celui de Playwright par défaut (`/opt/pw-browsers/chromium` au conteneur). Chaque commande pose dans <dossier> l'image, et dans sa `trace.txt` ce qui est joué et lu.
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { chromium } from 'playwright'
import { pageServie } from './navigateur.mjs'

const COMMANDES = 'voir, clic <numéro|texte>, point <x y>, survol <numéro>|<x y>, glisser <x1 y1 x2 y2>, molette <dy>, touche <K>, ecrire <texte>, attendre <ms>, garder <nom>, fin'

/** Ce que la page montre : son texte, et chaque élément qui se presse, à son point. */
function lireLaPage() {
  const point = (e) => {
    const b = e.getBoundingClientRect()
    if (b.width < 4 || b.height < 4 || b.right < 0 || b.bottom < 0 || b.left > innerWidth || b.top > innerHeight) return null
    if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return null
    const borne = (x, max) => Math.min(Math.max(x, 1), max - 2)
    const x = borne(b.left + b.width / 2, innerWidth), y = borne(b.top + b.height / 2, innerHeight)
    const dessus = document.elementFromPoint(x, y)
    return dessus && (e.contains(dessus) || dessus.contains(e)) ? { x: Math.round(x), y: Math.round(y) } : null
  }
  const cibles = [...document.querySelectorAll('button, a[href], input, select, [role=button], [tabindex]:not([tabindex="-1"]), .pion')].flatMap((e) => {
    const ou = point(e)
    if (!ou) return []
    const nom = (e.getAttribute('aria-label') || e.innerText || e.title || e.value || '').replace(/\s+/g, ' ').trim().slice(0, 90)
    const pion = e.classList.contains('pion') ? `[pion ${[...e.classList].filter((c) => /camp|actif|gisant|sorti/.test(c)).join(' ')}] ` : ''
    return [{ ...ou, nom: pion + nom, eteint: e.disabled || e.getAttribute('aria-disabled') === 'true' }]
  })
  return { texte: document.body.innerText.replace(/\n{2,}/g, '\n').slice(0, 3500), cibles }
}

/** Tient ouverte dans `dossier` la partie que les commandes reçues sur `port` jouent. */
async function ouvrir(dossier, port, largeur = '1280', hauteur = '720') {
  mkdirSync(dossier, { recursive: true })
  const graine = Number(process.env.GRAINE ?? 7919), erreurs = []
  const navigateur = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--no-sandbox'] })
  const p = await pageServie(navigateur, {
    sortie: process.env.PAGE ?? 'dist/malepierre', origine: 'http://malepierre.recette', erreurs,
    avant: (c) => c.addInitScript((g) => { let n = g; Math.random = () => (n = n * 16807 % 2147483647) / 2147483647 }, graine),
  }, [Number(largeur), Number(hauteur)], process.env.REPRISE ? JSON.parse(readFileSync(process.env.REPRISE, 'utf8')) : {}, '.gs-au-menu')
  p.setDefaultTimeout(8000)
  const tracer = (texte) => appendFileSync(`${dossier}/trace.txt`, `${texte}\n`)
  let numero = 0, cibles = []
  const voir = async () => {
    const image = `${dossier}/${String(++numero).padStart(3, '0')}.jpg`
    await p.screenshot({ path: image, type: 'jpeg', quality: 70, timeout: 40_000 })
    const vu = await p.evaluate(lireLaPage)
    cibles = vu.cibles
    tracer(`\n=== ${numero}\n${vu.texte}`)
    return [`IMAGE ${image}`, 'TEXTE', vu.texte, 'CIBLES', ...cibles.map((c, i) => `${i} ${c.nom}${c.eteint ? ' (éteint)' : ''} @${c.x},${c.y}`), ...erreurs.slice(-3).map((e) => `ERREUR ${e}`)].join('\n')
  }
  const garder = async (nom) => {
    const fichier = `${dossier}/partie-${nom}.json`
    writeFileSync(fichier, JSON.stringify(await p.evaluate(() => ({ ...localStorage }))))
    return `gardée ${fichier}`
  }
  const cibleDe = (dit) => (/^\d+$/.test(dit) ? cibles[Number(dit)] : cibles.find((c) => c.nom.toLowerCase() === dit.toLowerCase()) ?? cibles.find((c) => c.nom.toLowerCase().includes(dit.toLowerCase())))
  const nombres = (a) => a.map(Number)
  const GESTES = {
    voir: () => undefined,
    clic: (a) => { const c = cibleDe(a.join(' ')); if (!c) throw new Error(`aucune cible « ${a.join(' ')} »`); return p.mouse.click(c.x, c.y) },
    point: (a) => p.mouse.click(...nombres(a)),
    survol: (a) => { const { x, y } = a.length === 1 ? cibles[Number(a[0])] : { x: Number(a[0]), y: Number(a[1]) }; return p.mouse.move(x, y) },
    glisser: async (a) => { const [x1, y1, x2, y2] = nombres(a); await p.mouse.move(x1, y1); await p.mouse.down(); await p.mouse.move(x2, y2, { steps: 12 }); await p.mouse.up() },
    molette: (a) => p.mouse.wheel(0, Number(a[0])),
    touche: (a) => p.keyboard.press(a[0]),
    ecrire: (a) => p.keyboard.type(a.join(' ')),
    attendre: (a) => p.waitForTimeout(Math.min(Number(a[0]) || 1000, 60_000)),
  }
  const jouer = async ([commande, ...a]) => {
    tracer(`>>> ${[commande, ...a].join(' ')}`)
    if (commande === 'garder') return garder(a[0] ?? numero)
    if (commande === 'fin') {
      const dit = await garder('fin')
      setTimeout(() => navigateur.close().then(() => process.exit(0)), 200)
      return dit
    }
    if (!Object.hasOwn(GESTES, commande)) return `commandes : ${COMMANDES}`
    await GESTES[commande](a)
    if (commande !== 'voir' && commande !== 'attendre') await p.waitForTimeout(700)
    return voir()
  }
  createServer((requete, reponse) => {
    let corps = ''
    requete.on('data', (d) => { corps += d })
    requete.on('end', () => jouer(JSON.parse(corps)).catch((e) => `ÉCHEC ${String(e).slice(0, 400)}`).then((dit) => reponse.end(dit)))
  }).listen(Number(port), '127.0.0.1', () => console.log('prête'))
}

const [premier, ...reste] = process.argv.slice(2)
if (premier === 'ouvrir') await ouvrir(...reste)
else if (/^\d+$/.test(premier ?? '')) console.log(await (await fetch(`http://127.0.0.1:${premier}/`, { method: 'POST', body: JSON.stringify(reste) })).text())
else console.log(`ouvrir <dossier> <port> [largeur hauteur], puis <port> <commande> ; commandes : ${COMMANDES}`)
