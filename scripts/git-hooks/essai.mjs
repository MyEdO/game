// ESSAI À BLANC DES PORTES (#5573) : `npm run porte:essai -- [--message <fichier>] [--index]`.
// Rend, porte par porte et au fil de l'eau, tous les refus à venir des juges ci-dessous, au commit, au push et à
// la publication du diff de l'arbre (indexé ET non indexé ; l'index seul sous `--index`) ; sort en 1 s'il en
// existe un, en 0 sinon. Aucune règle n'est écrite ici : chaque porte est son JUGE, appelé.
//   pre-commit      `jugerLIndex` (`pre-commit.mjs`) : intégrité, et les formes que la CI refuse ;
//   commit-msg      `jugerFichierDeMessage` (`commit-msg.mjs`), `jugerLeCommit` et ses comptes compris : le
//                   message synthétisé ferme (`corrige #N`) chaque solde `.claude/soldes/<N>.md` de l'image ;
//                   un `--message` fourni n'est pas complété, ses soldes non fermés sont une NOTE ;
//   pre-push        `jugerPush` (`pre-push.mjs`) sur un commit SANS REF (`commitSansRef`) ;
//   publication     `refusDeLEtatLocal` (`scripts/ops/etapesDuTrain.mjs`, l'état local du préflight du train ; ses
//                   refus qui lisent origin, et le ticket de son commit de miroirs, restent au train) et
//                   `verdictDePublication` (`livraison.mjs`) sur `origin/main..<ce commit>` ;
//   couverture      `verdictDeLaTable` (`scripts/gates/toutes.mjs`) sur `ci.yml` ;
//   écrivains       le banc `scripts/corpus/gates/ecrivainsAtteints.test.mjs`, joué tel quel (son registre
//                   `ATTENDU` vit dans le test) ;
//   périmètre       le plan de `npm run test:perimetre -- --liste` (tests locaux, ce qui part en CI).
// Image jugée : un index EMPRUNTÉ, copie de l'index du dépôt sous os.tmpdir(), où entrent les changements de
// l'arbre (`stagerDuTravail`) ; l'environnement du processus le porte (`GIT_INDEX_FILE`) pendant les juges, et
// les miroirs d'agents n'y sont produits que dans lui (`produireLesMiroirs`, `disque: false`). Ni l'index du
// dépôt, ni HEAD, ni aucune ref, ni l'arbre de travail ne bougent. Écrivain : des objets git libres, les mémos
// d'analyse de `produireLesMiroirs` sous `<git-common-dir>/hooks-git/memos-analyse/`, et, sous un `mkdtempSync`
// d'os.tmpdir() retiré en `finally`, la copie de l'index, le message et les sorties des lancements de fond.
// Couverture, écrivains et périmètre lisent l'ARBRE de travail, `--index` compris ; les deux derniers
// tournent en fond dès le départ, leur durée est celle constatée à leur lecture.
import '../node-requis.mjs'
import { spawn } from 'node:child_process'
import { copyFileSync, mkdtempSync, openSync, closeSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { CODE_DIFFERE } from '../guards/lib/codesDeSortie.mjs'
import { dateLocale } from '../guards/lib/dateLocale.mjs'
import { numerosFermes } from '../guards/lib/fermetures.mjs'
import { INDEX, TRAVAIL, TRONC } from '../guards/lib/git/reperes.mjs'
import { brancheDe, cheminGit, depotDe, fusionnesEnCours, racineDe, rebaseEntame } from '../guards/lib/gitPorte.mjs'
import { commitSansRef, ecrireArbre, stagerDuTravail } from '../guards/lib/git/ecriture.mjs'
import { ecartsDuTravail, listerImage } from '../guards/lib/git/images.mjs'
import { refusDeGit, reussi } from '../guards/lib/git/verdict.mjs'
import { shaDe } from '../guards/lib/git/histoire.mjs'
import { verdictDePublication } from '../guards/lib/livraison.mjs'
import { porteDeTousLesProjets } from '../guards/lib/porteDesProjets.mjs'
import { gatesDeCi } from '../gates/gatesDeCi.mjs'
import { verdictDeLaTable } from '../gates/toutes.mjs'
import { filtresDePushDe } from '../gates/workflowsDuDepot.mjs'
import { ticketsDe } from '../ops/board.mjs'
import { refusDeLEtatLocal } from '../ops/etapesDuTrain.mjs'
import { jugerFichierDeMessage } from './commit-msg.mjs'
import { jugerLIndex, texteDesFormes } from './pre-commit.mjs'
import { analyzeDiffDuCommit, diffDuCommit, jugerLeCommit, ticketDuSolde } from './porte-du-commit.mjs'
import { jugerPush } from './pre-push.mjs'

const ZERO = '0'.repeat(40)

/** Le banc des écrivains, joué tel quel. */
export const BANC_DES_ECRIVAINS = 'scripts/corpus/gates/ecrivainsAtteints.test.mjs'

/** Les lancements de fond : nom de porte → commande (`shell`), jouée à la racine de l'arbre. */
const EN_FOND = Object.freeze({
  périmètre: 'npm run test:perimetre -- --liste',
  écrivains: `node --test ${BANC_DES_ECRIVAINS}`,
})

/** `env` sans index emprunté : les lancements de fond lisent l'arbre sous l'index du dépôt. PURE. */
const sansIndex = (env) => Object.fromEntries(Object.entries(env).filter(([cle]) => cle !== 'GIT_INDEX_FILE'))

/**
 * Le lancement de fond par défaut : `commande` sous un shell dans `cwd`, sa sortie dans un fichier (aucun tube
 * à vider pendant que les juges synchrones tiennent la boucle). Rend la promesse de `{ code, sortie }`.
 * @param {string} commande @param {{ cwd: string, env: NodeJS.ProcessEnv, dossier: string, nom: string }} lieu
 * @returns {Promise<{ code: number | string | null, sortie: string }>}
 */
export function lancerEnFond(commande, { cwd, env, dossier, nom }) {
  const chemin = join(dossier, `${nom.normalize('NFD').replace(/[^\w]/g, '')}.log`)
  const fd = openSync(chemin, 'w')
  return new Promise((rendre) => {
    const enfant = spawn(commande, { cwd, env, shell: true, stdio: ['ignore', fd, fd], windowsHide: true })
    const fin = (code) => { closeSync(fd); rendre({ code, sortie: readFileSync(chemin, 'utf8') }) }
    enfant.on('error', (e) => { closeSync(fd); rendre({ code: null, sortie: String(e?.message ?? e) }) })
    enfant.on('close', (code, signal) => fin(code ?? signal))
  })
}

/** Le message SYNTHÉTISÉ : un sujet, puis `corrige #N` pour chaque solde `soldes` de l'image et `refs #N` pour
 *  chaque autre ticket de la branche `chantier/<N>` (`ticketsDe`). PURE. */
function messageSynthetise({ branche, soldes }) {
  const lignes = [
    ...soldes.map((n) => `corrige #${n}`),
    ...(ticketsDe(branche ?? '') ?? []).filter((n) => !soldes.includes(n)).map((n) => `refs #${n}`),
  ]
  return `Essai à blanc des portes\n${lignes.length ? `\n${lignes.join('\n')}\n` : ''}`
}

/**
 * L'essai à blanc sur l'arbre de `cwd`. `message` : le chemin d'un fichier de message, sinon synthétisé
 * (`messageSynthetise`) ; `index` : l'index seul. Coutures : `mesurerComptes` (`jugerLeCommit`), `lireRefs`
 * (`jugerPush`), `lancer` (les lancements de fond, `EN_FOND`), `ecrire` (la sortie au fil de l'eau).
 * @returns {Promise<{ refus: Map<string, string[]>, message: string, code: 0 | 1 }>}
 */
export async function essayer({
  cwd = process.cwd(), message: fichierDuMessage = null, index: indexSeul = false, today = dateLocale(new Date()),
  mesurerComptes, lireRefs, lancer = lancerEnFond, ecrire = (texte) => process.stdout.write(texte),
} = {}) {
  const envDuDepot = sansIndex(process.env)
  const racine = resolve(racineDe(depotDe(cwd, { env: envDuDepot })) ?? cwd)
  const refus = new Map()
  const refuser = (porte, lignes) => { if (lignes.length) refus.set(porte, [...(refus.get(porte) ?? []), ...lignes]) }
  const dossier = mkdtempSync(join(tmpdir(), 'porte-essai-'))
  const depart = performance.now()
  const secondes = (debut) => `${((performance.now() - debut) / 1000).toFixed(1)} s`
  const annoncer = (porte, debut) => ecrire(`[essai] ${porte} — ${secondes(debut)} — ${refus.get(porte)?.length ?? 0} refus\n`)
  /** Une porte jugée dans son enclos : une exception est un refus NOMMÉ, les autres portes jugent. */
  const juger = async (porte, geste) => {
    const debut = performance.now()
    try { await geste() } catch (e) { refuser(porte, [`porte en PANNE : ${e?.stack ?? e}`]) }
    annoncer(porte, debut)
  }

  let texte = ''
  try {
    const fonds = Object.entries(EN_FOND).map(([porte, commande]) => {
      ecrire(`[essai] ${porte} — lancé en fond : ${commande}\n`)
      return { porte, fin: lancer(commande, { cwd: racine, env: envDuDepot, dossier, nom: porte }) }
    })

    const avant = process.env.GIT_INDEX_FILE
    try {
      const depotReel = depotDe(racine, { env: envDuDepot, porte: porteDeTousLesProjets })
      const emprunte = join(dossier, 'index')
      copyFileSync(resolve(racine, cheminGit(depotReel, 'index')), emprunte)
      process.env.GIT_INDEX_FILE = emprunte
      const depot = depotDe(racine, { porte: porteDeTousLesProjets })
      if (!indexSeul) {
        const suivis = new Set(listerImage(depot, INDEX))
        const chemins = [...new Set([...ecartsDuTravail(depot), ...listerImage(depot, TRAVAIL).filter((c) => !suivis.has(c))])]
        if (chemins.length) {
          const pose = stagerDuTravail(depot, { index: emprunte, chemins })
          if (!reussi(pose)) throw new Error(`arbre de travail non porté dans l'index emprunté : ${refusDeGit(pose)}`)
        }
      }
      const fichiers = analyzeDiffDuCommit(diffDuCommit(racine).numstat()).fichiers
      const soldes = fichiers.map(ticketDuSolde).filter((n) => n !== null)
      const branche = brancheDe(depot)
      texte = fichierDuMessage ? readFileSync(fichierDuMessage, 'utf8') : messageSynthetise({ branche, soldes })
      ecrire(`[essai] image : ${indexSeul ? "l'index seul" : "l'index et l'arbre de travail"}, ${fichiers.length} fichier(s) ; message ${fichierDuMessage ? `de ${fichierDuMessage}` : 'SYNTHÉTISÉ'} :\n${texte.replace(/^/gm, '  | ')}\n`)
      const fermes = new Set(numerosFermes(texte).map(Number))
      const nonFermes = soldes.filter((n) => !fermes.has(n))
      if (nonFermes.length) ecrire(`  NOTE : solde(s) de l'image que le message ne ferme pas, non jugé(s) : ${nonFermes.map((n) => `#${n}`).join(', ')}\n`)

      await juger('pre-commit', async () => {
        const { refus: integrite, formes, notes } = await jugerLIndex(racine, { disque: false })
        refuser('pre-commit', integrite)
        refuser('pre-commit', [...formes].flatMap(([famille, lignes]) => lignes.map((l) => `[${famille}, refusé en CI] ${l}`)))
        for (const note of notes) ecrire(note.replace(/^/gm, '  '))
        if (formes.size) ecrire(texteDesFormes(formes).replace(/^/gm, '  '))
      })

      await juger('commit-msg', async () => {
        const chemin = join(dossier, 'COMMIT_EDITMSG')
        writeFileSync(chemin, texte)
        // Le commit que l'essai modélise suit un `git add` de l'image : l'index du dépôt sera l'index emprunté,
        // aucun stage n'est écrasé (`evaluateHunksEmportes` sans objet).
        const verdict = await jugerFichierDeMessage(chemin, {
          editeur: ':', dir: racine, today,
          juger: (p) => jugerLeCommit({ ...p, commit: { ...diffDuCommit(racine, { pannes: p.pannes }), stages: () => null }, mesurerComptes }),
        })
        if (verdict) refuser('commit-msg', [verdict.reason])
      })

      const arbre = ecrireArbre(depot, { index: emprunte })
      if (!reussi(arbre)) throw new Error(`arbre de l'image non écrit : ${refusDeGit(arbre)}`)
      const tete = shaDe(depot, 'HEAD')
      const parents = tete ? [tete, ...fusionnesEnCours(depot)] : []
      const objet = commitSansRef(depot, { arbre: arbre.valeur.stdout.trim(), parents, message: texte })
      if (!reussi(objet)) throw new Error(`commit sans ref non écrit : ${refusDeGit(objet)}`)
      const sha = objet.valeur.stdout.trim()
      ecrire(`[essai] commit sans ref ${sha.slice(0, 9)} (${parents.length} parent(s))\n`)

      await juger('pre-push', async () => {
        if (!branche) { ecrire('  HEAD détachée : aucune ref à pousser, pre-push non joué\n'); return }
        const distant = shaDe(depot, `refs/remotes/origin/${branche}`) ?? ZERO
        const verdict = await jugerPush({ cwd: racine, stdin: `refs/heads/${branche} ${sha} refs/heads/${branche} ${distant}\n`, ...(lireRefs ? { lireRefs } : {}) })
        refuser('pre-push', verdict.refus)
      })

      await juger('publication', () => {
        refuser('publication', refusDeLEtatLocal({
          racine, entame: rebaseEntame(depot), detachee: branche === null, publication: false, branche: branche ?? 'HEAD',
          lireFiltres: () => filtresDePushDe(racine),
        }))
        const { ok, texte: verdict } = verdictDePublication(depotDe(racine), { base: TRONC.suivi, tete: sha })
        if (!ok) refuser('publication', [verdict])
      })

      await juger('couverture', () => {
        refuser('couverture', verdictDeLaTable(gatesDeCi({ cwd: racine })).refus)
      })
    } catch (e) {
      refuser('image', [`essai interrompu : ${e?.stack ?? e}`])
    } finally {
      if (avant === undefined) delete process.env.GIT_INDEX_FILE
      else process.env.GIT_INDEX_FILE = avant
    }

    for (const { porte, fin } of fonds) {
      const { code, sortie } = await fin
      const lignes = sortie.trimEnd().split('\n')
      const fin40 = lignes.slice(-40).join('\n')
      if (porte === 'périmètre' && code === CODE_DIFFERE) ecrire(`  périmètre DIFFÉRÉ (verrou des gestes lourds) :\n${fin40.replace(/^/gm, '    ')}\n`)
      else if (code !== 0) refuser(porte, [`\`${EN_FOND[porte]}\` sort en ${code} :\n${fin40}`])
      else if (porte === 'périmètre') ecrire(lignes.filter((l) => l.startsWith('[perimetre]')).map((l) => `  ${l}\n`).join(''))
      ecrire(`[essai] ${porte} — ≤ ${secondes(depart)} — ${refus.get(porte)?.length ?? 0} refus\n`)
    }
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }

  ecrire(refus.size ? `[essai] REFUS À VENIR (${[...refus.values()].flat().length}) :\n` : `[essai] aucun refus à venir — ${secondes(depart)}\n`)
  for (const [porte, lignes] of refus) ecrire(`${porte} :\n${lignes.map((l) => `  ${l.replace(/\n/g, '\n    ')}`).join('\n')}\n`)
  return { refus, message: texte, code: refus.size ? 1 : 0 }
}

if (import.meta.main) {
  const argv = process.argv.slice(2)
  const i = argv.indexOf('--message')
  const inconnus = argv.filter((a, k) => a !== '--index' && a !== '--message' && k !== i + 1)
  if ((i !== -1 && !argv[i + 1]) || inconnus.length) {
    process.stderr.write(`[essai] usage : npm run porte:essai -- [--message <fichier>] [--index]${inconnus.length ? ` — inconnu(s) : ${inconnus.join(' ')}` : ''}\n`)
    process.exit(2)
  }
  const { code } = await essayer({ message: i === -1 ? null : resolve(argv[i + 1]), index: argv.includes('--index') })
  process.exit(code)
}
