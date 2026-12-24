import { issueDeMarge } from '../engine/issueDeTest';
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { fireTriggers } from './triggeredEffects';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { emptyScene } from './monde/scene';
import { resolveRecoverTest } from './combat/recover';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { qualiteDeFixture } from '../engine/bouclierDuCrb.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';

/**
 * Filets (Le Zoo Impérial p.29, issue #84) : « Si un gobelin réussit une attaque avec son filet, sa
 * cible gagne un État Empêtré. Pour s'en débarrasser, elle doit effectuer un Test de Force Intermédiaire
 * (+0) et obtenir un nombre de DR égal à l'Indice du filet » — Test NON opposé à SEUIL (`escapeThreshold`),
 * ≠ l'Immobilisante générique (LDB 62 l.258, Test OPPOSÉ contre la Force de l'attaquant).
 */

const foe = (id: string, over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({ id, name: id, kind: 'ennemi', pos: { x: 0, y: 0 }, wounds: blessuresDeBase(10), advantage: elanFixe(0),
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    armour: {} as never, conditions: [], traits: [], talents: [], skills: [], weapons: [] as Weapon[], ...over })) as unknown as Combatant;

const FILET = 'filet-de-test';
const FILET_BARBELE = 'filet-barbele-de-test';
const DEROUTANTE = 'deroutante-de-test';
const IMMOBILISANTE = 'immobilisante-de-test';
/** L'Atout qui pose `op` à la touche. */
const qualiteALaTouche = (id: string, op: object) => ({
  ...qualiteDeFixture(id, {}),
  effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [op] } }] } }],
});
const EMPETRE = { op: 'condition', id: { id: 'empetre' }, value: 1 };
const QUALITES = [
  qualiteALaTouche(FILET, { ...EMPETRE, escapeThreshold: 3, entangleOnFail: true }),
  qualiteALaTouche(FILET_BARBELE, { ...EMPETRE, escapeThreshold: 3, entangleOnFail: true, struggleDamage: 1 }),
  qualiteALaTouche(DEROUTANTE, { op: 'condition', id: { id: 'surpris' } }),
  qualiteALaTouche(IMMOBILISANTE, { ...EMPETRE, escapeStrength: { charOf: 'force' } }),
];
const arme = (label: string, type: Weapon['type'], qualite: string): Weapon =>
  ({ label, type, damage: { plusBF: false, flat: 0 }, qualities: [{ id: qualite }] });
const FILET_W = arme('Filet', 'distance', FILET);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueAvec({ 'qualities.json': QUALITES as never }) }); });

function mountBattle(combatants: Combatant[]) {
  seedBattleRng(1);
  banc.setState({ battle: { combatants, order: combatants.map((c) => c.id), turn: 0, round: 1, acted: false, log: [], zones: [] } as never,
    scene: { ...emptyScene('s', 10, 10), label: 's' },
    party: [], facing: {}, pendingShipBattery: null });
  return banc.getState;
}

const empetreOf = (c: Combatant) => c.conditions.find((x) => x.id === 'empetre');

describe('Filet (Zoo Impérial p.29) — Empêtrement à la touche + libération à SEUIL', () => {
  it('à la touche : la cible gagne Empêtré avec escapeThreshold = 3 (Indice du filet), PAS escapeStrength', () => {
    const atk = foe('gobelin');
    const tgt = foe('cible');
    const get = mountBattle([atk, tgt]);
    fireTriggers(get, atk, 'onHit', { victim: tgt, weapon: FILET_W, woundsDealt: 0, issue: issueDeMarge(2) } as never);
    const cond = empetreOf(tgt);
    expect(cond?.pionsLies?.[0].entrave?.escapeThreshold).toBe(3);
    expect(cond?.pionsLies?.[0].entrave?.escapeStrength).toBeUndefined();
  });

  it('résolution : Test NON opposé, DR ≥ 3 exigé (≠ opposé contre une Force)', () => {
    const c = foe('cible', { conditions: [{ id: 'empetre', value: 1, pionsLies: [{ rang: 1, entrave: { escapeThreshold: 3, sourceId: 'gobelin' } }] }] });
    const r = resolveRecoverTest(c, 'empetre')!;
    expect(r.opposition).toBeUndefined();
    expect(r.requireSL).toBe(3);
  });

  it('un 2ᵉ coup de filet ajoute un État Empêtré, sous le même seuil d’évasion (ZI 02 l.176 ; LDB 16 l.11)', () => {
    const atk = foe('gobelin');
    const tgt = foe('cible', { conditions: [{ id: 'empetre', value: 1, pionsLies: [{ rang: 1, entrave: { escapeThreshold: 3 } }] }] });
    const get = mountBattle([atk, tgt]);
    fireTriggers(get, atk, 'onHit', { victim: tgt, weapon: FILET_W, woundsDealt: 0, issue: issueDeMarge(1) } as never);
    expect([empetreOf(tgt)?.value, empetreOf(tgt)?.pionsLies?.[0].entrave?.escapeThreshold]).toEqual([2, 3]);
  });

  it('« si la cible ne parvient pas à se dépêtrer, elle gagne un État Empêtré supplémentaire » (ZI 2 l.176) : la qualité pose entangleOnFail', () => {
    const atk = foe('gobelin');
    const tgt = foe('cible');
    const get = mountBattle([atk, tgt]);
    fireTriggers(get, atk, 'onHit', { victim: tgt, weapon: FILET_W, woundsDealt: 0, issue: issueDeMarge(1) } as never);
    expect(empetreOf(tgt)?.pionsLies?.[0].entrave?.entangleOnFail).toBe(true);
  });
});

describe('Filets BARBELÉS (Zoo Impérial p.29) — Dégâts ignorant l’armure à chaque tentative', () => {
  it('à la touche : la cible gagne Empêtré avec struggleDamage FIGÉ (aucune valeur en dur au moteur — DONNÉE)', () => {
    const atk = foe('gobelin-barbele');
    const tgt = foe('cible');
    const get = mountBattle([atk, tgt]);
    const w = arme('Filet barbelé', 'distance', FILET_BARBELE);
    fireTriggers(get, atk, 'onHit', { victim: tgt, weapon: w, woundsDealt: 0, issue: issueDeMarge(1) } as never);
    expect(empetreOf(tgt)?.pionsLies?.[0].entrave?.struggleDamage).toBe(1);
  });
});

describe('Déroutante (ADE II 4, atout d\'arme magique) — État Surpris à la touche', () => {
  it('à la touche : la cible gagne l\'État Surpris', () => {
    const atk = foe('porteur');
    const tgt = foe('cible');
    const get = mountBattle([atk, tgt]);
    const w = arme('Lame déroutante', 'melee', DEROUTANTE);
    fireTriggers(get, atk, 'onHit', { victim: tgt, weapon: w, woundsDealt: 0, issue: issueDeMarge(1) } as never);
    const live = get().battle!.combatants.find((c) => c.id === tgt.id)!;
    expect(live.conditions.some((x) => x.id === 'surpris')).toBe(true);
  });
});

describe('Non-régression — Immobilisante GÉNÉRIQUE (LDB 62 l.258, fouet/lasso) et Constricteur (trait)', () => {
  it('Immobilisante générique : escapeStrength = Force DU PORTEUR (charOf F), pas figée', () => {
    const atk = foe('archer', { characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 47, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 } });
    const tgt = foe('cible');
    const get = mountBattle([atk, tgt]);
    const w = arme('Fouet', 'distance', IMMOBILISANTE);
    fireTriggers(get, atk, 'onHit', { victim: tgt, weapon: w, woundsDealt: 0, issue: issueDeMarge(1) } as never);
    expect(empetreOf(tgt)?.pionsLies?.[0].entrave?.escapeStrength).toBe(47);
    expect(empetreOf(tgt)?.pionsLies?.[0].entrave?.escapeThreshold).toBeUndefined();
    expect(empetreOf(tgt)?.pionsLies?.[0].entrave?.entangleOnFail).toBeUndefined(); // la LDB générique n'aggrave pas sur échec
    expect(empetreOf(tgt)?.pionsLies?.[0].entrave?.struggleDamage).toBeUndefined();
  });

  it('Test opposé de Force (recover) reste inchangé pour l’Immobilisante générique', () => {
    const c = foe('cible', { conditions: [{ id: 'empetre', value: 1, pionsLies: [{ rang: 1, entrave: { escapeStrength: 47 } }] }] });
    const r = resolveRecoverTest(c, 'empetre')!;
    expect(r.opposition).toBeDefined();
    expect(r.opposition?.value).toBe(47);
    expect(r.requireSL).toBeUndefined();
    expect(r.entrave?.entangleOnFail).toBeUndefined();
    expect(r.struggleDamage).toBeUndefined();
  });
});
