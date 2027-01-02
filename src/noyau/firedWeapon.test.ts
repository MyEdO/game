import { findTrappingById } from '../data';
import { describe, it, expect } from 'vitest';
import { firedWeapon } from './combat/arme';
import type { Combatant, Weapon } from '../engine/types';
import { hasQuality } from '../engine/qualities/dispatch';
import type { QualityId } from '../engine/qualities/ids';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';

const W = (uid: string, name: string): Weapon =>
  ({ uid, label: name, type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [], hand: uid === 'm' ? 'main' : 'secondaire', hands: 1 });
const atk = (): Combatant =>
  combattantDeTest({ id: 'a', camp: 'groupe', pos: { x: 0, y: 0 }, weapons: [W('m', 'Épée'), W('o', 'Dague')] });
const tgt = (): Combatant =>
  (combattantDeTest({ id: 't', label: 'T', camp: 'ennemis', pos: { x: 1, y: 0 }, size: 'moyenne' }));

describe('firedWeapon : honore weaponUid', () => {
  it('sans weaponUid : auto-choix (1ʳᵉ mêlée au contact)', () => {
    expect(firedWeapon(findTrappingById, null, atk(), tgt()).label).toBe('Épée');
  });
  it('weaponUid valide : renvoie l’arme choisie (main secondaire)', () => {
    expect(firedWeapon(findTrappingById, null, atk(), tgt(), 'o').label).toBe('Dague');
  });
  it('weaponUid inconnu : repli auto', () => {
    expect(firedWeapon(findTrappingById, null, atk(), tgt(), 'zzz').label).toBe('Épée');
  });
});

describe('firedWeapon : sous-effectif d’une pièce SERVIE (poste, MDG 54-58) — bake selon les servants présents', () => {
  const cannon = (): Weapon =>
    ({ uid: 'cannon', label: 'Canon', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 100,
      qualities: [{ id: 'arme-d-equipe', value: 3 }], reload: 3, hand: 'main', hands: 2 }) as Weapon;
  const chef = (crewIds: string[]): Combatant =>
    combattantDeTest({ id: 'chef', camp: 'groupe', pos: { x: 0, y: 0 }, weapons: [cannon()],
      mannedPoste: { item: {}, side: 'tribord', crewIds } as unknown as Combatant['mannedPoste'] });
  const sailor = (id: string, alive = true): Combatant =>
    combattantDeTest({ id, label: id, camp: 'neutre', dead: !alive, wounds: blessuresDeBase(5, alive ? 5 : 0) });
  const far = (): Combatant => (combattantDeTest({ id: 't', label: 'T', camp: 'ennemis', pos: { x: 5, y: 0 }, size: 'moyenne' }));
  const hasQ = (w: Weapon, id: QualityId) => hasQuality(w, id);

  it('effectif COMPLET (3/3) → arme nette : Arme d’équipe retirée, aucun Défaut, recharge normale', () => {
    const c = chef(['chef', 's1', 's2']);
    const w = firedWeapon(findTrappingById, null, c, far(), 'cannon', [c, sailor('s1'), sailor('s2')]);
    expect(hasQ(w, 'arme-d-equipe')).toBe(false);
    expect(hasQ(w, 'imprecise')).toBe(false);
    expect(w.reload).toBe(3);
  });

  it('sous-effectif (chef seul, 2 servants à terre) → recharge ×2 + Imprécise', () => {
    const c = chef(['chef', 's1', 's2']);
    const w = firedWeapon(findTrappingById, null, c, far(), 'cannon', [c, sailor('s1', false), sailor('s2', false)]); // présent 1, Indice 3, déficit 2
    expect(w.reload).toBe(6);
    expect(hasQ(w, 'imprecise')).toBe(true);
  });

  it('sans liste de combattants (sites qui ne lisent que `.type`) → arme inchangée', () => {
    const w = firedWeapon(findTrappingById, null, chef(['chef', 's1', 's2']), far(), 'cannon');
    expect(hasQ(w, 'arme-d-equipe')).toBe(true);
  });
});
