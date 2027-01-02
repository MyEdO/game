/**
 * LE BUT AU SOL DE L'IA (`EnemyTurnInput.but`, MyEdO/game#5215) : il se tient, il s'atteint, il se refuse quand le danger
 * passe les Blessures du porteur ; sans but, la décision est celle d'avant. Pur : `chooseEnemyAction` ne tire aucun dé.
 */
import { elanFixe } from '../../engine/elan.testkit';
import { describe, it, expect } from 'vitest';
import { chooseEnemyAction } from './ai';
import type { EnemyTurnInput } from './ai/contrat';
import { aiApproachPlan } from '../combat/deplacement';
import { engage } from '../../engine/engagement';
import type { Combatant, Weapon } from '../../engine/types';
import { blessuresDeBase, blessuresSurLeProfil } from '../../engine/combattantDeTest.testkit';
import { emptyScene } from './sceneNeuve';

const MELEE: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] };
const CHARS = { 'capacite-de-combat': 45, 'capacite-de-tir': 45, force: 35, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 40, sociabilite: 30 };
const ARMOUR = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
const mk = (id: string, camp: 'groupe' | 'ennemis', x: number, y: number, blessures = 12): Combatant => blessuresSurLeProfil({
  id, label: id, camp, pos: { x, y }, wounds: blessuresDeBase(blessures), weapons: [MELEE],
  characteristics: { ...CHARS }, advantage: elanFixe(0), conditions: [], armour: { ...ARMOUR }, skills: [], talents: [], movement: 4,
}) as Combatant;
const scene = emptyScene('scene-test', 20, 20);
const decision = (enemy: Combatant, heroes: Combatant[], extra: Partial<EnemyTurnInput> = {}): EnemyTurnInput => ({
  enemy, heroes, scene, env: { blocked: new Set(heroes.map((h) => `${h.pos!.x},${h.pos!.y}`)) }, movement: 4, manoeuvresSurSoiOffertes: [], spells: [], ...extra,
});
const ICI = { x: 10, y: 10 };
const LOIN = { x: 10, y: 18 };

describe('le but au sol de l’IA (MyEdO/game#5215)', () => {
  it('tient la case du but au lieu de courir à l’adversaire, qu’elle le voie ou non', () => {
    const sur = (extra: Partial<EnemyTurnInput>) => chooseEnemyAction(decision(mk('e', 'ennemis', 10, 10), [mk('h', 'groupe', 1, 1)], extra));
    expect(sur({}).kind, 'sans but : il approche').toBe('deplacement');
    expect(sur({ but: { cases: [ICI] } })).toEqual({ kind: 'fin' });
    expect(sur({ but: { cases: [ICI] }, perceived: () => new Set(['10,10,0']) }), 'adversaire non perçu').toEqual({ kind: 'fin' });
  });

  it('frappe depuis la case du but l’adversaire qui le touche', () => {
    expect(chooseEnemyAction(decision(mk('e', 'ennemis', 10, 10), [mk('h', 'groupe', 11, 10)], { but: { cases: [ICI] } }))).toMatchObject({ kind: 'melee', targetId: 'h' });
  });

  it('ramasse l’objet de la case du but, qu’elle voie l’adversaire ou non ; l’Action prise, elle le tient', () => {
    const but = { cases: [ICI], ramasser: { entityId: 'sac', key: 'u1' } };
    const sur = (extra: Partial<EnemyTurnInput>) => chooseEnemyAction(decision(mk('e', 'ennemis', 10, 10), [mk('h', 'groupe', 1, 1)], { but, ...extra }));
    const geste = { kind: 'ramassage', entityId: 'sac', key: 'u1' };
    expect([sur({}), sur({ perceived: () => new Set(['10,10,0']) }), sur({ sansAction: true })]).toEqual([geste, geste, { kind: 'fin' }]);
    expect(sur({ but: { ...but, cases: [LOIN] } }), 'loin de l’objet, il y va').toMatchObject({ kind: 'deplacement', versLeBut: true });
  });

  it('va au but quand rien ne l’en empêche, de toute sa Marche, puis en courant, jamais en Charge', () => {
    const e = decision(mk('e', 'ennemis', 10, 10), [mk('h', 'groupe', 1, 1)], { but: { cases: [LOIN] } });
    const marche = chooseEnemyAction(e);
    expect(marche).toMatchObject({ kind: 'deplacement', to: { y: 14 }, versLeBut: true });
    expect(chooseEnemyAction({ ...e, perceived: () => new Set(['10,10,0']) }), 'adversaire non perçu').toMatchObject({ to: { y: 14 }, versLeBut: true });
    expect(aiApproachPlan(e, marche, { charge: 8, course: 8 }, () => 8, () => 0)).toMatchObject({ plan: { to: LOIN, versLeBut: true }, allure: 'course' });
  });

  it('refuse le but dont le danger dépasse ses Blessures, et le prend avec assez de Blessures', () => {
    const autour = [mk('a', 'groupe', 9, 17), mk('b', 'groupe', 11, 17), mk('c', 'groupe', 10, 19), mk('d', 'groupe', 9, 19)];
    const versLeBut = (blessures: number) => chooseEnemyAction(decision(mk('e', 'ennemis', 10, 14, blessures), autour, { but: { cases: [LOIN] } }));
    expect(versLeBut(1)).not.toHaveProperty('versLeBut');
    expect(chooseEnemyAction(decision(mk('e', 'ennemis', 10, 14, 200), autour.map((h) => ({ ...h, weapons: [] })), { but: { cases: [LOIN] } }))).toHaveProperty('versLeBut', true);
  });

  it('Engagé hors du but, il se bat', () => {
    const [e, h] = [mk('e', 'ennemis', 10, 10), mk('h', 'groupe', 11, 10)];
    engage(e, h);
    expect(chooseEnemyAction(decision(e, [h], { but: { cases: [LOIN] } }))).toMatchObject({ kind: 'melee', targetId: 'h' });
  });
});
