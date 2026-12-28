// La veille du train : transitions, codes, échéances et mort du run.
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { envDeDepotForge } from '../guards/lib/depotGabarit.mjs'
import { ecrireJsonAtomique } from '../guards/lib/ecritureJsonAtomique.mjs'
import { prendreVerrou } from '../test/verrou.mjs'
import {
  CODE_ARRET_MOTEUR,
  CODE_BORNE_DEPASSEE,
  CODE_INDETERMINEE,
  codeDeVerdict,
  commandeDeVeille,
  cheminsDeJournal,
  entameDuRun,
  envDeLancement,
  idDeRun,
  ligneDePublication,
  pidDeRun,
  runDe,
  journalInitial,
  journalVide,
  lireJournal,
  optionsDe,
  runEnVol,
  cheminDeTrace,
  sortirHorsJournal,
  verdictDeTrace,
} from './publicationDonnee.mjs'
import {
  CODE_CONSTAT_IMPOSSIBLE,
  ECHEANCE_SANS_RUN_MS,
  borneDeVeilleMin,
  identiteDuTrain,
  transitionsDuRun,
  veillerLeTrain,
  constaterLaMort,
  etatDuTrain,
  jouerLeTrain,
  mortDuRun,
  transitionDuRun,
} from './publierTrain.mjs'
import { BORNE_EJECTIONS } from './etapesDuTrain.mjs'
import { factice, implantationDuCli, LANCEMENT_DU_RUN, RUN, veille, gitDeLaCli } from './publierDeBanc.mjs'

const AVANT = '4100-1780000000000'

/** Les journaux que le disque porte, sauvegarde après sauvegarde, pendant qu'un run joue `etapes` —
 *  écrits par le MOTEUR réel (`jouerLeTrain`), puis le verdict tel que `main` le pose. */
function journauxDuRun(etapes, { run = RUN, journal = journalVide('b') } = {}) {
  const vus = []
  entameDuRun(journal, { run, pid: pidDeRun(run), creation: runDe(run).lancement, fileTimeoutMin: 10 })
  vus.push(structuredClone(journal))
  let verdict
  try {
    verdict = jouerLeTrain({ tete: 't' }, etapes, journal, { sauver: (j) => vus.push(structuredClone(j)) })
  } catch (e) {
    verdict = { etat: 'rouge', etape: 'moteur', raison: `ARRÊT INATTENDU : ${e.message}` }
  }
  journal.verdict = verdict
  vus.push(structuredClone(journal))
  return vus
}

test('veillerLeTrain : un run VERT — une ligne par transition, numérotée, la ligne PUBLICATION:, code 0', () => {
  const vus = journauxDuRun([factice('un', { ok: true, dit: 'arbre propre' }), factice('deux', { ok: true, dit: 'poussé' })])
  const { code, lignes } = veille(vus)
  assert.equal(code, 0)
  assert.deepEqual(lignes, ['#1 un — en-vol', '#2 un — vert — arbre propre', '#3 deux — en-vol', '#4 deux — vert — poussé', 'PUBLICATION: vert null'])
})

test('veillerLeTrain : un run ROUGE — la raison en UNE ligne, code 1', () => {
  const vus = journauxDuRun([factice('un', { ok: true }), factice('deux', { ok: false, raison: 'arbre NON COMMITÉ (2) :\n    a.ts\n    b.ts' })])
  const { code, lignes } = veille(vus)
  assert.equal(code, 1)
  assert.deepEqual(lignes.slice(-2), ['#4 deux — rouge — arbre NON COMMITÉ (2) : · a.ts · b.ts', 'PUBLICATION: rouge deux — arbre NON COMMITÉ (2) :'])
})

test('veillerLeTrain : un run INDÉTERMINÉ sort sur le code du train', () => {
  const vus = journauxDuRun([factice('un', { indetermine: true, raison: 'aucune fusion en 10 min' })])
  const { code, lignes } = veille(vus)
  assert.equal(code, CODE_INDETERMINEE)
  assert.equal(lignes.at(-1), 'PUBLICATION: indéterminée file null')
})

test('veillerLeTrain : ARRÊT MOTEUR — verdict `rouge moteur`, ou train mort sans verdict', () => {
  const vus = journauxDuRun([
    factice('un', () => {
      throw new Error('boum')
    }),
  ])
  const vu = veille(vus)
  assert.equal(vu.code, CODE_ARRET_MOTEUR)
  assert.deepEqual(vu.lignes, ['#1 un — en-vol', 'PUBLICATION: rouge moteur — ARRÊT INATTENDU : boum'])

  // Mort en vol (#2493) : le journal reste `en-vol`, sans verdict. La mort est CONSTATÉE au journal
  // (`constaterLaMort`), relue, émise, puis la veille sort sur le verdict constaté.
  const enVol = journauxDuRun([factice('un', { ok: true })]).slice(0, 2)
  const dossier = mkdtempSync(join(tmpdir(), 'constat-'))
  try {
    const chemins = { dossier, json: join(dossier, 'b.json'), log: join(dossier, 'b.log') }
    ecrireJsonAtomique(chemins.json, enVol[1])
    writeFileSync(chemins.log, '')
    const a = new Date(LANCEMENT_DU_RUN).toISOString()
    const mort = veille([], {
      lire: () => lireJournal(chemins.json, 'b'), vivant: () => false,
      constater: () => constaterLaMort({ chemins, par: 'veille 99', vivant: () => false, maintenant: () => LANCEMENT_DU_RUN, mesurer: () => assert.fail('aucune mesure hors de `fin`') }),
    })
    const raison = `train 4242 mort pendant un (constat : veille 99, ${a})`
    assert.equal(mort.code, CODE_ARRET_MOTEUR)
    assert.deepEqual(mort.lignes, ['#1 un — en-vol', `#2 un — rouge — INTERROMPUE : ${raison}`, `PUBLICATION: rouge moteur — ${raison}`])
    assert.deepEqual(JSON.parse(readFileSync(chemins.json, 'utf8')).verdict, { etat: 'rouge', etape: 'moteur', raison, constat: { par: 'veille 99', a } })
    assert.equal(readFileSync(chemins.log, 'utf8'), `[publier] un — INTERROMPUE : ${raison}\nPUBLICATION: rouge moteur — ${raison}\n`)
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
  // Le verdict écrit juste avant la mort gagne : la veille, sans constat, le lit à la relecture.
  const tardif = veille([enVol[1], journauxDuRun([factice('un', { ok: true })]).at(-1)], { vivant: () => false })
  assert.equal(tardif.code, 0)
})

// #2603
test('veillerLeTrain : sans son run au journal, rien n’est conclu sur la vie du pid — à l’échéance comptée depuis le LANCEMENT, CODE_BORNE_DEPASSEE', () => {
  const avant = journauxDuRun([factice('un', { ok: true })], { run: AVANT }).at(-1)
  const ligne = `[veille] aucun run ${RUN} au journal ${ECHEANCE_SANS_RUN_MS / 60_000} min après son lancement — \`npm run ops:publier -- --etapes\``
  for (const lu of [avant, null]) {
    const sansRun = veille([lu], { vivant: () => false })
    assert.equal(sansRun.code, CODE_BORNE_DEPASSEE)
    assert.equal(sansRun.horloge - LANCEMENT_DU_RUN, ECHEANCE_SANS_RUN_MS)
    assert.deepEqual(sansRun.lignes, [ligne], 'ni `rouge moteur` ni « mort » avant l’échéance')
  }
  assert.ok(ECHEANCE_SANS_RUN_MS < borneDeVeilleMin(10) * 60_000, 'l’échéance sans run passe avant la borne du run')
  // Le run écrit APRÈS le départ de la veille est suivi jusqu'à son verdict.
  const courant = journauxDuRun([factice('un', { ok: true, dit: 'neuf' })])
  const tardif = veille([avant, avant, ...courant], { vivant: () => false })
  assert.equal(tardif.code, 0)
})

test('#4602 : un changement de run ou un verdict concurrent gagne à la relecture sous verrou', (t) => {
  const dossier = mkdtempSync(join(tmpdir(), 'constat-concurrent-'))
  t.after(() => rmSync(dossier, { recursive: true, force: true }))
  const chemins = { json: join(dossier, 'journal.json'), log: join(dossier, 'journal.log') }
  const [, interruption] = journauxDuRun([factice('file', { ok: true })])
  const nouveauRun = { ...interruption, run: AVANT }
  const verdictConcurrent = { ...interruption, verdict: { etat: 'vert' } }
  writeFileSync(chemins.log, '')
  for (const publie of [nouveauRun, verdictConcurrent]) {
    ecrireJsonAtomique(chemins.json, interruption)
    const tenant = prendreVerrou({ chemin: chemins.json + '.constat.verrou', libelle: 'constat concurrent' })
    assert.equal(tenant.etat, 'pris')
    let horloge = LANCEMENT_DU_RUN
    let sommeil = 0
    assert.equal(constaterLaMort({
      chemins, par: 'veille', runAttendu: RUN, vivant: () => false, maintenant: () => horloge,
      dormir: (ms) => {
        assert.equal(++sommeil, 1)
        horloge += ms
        ecrireJsonAtomique(chemins.json, publie)
        tenant.liberer()
      },
    }), null)
    assert.equal(sommeil, 1)
    assert.deepEqual(JSON.parse(readFileSync(chemins.json, 'utf8')), publie)
    assert.equal(readFileSync(chemins.log, 'utf8'), '')
  }
})

test('#4602 : le verrou de constat indisponible ne repousse pas la décision de veille au-delà de son échéance', (t) => {
  const dossier = mkdtempSync(join(tmpdir(), 'constat-refuse-'))
  t.after(() => rmSync(dossier, { recursive: true, force: true }))
  const chemins = { json: join(dossier, 'journal.json'), log: join(dossier, 'journal.log') }
  const [, interruption] = journauxDuRun([factice('file', { ok: true })])
  ecrireJsonAtomique(chemins.json, interruption)
  const tenant = prendreVerrou({ chemin: chemins.json + '.constat.verrou', libelle: 'constat concurrent' })
  assert.equal(tenant.etat, 'pris')
  try {
    let horloge = LANCEMENT_DU_RUN
    const vue = veille([], {
      lire: () => lireJournal(chemins.json, null),
      vivant: () => false,
      constater: () => constaterLaMort({
        chemins, par: 'veille', runAttendu: RUN, vivant: () => false, maintenant: () => horloge,
        dormir: (ms) => { horloge += ms },
      }),
      dormir: () => assert.fail('le refus du verrou ne rend pas la veille à son cycle de sondage'),
    })
    assert.equal(horloge - LANCEMENT_DU_RUN, 10_000)
    assert.equal(vue.code, CODE_CONSTAT_IMPOSSIBLE)
    assert.match(vue.lignes.at(-1), /constat impossible .*tenu par le PID/)
    assert.deepEqual(JSON.parse(readFileSync(chemins.json, 'utf8')), interruption)
    assert.equal(existsSync(chemins.log), false)
  } finally {
    tenant.liberer()
  }
})

// #2603
test('publication concurrente : l’enfant refusé au verrou laisse sa trace, sa veille rend le refus en ≤ 10 s, puis toute veille lancée après coup', () => {
  const { racine } = implantationDuCli()
  const branche = 'chantier/2603-concurrente'
  const chemins = cheminsDeJournal(racine, branche)
  const tenant = prendreVerrou({ chemin: `${chemins.json}.publication.verrou`, libelle: 'publication concurrente', commande: 'ops:publier', cwd: racine })
  try {
    assert.equal(tenant.etat, 'pris')
    mkdirSync(chemins.dossier, { recursive: true })
    ecrireJsonAtomique(chemins.json, entameDuRun(journalVide(branche), { run: idDeRun({ pid: process.pid, lancement: Date.now() }), pid: process.pid, creation: performance.timeOrigin, fileTimeoutMin: 10 }))
    const lancement = Date.now()
    const enfant = spawnSync(process.execPath, [join(racine, 'scripts/ops/publier.mjs')], {
      cwd: racine, encoding: 'utf8',
      env: { ...envDeDepotForge(), ...gitDeLaCli(racine, branche), WFRP_PUBLIER_ENFANT: '1', WFRP_PUBLIER_LOG: chemins.log, ...envDeLancement(lancement) },
    })
    const run = idDeRun({ pid: enfant.pid, lancement })
    const refus = `PUBLICATION: rouge moteur — [verrou] publication de ${branche} : tenu par le PID ${process.pid}`
    assert.equal(enfant.status, CODE_ARRET_MOTEUR, enfant.stderr)
    assert.ok(readFileSync(chemins.log, 'utf8').includes(`[verrou] commande : ops:publier\n`), 'le refus atteint le log')
    const lignes = []
    let horloge = lancement
    const code = veillerLeTrain({
      run, fileTimeoutMin: 10, journal: chemins.json, pid: 99, ecrire: (l) => lignes.push(l),
      lire: () => lireJournal(chemins.json, branche),
      trace: () => verdictDeTrace(chemins.dossier, run),
      maintenant: () => horloge,
      dormir: (ms) => { horloge += ms },
    })
    assert.equal(code, CODE_ARRET_MOTEUR, lignes.join('\n'))
    assert.ok(horloge - lancement <= 10_000, `verdict à ${horloge - lancement} ms du lancement`)
    assert.equal(lignes.at(-1), refus)
    for (const constat of [[], ['--constat']]) {
      const veille = spawnSync(process.execPath, [join(racine, 'scripts/ops/publier.mjs'), '--veiller', run, ...constat], {
        cwd: racine, encoding: 'utf8', timeout: 30_000,
        env: { ...envDeDepotForge(), ...gitDeLaCli(racine, branche), WFRP_PUBLIER_ENFANT: '', WFRP_PUBLIER_LOG: '' },
      })
      assert.equal(veille.status, CODE_ARRET_MOTEUR, `${constat} ${veille.stdout}${veille.stderr}`)
      assert.equal(veille.stdout.trimEnd().split('\n').at(-1), refus)
    }
  } finally {
    if (tenant.etat === 'pris') tenant.liberer()
    rmSync(racine, { recursive: true, force: true })
  }
})

// #2603
test('trace d’un run : celle d’un AUTRE run n’est jamais lue pour le run veillé ; une ligne partielle ne conclut rien ; les périmées partent', () => {
  const dossier = mkdtempSync(join(tmpdir(), 'publier-trace-'))
  try {
    const log = join(dossier, 'chantier_2603.log')
    const perimee = cheminDeTrace(dossier, '4000-1700000000000')
    writeFileSync(perimee, '')
    utimesSync(perimee, new Date(0), new Date(0))
    assert.equal(sortirHorsJournal({ log, run: AVANT, raison: 'refus de l’autre run' }), CODE_ARRET_MOTEUR)
    assert.equal(existsSync(perimee), false)
    assert.equal(verdictDeTrace(dossier, AVANT).raison, 'refus de l’autre run')
    assert.equal(verdictDeTrace(dossier, RUN), null)
    copyFileSync(cheminDeTrace(dossier, AVANT), cheminDeTrace(dossier, RUN))
    assert.equal(verdictDeTrace(dossier, RUN), null, 'nommée du run veillé, elle porte un autre run')
    writeFileSync(cheminDeTrace(dossier, RUN), `{"run":"${RUN}","verdict":{"etat":"rou`)
    assert.equal(verdictDeTrace(dossier, RUN), null)
    const sansTrace = veille([null], { trace: () => verdictDeTrace(dossier, RUN) })
    assert.equal(sansTrace.code, CODE_BORNE_DEPASSEE)
    assert.equal(sansTrace.horloge - LANCEMENT_DU_RUN, ECHEANCE_SANS_RUN_MS)
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
})

// #2603
test('sortirHorsJournal : la trace s’écrit AVANT le log, et un log qui lève ne la perd pas ni ne change le code', (t) => {
  const dossier = mkdtempSync(join(tmpdir(), 'publier-trace-'))
  t.after(() => rmSync(dossier, { recursive: true, force: true }))
  const log = join(dossier, 'chantier_2603.log')
  const code = sortirHorsJournal({
    log, run: RUN, raison: 'refus',
    ecrire: (chemin, texte) => {
      if (chemin === log) throw new Error('EBUSY')
      writeFileSync(chemin, texte, { flag: 'a' })
    },
  })
  assert.equal(code, CODE_ARRET_MOTEUR)
  assert.equal(verdictDeTrace(dossier, RUN).raison, 'refus')
})

// #2603
test('sortirHorsJournal : une purge qui lève vient APRÈS la trace, ni ne la perd ni ne change le code, et le log s’écrit', (t) => {
  const dossier = mkdtempSync(join(tmpdir(), 'publier-trace-'))
  t.after(() => rmSync(dossier, { recursive: true, force: true }))
  const log = join(dossier, 'chantier_2603.log')
  const code = sortirHorsJournal({ log, run: RUN, raison: 'refus', purger: () => { throw new Error('EPERM: readdir') } })
  assert.equal(code, CODE_ARRET_MOTEUR)
  assert.equal(verdictDeTrace(dossier, RUN).raison, 'refus')
  assert.equal(readFileSync(log, 'utf8'), 'refus\nPUBLICATION: rouge moteur — refus\n')
})

// #2603
test('option inconnue : le parent refuse AVANT de détacher ; l’enfant qui la voit laisse sa trace, et sa veille rend 4 à 0 ms', (t) => {
  const { racine } = implantationDuCli()
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  const branche = 'chantier/2603-inconnue'
  const chemins = cheminsDeJournal(racine, branche)
  mkdirSync(chemins.dossier, { recursive: true })
  const parent = spawnSync(process.execPath, [join(racine, 'scripts/ops/publier.mjs'), '--file-timeout-min', '--detache', '--depuis', '3'], {
    cwd: racine, encoding: 'utf8',
    env: { ...envDeDepotForge(), ...gitDeLaCli(racine, branche), WFRP_PUBLIER_ENFANT: '', WFRP_PUBLIER_LOG: '' },
  })
  assert.equal(parent.status, 1, parent.stderr)
  assert.match(parent.stderr, /\[publier\] option inconnue : --file-timeout-min --detache\n {2}usage : node scripts\/ops\/publier\.mjs \[--detache\]/)
  assert.doesNotMatch(parent.stdout, /pid=/)
  const lancement = Date.now()
  const enfant = spawnSync(process.execPath, [join(racine, 'scripts/ops/publier.mjs'), '--inconnue'], {
    cwd: racine, encoding: 'utf8',
    env: { ...envDeDepotForge(), ...gitDeLaCli(racine, branche), WFRP_PUBLIER_ENFANT: '1', WFRP_PUBLIER_LOG: chemins.log, ...envDeLancement(lancement) },
  })
  assert.equal(enfant.status, CODE_ARRET_MOTEUR, enfant.stderr)
  const run = idDeRun({ pid: enfant.pid, lancement })
  let horloge = lancement
  const lignes = []
  const code = veillerLeTrain({
    run, fileTimeoutMin: 10, journal: chemins.json, pid: 99, ecrire: (l) => lignes.push(l),
    lire: () => lireJournal(chemins.json, branche),
    trace: () => verdictDeTrace(chemins.dossier, run),
    maintenant: () => horloge,
    dormir: (ms) => { horloge += ms },
  })
  assert.equal(code, CODE_ARRET_MOTEUR, lignes.join('\n'))
  assert.equal(horloge - lancement, 0)
  assert.equal(lignes.at(-1), 'PUBLICATION: rouge moteur — [publier] option inconnue : --inconnue')
})

// #2603
test('veillerLeTrain : N tours sur le même pid vivant, UNE mesure de création (`identiteDuTrain`) ; re-mesurée au-delà de douze tours', () => {
  const [entame, enVol, ...fin] = journauxDuRun([factice('un', { ok: true })])
  const tours = (n) => {
    let horloge = LANCEMENT_DU_RUN
    let mesures = 0
    const lectures = [entame, ...Array(n - 1).fill(enVol), ...fin]
    let i = 0
    const code = veillerLeTrain({
      run: RUN, fileTimeoutMin: 10, ecrire: () => {}, vivant: () => true,
      lire: () => lectures[Math.min(i++, lectures.length - 1)],
      identite: identiteDuTrain({ lireCreation: () => { mesures += 1; return LANCEMENT_DU_RUN }, toleranceMs: 1_000 }, () => horloge),
      maintenant: () => horloge, dormir: (ms) => { horloge += ms },
    })
    assert.equal(code, 0)
    return mesures
  }
  assert.equal(tours(10), 1)
  assert.equal(tours(14), 2)
})

// #2603
test('runEnVol : le run SANS VERDICT vit si son pid vit, né à sa naissance ; réutilisé, il est mort (`publier.mjs` `echouer`, `etatDuTrain`, `preparerPublication`)', () => {
  const journal = { run: RUN, pid: 4242, naissance: { pid: 4242, creation: 5_000 }, verdict: null }
  const vit = (creation, j = journal, vivant = (pid) => pid === 4242) => runEnVol(j, { lireCreation: () => creation, toleranceMs: 1_000 }, { estVivant: vivant })
  assert.equal(vit(6_001), false, 'pid réutilisé')
  assert.equal(vit(6_000), true)
  assert.equal(vit(null), true, 'mesure indéterminée')
  assert.equal(vit(6_000, journal, () => false), false, 'pid absent')
  assert.equal(vit(6_000, { ...journal, verdict: { etat: 'vert' } }), false, 'un run jugé ne vit plus')
  assert.equal(vit(9_999, { ...journal, naissance: { pid: 100, creation: 5_000 } }), true, 'la naissance d’un AUTRE pid ne juge rien')
  assert.equal(vit(9_999, { ...journal, naissance: undefined }), true, 'journal d’avant la naissance : l’existence seule (`NAISSANCE_ABSENTE`)')
  assert.equal(vit(9_999, { ...journal, naissance: undefined }, () => false), false)
  assert.equal(vit(6_000, null), false, 'aucun journal')
})

// #2603
test('mortDuRun : un pid vivant né APRÈS la `creation` du journal est réutilisé, donc mort ; sous la tolérance ou indéterminé, vivant', () => {
  const journal = { run: RUN, pid: 4242, naissance: { pid: 4242, creation: 5_000 }, verdict: null, etapes: { file: { etat: 'en-vol', run: RUN, seq: 9 } } }
  const mort = (creation) => mortDuRun(journal, { vivant: (pid) => pid === 4242, identite: { lireCreation: () => creation, toleranceMs: 1_000 } })
  assert.deepEqual(mort(6_001), { pid: 4242, nom: 'file' })
  assert.equal(mort(6_000), null)
  assert.equal(mort(null), null)
})

// #2603
test('mortDuRun et etatDuTrain : un journal sans `pid` reçoit le même verdict, quel que soit le pid de son run', () => {
  const sansPid = { run: RUN, verdict: null, etapes: { file: { etat: 'en-vol', run: RUN, seq: 1 } } }
  const vivant = (pid) => pid === 4242
  const identite = { lireCreation: () => null, toleranceMs: 0 }
  assert.equal(etatDuTrain(sansPid, { teteVivante: null, vivant, identite }).etat, 'mort')
  assert.deepEqual(mortDuRun(sansPid, { vivant, identite }), { pid: undefined, nom: 'file' })
})

// #2603
test('constaterLaMort : un journal sans `pid` est constaté sans pid nommé, aucune ligne ne porte `undefined`', () => {
  const dossier = mkdtempSync(join(tmpdir(), 'constat-sans-pid-'))
  try {
    const chemins = { dossier, json: join(dossier, 'b.json'), log: join(dossier, 'b.log') }
    writeFileSync(chemins.log, '')
    ecrireJsonAtomique(chemins.json, { ...journalVide('b'), run: RUN, verdict: null, etapes: { file: { etat: 'en-vol', run: RUN, seq: 1 } } })
    const verdict = constaterLaMort({ chemins, par: 'veille 1', vivant: (pid) => pid === 4242, identite: { lireCreation: () => null, toleranceMs: 0 }, mesurer: () => assert.fail('aucune mesure hors de `fin`') })
    assert.equal(verdict.raison, `train mort pendant file (constat : veille 1, ${verdict.constat.a})`)
    const lignes = [...readFileSync(chemins.log, 'utf8').split('\n'), ...readFileSync(chemins.json, 'utf8').split('\n')]
    assert.deepEqual(lignes.filter((l) => l.includes('undefined')), [])
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
})

// #2603
test('train vivant lancé APRÈS l’horodatage de son run : ni `mortDuRun` ni `constaterLaMort` ne le jugent mort ; une naissance qui date un AUTRE pid ne juge rien', () => {
  const run = idDeRun({ pid: 9200, lancement: 1_000 })
  const identite = { lireCreation: (pid) => (pid === 9200 ? 4_999 : null), toleranceMs: 0 }
  const vivant = (pid) => pid === 9200
  const enVol = entameDuRun({ ...journalVide('b'), etapes: { file: { etat: 'en-vol', run, seq: 1 } } }, { run, pid: 9200, creation: 5_000, fileTimeoutMin: 10 })
  assert.equal(mortDuRun(enVol, { vivant, identite }), null)
  const parent = entameDuRun({ ...journalVide('b'), etapes: { file: { etat: 'en-vol', run, seq: 1 } } }, { run, pid: 100, creation: 1_000, fileTimeoutMin: 10 })
  const reecrit = { ...parent, pid: 9200 }
  const tardif = { lireCreation: (pid) => (pid === 9200 ? 5_000 : null), toleranceMs: 0 }
  assert.equal(mortDuRun(reecrit, { vivant, identite: tardif }), null, 'la naissance du parent ne date pas le train')
  assert.equal(etatDuTrain(reecrit, { teteVivante: null, vivant, identite: tardif }).etat, 'en-vol')
  const dossier = mkdtempSync(join(tmpdir(), 'constat-'))
  try {
    const chemins = { dossier, json: join(dossier, 'b.json'), log: join(dossier, 'b.log') }
    writeFileSync(chemins.log, '')
    for (const journal of [enVol, reecrit]) {
      ecrireJsonAtomique(chemins.json, journal)
      assert.equal(constaterLaMort({ chemins, par: 'veille', vivant, identite: tardif, mesurer: () => assert.fail('aucune mesure') }), null)
      assert.equal(lireJournal(chemins.json, null).verdict, null)
    }
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
})

test('mortDuRun : pid mort, ou `fin` en vol au-delà de la borne du synchroniseur ; rien pour un run jugé ou vivant', () => {
  const debut = Date.parse('2026-10-08T11:29:54.094Z')
  const journal = { run: RUN, pid: 4242, verdict: null, etapes: { file: { etat: 'vert', run: RUN, seq: 9 }, fin: { etat: 'en-vol', debut: new Date(debut).toISOString(), run: RUN, seq: 12 } } }
  assert.equal(mortDuRun(journal, { vivant: () => true, maintenant: () => debut + 360_000 }), null)
  assert.deepEqual(mortDuRun(journal, { vivant: () => true, maintenant: () => debut + 360_001 }), { pid: 4242, nom: 'fin' })
  assert.deepEqual(mortDuRun(journal, { vivant: () => false, maintenant: () => debut }), { pid: 4242, nom: 'fin' })
  assert.equal(mortDuRun({ ...journal, verdict: { etat: 'vert' } }, { vivant: () => false }), null)
  assert.equal(mortDuRun(null, { vivant: () => false }), null)
  const j = { run: RUN, etapes: {} }
  transitionDuRun(j, 'un', { etat: 'en-vol' })
  transitionDuRun(j, 'un', { etat: 'vert' })
  assert.deepEqual(j, { run: RUN, seq: 2, etapes: { un: { etat: 'vert', run: RUN, seq: 2 } } })
})

test('veillerLeTrain : la borne DÉRIVÉE de la borne de file du run, comptée depuis le LANCEMENT', () => {
  const enVol = journauxDuRun([factice('un', { ok: true })]).slice(0, 2)
  const vu = veille(enVol, { periodeMs: 60_000, fileTimeoutMin: 999 })
  assert.equal(vu.code, CODE_BORNE_DEPASSEE)
  // Le `fileTimeoutMin` du RUN (10, posé par `entameDuRun`) fait la borne, pas celui de la veille.
  assert.equal(vu.horloge - LANCEMENT_DU_RUN, borneDeVeilleMin(10) * 60_000)
  assert.equal(borneDeVeilleMin(10), (BORNE_EJECTIONS + 2) * 10)
  assert.match(vu.lignes.at(-1), /^\[veille\] borne de 30 min dépassée sans verdict du run 4242-1790000000000/)
  assert.deepEqual(vu.lignes.slice(0, -1), ['#1 un — en-vol'])
  // Une veille démarrée (ou ré-armée) TARD sort à la borne RESTANTE, jamais une borne pleine de plus.
  const tard = veille(enVol, { periodeMs: 60_000, depart: LANCEMENT_DU_RUN + (borneDeVeilleMin(10) - 2) * 60_000 })
  assert.equal(tard.code, CODE_BORNE_DEPASSEE)
  assert.equal(tard.horloge - LANCEMENT_DU_RUN, borneDeVeilleMin(10) * 60_000)
  assert.equal(tard.lectures, 3)
})

test('veillerLeTrain : aucune ligne RÉPÉTÉE tant qu’une étape reste en vol', () => {
  const [entame, enVol, ...fin] = journauxDuRun([factice('un', { ok: true, dit: 'fusionnée' })])
  const { code, lignes } = veille([entame, ...Array(12).fill(enVol), ...fin])
  assert.equal(code, 0)
  assert.deepEqual(lignes, ['#1 un — en-vol', '#2 un — vert — fusionnée', 'PUBLICATION: vert null'])
})

test('veillerLeTrain : RÉ-ARMÉE avec `depuis` = le dernier `#seq` lu, elle ne ré-émet aucune ligne périmée', () => {
  const vus = journauxDuRun([factice('un', { ok: true, dit: 'a' }), factice('deux', { ok: true, dit: 'b' })])
  // La première veille s'arrête sans verdict (le Monitor qui la portait plafonne) après `#3`.
  const premiere = veille(vus.slice(0, 4))
  assert.equal(premiere.code, CODE_BORNE_DEPASSEE)
  const dernier = Number(/^#(\d+) /.exec(premiere.lignes.filter((l) => l.startsWith('#')).at(-1))[1])
  assert.equal(dernier, 3)
  // Le ré-armement relit le journal depuis le DÉBUT du run : rien d'avant `#dernier` ne ressort.
  const rearmee = veille(vus, { depuis: dernier })
  assert.equal(rearmee.code, 0)
  assert.deepEqual([...premiere.lignes.slice(0, 3), ...rearmee.lignes], [
    '#1 un — en-vol', '#2 un — vert — a', '#3 deux — en-vol', '#4 deux — vert — b', 'PUBLICATION: vert null',
  ])
})

test('veillerLeTrain : le journal du run PRÉCÉDENT au démarrage ne dit rien, verdict compris', () => {
  const precedent = journauxDuRun([factice('un', { ok: false, raison: 'vieux rouge' })], { run: AVANT }).at(-1)
  const courant = journauxDuRun([factice('un', { ok: true, dit: 'neuf' })])
  const { code, lignes } = veille([precedent, precedent, precedent, ...courant])
  assert.equal(code, 0)
  assert.deepEqual(lignes, ['#1 un — en-vol', '#2 un — vert — neuf', 'PUBLICATION: vert null'])
})

test('veillerLeTrain : un run REPRIS (`--reprendre`) ne rejoue aucune transition déjà émise', () => {
  const premier = journauxDuRun(
    [factice('un', { ok: true, dit: 'a' }), factice('deux', { ok: true, dit: 'b' }), factice('trois', { ok: false, raison: 'file' })],
    { run: AVANT },
  ).at(-1)
  const { journal } = journalInitial({ reprendre: true, lu: structuredClone(premier), branche: 'b' })
  const repris = journauxDuRun(
    [factice('un', { ok: true }, { deja: true }), factice('deux', { ok: true }, { deja: true }), factice('trois', { ok: true, dit: 'fusionnée' })],
    { journal },
  )
  // Le verdict rouge du run d'avant s'efface à l'entame : la veille ne sort pas dessus.
  assert.equal(repris[0].verdict, null)
  const { code, lignes } = veille([premier, ...repris])
  assert.equal(code, 0)
  assert.deepEqual(lignes, ['#1 trois — en-vol', '#2 trois — vert — fusionnée', 'PUBLICATION: vert null'])
})

test('veillerLeTrain : une RELANCE du moteur réel ne ré-émet pas l’étape verte « déjà faite », rejoue le reste', () => {
  let bouge = true
  const vus = journauxDuRun([
    factice('un', { ok: true, dit: 'garde' }),
    { nom: 'deux', dejaFaite: (_ctx, j) => j.etapes.deux?.etat === 'vert', jouer: () => ({ ok: true, dit: 'commis' }) },
    {
      nom: 'trois',
      dejaFaite: () => false,
      jouer: () => {
        if (!bouge) return { ok: true, dit: 'fusionnée' }
        bouge = false
        return { ok: true, dit: 'éjectée', relancer: ['trois'] }
      },
    },
  ])
  const { code, lignes } = veille(vus)
  assert.equal(code, 0)
  assert.deepEqual(lignes, [
    '#1 un — en-vol', '#2 un — vert — garde',
    '#3 deux — en-vol', '#4 deux — vert — commis',
    '#5 trois — en-vol', '#6 trois — vert — éjectée',
    '#7 trois — à faire — relance depuis trois',
    '#8 un — en-vol', '#9 un — vert — garde',
    '#10 trois — en-vol', '#11 trois — vert — fusionnée',
    'PUBLICATION: vert null',
  ])
  // Aucune ligne n'est émise deux fois sous le même numéro.
  assert.equal(new Set(lignes).size, lignes.length)
})

test('transitionsDuRun : l’ordre des `seq`, au-delà de `depuis`, du seul run courant', () => {
  const j = { run: RUN, verdict: null, etapes: { b: { etat: 'vert', run: RUN, seq: 3 }, a: { etat: 'rouge', run: RUN, seq: 2 }, c: { etat: 'vert', run: AVANT, seq: 9 } } }
  assert.deepEqual(transitionsDuRun(j, RUN, 0), { courant: true, lignes: ['#2 a — rouge', '#3 b — vert'], seq: 3, verdict: null })
  assert.deepEqual(transitionsDuRun(j, RUN, 2).lignes, ['#3 b — vert'])
  assert.deepEqual(transitionsDuRun(j, RUN, 3).seq, 3)
  assert.equal(transitionsDuRun(null, RUN, 0).courant, false)
})

test('ligneDePublication / codeDeVerdict : une seule forme pour le train et sa veille', () => {
  assert.equal(ligneDePublication({ etat: 'vert' }, 'abc'), 'PUBLICATION: vert abc')
  assert.equal(ligneDePublication({ etat: 'rouge', etape: 'docs', raison: 'x\ny' }, 'abc'), 'PUBLICATION: rouge docs — x')
  assert.equal(codeDeVerdict({ etat: 'vert' }), 0)
  assert.equal(codeDeVerdict({ etat: 'rouge', etape: 'docs' }), 1)
  assert.equal(codeDeVerdict({ etat: 'rouge', etape: 'moteur' }), CODE_ARRET_MOTEUR)
  assert.equal(codeDeVerdict({ etat: 'indeterminee' }), CODE_INDETERMINEE)
  assert.equal(new Set([0, 1, CODE_INDETERMINEE, CODE_ARRET_MOTEUR, CODE_BORNE_DEPASSEE]).size, 5)
})

test('commandeDeVeille / idDeRun / runDe : la commande que `--detache` imprime', () => {
  const run = idDeRun({ pid: 4242, lancement: LANCEMENT_DU_RUN })
  assert.equal(run, RUN)
  assert.deepEqual(runDe(run), { pid: 4242, lancement: LANCEMENT_DU_RUN })
  assert.equal(pidDeRun(run), 4242)
  assert.equal(pidDeRun('0-1'), null)
  assert.equal(pidDeRun('abc'), null)
  const commande = commandeDeVeille({ script: 'Mes Projets\\Game\\scripts\\ops\\publier.mjs', run })
  assert.equal(commande, 'node "Mes Projets/Game/scripts/ops/publier.mjs" --veiller 4242-1790000000000; node "Mes Projets/Game/scripts/ops/publier.mjs" --veiller 4242-1790000000000 --constat')
  assert.equal(commandeDeVeille({ script: '/r/publier.mjs', run, depuis: 7 }), 'node "/r/publier.mjs" --veiller 4242-1790000000000 --depuis 7; node "/r/publier.mjs" --veiller 4242-1790000000000 --constat')
  // Ses arguments, relus par `optionsDe`, désignent le même run.
  const [veillee, constat] = commande.split('; ').map((partie) => optionsDe(partie.split('.mjs" ')[1].split(' ')))
  assert.deepEqual([veillee.veiller, veillee.constat, veillee.inconnus], [run, false, []])
  assert.deepEqual([constat.veiller, constat.constat, constat.inconnus], [run, true, []])
  assert.equal(optionsDe(['--veiller', run, '--depuis', '7']).depuis, 7)
  assert.deepEqual(optionsDe(['--depuis', '-1']).inconnus, ['--depuis -1'])
})
