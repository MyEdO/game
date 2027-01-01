/**
 * L'Indice d'un Trait change pour une durée (op `indiceMod`) et revient à sa valeur : le seuil du coup ignoré, les poses
 * superposées, la dissipation, l'octroi qui part avant. LDB 85 l.98
 */
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import { draineEtapes } from './cascade.testkit';
import { humanizeOp } from './codex/humanize';
import { applyAttackResult } from './combat/toucheDuCoup';
import { opValue } from './monde/aiSpellValue';
import { gameOpSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { blessuresDeBase, combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { endOfRound, reposerLesEffetsActifs } from '../engine/conditions';
import { deFixe } from '../engine/dice.testkit';
import { dissipateSpell } from '../engine/dispel';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { opSansObjet } from '../engine/ops/sansObjet';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { opIsBeneficial, opIsHostileControl } from '../engine/polariteDesOps';
import type { Combatant, Weapon } from '../engine/types';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { PASSE } from './laissezPasser.testkit';
import { opsAuxDes } from '../engine/opsAuxDes.testkit';
import { emptyScene } from './monde/sceneNeuve';
import { naitreLaTouche } from '../engine/modeDeCombat';

const CAT = catalogueDuProcessus();
const DEMONIAQUE = { id: 'demoniaque' } as const;
type IndiceMod = Extract<GameOp, { op: 'indiceMod' }>;
/** Marée chaotique : −1. Recul du Chaos : +1d10, au plus 10. EERC 022 l.48-60 */
const MAREE: IndiceMod = { op: 'indiceMod', trait: DEMONIAQUE, amount: -1, durationRounds: 1 };
const RECUL: IndiceMod = { op: 'indiceMod', trait: DEMONIAQUE, amount: { dice: { n: 1, sides: 10 } }, max: 10, durationRounds: 1 };

const demon = (over: SurchargeDeCombattant = {}) =>
  combattantDeTest({ id: 'demon', camp: 'ennemis', wounds: blessuresDeBase(20), traits: [{ ...DEMONIAQUE, value: 8 }], ...over });
/** Pose `ops` sur `c` comme le Sort `sort`, dissipable. */
const poser = (c: Combatant, ops: GameOp[], sort = 'sort', de = 5) =>
  opsAuxDes(c, ops, { auteurId: null, idNeuf: idsDeTest, label: sort, defaultDurationRounds: 3, source: { kind: 'sort', id: sort }, sourceSpell: { spellId: sort, ni: 0, casterId: 'mage', label: sort } }, deFixe(de));
const dissiper = (c: Combatant, sort: string) => dissipateSpell([c], sort, 'mage', []);
const indices = (c: Combatant, id: string = DEMONIAQUE.id) => (c.traits ?? []).filter((t) => t.id === id).map((t) => t.value);

describe('le coup ignoré se lit à l’Indice changé (LDB 85 l.98)', () => {
  /** Les Blessures que perd `cible` d'un coup de 4, le 1d10 de la sauvegarde tombant sur `de`. */
  function pertesDuCoup(cible: Combatant, de: number): number {
    const banc = ouvrirLeBanc();
    const griffes = { label: 'Griffes', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [] } as unknown as Weapon;
    const heros = combattantDeTest({ id: 'heros', camp: 'groupe', weapons: [griffes] });
    const combatants = [heros, structuredClone(cible)];
    banc.setState({
      battle: { combatants, order: ['heros', 'demon'], baseOrder: ['heros', 'demon'], turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState,
      mode: 'battle', scene: emptyScene('scene-test'), pendingCascade: null, pendingFateSave: null,
    });
    applyAttackResult(banc.getState, banc.setState, combatants[0], combatants[1], griffes, naitreLaTouche({
      attackerRoll: 30, netSL: 3, location: 'corps', damage: 6, woundsLost: 4, critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST,
    }, 'gardee'), { suite: { passe: PASSE } });
    const jouees = draineEtapes(banc.getState, 200, (e) => (e.kind === 'sauvegarde' ? de : undefined));
    expect(jouees.map((e) => e.kind)).toContain('sauvegarde');
    return cible.wounds.current - banc.getState().battle!.combatants.find((c) => c.id === 'demon')!.wounds.current;
  }

  it('Démoniaque 8, −1 : un 7 ignore le coup pendant le Round, plus au suivant', () => {
    const c = demon();
    expect(pertesDuCoup(c, 7), 'témoin : à 8, un 7 laisse passer le coup').toBe(4);
    poser(c, [MAREE]);
    expect(pertesDuCoup(c, 7)).toBe(0);
    endOfRound(c, idsDeTest);
    expect(indices(c)).toEqual([8]);
    expect(pertesDuCoup(c, 7)).toBe(4);
  });

  it('+1d10 plafonné à 10 : un 9 n’ignore plus le coup, un 10 l’ignore encore', () => {
    const c = demon();
    poser(c, [RECUL]);
    expect(indices(c)).toEqual([10]);
    expect([pertesDuCoup(c, 9), pertesDuCoup(c, 10)]).toEqual([4, 0]);
  });
});

describe('à la fin de l’effet, l’Indice est celui d’avant', () => {
  it.each([
    [['maree', 'recul'], 'maree', 10, 'recul'],
    [['maree', 'recul'], 'recul', 7, 'maree'],
    [['recul', 'maree'], 'maree', 10, 'recul'],
    [['recul', 'maree'], 'recul', 7, 'maree'],
  ] as const)('poses %j, « %s » dissipée d’abord : %s, puis 8', (poses, premiere, entreDeux, seconde) => {
    const c = demon();
    for (const p of poses) poser(c, [p === 'maree' ? MAREE : RECUL], p);
    dissiper(c, premiere);
    expect(indices(c)).toEqual([entreDeux]);
    dissiper(c, seconde);
    expect(indices(c)).toEqual([8]);
    expect(c.activeEffects).toEqual([]);
  });

  it('l’Indice ne passe pas sous 0, et une hausse n’abaisse pas un Indice déjà au-dessus du plafond', () => {
    const c = demon({ traits: [{ ...DEMONIAQUE, value: 3 }] });
    poser(c, [{ ...MAREE, amount: -7 }]);
    expect(indices(c)).toEqual([0]);
    dissiper(c, 'sort');
    expect(indices(c)).toEqual([3]);
    const haut = demon({ traits: [{ ...DEMONIAQUE, value: 12 }] });
    poser(haut, [RECUL]);
    expect(indices(haut)).toEqual([12]);
  });

  it('sans plafond, un Indice au-delà de 10 monte et revient (Vol 80)', () => {
    const c = demon({ traits: [{ id: 'vol', value: 80 }] });
    poser(c, [{ op: 'indiceMod', trait: { id: 'vol' }, amount: 20 }]);
    expect(indices(c, 'vol')).toEqual([100]);
    dissiper(c, 'sort');
    expect(indices(c, 'vol')).toEqual([80]);
  });

  it('un état sauvegardé se repose sur un profil neuf : l’Indice changé, puis le sien', () => {
    const c = demon();
    poser(c, [{ op: 'grantTrait', trait: { id: 'peur', value: 1 } }], 'effroi');
    poser(c, [MAREE, { op: 'indiceMod', trait: { id: 'peur' }, amount: 2 }]);
    const neuf = demon();
    reposerLesEffetsActifs(neuf, c.activeEffects!);
    expect([indices(neuf), indices(neuf, 'peur')]).toEqual([[7], [3]]);
    dissiper(neuf, 'sort');
    expect([indices(neuf), indices(neuf, 'peur')]).toEqual([[8], [1]]);
  });

  it('deux instances d’Indices voisins se reposent chacune à la sienne', () => {
    const peurs = { traits: [{ id: 'peur', value: 3 }, { id: 'peur', value: 2 }] };
    const c = demon(peurs);
    poser(c, [{ op: 'indiceMod', trait: { id: 'peur' }, amount: -1 }]);
    const neuf = demon(peurs);
    reposerLesEffetsActifs(neuf, c.activeEffects!);
    expect([indices(c, 'peur'), indices(neuf, 'peur')]).toEqual([[2, 1], [2, 1]]);
    dissiper(neuf, 'sort');
    expect(indices(neuf, 'peur')).toEqual([3, 2]);
  });
});

describe('un Trait accordé par un autre effet', () => {
  const EFFRAYER: GameOp = { op: 'grantTrait', trait: { id: 'peur', value: 1 } };
  const PEUR: GameOp = { op: 'indiceMod', trait: { id: 'peur' }, amount: 1 };

  it('part avec son effet, avant le changement d’Indice, et le Trait natif garde le sien', () => {
    const c = demon({ traits: [{ id: 'peur', value: 2 }] });
    poser(c, [EFFRAYER], 'effroi');
    poser(c, [PEUR]);
    expect(indices(c, 'peur')).toEqual([3, 2]);
    dissiper(c, 'effroi');
    expect(indices(c, 'peur')).toEqual([3]);
    expect(c.causesPeur).toBe(3);
    dissiper(c, 'sort');
    expect(indices(c, 'peur')).toEqual([2]);
    expect(c.causesPeur).toBe(2);
    expect(c.liveTraits).toEqual([]);
  });

  it('retiré par sa source (`removeTrait`), il emporte son effet porteur', () => {
    const c = demon({ traits: [] });
    poser(c, [EFFRAYER], 'effroi');
    poser(c, [PEUR]);
    poser(c, [{ op: 'removeTrait', trait: { id: 'peur' } }], 'effroi');
    expect(indices(c, 'peur')).toEqual([]);
    expect(c.activeEffects!.map((e) => !!e.grantedTrait)).toEqual([false]);
  });

  it('accordé pendant le changement d’Indice, il le subit, et reprend le sien à la fin', () => {
    const c = demon({ traits: [{ id: 'peur', value: 2 }] });
    poser(c, [PEUR]);
    poser(c, [EFFRAYER], 'effroi');
    expect(indices(c, 'peur')).toEqual([3, 2]);
    dissiper(c, 'sort');
    expect(indices(c, 'peur')).toEqual([2, 1]);
  });
});

it('l’arme d’un Trait d’attaque suit son Indice', () => {
  const c = demon({ traits: [{ id: 'morsure', value: 6 }] });
  const degats = () => c.weapons.find((w) => w.attackKind === 'morsure')?.damage;
  poser(c, [{ op: 'indiceMod', trait: { id: 'morsure' }, amount: 3 }]);
  const pendant = structuredClone(degats());
  dissiper(c, 'sort');
  expect([JSON.stringify(pendant), JSON.stringify(degats())]).toEqual([expect.stringContaining('9'), expect.stringContaining('6')]);
});

describe('sans Indice en nombre, l’op est sans objet', () => {
  it.each([
    ['Trait absent', []],
    ['Trait sans Indice', [{ ...DEMONIAQUE }]],
    ['Trait à argument textuel', [{ ...DEMONIAQUE, arg: 'huit' }]],
  ])('%s', (_nom, traits) => {
    const c = demon({ traits });
    const avant = structuredClone(c);
    expect(opSansObjet(c, MAREE, {})).toEqual({ op: 'indiceMod', trait: DEMONIAQUE });
    expect(poser(c, [MAREE])).toEqual([]);
    expect(c).toEqual(avant);
  });
});

describe('la donnée du Trait dit le sens du changement (`valeur.parPoint`)', () => {
  const mod = (id: IndiceMod['trait']['id'], amount: number): GameOp => ({ op: 'indiceMod', trait: { id }, amount });
  it.each([
    ['demoniaque', -1, [true, false]],
    ['demoniaque', 1, [false, true]],
    ['peur', 1, [true, false]],
    ['peur', -1, [false, true]],
    ['vol', 10, [false, false]],
  ] as const)('%s %s : [bénéfique, hostile] = %j', (id, amount, attendu) => {
    expect([opIsBeneficial(mod(id, amount), CAT), opIsHostileControl(mod(id, amount), CAT)]).toEqual(attendu);
  });

  it('l’IA ne lui donne aucune valeur sur un porteur sans le Trait', () => {
    const lanceur = combattantDeTest({ id: 'mage', weapons: [{ label: 'Bâton', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] }] });
    const valeur = (cible: Combatant) => opValue(MAREE, lanceur, cible, { refEnemy: null, horizon: 3 } as never);
    expect([valeur(demon()) > 0, valeur(demon({ traits: [] }))]).toEqual([true, 0]);
  });
});

it('le schéma refuse un Trait qui ne déclare aucun Indice, et le Codex dit l’op', () => {
  const admise = (op: unknown) => jugerSousCatalogue(CAT, () => gameOpSchema.safeParse(op).success);
  expect([admise(RECUL), admise({ ...MAREE, trait: { id: 'amphibie' } })]).toEqual([true, false]);
  expect(humanizeOp(RECUL)).toBe('voit l’Indice de son Trait Démoniaque changer de +1d10 (au plus 10) pendant 1 Round');
});
