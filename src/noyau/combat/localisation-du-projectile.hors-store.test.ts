/**
 * Le Flow de cible d'un Projectile magique lit la Localisation de sa touche (Condition `location`, ISS 15 l.39), et il
 * se joue sur toute touche non ignorée, Dégâts transférés compris (LDB 43 l.107). Contrats joués depuis le geste
 * (`applyCast` → `appliquerToucheDeProjectile` → `ctxDuLancer`), sur un sort de fixture.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { ELAN_NUL } from '../../engine/elan';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import type { BattleState } from '../etatDeBataille';
import { applyCast } from './resolutionDuSort';
import { evaluateMissile } from '../../engine/testDeMagie';
import { type CastResult } from '../../engine/magic';
import { draineCascade } from '../cascade.testkit';
import { hasCondition } from '../../engine/conditions';
import type { Combatant, HitLocation } from '../../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { drFixe } from '../../engine/tests.testkit';
import { PASSE } from '../laissezPasser.testkit';
import { emptyScene } from '../monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const CHARS = { 'capacite-de-combat': 45, 'capacite-de-tir': 45, force: 40, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 30, sociabilite: 30 };

const mk = (camp: Combatant['camp'], id: string, over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id, label: id, camp, characteristics: { ...CHARS },
    wounds: blessuresDeBase(30), advantage: ELAN_NUL, conditions: [], traumas: [], criticalWounds: 0,
    weapons: [], items: [], skills: [], talents: [], traits: [], movement: 4, bodyShape: 'humanoide',
    pos: { x: 0, y: 0 }, fate: 0, engagedWith: [], size: 'moyenne',
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...over,
  }) as unknown as Combatant);

/** Projectile de fixture : Dégâts 8 ; touche au bras gauche, État Sonné. */
const projectileDuBras = (): never =>
  ({
    id: 'projectile-du-bras-de-test', label: 'Projectile du bras', ecole: 'sort', subType: null, famille: 'arcane', cn: 0, range: null, target: 1,
    duration: null, desc: '', source: { book: 'LDB', page: 0 }, missile: true, damage: 8,
    effects: { kind: 'si', condition: { kind: 'location', is: 'brasG' }, alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'sonne' } }] } } },
  }) as never;

/** Projectile de fixture : Dégâts 8 ; À Terre si la touche ôte plus d'une Blessure. */
const projectileQuiBlesse = (): never => ({
  ...(projectileDuBras() as object), id: 'projectile-qui-blesse-de-test',
  effects: { kind: 'si', condition: { kind: 'woundsDealt', op: '>', value: 1 }, alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'a-terre' } }] } } },
}) as never;

function setBattle(combatants: Combatant[]): void {
  const battle = {
    combatants, order: combatants.map((c) => c.id), baseOrder: combatants.map((c) => c.id),
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({ battle, mode: 'battle', scene: emptyScene('scene-test'), gameTime: 720, party: [], journal: [], pendingCascade: null, pendingFateSave: null, pendingLogQueue: [] });
}

const cr: CastResult = { cast: true, roll: 44, target: 60, sl: drFixe(4), isCritical: false, isFumble: false };

/** Lance le Projectile de fixture sur `cible`, touche forcée à `lieu`, et draine la porte. */
function lancer(mage: Combatant, cible: Combatant, lieu: HitLocation, spell = projectileDuBras()): void {
  applyCast(banc.getState, banc.setState, PASSE, mage, [cible], spell, evaluateMissile(mage, cible, spell, cr, lieu), true, undefined, undefined);
  draineCascade(banc.getState);
}

describe('ISS 15 l.39 — la Condition `location` du Flow de cible lit la Localisation de la touche', () => {
  it('touche au bras gauche : la branche joue', () => {
    const mage = mk('groupe', 'mage');
    const cible = mk('ennemis', 'cible');
    setBattle([mage, cible]);
    lancer(mage, cible, 'brasG');
    expect(hasCondition(cible, 'sonne')).toBe(true);
  });

  it('touche à la jambe droite : la branche ne joue pas', () => {
    const mage = mk('groupe', 'mage');
    const cible = mk('ennemis', 'cible');
    setBattle([mage, cible]);
    lancer(mage, cible, 'jambeD');
    expect(cible.wounds.current, 'la touche porte').toBeLessThan(30);
    expect(hasCondition(cible, 'sonne')).toBe(false);
  });
});

describe('Salzenmund 56 l.71 — la Condition `woundsDealt` du Flow de cible lit les Blessures de la touche', () => {
  it.each([['sans armure', 0, true], ['sous une armure qui la réduit à une Blessure', 40, false]] as const)('%s', (_, pa, tombe) => {
    const mage = mk('groupe', 'mage');
    const cible = mk('ennemis', 'cible', { traits: [{ id: 'armure', value: pa }] as Combatant['traits'], armour: { tete: pa, brasG: pa, brasD: pa, corps: pa, jambeG: pa, jambeD: pa } });
    setBattle([mage, cible]);
    lancer(mage, cible, 'corps', projectileQuiBlesse());
    expect(hasCondition(cible, 'a-terre')).toBe(tombe);
  });
});

describe('LDB 43 l.107 — Dégâts transférés par Martyr : la touche reste non ignorée, son Flow de cible joue', () => {
  it('le prêtre subit les Dégâts, la cible reçoit l’effet de la touche', () => {
    const mage = mk('groupe', 'mage');
    const pretre = mk('ennemis', 'pretre', { pos: { x: 2, y: 0 } });
    const cible = mk('ennemis', 'cible', {
      pos: { x: 1, y: 0 },
      activeEffects: ([{ label: 'Martyr', bonus: 0, duration: { scale: 'rounds', left: 4 }, martyrGuard: { pretre: 'pretre', ajoutAuBE: { bonusOf: 'endurance' } } }] as unknown as Combatant['activeEffects']),
    });
    setBattle([mage, pretre, cible]);
    lancer(mage, cible, 'brasG');
    expect(pretre.wounds.current, 'le prêtre encaisse').toBeLessThan(30);
    expect(cible.wounds.current, 'la cible ne perd aucune Blessure').toBe(30);
    expect(hasCondition(cible, 'sonne'), 'le Flow de cible joue').toBe(true);
  });
});
