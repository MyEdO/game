/**
 * L'Atout ZAP ! et la décharge de la malelame à deux mains jouent par l'arme de CATALOGUE que désigne l'`arg`
 * d'un Trait Arme de statbloc, et la décharge du technomage par celle de son Trait À distance. MDG 95 l.64 ;
 * ZI 44 l.59 ; ZI 44 l.81 ; LDB 85 l.9, l.31-35 ; #4202.
 */
import { describe, it, expect } from 'vitest';
import type { Combatant, Weapon } from './types';
import { idDeFixture } from '../data/idDeFixture.testkit';
import type { TraitInstance } from './statEntry';
import { creatureToCombatant } from '../noyau/monde/spawn';
import { woundsFromHit } from './woundsCalc';
import { weaponFromTrait } from './creatureEquip';
import { bonus } from './characteristics';
import { qualityArmourBypasses } from './qualities/dispatch';
import { applyEnchants, improvisedProfile } from './weaponDamage';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { sourceDeLaGraine } from '../noyau/rollSeam';

/** Profil de créature de fixture : seuls son Endurance et son Trait Armure comptent ici. */
const cible = (armure: TraitInstance): Combatant =>
  creatureToCombatant({
    id: idDeFixture('creature', 'fixture'), type: 'creatures', label: 'Fixture', titre: null, folder: null,
    char: { M: 4, 'capacite-de-combat': 40, 'capacite-de-tir': 30, force: 40, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 40, sociabilite: 30, B: 15 },
    traits: [armure], optionals: [], skills: [], talents: [], trappings: [], spells: [],
    source: { book: 'livre-de-base', page: 0 }, appearance: { species: 'humains-reiklander' },
  }, 'fixture', sourceDeLaGraine, { x: 0, y: 0 });

const MAILLES: TraitInstance = { id: 'armure', parLocalisation: { tete: 0, brasG: 0, brasD: 0, corps: 3, jambeG: 0, jambeD: 0 }, matiere: 'metal' };
const PEAU: TraitInstance = { id: 'armure', arg: 'Peau', value: 3, matiere: 'peau' };

/** Blessures d'un coup de 100 Dégâts au Corps porté par l'arme du Trait `arme` d'argument `arg`. */
const blessures = (arg: string, c: Combatant): number =>
  woundsFromHit(weaponFromTrait({ id: 'arme', value: 8, arg }, undefined, undefined, catalogueDuProcessus()) ?? undefined, c, 'corps', 100, 0, 1, undefined);

describe('ZAP ! par la malelame à une main du catalogue (MDG 95 l.64)', () => {
  it('ignore les PA d’une armure en métal', () => {
    const c = cible(MAILLES);
    expect(blessures('malelame-a-une-main', c)).toBe(100 - bonus(c.characteristics.endurance));
  });

  it('retire 1 PA à une armure d’une autre matière', () => {
    const c = cible(PEAU);
    expect(blessures('malelame-a-une-main', c)).toBe(100 - bonus(c.characteristics.endurance) - 2);
  });

  it('un argument hors catalogue ne porte aucun Atout : tous les PA comptent', () => {
    const c = cible(MAILLES);
    expect(blessures('Électro-Lame', c)).toBe(100 - bonus(c.characteristics.endurance) - 3);
  });
});

/** Blessures d'un coup de 100 Dégâts au Corps porté par l'arme `w`. */
const blessuresDe = (w: Weapon, c: Combatant): number => woundsFromHit(w, c, 'corps', 100, 0, 1, undefined);
const malelameADeuxMains = (): Weapon => weaponFromTrait({ id: 'arme', value: 8, arg: 'malelame-a-deux-mains' }, undefined, undefined, catalogueDuProcessus())!;

describe('la malelame à deux mains porte l’Atout Zzap ! (LRCC 21 l.73 ; ZI 44 l.59)', () => {
  it('ignore les PA d’une armure en métal', () => {
    const c = cible(MAILLES);
    expect(blessuresDe(malelameADeuxMains(), c)).toBe(100 - bonus(c.characteristics.endurance));
  });

  it('retire 1 PA à une armure d’une autre matière', () => {
    const c = cible(PEAU);
    expect(blessuresDe(malelameADeuxMains(), c)).toBe(100 - bonus(c.characteristics.endurance) - 2);
  });

  it('s’additionne à l’ignorance de PA d’un enchantement, sans être écrasée', () => {
    expect(qualityArmourBypasses(applyEnchants(malelameADeuxMains(), [{ bypass: 2 }]))).toEqual(['metal']);
  });

  it('usée jusqu’à l’Arme improvisée, elle perd sa décharge et ses effets à la touche (LDB 62 l.133)', () => {
    const c = cible(MAILLES);
    const improvisee = improvisedProfile(malelameADeuxMains(), undefined, catalogueDuProcessus());
    expect(improvisee.onHitEffects).toBeUndefined();
    // Même Blessures qu'une arme sans décharge usée de même : les PA de métal comptent (Atouts de l'improvisée).
    const temoin = improvisedProfile(weaponFromTrait({ id: 'arme', value: 8, arg: 'Électro-Lame' }, undefined, undefined, catalogueDuProcessus())!, undefined, catalogueDuProcessus());
    expect(blessuresDe(improvisee, c)).toBe(blessuresDe(temoin, c));
    expect(blessuresDe(improvisee, c)).toBeLessThan(100 - bonus(c.characteristics.endurance));
  });
});

/** L'arme du Trait À distance « Malelame » +7 (48) du technomage, lue sur le statbloc réel apparu (ZI 44 l.81). */
const decharge = (): Weapon => {
  const technomage = creatureToCombatant(entreeDe('creatures', 'technomage-du-clan-skryre', catalogueDuProcessus())!, 'technomage', sourceDeLaGraine, { x: 0, y: 0 });
  const trait = technomage.traits!.find((t) => t.id === 'a-distance' && t.value === 7)!;
  return weaponFromTrait(trait, undefined, undefined, catalogueDuProcessus())!;
};
const CUIR: TraitInstance = { id: 'armure', parLocalisation: { tete: 0, brasG: 0, brasD: 0, corps: 3, jambeG: 0, jambeD: 0 }, matiere: 'leather' };

describe('la décharge de malelame du technomage ignore les PA des armures métalliques (ZI 44 l.59, l.81)', () => {
  it('porte les Dégâts et la Portée du statbloc', () => {
    expect(decharge()).toMatchObject({ trappingId: 'decharge-de-malelame', type: 'distance', damage: { plusBF: false, flat: 7 }, range: 48 });
  });

  it('ignore les PA d’une armure en métal', () => {
    const c = cible(MAILLES);
    expect(blessuresDe(decharge(), c)).toBe(100 - bonus(c.characteristics.endurance));
  });

  it('compte tous les PA d’une armure de cuir', () => {
    const c = cible(CUIR);
    expect(blessuresDe(decharge(), c)).toBe(100 - bonus(c.characteristics.endurance) - 3);
  });

  it('sans Atout de mêlée ni Test de Sonné de la malelame', () => {
    expect(decharge().onHitEffects).toBeUndefined();
    expect(decharge().qualities).toEqual([]);
  });
});
