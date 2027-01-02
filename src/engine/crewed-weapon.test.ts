import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { crewedPenalty, crewedFireWeapon } from './crewedWeapon';
import { attackModifiers } from './modificateursDAttaque';
import { ligneDe } from './modLine.testkit';
import type { Weapon, Combatant } from './types';
import { hasQuality, resolveQualities } from './qualities/dispatch';
import type { QualityId } from './qualities/ids';
import { combattantDeTest } from './combattantDeTest.testkit';

/**
 * ARME D'ÉQUIPE — sous-effectif (MDG 58 l.13-25), GÉNÉRAL (sièges au sol comme naval). Pénalités
 * CUMULATIVES selon le déficit (Indice requis − servants présents) : 1 manquant → temps de recharge DOUBLÉ ;
 * 2 → + Défaut *Imprécise* ; 3 → + Défaut *Dangereuse*. Le doublement de recharge ne se cumule pas (×2, pas ×4).
 */
describe('crewedPenalty — table de sous-effectif d’une Arme d’équipe (MDG 58 l.13-25)', () => {
  it('équipage complet (présents ≥ Indice) → aucune pénalité', () => {
    expect(crewedPenalty(4, 4)).toEqual({ reloadFactor: 1, addFlaws: [] });
    expect(crewedPenalty(5, 3)).toEqual({ reloadFactor: 1, addFlaws: [] });
  });

  it('Arme d’équipe 4 : 3 → recharge ×2 ; 2 → +Imprécise ; 1 → +Dangereuse (cumulatif)', () => {
    expect(crewedPenalty(3, 4)).toEqual({ reloadFactor: 2, addFlaws: [] });
    expect(crewedPenalty(2, 4)).toEqual({ reloadFactor: 2, addFlaws: ['imprecise'] });
    expect(crewedPenalty(1, 4)).toEqual({ reloadFactor: 2, addFlaws: ['imprecise', 'dangereuse'] });
  });

  it('Arme d’équipe 3 : 2 → recharge ×2 ; 1 → +Imprécise', () => {
    expect(crewedPenalty(2, 3)).toEqual({ reloadFactor: 2, addFlaws: [] });
    expect(crewedPenalty(1, 3)).toEqual({ reloadFactor: 2, addFlaws: ['imprecise'] });
  });

  it('Arme d’équipe 2 : 1 servant → recharge ×2 seulement', () => {
    expect(crewedPenalty(1, 2)).toEqual({ reloadFactor: 2, addFlaws: [] });
  });
});

const armeDEquipe = {
  type: 'qualities', id: 'arme-d-equipe', label: 'Arme d’équipe', subType: 'arme', polarite: 'defaut',
  desc: 'Qualité de la fixture.', source: { book: 'livre-fixture', page: 1 }, indice: { label: 'Indice' },
} as const;
const catalogueAvecEquipage = catalogueDeTest({
  'qualities.json': [{ ...armeDEquipe, capabilities: { crewedTeam: -10 } }],
});

const cannon = (over: Partial<Weapon> = {}): Weapon =>
  ({ label: 'Canon', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 100,
    qualities: [{ id: 'arme-d-equipe', value: 3 }], subType: 'poudre-noire', reload: 3, ...over }) as Weapon;
const hasQ = (w: Weapon, id: QualityId) => hasQuality(w, id, catalogueAvecEquipage);

describe('crewedFireWeapon — Défauts de sous-effectif BAKÉS sur l’arme tirée (MDG 58 l.13-25)', () => {
  it('équipage complet (présents ≥ Indice) → arme NETTE : Arme d’équipe retirée, aucun Défaut, recharge normale', () => {
    const w = crewedFireWeapon(cannon(), 3, catalogueAvecEquipage); // Indice 3, 3 servants
    expect(hasQ(w, 'arme-d-equipe')).toBe(false); // retirée → dispatch ne re-pénalise pas en « solo »
    expect(hasQ(w, 'imprecise')).toBe(false);
    expect(hasQ(w, 'dangereuse')).toBe(false);
    expect(w.reload).toBe(3);
  });

  it('1 servant manquant → recharge ×2, aucun Défaut', () => {
    const w = crewedFireWeapon(cannon(), 2, catalogueAvecEquipage); // déficit 1
    expect(w.reload).toBe(6);
    expect(hasQ(w, 'imprecise')).toBe(false);
  });

  it('2 manquants → recharge ×2 + Imprécise', () => {
    const w = crewedFireWeapon(cannon(), 1, catalogueAvecEquipage); // déficit 2
    expect(w.reload).toBe(6);
    expect(hasQ(w, 'imprecise')).toBe(true);
    expect(hasQ(w, 'dangereuse')).toBe(false);
  });

  it('Indice 4 manié seul → recharge ×2 + Imprécise + Dangereuse', () => {
    const w = crewedFireWeapon(cannon({ qualities: [{ id: 'arme-d-equipe', value: 4 }] }), 1, catalogueAvecEquipage); // déficit 3
    expect(hasQ(w, 'imprecise')).toBe(true);
    expect(hasQ(w, 'dangereuse')).toBe(true);
  });

  it('un Défaut DÉJÀ porté n’est pas redoublé → −10 plat au tir au lieu de doubler (MDG 58 l.25)', () => {
    const w = crewedFireWeapon(cannon({ qualities: [{ id: 'arme-d-equipe', value: 3 }, { id: 'imprecise' }] }), 1, catalogueAvecEquipage); // déficit 2 → « ajoute » Imprécise, déjà là
    expect(w.qualities.filter((q) => q.id === 'imprecise').length).toBe(1); // pas de doublon (−1 DR ne double pas)
    expect(w.crewedTohitPenalty).toBe(-10); // … mais −10 au Test de tir
  });

  it('applique les pénalités selon le catalogue reçu pour le même canon', () => {
    const catalogueEquipageFixture = catalogueDeTest({
      'qualities.json': [{ ...armeDEquipe, capabilities: { crewedTeam: -17 } }],
    });
    const catalogueSansEquipage = catalogueDeTest({ 'qualities.json': [armeDEquipe] });
    const canon = cannon({ qualities: [{ id: 'arme-d-equipe', value: 3 }, { id: 'imprecise' }] });
    const avant = structuredClone(canon);

    const premierTir = crewedFireWeapon(canon, 1, catalogueEquipageFixture);
    expect(premierTir.reload).toBe(6);
    expect(premierTir.crewedTohitPenalty).toBe(-17);
    expect(resolveQualities(premierTir, catalogueEquipageFixture).map((q) => q.id)).toEqual(['imprecise']);
    expect(canon).toEqual(avant);

    expect(crewedFireWeapon(canon, 1, catalogueSansEquipage)).toBe(canon);
    expect(canon).toEqual(avant);

    expect(crewedFireWeapon(canon, 1, catalogueEquipageFixture)).toEqual(premierTir);
    expect(canon).toEqual(avant);
  });

  it('deux Défauts déjà portés et redoublés → −20 cumulatif', () => {
    const w = crewedFireWeapon(cannon({ qualities: [{ id: 'arme-d-equipe', value: 4 }, { id: 'imprecise' }, { id: 'dangereuse' }] }), 1, catalogueAvecEquipage); // déficit 3
    expect(w.crewedTohitPenalty).toBe(-20);
  });

  it('Défaut ajouté NON déjà porté → aucune pénalité −10', () => {
    expect(crewedFireWeapon(cannon(), 1, catalogueAvecEquipage).crewedTohitPenalty).toBeUndefined(); // Imprécise ajoutée pour de bon
  });

  it('arme NON Arme d’équipe → inchangée', () => {
    const arc = cannon({ qualities: [], reload: 0 });
    expect(crewedFireWeapon(arc, 1, catalogueAvecEquipage)).toEqual(arc);
  });
});

describe('attackModifiers — le −10 du Défaut redoublé apparaît sur le Test de tir (MDG 58 l.25)', () => {
  const shooter = (): Combatant =>
    combattantDeTest({ id: 's', label: 'S', camp: 'groupe', advantage: elanFixe(0), conditions: [], skills: [], size: 'moyenne', weapons: [] });
  const mark = (): Combatant => combattantDeTest({ id: 't', label: 'T', camp: 'ennemis', advantage: elanFixe(0), conditions: [], size: 'moyenne' });
  const sousEffectif = { category: 'qualities', id: 'arme-d-equipe' };

  it('un canon Imprécise manié seul → ligne « Sous-effectif » à −10 dans les modificateurs de touche', () => {
    const w = crewedFireWeapon(cannon({ qualities: [{ id: 'arme-d-equipe', value: 3 }, { id: 'imprecise' }] }), 1, catalogueAvecEquipage);
    const line = ligneDe(attackModifiers(shooter(), mark(), w, { kind: 'distance' }).mods, sousEffectif);
    expect(line?.value).toBe(-10);
  });

  it('équipage complet → aucune ligne « Sous-effectif »', () => {
    const w = crewedFireWeapon(cannon({ qualities: [{ id: 'arme-d-equipe', value: 3 }, { id: 'imprecise' }] }), 3, catalogueAvecEquipage);
    expect(ligneDe(attackModifiers(shooter(), mark(), w, { kind: 'distance' }).mods, sousEffectif)).toBeUndefined();
  });
});
