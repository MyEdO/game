import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, beforeEach, expect } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import { applyIncomingAdvantage } from './combat/arme';
import { doAttack } from './combat/porterLeCoup';
import { ouvrirLaDefense } from './defenseReactive.testkit';
import { MAIN_RENDUE } from './effets/marche';
import { inBattleId } from './monde/combatants';
import { poserLEtat } from '../engine/poseDesEtats';
import { seedBattleRng } from './battleRng';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { PASSE } from './laissezPasser.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { COND } from '../engine/etatsNommes';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

// T3 — ennemi qui TIRE sur un héros : la modale de défense s'ouvre UNIQUEMENT si le
// RAW autorise une défense contre le tir (Protectrice 2+/Bout Portant/tireur Engagé), sinon résolution
// simple (false). Arc portée 60 m → Bout Portant si dist×2 ≤ 6, soit ≤ 3 tuiles.
const chars = { 'capacite-de-combat': 35, 'capacite-de-tir': 50, force: 35, endurance: 35, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const mk = (id: string, camp: 'groupe' | 'ennemis', pos: { x: number; y: number }, weapons: Weapon[]): Combatant =>
  (blessuresSurLeProfil({ id, name: id, camp, characteristics: chars, conditions: [], engagedWith: [], skills: [], talents: [],
     weapons, advantage: elanFixe(0), size: 'moyenne', pos, wounds: blessuresDeBase(18),
     armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4 }) as unknown as Combatant);
const bow: Weapon = { name: 'Arc', type: 'distance', damage: { plusBF: false, flat: 4 }, range: 60, qualities: [] } as unknown as Weapon;
const sword: Weapon = { name: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, uid: 'sw', qualities: [] } as unknown as Weapon;
const shield: Weapon = { name: 'Bouclier', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, uid: 'sh', qualities: [{ id: 'protectrice', value: 2 }] } as unknown as Weapon;

function setup(heroWeapons: Weapon[], enemyPos: { x: number; y: number }, enemyWeapons: Weapon[] = [bow]) {
  seedBattleRng(7);
  const enemy = mk('e', 'ennemis', enemyPos, enemyWeapons);
  const hero = mk('h', 'groupe', { x: 0, y: 0 }, heroWeapons);
  const battle: BattleState = {
    combatants: [enemy, hero], order: [enemy.id, hero.id], baseOrder: [enemy.id, hero.id],
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  banc.setState({ battle, mode: 'battle', scene: testScene() });
  return { enemy, hero };
}

describe('maybeOpenDefense — tir sur un héros (T3)', () => {
  it('héros à bouclier Protectrice 2+, tir à distance moyenne → modale (Parade, arme = bouclier)', () => {
    const { enemy, hero } = setup([sword, shield], { x: 10, y: 0 }); // 10 tuiles : pas bout portant
    expect(ouvrirLaDefense(banc.getState, banc.setState, enemy, hero, enemy.weapons[0], { passe: PASSE })).toBe(true);
    const pd = defenseEnCours(banc.getState())!;
    expect(pd.weapon.type).toBe('distance');
    expect(pd.modes).toEqual(['parade']);
    expect(pd.mode).toBe('parade');
    expect(pd.parryWeaponUid).toBe('sh');
    expect(pd.distanceTiles).toBe(10);
  });

  it('héros nu, tir à distance moyenne → PAS de modale (tir non opposable → false)', () => {
    const { enemy, hero } = setup([sword], { x: 10, y: 0 });
    expect(ouvrirLaDefense(banc.getState, banc.setState, enemy, hero, enemy.weapons[0], { passe: PASSE })).toBe(false);
    expect(defenseEnCours(banc.getState())).toBeNull();
  });

  it('héros nu, tir à Bout Portant (1 tuile) → modale (Esquive)', () => {
    const { enemy, hero } = setup([sword], { x: 1, y: 0 });
    expect(ouvrirLaDefense(banc.getState, banc.setState, enemy, hero, enemy.weapons[0], { passe: PASSE })).toBe(true);
    expect(defenseEnCours(banc.getState())!.modes).toContain('esquive');
  });
});

describe('le coup de l’IA résout son arme une fois : tireur à profil [mêlée, distance] (#4187)', () => {
  const arc: Weapon = { ...bow, uid: 'arc' } as Weapon;

  it('doAttack : le tir sur un héros à bouclier ouvre la fenêtre de défense AU TIR', () => {
    const { enemy, hero } = setup([sword, shield], { x: 10, y: 0 }, [sword, arc]);
    expect(doAttack(banc.getState, banc.setState, PASSE, enemy, hero)).toBe(MAIN_RENDUE);
    expect(defenseEnCours(banc.getState())!.weapon.type).toBe('distance');
  });

  it('applyIncomingAdvantage : cible Sonnée, le tir ne donne aucun Avantage, la mêlée +1 (LDB 16 l.125)', () => {
    const { enemy, hero } = setup([sword], { x: 1, y: 0 }, [sword, arc]);
    poserLEtat(hero, COND.sonne, 1, catalogueDuProcessus());
    const tireur = () => inBattleId(banc.getState().battle!, enemy.id)!;
    applyIncomingAdvantage(banc.getState, banc.setState, tireur(), hero, arc);
    expect(tireur().advantage, 'tir : aucun Avantage de mêlée').toBe(0);
    applyIncomingAdvantage(banc.getState, banc.setState, tireur(), hero, sword);
    expect(tireur().advantage, 'mêlée : +1 Avantage').toBe(1);
  });
});
