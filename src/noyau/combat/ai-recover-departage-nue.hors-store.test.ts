import { opposedTest } from '../../engine/testOppose.testkit';
import { doctrines } from '../../data';
import { elanFixe } from '../../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { runEnemyAI } from './tourDeLIA';
import { entiteDeLaLigne } from '../combatLog';
import { seedBattleRng } from '../battleRng';
import { resolveRecoverTest } from './recover';
import { makeRNG } from '../../engine/dice';
import { REPLIS_DEUX_CIBLES } from '../../engine/testOppose';
import { LIVRE_DU_CALENDRIER } from '../../engine/profilsDeVoyageDeTest.testkit';
import { JET_DE_TEST } from '../../engine/tests.testkit';
import { REGLES_DU_COMBAT } from '../../engine/armesDeTest.testkit';
import { catalogueDeTest, livreDe, REGLES_DE_MAGIE, TABLES_DE_SURINCANTATION, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Combatant, Difficulty, Weapon } from '../../engine/types';
import type { OpposedFreeze } from '../pendings/gels';
import { blessuresDeBase, combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { LIVRE_DE_SCENE, LIVRE_DU_PERSONNAGE } from '../monde/sceneCatalogue.testkit';
import { LIVRE_D_AMBIANCE } from '../monde/ambianceCatalogue.testkit';

const DEUX_JETS = { attacker: JET_DE_TEST, defender: JET_DE_TEST };

const etat = { type: 'etats', source: { book: 'livre-de-base', page: 168 }, marqueCouleur: '#779966' } as const;
// LDB 16 l.64, l.66
const empetre = { ...etat, id: 'empetre', label: 'Empêtré', gating: { movement: 'none' }, recover: {
  characteristic: 'force', opposedBy: 'source', stake: 'Se libérer.', form: 'descripteur',
} } as const;
// LDB 16 l.11, l.90
const extenue = { ...etat, id: 'extenue', label: 'Exténué', passive: [{ op: 'testMod', amount: -10 }], perStack: true } satisfies NonNullable<LivreDeTest['etats.json']>[number];
const catalogue = catalogueDeTest({
  ...LIVRE_DU_CALENDRIER,
  'doctrines.json': doctrines,
  'reglesOptionnelles.json': [...REGLES_DU_COMBAT, {
    id: 'combat-cadavre-recent', type: 'reglesOptionnelles', label: 'Cadavre récent', citation: 'LDB 85 l.17',
    group: 'Combat', kind: 'flag', default: true,
  }, {
    id: 'magie-vdm-incantation', type: 'reglesOptionnelles', label: 'Incantation révisée', citation: 'VDM 10 l.5-7',
    group: 'Magie', kind: 'flag', default: false,
  }, {
    id: 'combat-plafond-avantage-bi', type: 'reglesOptionnelles', label: 'Plafond d’Avantage en BI', citation: 'LDB 14 l.195',
    group: 'Combat', kind: 'flag', default: true,
  }],
  'regles.json': REGLES_DE_MAGIE,
  'surincantation.json': TABLES_DE_SURINCANTATION,
  'encumbranceTiers.json': LIVRE_DU_PERSONNAGE['encumbranceTiers.json'],
  'terrains.json': LIVRE_DE_SCENE['terrains.json'],
  'lightLevels.json': LIVRE_D_AMBIANCE['lightLevels.json'],
  'actions.json': [{
    id: 'liberation', type: 'actions', label: 'Se libérer', icon: 'action/se-liberer', surface: 'situation',
    gate: ['action-libre', 'etat-porte', 'etat-recuperable-par-test', 'remede-atteignable'],
    run: 'seRemettre', coutAction: 'action', rule: { id: 'empetre', type: 'etat' }, rendu: null,
  }],
  'etats.json': [empetre, extenue],
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue }); });

const CHARS = (force: number) => ({
  'capacite-de-combat': 40, 'capacite-de-tir': 40, force, endurance: 40, initiative: 30,
  agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30,
});
const MELEE: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] };

function combatant(p: Partial<Combatant> & { id: string; force: number }): Combatant {
  return combattantDeTest({
    label: p.label ?? p.id, camp: p.camp ?? 'groupe',
    characteristics: CHARS(p.force) as never,
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [MELEE], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], traits: [], psychState: [], engagedWith: [], size: 'moyenne',
    fortune: 0, resilience: 0, pos: { x: 1, y: 1 },
    ...p,
  });
}

const scene = () =>
  ({ id: 's', label: '', dimensions: { w: 12, h: 12 }, layers: [{ z: 0, tiles: Array(144).fill('herbe') }], entities: [], dialogues: [], triggers: [], encounters: [], flags: {} } as never);

function setBattle(activeId: string) {
  const src = combatant({
    id: 'h', label: 'Héros', force: 50, pos: { x: 9, y: 9 },
    conditions: [{ id: 'extenue', value: 1 }] as never,
  });
  const foe = combatant({
    id: 'e', label: 'Ronce', camp: 'ennemis', force: 60, pos: { x: 5, y: 5 },
    conditions: [{ id: 'empetre', value: 1, pionsLies: [{ rang: 1, entrave: { sourceId: 'h' } }] }, { id: 'extenue', value: 3 }] as never,
  });
  const order = ['e', 'h'];
  banc.setState({
    mode: 'battle', scene: scene(), party: [], pendingCascade: null,
    battle: {
      combatants: [foe, src], order, baseOrder: order, turn: order.indexOf(activeId), round: 1,
      action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false,
      acted: false, log: [], over: null,
    } as never,
  });
  return { foe, src };
}

/** L'étape de récupération ouverte par `seRemettre`, et le jet figé de son entrave (`meta.opposed`). */
const etape = () => banc.getState().pendingCascade!.participants.find((st) => st.kind === 'liberation')!;
const entrave = () => etape().meta!.opposed as OpposedFreeze;
/** Ouvre la récupération d'Empêtré du combattant `e`, tenu par un joueur, contre `h`, que nul ne tient. */
function ouvrirEnJoueur(): void {
  setBattle('e');
  const de = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
  de('e').camp = 'groupe';
  de('h').camp = 'ennemis';
  banc.getState().seRemettre('e', 'empetre');
}

describe('LDB 12 l.160 — la récupération opposée de l’IA départage sur les nues des DEUX camps', () => {
  beforeEach(() => { seedBattleRng(1); });

  it('TÉMOIN : la sonde `REPLIS_DEUX_CIBLES` compte bien un opposé roulé SANS nue', () => {
    const avant = REPLIS_DEUX_CIBLES.count;
    opposedTest(DEUX_JETS, 30, 40, makeRNG(1), undefined, undefined, undefined, catalogue);
    expect(REPLIS_DEUX_CIBLES.count, 'sonde inerte : la preuve ci-dessous ne vaudrait rien').toBe(avant + 1);
  });

  it('l’étape porte les DEUX nues, distinctes des cibles testées', () => {
    ouvrirEnJoueur();
    expect([etape().base, etape().target, entrave().aT.base, entrave().aT.target]).toEqual([60, 30, 50, 40]);
  });

  it('CONTRAT : le tour IA joue le recover SANS aucun repli deux-cibles', () => {
    setBattle('e');
    const avant = REPLIS_DEUX_CIBLES.count;
    runEnemyAI(banc.getState, banc.setState, 'e');
    const [adverse] = banc.getState().pendingCascade!.participants;
    expect([adverse.kind, adverse.actorId, adverse.result]).toEqual(['adverseDuTestOppose', 'h', null]);
    banc.getState().jetLancer('cascade', adverse.id);
    banc.getState().jetValider('cascade');
    banc.reprendreTout();
    expect(banc.getState().battle!.log.some((l) => l.actorId === 'e' && entiteDeLaLigne(l)?.id === 'liberation'), 'le tour IA n’a pas joué la libération').toBe(true);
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

  it('ASYMÉTRIE MESURÉE : la cible de l’acteur porte la Difficulté, celle de l’entrave NON', () => {
    const nominal = (() => {
      ouvrirEnJoueur();
      return { difficulty: etape().difficulty, cible: etape().target, entrave: entrave().aT.target };
    })();
    expect(nominal).toEqual({ difficulty: 'intermediaire', cible: 30, entrave: 40 });

    const devie = sousRecuperation({ difficulty: 'difficile' }, () => {
      ouvrirEnJoueur();
      return { difficulty: etape().difficulty, cible: etape().target, entrave: entrave().aT.target, nues: [etape().base, entrave().aT.base] };
    });
    expect(devie.difficulty).toBe('difficile');
    expect(devie.cible, 'l’acteur honore la Difficulté de la donnée').toBe(10);
    expect(devie.entrave, 'l’entrave roule Intermédiaire — INCHANGÉE').toBe(40);
    expect(devie.nues, 'les deux nues restent posées').toEqual([60, 50]);
  });

  it('la Difficulté de l’entrave se lit sur l’État, et l’étape la roule', () => {
    const rt = sousRecuperation({ opposedDifficulty: 'difficile' }, () => {
      const { foe } = setBattle('e');
      return resolveRecoverTest(foe, 'empetre', banc.getState().battle!, banc.getState().catalogue)!;
    });
    expect([rt.difficulty, rt.opposition?.difficulty]).toEqual(['intermediaire', 'difficile']);

    const cible = sousRecuperation({ opposedDifficulty: 'difficile' }, () => {
      ouvrirEnJoueur();
      return entrave().aT.target;
    });
    expect(cible, 'entrave 40 + Difficile').toBe(20);
  });
});
