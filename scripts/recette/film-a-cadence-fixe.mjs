import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { existsSync, linkSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pipeline } from 'node:stream/promises'

export const optionsDeCapture = {
  args: ['--enable-begin-frame-control', '--run-all-compositor-stages-before-draw', '--disable-threaded-animation', '--disable-threaded-scrolling'],
}

export function verifierLaDestination(chemin) {
  if (!chemin.endsWith('.webm')) throw new Error('Le film doit porter l’extension .webm.')
  if (existsSync(chemin)) throw new Error(`Ce fichier existe déjà : ${chemin}`)
}

export async function enregistrerSansEcraser(chemin, enregistrer) {
  verifierLaDestination(chemin)
  mkdirSync(dirname(chemin), { recursive: true })
  const prise = join(dirname(chemin), `.${randomUUID()}.webm`)
  try {
    await enregistrer(prise)
    linkSync(prise, chemin)
  } finally {
    rmSync(prise, { force: true })
  }
}

export const cadence = 25
const intervalle = 1000 / cadence

async function* images(session, demarrer, termine) {
  const { virtualTimeTicksBase } = await session.send('Emulation.setVirtualTimePolicy', { policy: 'pause' })
  let instant = virtualTimeTicksBase
  const avancer = async (pas = intervalle) => {
    const budgetEpuise = once(session, 'Emulation.virtualTimeBudgetExpired', { signal: AbortSignal.timeout(10_000) })
    await Promise.all([
      session.send('Emulation.setVirtualTimePolicy', { policy: 'advance', budget: pas }), budgetEpuise,
    ])
    instant += pas
    return session.send('HeadlessExperimental.beginFrame', {
      frameTimeTicks: instant, interval: intervalle, screenshot: { format: 'jpeg', quality: 90 },
    })
  }
  await avancer()
  await demarrer()
  let fin
  for (let numero = 1; ; numero++) {
    // Photographier entre deux échéances de minuteur, dès la première milliseconde du film.
    const { screenshotData } = await avancer(numero === 1 ? 0.5 : intervalle)
    if (!screenshotData) throw new Error(`Capture interrompue à l’image ${numero}.`)
    yield Buffer.from(screenshotData, 'base64')
    if (fin === undefined) {
      if (await termine()) fin = numero + cadence
      else if (numero >= 900 * cadence) throw new Error('Fin du film introuvable après 900 secondes.')
    }
    if (numero === fin) return
  }
}

export async function filmerACadenceFixe(page, chemin, demarrer, termine) {
  await enregistrerSansEcraser(chemin, async (prise) => {
    const session = await page.context().newCDPSession(page)
    const encodeur = spawn('ffmpeg', [
      '-nostdin', '-loglevel', 'error', '-n', '-f', 'image2pipe', '-framerate', String(cadence),
      '-c:v', 'mjpeg', '-threads', '2', '-i', 'pipe:0', '-c:v', 'libvpx-vp9', '-threads', '2',
      '-deadline', 'realtime', '-cpu-used', '6', '-pix_fmt', 'yuv420p', '-crf', '28', '-b:v', '0', prise,
    ], { stdio: ['pipe', 'ignore', 'inherit'] })
    const fermeture = once(encodeur, 'close')
    const arret = new AbortController()
    const signaler = (e) => arret.abort(e)
    page.on('pageerror', signaler)
    try {
      const [, [code, signal]] = await Promise.all([
        pipeline(images(session, demarrer, termine), encodeur.stdin, { signal: arret.signal }), fermeture,
      ])
      if (code !== 0) throw new Error(`Échec de ffmpeg (${signal ?? code}).`)
      arret.signal.throwIfAborted()
    } catch (e) {
      arret.signal.throwIfAborted()
      throw e
    } finally {
      page.off('pageerror', signaler)
      encodeur.kill()
      await Promise.allSettled([fermeture, session.detach()])
    }
  })
}
