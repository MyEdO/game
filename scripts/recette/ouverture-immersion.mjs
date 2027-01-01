// Ouverture depuis le titre d’une campagne construite. MyEdO/game#7374
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright'
import { servir } from '../../hotes/godot/servir.mjs'
import { lancerLeNavigateurEpingle, pageServie } from './navigateur.mjs'

const USAGE = 'node scripts/recette/ouverture-immersion.mjs <dossier> --web <page construite> [--chrome] [--format 1440x900]'

/** Toutes les dates du relevé sont en ms depuis le clic, celles du film en ms depuis l’époque. */
export function bilan({ origine, progressionMs, commandesMs, deuxRafMs, toucheMs, depart, arrivee, premierDessinMs, dessinMs, taches }, film) {
  if (!depart || !arrivee || !['x', 'z'].some(axe => Math.fround(arrivee[axe]) !== Math.fround(depart[axe]))) throw new Error('Aucun pas après ArrowUp')
  if (![origine, progressionMs, commandesMs, deuxRafMs, toucheMs, premierDessinMs, dessinMs].every(Number.isFinite)
    || progressionMs < 0 || progressionMs > commandesMs || commandesMs > toucheMs || toucheMs > dessinMs || deuxRafMs < commandesMs) {
    throw new Error('Chronologie de l’ouverture non mesurable')
  }
  const i = film.findIndex(t => t >= origine + dessinMs)
  const jauge = film.findIndex(t => t >= origine + progressionMs)
  if (jauge < 0 || film[jauge] >= origine + commandesMs || i < 1 || film[i - 1] < origine + premierDessinMs || !(film[i + 1] > film[i])) throw new Error('Film incomplet (jauge, avant, mouvement, suivante)')
  const captures = { jauge: film[jauge] - origine, avant: film[i - 1] - origine, mouvement: film[i] - origine, suivante: film[i + 1] - origine }
  const jusquA = borne => taches.filter(({ debutMs, dureeMs }) => dureeMs > 200 && debutMs + dureeMs > 0 && debutMs < borne)
  const blocages = jusquA(captures.mouvement), jusquALaSuivante = jusquA(captures.suivante)
  return {
    captures, blocages, nombre: blocages.length, pireMs: Math.max(0, ...blocages.map(t => t.dureeMs)),
    jusquALaSuivante: { blocages: jusquALaSuivante, nombre: jusquALaSuivante.length },
    verdictTaches: blocages.length ? 'dépassement de 200 ms' : 'aucune tâche supérieure à 200 ms',
  }
}

function observer() {
  document.addEventListener('DOMContentLoaded', () => {
    document.head.append(Object.assign(document.createElement('link'), { rel: 'icon', href: 'data:,' }))
  })
  const m = globalThis.ouverture = { taches: [], progression: [] }
  const maintenant = () => performance.now() - m.clic
  const gl = WebGL2RenderingContext.prototype
  const { getUniformLocation, useProgram, uniform3f, drawElements } = gl
  const yeux = new WeakMap(), actifs = new WeakMap(), poses = new WeakMap(), dessins = new WeakMap()
  gl.getUniformLocation = function (programme, nom) {
    const lieu = getUniformLocation.call(this, programme, nom)
    if (lieu && nom === 'eye') yeux.set(lieu, programme)
    return lieu
  }
  gl.useProgram = function (programme) {
    useProgram.call(this, programme)
    actifs.set(this, programme)
  }
  gl.uniform3f = function (lieu, x, y, z) {
    uniform3f.call(this, lieu, x, y, z)
    const programme = yeux.get(lieu)
    if (programme) poses.set(programme, { x: Math.fround(x), z: Math.fround(z) })
  }
  gl.drawElements = function (mode, nombre, type, debut) {
    drawElements.call(this, mode, nombre, type, debut)
    const pose = poses.get(actifs.get(this))
    if (!pose || m.clic === undefined || m.arrivee || !this.canvas.matches('.visite-de-campagne .rue-de-la-ville canvas')) return
    dessins.set(this.canvas, pose)
    m.premierDessinMs ??= maintenant()
    if (m.toucheMs === undefined) return
    m.depart ??= pose
    if (pose.x !== m.depart.x || pose.z !== m.depart.z) {
      m.dessinMs = maintenant()
      m.arrivee = pose
      m.canevas = { largeur: this.canvas.width, hauteur: this.canvas.height }
      globalThis.repere('dessin', m.origine + m.dessinMs)
    }
  }

  addEventListener('keydown', e => {
    if (e.isTrusted && e.code === 'ArrowUp' && m.commandesMs !== undefined && m.toucheMs === undefined) {
      m.toucheMs = maintenant()
      m.depart = dessins.get(document.querySelector('.visite-de-campagne .rue-de-la-ville canvas'))
    }
  }, true)
  new PerformanceObserver(liste => {
    for (const { startTime, duration } of liste.getEntries()) {
      if (duration > 200 && m.clic !== undefined) m.taches.push({ debutMs: startTime - m.clic, dureeMs: duration })
    }
  }).observe({ type: 'longtask' })

  function progression() {
    if (m.commandesMs !== undefined) return
    const barre = document.querySelector('.visite-de-campagne .gs-jauge i, .visite-de-campagne [role=progressbar]')
    const valeur = barre?.style.width || barre?.getAttribute('aria-valuenow')
    if (barre && barre.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && barre.getBoundingClientRect().width > 0
      && valeur !== m.progression.at(-1)?.valeur && (valeur === null || parseFloat(valeur) > 0)) {
      const ms = maintenant()
      m.progression.push({ ms, valeur })
      if (m.progressionMs === undefined) {
        m.progressionMs = ms
        globalThis.repere('jauge', m.origine + ms)
      }
    }
    requestAnimationFrame(progression)
  }
  addEventListener('click', e => {
    if (!e.isTrusted || !e.target.closest('.accueil-de-campagne [data-id=visiter]') || m.clic !== undefined) return
    m.clic = performance.now()
    m.origine = performance.timeOrigin + m.clic
    requestAnimationFrame(progression)
    const pret = new MutationObserver(() => {
      if (!document.querySelector('.visite-de-campagne [data-basculer]')) return
      pret.disconnect()
      m.commandesMs = maintenant()
      globalThis.avancer()
      requestAnimationFrame(() => requestAnimationFrame(() => { m.deuxRafMs = maintenant() }))
    })
    pret.observe(document, { childList: true, subtree: true })
  }, true)
}

/** Les repères et les JPEG arrivent par deux canaux. Garder les dates et une courte fenêtre de rattrapage. */
async function parcourir(page, dossier, rapport) {
  const cdp = await page.context().newCDPSession(page)
  const film = [], images = new Map(), reperes = {}
  function retenir() {
    const i = film.length - 16
    if (i < 0) return
    const t = film[i]
    if (t >= reperes.jauge && !(film[i - 1] >= reperes.jauge)) return
    if (film[i + 1] >= reperes.dessin && !(film[i - 2] >= reperes.dessin)) return
    images.delete(t)
  }
  await page.exposeFunction('repere', (nom, t) => { reperes[nom] = t })
  await page.exposeFunction('avancer', () => page.keyboard.down('ArrowUp'))
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(e => rapport.erreurs.push(e.message))
    const t = metadata.timestamp * 1000
    film.push(t)
    images.set(t, data)
    retenir()
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 75, maxWidth: 768, maxHeight: 480, everyNthFrame: 1 })
  await page.locator('.accueil-de-campagne [data-id=visiter]').click()
  await page.waitForFunction(() => globalThis.ouverture.commandesMs !== undefined || document.querySelector('.visite-de-campagne [role=alert]'))
  const alerte = await page.locator('.visite-de-campagne [role=alert]').allTextContents()
  if (alerte.length) throw new Error(alerte.join(' '))
  try {
    await page.waitForFunction(() => globalThis.ouverture.arrivee && globalThis.ouverture.deuxRafMs, null, { timeout: 30_000 })
  } catch (e) {
    throw new Error('Aucun pas ou double rappel après les commandes : ' + e.message, { cause: e })
  } finally {
    await page.keyboard.up('ArrowUp')
  }
  for (let i = 0; i < 200 && !(film.at(-2) >= reperes.dessin); i++) await page.waitForTimeout(50)
  await cdp.send('Page.stopScreencast')
  Object.assign(rapport, await page.evaluate(() => {
    const gl = document.querySelector('.visite-de-campagne .rue-de-la-ville canvas').getContext('webgl2')
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      ...globalThis.ouverture, version: document.querySelector('meta[name=version]')?.content,
      appareil: info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
    }
  }))
  if (!rapport.appareil || !rapport.version || !rapport.canevas?.largeur || !rapport.canevas.hauteur) throw new Error('Appareil, version ou canevas non mesurable')
  Object.assign(rapport, bilan(rapport, film))
  for (const [nom, ms] of Object.entries(rapport.captures)) {
    const jpeg = images.get(rapport.origine + ms)
    if (!jpeg) throw new Error('Capture absente : ' + nom)
    writeFileSync(join(dossier, nom + '.jpg'), Buffer.from(jpeg, 'base64'))
  }
}

async function mesurer(dossier, { web, format, chrome }) {
  const [largeur, hauteur] = format.split('x').map(Number)
  const erreurs = [], rapport = { largeur, hauteur, erreurs }
  mkdirSync(dossier, { recursive: true })
  const { url, fermer } = await servir({ web })
  let navigateur
  try {
    const args = ['--enable-gpu']
    navigateur = chrome ? await chromium.launch({ channel: 'chrome', args }) : await lancerLeNavigateurEpingle({ args })
    rapport.navigateur = navigateur.version()
    const page = await pageServie(navigateur, {
      origine: url, chemin: '', erreurs, echecs: erreurs,
      avant(contexte) {
        contexte.setDefaultTimeout(180_000)
        return contexte.addInitScript(observer)
      },
    }, [largeur, hauteur], {}, '.accueil-de-campagne [data-id=visiter]')
    try {
      await parcourir(page, dossier, rapport)
    } catch (e) {
      Object.assign(rapport, await page.evaluate(() => globalThis.ouverture).catch(() => null))
      throw e
    }
  } catch (e) {
    erreurs.push(e.message)
  } finally {
    try { await navigateur?.close() } finally { fermer() }
    writeFileSync(join(dossier, 'rapport.json'), JSON.stringify(rapport, null, 2) + '\n')
  }
  if (erreurs.length) throw new Error(erreurs.join('\n'))
  console.log(rapport.verdictTaches, { nombre: rapport.nombre, pireMs: rapport.pireMs, captureARevoirMs: rapport.captures.mouvement })
}

if (import.meta.main) {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: {
    web: { type: 'string' }, format: { type: 'string', default: '1440x900' }, chrome: { type: 'boolean' }, help: { type: 'boolean' },
  } })
  if (values.help) console.log(USAGE)
  else {
    if (!values.web || positionals.length !== 1 || !/^[1-9]\d*x[1-9]\d*$/.test(values.format)) throw new Error(USAGE)
    await mesurer(resolve(positionals[0]), values)
  }
}
