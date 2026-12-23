/**
 * #1189 — les CONSÉQUENCES de la Psychologie en `GameOp` : ce que la dérivation (`psychBranchOps`)
 * APPLIQUE réellement, mesuré par `applyOps` sur un combattant, contre la valeur du RAW et contre l'état que
 * posaient les appliers avant la migration ; le fait `psychologie` que l'op rapporte (LDB 21 l.9).
 *
 * RAW (LDB 21, `psychology.json:terreur`, verbatim) : « Sur un échec, vous gagnez autant d'États
 * *Brisé* que l'*Indice* de *Terreur* de la créature, auquel vous rajoutez les DR inférieurs à 0. »
 * puis « Une fois ce Test de Psychologie effectué, la créature cause la *Peur*, avec un *Indice* de
 * *Peur* équivalent à son *Indice* de *Terreur*. »
 */
import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { pasDePeur, psychBranchOps, sousPeur, type PsychStake, type PsychAffliction } from './psychology';
import { faitsDe } from './faits';
import { opPsy } from './psych/opsPsy';
import { applyOps } from './ops';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_DE_LA_PSYCHOLOGIE as livre } from './psychologieDeTest.testkit';
import type { Combatant } from './types';
import { desDuTest } from './dice.testkit';
import { ciblePsy } from './psych/ciblage';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { issueDeMarge } from './issueDeTest';

const cat = catalogueDeTest({
  ...livre,
  'reglesOptionnelles.json': [
    ...livre['reglesOptionnelles.json'],
    { type: 'reglesOptionnelles', id: 'test-etendu-dr-minimum', label: 'Minimum de DR du test',
      ref: 'LDB 12 l.185', group: 'Tests', kind: 'flag', default: false, coeur: '4e' },
  ],
});

const hero = (psychState: PsychAffliction[] = []): Combatant => (blessuresSurLeProfil({
  id: 'h1', name: 'h1', label: 'Anselme', kind: 'heros',
  characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30,
    agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30, perception: 30 },
  conditions: [], traumas: [], engagedWith: [], skills: [], talents: [], items: [], weapons: [],
  advantage: elanFixe(0), size: 'moyenne', wounds: blessuresDeBase(10), psychState,
  species: 'humains-reiklander', bodyShape: 'humanoide', movement: 4,
  armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
}) as unknown as Combatant);

const terreur = (indice: number): PsychStake => ({ kind: 'terreur', sourceId: 'src', indice });
const briseOf = (c: Combatant) => c.conditions.find((x) => x.id === 'brise')?.value;

describe('#1189 — psychBranchOps : l’arithmétique APPLIQUÉE est celle du RAW', () => {
  it('l’échec d’un Test de Terreur inflige l’Indice plus les DR inférieurs à 0 en États Brisé (LDB 21 l.54)', () => {
    for (const [sl, brise] of [[0, 3], [-1, 4], [-6, 9], [3, 3]] as const) {
      const c = hero();
      applyOps(c, psychBranchOps(terreur(3), { success: false }, cat), { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, issue: issueDeMarge(sl) });
      expect(briseOf(c), `DR ${sl}`).toBe(brise);
    }
  });

  it('la réussite n’inflige AUCUN État — seule la Peur héritée est posée (LDB 21 l.54/l.56, #1190) ; non estampillée : seul un Test de la Peur l’estampille (LDB 21 l.25, l.50)', () => {
    const c = hero();
    applyOps(c, psychBranchOps(terreur(5), { success: true, round: 3 }, cat), { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, issue: issueDeMarge(2) });
    expect(c.conditions, 'la réussite n’exempte que de la Terreur, elle n’inflige rien').toEqual([]);
    expect(c.psychState).toEqual([{ type: 'peur', sourceId: 'src', indice: 5, calmeDR: 0, surmontee: false }]);
  });

  it('l’échec pose l’État PUIS la MÊME Peur héritée, à plein Indice', () => {
    const c = hero();
    applyOps(c, psychBranchOps(terreur(5), { success: false, round: 3 }, cat), { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, issue: issueDeMarge(-2) });
    expect(briseOf(c)).toBe(7);
    expect(c.psychState).toEqual([{ type: 'peur', sourceId: 'src', indice: 5, calmeDR: 0, surmontee: false }]);
  });
});

describe('#1189 — la branche de RÉUSSITE est l’état qu’un porteur IMMUNISÉ obtient', () => {
  it('Terreur : Peur héritée à PLEIN Indice, NON surmontée, zéro État infligé', () => {
    const c = hero();
    applyOps(c, psychBranchOps(terreur(4), { success: true, calmeDR: 4, surmontee: true }, cat), { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(c.psychState).toEqual([{ type: 'peur', sourceId: 'src', indice: 4, calmeDR: 0, surmontee: false }]);
    expect(c.conditions).toEqual([]);
  });

  it('Peur (Test ÉTENDU) : l’entrée est posée au DR et au verdict fournis par le site', () => {
    const c = hero();
    applyOps(c, psychBranchOps({ kind: 'peur', sourceId: 'srcP', indice: 2 }, { success: true, calmeDR: 2, surmontee: true }, cat), { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(c.psychState).toEqual([{ type: 'peur', sourceId: 'srcP', indice: 2, calmeDR: 2, surmontee: true, fromTest: true }]);
  });

  it('Trait CIBLÉ : marqueur INERTE (`active:false`), non re-déclenchable', () => {
    const c = hero();
    applyOps(c, psychBranchOps({ kind: 'haine', sourceId: 'srcH', cible: ciblePsy.groupe('peau-verte'), indice: 0 }, { success: true }, cat), { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(c.psychState).toEqual([{ type: 'haine', cible: ciblePsy.groupe('peau-verte'), sourceId: 'srcH', active: false, fromTest: true }]);
  });

  it('Trait CIBLÉ raté : la MÊME entrée, ACTIVE — jamais une seconde', () => {
    const c = hero();
    const stake: PsychStake = { kind: 'haine', sourceId: 'srcH', cible: ciblePsy.groupe('peau-verte'), indice: 0 };
    applyOps(c, psychBranchOps(stake, { success: true }, cat), { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    applyOps(c, psychBranchOps(stake, { success: false, round: 2 }, cat), { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(c.psychState).toEqual([{ type: 'haine', cible: ciblePsy.groupe('peau-verte'), sourceId: 'srcH', active: true, fromTest: true, lastTestRound: 2 }]);
  });
});

describe('#1189 — UPSERT : un second Test contre la MÊME source ne dédouble pas l’entrée', () => {
  it('Terreur re-testée sur une Peur déjà entamée : UNE entrée, son DR remis à l’état de la règle', () => {
    const c = hero([{ type: 'peur', sourceId: 'src', indice: 5, calmeDR: 4 }]);
    applyOps(c, psychBranchOps(terreur(5), { success: false, round: 4 }, cat), { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, issue: issueDeMarge(-1) });
    expect(c.psychState).toHaveLength(1);
    expect(c.psychState![0]).toEqual({ type: 'peur', sourceId: 'src', indice: 5, calmeDR: 0, surmontee: false });
  });

  it('Terreur re-testée sur une Peur SURMONTÉE : le cumul repart de zéro, donc la Peur aussi (LDB 21 l.25, l.56)', () => {
    const c = hero([{ type: 'peur', sourceId: 'src', indice: 5, calmeDR: 5, surmontee: true }]);
    applyOps(c, psychBranchOps(terreur(5), { success: true }, cat), { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(c.psychState![0]).toMatchObject({ calmeDR: 0, surmontee: false });
    expect(sousPeur(c.psychState![0])).toBe(true);
  });

  it('Peur réussie PUIS ratée contre la même source : sujet à nouveau à la Peur (LDB 21 l.9, l.25)', () => {
    const c = hero();
    const stake: PsychStake = { kind: 'peur', sourceId: 'scripted:x', indice: 2 };
    applyOps(c, psychBranchOps(stake, { success: true, calmeDR: 2, surmontee: true }, cat), { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(sousPeur(c.psychState![0])).toBe(false);
    applyOps(c, psychBranchOps(stake, { success: false, calmeDR: 0, surmontee: false }, cat), { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(c.psychState).toHaveLength(1);
    expect(c.psychState![0]).toMatchObject({ calmeDR: 0, surmontee: false });
    expect(sousPeur(c.psychState![0])).toBe(true);
  });

  it('Peur étendue : le DR cumulé calculé par le site est versé sur l’entrée EXISTANTE', () => {
    const c = hero([{ type: 'peur', sourceId: 'sp', indice: 4, calmeDR: 1, lastTestRound: 1 }]);
    applyOps(c, psychBranchOps({ kind: 'peur', sourceId: 'sp', indice: 4 }, { success: false, calmeDR: 0, round: 2 }, cat), { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, issue: issueDeMarge(-3) });
    expect(c.psychState).toEqual([{ type: 'peur', sourceId: 'sp', indice: 4, calmeDR: 0, fromTest: true, lastTestRound: 2 }]);
  });

  it('deux sources DISTINCTES gardent deux entrées', () => {
    const c = hero();
    applyOps(c, psychBranchOps({ kind: 'peur', sourceId: 'a', indice: 1 }, { success: false, calmeDR: 0 }, cat), { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    applyOps(c, psychBranchOps({ kind: 'peur', sourceId: 'b', indice: 2 }, { success: false, calmeDR: 0 }, cat), { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(c.psychState!.map((p) => p.sourceId)).toEqual(['a', 'b']);
  });
});

/** Les faits `psychologie` que rapporte l'application de `ops` à `c`, en `[id, valeur]`. */
const transitions = (c: Combatant, ops: Parameters<typeof applyOps>[1], sl = 0) =>
  faitsDe(applyOps(c, ops, { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, issue: issueDeMarge(sl) })).flatMap((f) => (f.genre === 'psychologie' && 'id' in f ? [[f.id, f.valeur]] : []));

describe('le fait `psychologie` dit une TRANSITION de l’affliction, jamais une pose (LDB 21 l.9, l.19, l.25, l.56 ; LDB 10 l.1051)', () => {
  const PEUR: PsychAffliction = { type: 'peur', sourceId: 's', indice: 3, calmeDR: 0 };
  const peur = (prevDR: number, r: { success: boolean; sl: number }, sansPeur = false) => {
    const pas = pasDePeur(prevDR, { ...r, isDouble: false }, 3, sansPeur, cat);
    return psychBranchOps({ kind: 'peur', indice: 3, sourceId: 's' }, { success: r.success, calmeDR: pas.calmeDR, surmontee: pas.surmontee, sansPeur, round: 2 }, cat);
  };
  const ANIM: PsychStake = { kind: 'animosite', indice: 0, sourceId: 's', cible: ciblePsy.groupe('elfe') };
  const animositeActive = (): PsychAffliction[] => [{ type: 'animosite', cible: ciblePsy.groupe('elfe'), sourceId: 's', active: true, fromTest: true, lastTestRound: 1 }];

  const cas: [string, PsychAffliction[], Parameters<typeof applyOps>[1], number, [string, number][]][] = [
    ['Peur ratée, déjà subie : elle tient', [PEUR], peur(0, { success: false, sl: -1 }), -1, []],
    ['Peur réussie sans atteindre l’Indice : elle tient', [PEUR], peur(0, { success: true, sl: 1 }), 1, []],
    ['Peur dont le cumul atteint l’Indice : surmontée', [{ ...PEUR, calmeDR: 2 }], peur(2, { success: true, sl: 1 }), 1, [['peur', -1]]],
    ['Sans Peur réussi, rien de subi : ignorée', [], peur(0, { success: true, sl: 0 }, true), 0, []],
    ['Sans Peur raté, rien de subi : la Peur tombe', [], peur(0, { success: false, sl: -1 }, true), -1, [['peur', 1]]],
    ['Terreur ratée : la Peur héritée tombe', [], psychBranchOps(terreur(3), { success: false }, cat), -2, [['peur', 1]]],
    ['Terreur réussie : la Peur héritée tombe aussi', [], psychBranchOps(terreur(3), { success: true }, cat), 1, [['peur', 1]]],
    ['Terreur ignorée par Sans Peur : rien', [], psychBranchOps(terreur(3), { success: true, sansPeur: true }, cat), 1, []],
    ['Animosité, premier Test raté', [], psychBranchOps(ANIM, { success: false, round: 2 }, cat), -1, [['animosite', 1]]],
    ['Animosité, premier Test réussi', [], psychBranchOps(ANIM, { success: true, round: 2 }, cat), 1, []],
    ['Animosité active, re-Test réussi : elle prend fin', animositeActive(), psychBranchOps(ANIM, { success: true, round: 2 }, cat), 1, [['animosite', -1]]],
    ['Animosité active, re-Test raté : elle dure', animositeActive(), psychBranchOps(ANIM, { success: false, round: 2 }, cat), -1, []],
    ['Frénésie posée', [], [opPsy.pose('frenesie')], 0, [['frenesie', 1]]],
    ['Frénésie reposée sur une Frénésie', [{ type: 'frenesie' }], [opPsy.pose('frenesie')], 0, []],
    ['Haine posée par une manœuvre', [], [opPsy.pose('haine', { cible: ciblePsy.groupe('elfe') })], 0, [['haine', 1]]],
    ['Haine reposée sur une Haine active', [{ type: 'haine', cible: ciblePsy.groupe('elfe'), active: true }], [opPsy.pose('haine', { cible: ciblePsy.groupe('elfe') })], 0, []],
    ['Peur neuve posée sans Test', [], [opPsy.pose('peur', { indice: 2, sourceId: 'n', calmeDR: 0 })], 0, [['peur', 1]]],
    ['fin d’une Frénésie', [{ type: 'frenesie' }], [opPsy.fin('frenesie')], 0, [['frenesie', -1]]],
    ['fin d’une Peur déjà surmontée : rien', [{ ...PEUR, calmeDR: 3, surmontee: true }], [opPsy.fin('peur')], 0, []],
  ];
  for (const [nom, avant, ops, sl, attendu] of cas) {
    it(nom, () => expect(transitions(hero(structuredClone(avant)), ops, sl)).toEqual(attendu));
  }
});
