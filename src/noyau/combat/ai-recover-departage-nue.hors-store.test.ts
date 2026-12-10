import { elanFixe } from '../../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { runEnemyAI, aiTurnLog, clearAiTurnLog } from '../combatFlow';
import { seedBattleRng, battleRng } from '../battleRng';
import { resolveRecoverTest } from './recover';
import { makeRNG } from '../../engine/dice';
import { opposedTest, REPLIS_DEUX_CIBLES } from '../../engine/tests';
import { JET_DE_TEST } from '../../engine/tests.testkit';
import { REGLES_DU_COMBAT } from '../../engine/armesDeTest.testkit';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Combatant, Difficulty } from '../../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { LIVRE_DE_SCENE, LIVRE_DU_PERSONNAGE } from '../monde/sceneCatalogue.testkit';
import { LIVRE_D_AMBIANCE } from '../monde/ambianceCatalogue.testkit';

const DEUX_JETS = { attacker: JET_DE_TEST, defender: JET_DE_TEST };

const etat = { type: 'etats', source: { book: 'livre-de-base', page: 168 }, marqueCouleur: '#779966' } as const;
// LDB 16 l.64, l.66
const empetre = { ...etat, id: 'empetre', label: 'Empêtré', gating: { movement: 'none' }, recover: {
  characteristic: 'force', opposedBy: 'source', enjeu: 'Se libérer.', form: 'descripteur',
} } as const;
// LDB 16 l.11, l.90
const extenue = { ...etat, id: 'extenue', label: 'Exténué', passive: [{ op: 'testMod', amount: -10 }], perStack: true } satisfies NonNullable<LivreDeTest['etats.json']>[number];
const catalogue = catalogueDeTest({
  'reglesOptionnelles.json': [...REGLES_DU_COMBAT, {
    id: 'combat-cadavre-recent', type: 'reglesOptionnelles', label: 'Cadavre récent', ref: 'LDB 85 l.17',
    group: 'Combat', kind: 'flag', default: true,
  }, {
    id: 'magie-vdm-incantation', type: 'reglesOptionnelles', label: 'Incantation révisée', ref: 'VDM 02 l.5-7',
    group: 'Magie', kind: 'flag', default: false,
  }],
  'encumbranceTiers.json': LIVRE_DU_PERSONNAGE['encumbranceTiers.json'],
  'terrains.json': LIVRE_DE_SCENE['terrains.json'],
  'lightLevels.json': LIVRE_D_AMBIANCE['lightLevels.json'],
  'actions.json': [{
    id: 'liberation-du-temoin', type: 'actions', label: 'Se libérer', icon: 'action/se-liberer', surface: 'grille',
    gate: ['action-libre', 'etat-porte', 'etat-recuperable-par-test', 'remede-atteignable'],
    run: 'seRemettreDeLEtat', coutAction: 'action', rule: { id: 'empetre', type: 'etat' }, rendu: null,
  }],
  'etats.json': [empetre, extenue],
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue }); });

const CHARS = (force: number) => ({
  'capacite-de-combat': 40, 'capacite-de-tir': 40, force, endurance: 40, initiative: 30,
  agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30,
});
const MELEE = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] };

function combatant(p: Partial<Combatant> & { id: string; force: number }): Combatant {
  return blessuresSurLeProfil({
    label: p.label ?? p.id, kind: p.kind ?? 'heros',
    characteristics: CHARS(p.force) as never,
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [MELEE], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], traits: [], psychState: [], engagedWith: [], size: 'moyenne',
    fortune: 0, resilience: 0, pos: { x: 1, y: 1 },
    ...p,
  }) as unknown as Combatant;
}

const scene = () =>
  ({ id: 's', label: '', dimensions: { w: 12, h: 12 }, layers: [{ z: 0, tiles: Array(144).fill('herbe') }], entities: [], dialogues: [], triggers: [], encounters: [], flags: {} } as never);

function setBattle(activeId: string) {
  const src = combatant({
    id: 'h', label: 'Héros', force: 50, pos: { x: 9, y: 9 },
    conditions: [{ id: 'extenue', value: 1 }] as never,
  });
  const foe = combatant({
    id: 'e', label: 'Ronce', kind: 'ennemi', force: 60, pos: { x: 5, y: 5 }, movement: 0,
    conditions: [{ id: 'empetre', value: 1, sourceId: 'h' }, { id: 'extenue', value: 3 }] as never,
  });
  const order = ['e', 'h'];
  banc.setState({
    mode: 'battle', scene: scene(), party: [], pendingStateRecovery: null,
    battle: {
      combatants: [foe, src], order, baseOrder: order, turn: order.indexOf(activeId), round: 1,
      action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false,
      acted: false, log: [], over: null,
    } as never,
  });
  return { foe, src };
}

describe('LDB 12 l.160 — la récupération opposée de l’IA départage sur les nues des DEUX camps', () => {
  beforeEach(() => { clearAiTurnLog(); seedBattleRng(1); });

  it('TÉMOIN : la sonde `REPLIS_DEUX_CIBLES` compte bien un opposé roulé SANS nue', () => {
    const avant = REPLIS_DEUX_CIBLES.count;
    opposedTest(DEUX_JETS, 30, 40, makeRNG(1), undefined, undefined, undefined, catalogue);
    expect(REPLIS_DEUX_CIBLES.count, 'sonde inerte : la preuve ci-dessous ne vaudrait rien').toBe(avant + 1);
  });

  it('la résolution IA lit les DEUX nues, distinctes des valeurs testées', () => {
    const { foe } = setBattle('e');
    const rt = resolveRecoverTest(foe, 'empetre', banc.getState().battle!, banc.getState().catalogue)!;
    expect([rt.skillBase, rt.skillValue, rt.opposition?.base, rt.opposition?.value])
      .toEqual([60, 30, 50, 40]);
  });

  it('CONTRAT : le tour IA joue le recover SANS aucun repli deux-cibles', () => {
    setBattle('e');
    const avant = REPLIS_DEUX_CIBLES.count;
    runEnemyAI(banc.getState, banc.setState, 'e');
    banc.reprendreTout();
    const log = aiTurnLog();
    expect(log.some((r) => r.id === 'e' && r.action.startsWith('liberation')), 'le tour IA n’a pas joué la libération').toBe(true);
    expect(REPLIS_DEUX_CIBLES.count, 'un départage de la voie IA est retombé sur les cibles').toBe(avant);
  });
});

describe('LDB 12 l.166 — la Difficulté de `recover` s’applique à l’ACTEUR SEUL, l’entrave roule Intermédiaire', () => {
  beforeEach(() => { seedBattleRng(3); });

  function sousRecuperation<T>(patch: { difficulty?: Difficulty; opposedDifficulty?: Difficulty }, corps: () => T): T {
    const avant = banc.getState().catalogue;
    const variante = { ...empetre, recover: { ...empetre.recover, ...patch } };
    banc.recomposer(catalogueDeTest({ ...livreDe(catalogue), 'etats.json': [variante, extenue] }));
    try {
      return corps();
    } finally {
      banc.recomposer(avant);
    }
  }

  it('ASYMÉTRIE MESURÉE (voie joueur) : la cible de l’acteur porte la Difficulté, celle de l’entrave NON', () => {
    const nominal = (() => {
      setBattle('e');
      const foe = banc.getState().battle!.combatants.find((c) => c.id === 'e')!;
      foe.kind = 'heros';
      banc.getState().seRemettreDeLEtat('empetre');
      banc.getState().jetLancer('recuperation');
      return banc.getState().pendingStateRecovery!;
    })();
    expect([nominal.difficulty, nominal.roll!.target, nominal.opponentRoll!.target]).toEqual(['intermediaire', 30, 40]);

    const devie = sousRecuperation({ difficulty: 'difficile' }, () => {
      setBattle('e');
      const foe = banc.getState().battle!.combatants.find((c) => c.id === 'e')!;
      foe.kind = 'heros';
      banc.getState().seRemettreDeLEtat('empetre');
      banc.getState().jetLancer('recuperation');
      return banc.getState().pendingStateRecovery!;
    });
    expect(devie.difficulty).toBe('difficile');
    expect(devie.roll!.target, 'l’acteur honore la Difficulté de la donnée').toBe(10);
    expect(devie.opponentRoll!.target, 'l’entrave roule Intermédiaire — INCHANGÉE').toBe(40);
    expect([devie.roll!.base, devie.opponentRoll!.base], 'les deux nues restent posées').toEqual([60, 50]);
  });

  it('la Difficulté de l’entrave se lit sur l’État, et les DEUX voies la roulent', () => {
    const rt = sousRecuperation({ opposedDifficulty: 'difficile' }, () => {
      const { foe } = setBattle('e');
      return resolveRecoverTest(foe, 'empetre', banc.getState().battle!, banc.getState().catalogue)!;
    });
    expect([rt.difficulty, rt.opposition?.difficulty]).toEqual(['intermediaire', 'difficile']);

    const joueur = sousRecuperation({ opposedDifficulty: 'difficile' }, () => {
      setBattle('e');
      banc.getState().battle!.combatants.find((c) => c.id === 'e')!.kind = 'heros';
      banc.getState().seRemettreDeLEtat('empetre');
      banc.getState().jetLancer('recuperation');
      return banc.getState().pendingStateRecovery!;
    });
    expect(joueur.opponentRoll!.target, 'voie joueur : entrave 40 + Difficile').toBe(20);

    const issue = (seed: number, entrave: Difficulty) => {
      seedBattleRng(seed);
      return opposedTest(DEUX_JETS, 30, 40, battleRng(), 'intermediaire', entrave, { attacker: 60, defender: 50 }, catalogue).attackerWins;
    };
    const seed = Array.from({ length: 200 }, (_, i) => i + 1).find((n) => issue(n, 'difficile') && !issue(n, 'intermediaire'));
    expect(seed, 'aucun tirage ne départage les deux Difficultés').toBeDefined();
    const libre = sousRecuperation({ opposedDifficulty: 'difficile' }, () => {
      const { foe } = setBattle('e');
      seedBattleRng(seed!);
      runEnemyAI(banc.getState, banc.setState, 'e');
      banc.reprendreTout();
      return !foe.conditions.some((c) => c.id === 'empetre');
    });
    expect(libre, 'voie IA : l’entrave a roulé la Difficulté de la donnée').toBe(true);
  });
});
