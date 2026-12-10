import { elanFixe } from '../../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { seedBattleRng } from '../battleRng';
import { REPLIS_DEUX_CIBLES, evaluateTest, resolveOpposed, cibleDuTest } from '../../engine/tests';
import type { Combatant } from '../../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { getTestPolicy } from '../../engine/testPolicy';
import { catalogueDeTest, REGLES_DES_FLUX } from '../../data/schemas/catalogue/catalogueDeTest.testkit';

const etat = { type: 'etats', source: { book: 'livre-de-base', page: 168 }, marqueCouleur: '#779966' } as const;
const catalogue = catalogueDeTest({
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'actions.json': [{
    id: 'liberation-du-temoin', type: 'actions', label: 'Se libérer', icon: 'action/se-liberer', surface: 'grille',
    gate: ['action-libre', 'etat-porte', 'etat-recuperable-par-test', 'remede-atteignable'],
    run: 'seRemettreDeLEtat', coutAction: 'action', rule: { id: 'empetre', type: 'etat' }, rendu: null,
  }],
  'etats.json': [
    // LDB 16 l.66
    { ...etat, id: 'empetre', label: 'Empêtré', recover: {
      characteristic: 'force', opposedBy: 'source', enjeu: 'Se libérer.', form: 'descripteur',
    } },
    // LDB 16 l.90
    { ...etat, id: 'extenue', label: 'Exténué', passive: [{ op: 'testMod', amount: -10 }], perStack: true },
  ],
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue }); });

const CHARS = (force: number) => ({
  'capacite-de-combat': 40, 'capacite-de-tir': 40, force, endurance: 40, initiative: 30,
  agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30,
});

function combatant(p: Partial<Combatant> & { id: string; force: number }): Combatant {
  return blessuresSurLeProfil({
    label: p.label ?? p.id, kind: p.kind ?? 'heros',
    characteristics: CHARS(p.force) as never,
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], fortune: 0, resilience: 0, pos: { x: 1, y: 1 },
    ...p,
  }) as unknown as Combatant;
}

function setBattle(combatants: Combatant[], activeId: string) {
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle',
    battle: {
      combatants, order, baseOrder: order, turn: order.indexOf(activeId), round: 1,
      action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false,
      log: [], over: null,
    } as never,
    pendingStateRecovery: null,
  });
}

function empetreCharge() {
  const src = combatant({
    id: 'liane', label: 'Liane', kind: 'ennemi', force: 50,
    conditions: [{ id: 'extenue', value: 1 }] as never,
  });
  const actor = combatant({
    id: 'h', label: 'Héros', force: 60, fortune: 2,
    conditions: [{ id: 'empetre', value: 1, sourceId: 'liane' }, { id: 'extenue', value: 3 }] as never,
  });
  setBattle([actor, src], 'h');
  banc.getState().seRemettreDeLEtat('empetre');
  return banc.getState().pendingStateRecovery!;
}

describe('LDB 12 l.160 — la récupération opposée départage sur les valeurs NUES des DEUX camps', () => {
  it('le pending porte les nues des deux camps, DISTINCTES de leurs valeurs testées', () => {
    const sr = empetreCharge();
    expect(sr.opposition).toBeDefined();
    expect(sr.skillBase, 'Force nue de l’acteur (LDB 09 l.17)').toBe(60);
    expect(sr.skillValue, '3 États Exténué fondent la valeur testée').toBe(30);
    expect(sr.opposition?.base, 'Force nue de l’entrave').toBe(50);
    expect(sr.opposition?.value, '1 État Exténué fond celle de l’entrave').toBe(40);
  });

  it('à DR ÉGAL, la nue la plus haute l’emporte — l’acteur (60) bat l’entrave (50) que ses cibles perdraient', () => {
    let tie: { actorSL: number; oppSL: number } | null = null;
    let sr = null as ReturnType<typeof empetreCharge> | null;
    // Les deux jets sont RNG : on cherche le premier germe qui donne un DR égal (départage joué).
    for (let seed = 1; seed <= 200 && !tie; seed += 1) {
      seedBattleRng(seed);
      empetreCharge();
      banc.getState().jetLancer('recuperation');
      const cur = banc.getState().pendingStateRecovery!;
      if (cur.roll && cur.opponentRoll && cur.roll.sl === cur.opponentRoll.sl) {
        tie = { actorSL: cur.roll.sl, oppSL: cur.opponentRoll.sl };
        sr = cur;
      }
    }
    expect(tie, 'aucun DR égal en 200 germes : le cas de départage n’a pas été atteint').not.toBeNull();
    expect(sr!.roll!.base).toBe(60);
    expect(sr!.opponentRoll!.base).toBe(50);
    expect(sr!.roll!.target).toBe(30);
    expect(sr!.opponentRoll!.target).toBe(40);
    const verdict = resolveOpposed(sr!.roll!, sr!.opponentRoll!, getTestPolicy(catalogue));
    expect(verdict.decidedBy).toBe('valeur');
    expect(verdict.attackerWins, 'nue 60 > 50 : l’acteur se libère').toBe(true);
    expect(sr!.success, 'le flux applique le MÊME verdict').toBe(true);
  });

  it('CONTRAT : le flux de récupération ne déclenche AUCUN repli deux-cibles (sonde REPLIS_DEUX_CIBLES)', () => {
    const temoin = REPLIS_DEUX_CIBLES.count;
    const policy = getTestPolicy(catalogue);
    const cible = cibleDuTest(50, undefined, 0, policy);
    resolveOpposed(
      evaluateTest(30, cible, undefined, policy, catalogue),
      evaluateTest(40, cible, undefined, policy, catalogue),
      policy,
    );
    expect(REPLIS_DEUX_CIBLES.count, 'sonde inerte : la preuve ci-dessous ne vaudrait rien').toBe(temoin + 1);

    const avant = REPLIS_DEUX_CIBLES.count;
    seedBattleRng(7);
    empetreCharge();
    banc.getState().jetLancer('recuperation');
    banc.getState().jetRelancer('recuperation');
    expect(REPLIS_DEUX_CIBLES.count, 'un départage du flux est retombé sur les cibles').toBe(avant);
  });
});
