import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { posix } from 'node:path'
import { analyserTexte } from '../guards/lib/dialecte.mjs'
import { evaluateurDuDepot } from '../guards/lib/racinesBalayees.mjs'
import { lectureDeModule } from '../guards/lib/racines/expressions.mjs'
import {
  BUDGETS_DE_LA_SUITE,
  TRAVAIL_MAX_DE_LA_SUITE,
  admissionNode,
  grouperParEnvironnement,
  jugerLeTravail,
  lourdsDAbord,
  memoireDisponibleOctets,
} from './partition.mjs'

const nombres = { disponible: 100, contrainte: 200, libre: 300, totale: 400 }

test('admission node : refus sous P+M seul, objectif et cœurs bornent la concurrence sans refuser, fichier dimensionnant', () => {
  const profils = ['a', 'b', 'c'].map((fichier) => ({ fichier, picOctets: 100 }))
  const admission = (disponibleOctets, options = {}) => admissionNode(8, disponibleOctets, { profils, parentOctets: 20, ...options })
  assert.deepEqual([admission(119).refus, admission(119).minimumOctets, admission(119).concurrence], ['MEMOIRE_INSUFFISANTE', 120, 0])
  assert.deepEqual([admission(120).refus, admission(120).concurrence], [null, 1])
  assert.equal(admission(320).concurrence, 3)
  assert.equal(admission(10_000).concurrence, 3)
  assert.equal(admissionNode(2, 10_000, { profils, parentOctets: 20 }).concurrence, 2)
  assert.equal(admission(10_000, { objectifOctets: 220 }).concurrence, 2)
  assert.deepEqual([admission(10_000, { objectifOctets: 50 }).refus, admission(10_000, { objectifOctets: 50 }).concurrence], [null, 1])
  const grand = admissionNode(8, 10 * 2 ** 30, { profils: [{ fichier: 'petit', picOctets: 100 }, { fichier: 'grand', picOctets: 3 * 2 ** 30 }], parentOctets: 20 })
  assert.deepEqual([grand.refus, grand.concurrence, grand.fichierDimensionnant, grand.budgetOctets], [null, 1, 'grand', 2.5 * 2 ** 30])
  assert.equal(admissionNode(8, 3 * 2 ** 30 + 19, { profils: [{ fichier: 'grand', picOctets: 3 * 2 ** 30 }], parentOctets: 20 }).refus, 'MEMOIRE_INSUFFISANTE')
})

test('cgroup : chemins exacts, priorité v1 et suffixes opaques conservés', () => {
  const cas = [
    ['4:memory:/api/bash\n', '/sys/fs/cgroup/memory/api/bash/memory.stat'],
    ['0::/api/v2\n', '/sys/fs/cgroup/api/v2/memory.stat'],
    ['4:memory:/api/bash\n0::/api/v2\n', '/sys/fs/cgroup/memory/api/bash/memory.stat'],
    ['', null],
  ]
  for (const suffixe of ['/', '//', '', '/../../Source']) {
    for (const [ligne, base] of [['4:memory:', '/sys/fs/cgroup/memory'], ['0::', '/sys/fs/cgroup']]) {
      cas.push([`${ligne}${suffixe}\n`, `${(base + suffixe).replace(/\/$/, '')}/memory.stat`])
    }
  }
  for (const [procCgroup, chemin] of cas) {
    const lus = []
    const resultat = memoireDisponibleOctets(procCgroup, (fichier) => {
      lus.push(fichier)
      return 'total_inactive_file 20\ntotal_active_file 30\ninactive_file 20\nactive_file 30\nfile 999999\n'
    }, nombres)
    assert.deepEqual(lus, chemin === null ? [] : [chemin], procCgroup)
    assert.equal(resultat, chemin === null ? 100 : 150, procCgroup)
  }
})

test('cgroup : mémoire bornée, absence de contrainte et lectures défaillantes', () => {
  const procCgroup = '4:memory:/api/bash\n'
  const lire = () => 'total_inactive_file 20\ntotal_active_file 30\n'
  assert.equal(memoireDisponibleOctets(procCgroup, lire, { ...nombres, libre: 120 }), 120)
  assert.equal(memoireDisponibleOctets(procCgroup, () => { throw new Error('ENOENT') }, nombres), 100)
  assert.equal(memoireDisponibleOctets(procCgroup, () => 'total_active_file 30\n', nombres), 100)
  for (const contrainte of [0, 400, 500]) {
    assert.equal(memoireDisponibleOctets(procCgroup, () => assert.fail('lecture sans contrainte'), { ...nombres, contrainte }), 100)
  }
})

test('cgroup : le véritable module couvre les suffixes opaques depuis sa seule base déclarée', () => {
  const partition = 'scripts/test/partition.mjs'
  const entree = 'scripts/test/entree-cgroup.mjs'
  const modules = {
    [partition]: readFileSync(new URL('./partition.mjs', import.meta.url), 'utf8'),
    [entree]: "import { readFileSync } from 'node:fs'; import { memoireDisponibleOctets } from './partition.mjs'; memoireDisponibleOctets('0::/../../Source', chemin => readFileSync(chemin, 'utf8'), { disponible: 100, contrainte: 200, libre: 300, totale: 400 });",
  }
  const lectures = new Map()
  const evaluateur = evaluateurDuDepot({
    lecture: (rel) => {
      if (!Object.hasOwn(modules, rel)) return null
      if (!lectures.has(rel)) lectures.set(rel, lectureDeModule(rel, analyserTexte({ rel, text: modules[rel] }).sourceFile))
      return lectures.get(rel)
    },
    cible: (rel, spec) => {
      const cible = posix.join(posix.dirname(rel), spec)
      return spec.startsWith('.') && Object.hasOwn(modules, cible) ? cible : null
    },
  })
  const sites = evaluateur.sitesDe(entree).filter((site) => !site.relais)
  const valeurs = sites.flatMap((site) => site.valeurs)
  assert.ok(valeurs.some((valeur) => valeur.chemin === '' && valeur.sous?.includes(`${partition}#racineCgroupLinux:/sys/fs/cgroup`)), JSON.stringify(sites))
  assert.ok(!valeurs.some((valeur) => valeur.non && valeur.non !== 'valeur nulle'), JSON.stringify(sites))
  assert.ok(!valeurs.some((valeur) => valeur.hors), JSON.stringify(sites))
})

test('grouperParEnvironnement (#3412) : groupes dans l’ordre de première apparition, ordre interne conservé', () => {
  const environnement = ([, e]) => e
  const mele = [['a', 'jsdom'], ['b', 'node'], ['c', 'jsdom'], ['d', 'happy-dom'], ['e', 'node'], ['f', 'jsdom']]
  assert.deepEqual(grouperParEnvironnement(mele, environnement).map(([n]) => n), ['a', 'c', 'f', 'b', 'e', 'd'])
  assert.deepEqual(grouperParEnvironnement([], environnement), [])
  const seul = [['z', 'node'], ['a', 'node'], ['m', 'node']]
  assert.deepEqual(grouperParEnvironnement(seul, environnement), seul)
})

test('lourdsDAbord (#5041) : la tête du plus long au plus court, puis les autres dans leur ordre', () => {
  const tete = { b: 30_000, d: 90_000 }
  assert.deepEqual(lourdsDAbord(['c', 'b', 'a', 'd'], (e) => e, tete), ['d', 'b', 'c', 'a'])
  assert.deepEqual(lourdsDAbord(['c', 'a'], (e) => e, tete), ['c', 'a'])
})

test('jugerLeTravail (#5041) : la lenteur de la machine ne compte pas, ce qui dépasse est nommé', () => {
  const tete = { a: 40_000, b: 50_000, c: 60_000 }
  const refusDe = (durees) => jugerLeTravail(durees, [], tete, { commun: 60 }).refus.map((r) => r.split(' : ')[0])
  assert.deepEqual(refusDe({ a: 60_000, b: 75_000, c: 90_000, neuf: 130_000 }), [])
  assert.deepEqual(refusDe({ a: 40_000, b: 50_000, c: 130_000 }), ['c'])
  assert.deepEqual(refusDe({ a: 40_000, b: 50_000, c: 60_000, neuf: 95_000 }), ['neuf'])
  assert.deepEqual(refusDe({ a: 100_000, b: 125_000, c: 500_000 }), ['c'], 'au-delà de la plus lente machine, la suite a ralenti')
})

test('jugerLeTravail (#8108) : la suite entière au-delà de son plafond, chaque budget dépassé se nomme, d’une seule partie', () => {
  const tete = { a: 60_000, 'projets/x/a': 60_000, 'projets/x/b': 60_000 }
  const refusDe = (durees, budgets, suite = Object.keys(tete), admises = 1) => jugerLeTravail(durees, suite, tete, budgets, admises).refus.map((r) => r.split(' : ')[0])
  assert.deepEqual(refusDe({ 'projets/x/a': 60_000 }, { 'projets/x': 2 }), [], 'le budget du commun, joué ailleurs, se juge ailleurs')
  assert.deepEqual(refusDe({ 'projets/x/a': 60_000 }, { 'projets/x': 1.9 }), ['projets/x'], 'ce que jouent les autres parties compte')
  assert.deepEqual(refusDe({ 'projets/x/a': 60_000 }, { 'projets/x': 1.9 }, undefined, 3), [], 'la suite tient dans son plafond : un autre budget couvre le dépassement')
  assert.deepEqual(refusDe({ 'projets/x/a': 60_000 }, { 'projets/x': 1 }, ['projets/x/a']), [], 'un fichier retiré de la suite ne compte plus')
  const courts = ['court', 'ailleurs', 'encore'].map((f) => `projets/x/${f}`)
  assert.deepEqual(refusDe({ 'projets/x/a': 60_000, 'projets/x/court': 2_000 }, { 'projets/x': 2.09 }, [...Object.keys(tete), ...courts]), ['projets/x'], 'un fichier trop court pour la tête vaut pour ceux des autres parties')
  assert.deepEqual(refusDe({ 'projets/x/a': 60_000, 'projets/x/court': 2_000 }, { 'projets/x': 2.11 }, [...Object.keys(tete), ...courts]), [])
  assert.deepEqual(refusDe({ a: 60_000, 'projets/neuf/a': 1_000 }, { commun: 1 }, undefined, 9), ['projets/neuf'], 'un projet sans budget')
})

test('jugerLeTravail (#8108) : d’une relance d’un seul fichier court, ce que les autres essais ont joué ne se projette pas', () => {
  const suite = ['neuf']
  assert.deepEqual(jugerLeTravail({ neuf: 2_500 }, suite, { a: 60_000 }, { commun: 1 }).refus, [])
})

test('BUDGETS_DE_LA_SUITE (#8108) : leur somme tient dans le travail admis pour la suite', () => {
  const somme = Object.values(BUDGETS_DE_LA_SUITE).reduce((n, m) => n + Math.round(m * 10), 0) / 10
  assert.ok(somme <= TRAVAIL_MAX_DE_LA_SUITE, `${somme} min pour ${TRAVAIL_MAX_DE_LA_SUITE}`)
})
