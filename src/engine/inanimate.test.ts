import { entreeDe, collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { poserLesBlessures } from './characteristics';
import { isOutOfAction } from './poseDesEtats';
import { describe, it, expect } from 'vitest';
import { inanimateCombatant } from './inanimate';
import { structureCombatant } from './structures';
import { profilDeLaPiece, vehicleCombatant } from './vehicle';
import { woundsFromHit } from './woundsCalc';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Weapon } from './types';
import { isPsychImmune } from './psychology';
import { grantTrait } from './grantedTraits';

/**
 * Builder UNIQUE des OBJETS INANIMÉS (`inanimateCombatant`) et ses trois saveurs :
 *  - STRUCTURE de siège (ADE II 29) — DESTRUCTIBLE, profil {E,B} ;
 *  - VÉHICULE-coque (MDG 54-70) — DESTRUCTIBLE, profil {E,B} (+ empreinte de navire) ;
 *  - ENGIN de siège (AA 78 l.3-59) — DESTRUCTIBLE, profil {E,B} de sa carcasse (#1595).
 */

const CATALOGUE = catalogueDuProcessus();
const mkWeapon = (over: Partial<Weapon> = {}): Weapon => ({
  label: 'arme',
  type: 'melee',
  damage: { plusBF: false, flat: 0 },
  qualities: [],
  ...over,
});

describe('structureCombatant (adaptateur destructible — ADE II 29)', () => {
  it('Porte : BE 2 → E 20, Blessures 8, Atout Résistant, forme structure', () => {
    const c = structureCombatant(entreeDe('structures', 'porte', catalogueDuProcessus())!);
    expect(c.bodyShape).toBe('structure');
    expect(c.characteristics.endurance).toBe(20); // BE 2 × 10
    expect(c.wounds.max).toBe(8);
    expect(c.traits?.some((t) => t.id === 'resistant')).toBe(true);
  });
});

describe('vehicleCombatant (adaptateur destructible — MDG 54-70)', () => {
  it('Barge : coque {E,B} + empreinte de coque reportée', () => {
    const v = entreeDe('vehicles', 'barge-fluviale', catalogueDuProcessus())!;
    const c = vehicleCombatant(v)!;
    expect(c.bodyShape).toBe('vehicule');
    expect(c.characteristics.endurance).toBe(v.hull!.char.endurance); // 45
    expect(c.wounds.max).toBe(v.hull!.char.B);        // 60
    expect(c.footprint).toBe(v.hull!.footprint);       // empreinte de grille (2)
  });
});

describe('inanimateCombatant — engin de siège posé au sol (#1595)', () => {
  const canon = entreeDe('siegeEngines', 'canon-moyen', catalogueDuProcessus())!;
  const profil = profilDeLaPiece(canon, CATALOGUE);
  const piece = () => inanimateCombatant({ id: 'e', label: canon.label, refId: canon.id, bodyShape: 'engin', hull: { e: profil.endurance, woundsB: profil.B }, inert: true });

  it('chaque engin prend l’Endurance et les Blessures d’une coque de son poids', () => {
    expect(profil).toEqual({ endurance: 50, B: 60 }); // Chariot moyen, AA 76 l.24
    for (const engin of collectionDuCatalogue('siegeEngines', catalogueDuProcessus())) {
      const { endurance, B } = profilDeLaPiece(engin, CATALOGUE);
      expect(endurance > 0 && B > 0, engin.id).toBe(true);
    }
  });

  it('immune à la Psychologie, immobile, en jeu tant qu’il lui reste des Blessures', () => {
    const c = piece();
    expect(c).toMatchObject({ inert: true, bodyShape: 'engin', movement: 0, wounds: { max: 60 } });
    expect(isPsychImmune(c, undefined, CATALOGUE)).toBe(true);
    grantTrait(c, { id: 'peur', value: 1 }, undefined, CATALOGUE);
    expect(isPsychImmune(c, undefined, CATALOGUE), 'un Trait accordé ne la lui ôte pas').toBe(true);
    expect(isOutOfAction(c)).toBe(false);
    poserLesBlessures(c, { ...c.wounds, current: 0 });
    expect(isOutOfAction(c)).toBe(true);
  });

  it('un coup la blesse de ses Dégâts moins son Bonus d’Endurance', () => {
    expect(woundsFromHit(mkWeapon(), piece(), 'corps', 12, 0, 1, undefined)).toBe(7);
  });

  it('un décor visé, sans profil, ne s’abîme pas', () => {
    const c = inanimateCombatant({ id: 'd', label: 'Caisse', refId: 'caisse', bodyShape: 'objet', inert: true });
    expect(woundsFromHit(mkWeapon(), c, 'corps', 999, 0, 1, undefined)).toBe(0);
    expect(isOutOfAction(c)).toBe(false);
  });
});
