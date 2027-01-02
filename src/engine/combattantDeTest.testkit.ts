/**
 * COMBATTANT DE TEST VALIDE : un profil complet (chaque Caractéristique à 30 sauf surcharge), des
 * Blessures de porteur né sur ce profil (`blessuresPosees`), des listes de porteurs vides. Les coutures du moteur et la transition
 * de l'état réconcilient les Blessures de tout combattant qu'elles touchent (`blessuresReconciliees`,
 * `engine/characteristics.ts`) : une fixture qui omet une Caractéristique ou les Blessures n'est pas un
 * combattant. Aucune lecture du corpus de données, hors les États que pose `tombeDeTest`.
 */
import { ELAN_NUL } from './elan';
import { CHAR_KEYS, LOCALISATIONS_DE_COUP, type ActiveEffect, type Characteristics, type Combatant, type ItemInstance } from './types';
import { EFFET_DISTRAIT } from './effetsActifs';
import { blessuresPosees, poserLesBlessures } from './characteristics';
import { applyZeroWounds } from './conditions';
import { rangerLesObjets } from './items/reception';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { tableTotale } from '../lib/tableTotale';
import type { PorteurDeFiche } from './statblock';

/** Ce qu'un test fixe du combattant ; le profil se surcharge Caractéristique par Caractéristique. */
export type SurchargeDeCombattant = Omit<Partial<Combatant>, 'characteristics'> & { characteristics?: Partial<Characteristics> };

/** Profil complet de test : chaque Caractéristique à 30 sauf surcharge. */
export function profilDeTest(over: Partial<Characteristics> = {}): Characteristics {
  return { ...tableTotale(CHAR_KEYS, () => 30), ...over };
}

/** La fiche dont un combattant de test qui n'est pas un héros est apparu (`Combatant.porteurDeFiche`, posée au spawn) :
 *  sans elle, il est un héros (`estUnHeros`, #5252). */
export const FICHE_DE_TEST: PorteurDeFiche = { statblock: { type: 'statblock', char: {}, label: 'Figurant de test' } };

/** Le combattant `over` sans ses Blessures : `over.characteristics` surcharge le profil. */
function sansBlessuresDeTest(over: Omit<SurchargeDeCombattant, 'wounds'> = {}): Omit<Combatant, 'wounds'> {
  return {
    id: 'c', label: 'Combattant de test', camp: 'neutre',
    movement: 4, advantage: ELAN_NUL,
    armour: tableTotale(LOCALISATIONS_DE_COUP, () => 0),
    skills: [], talents: [], weapons: [], traits: [], conditions: [], activeEffects: [], liveTraits: [],
    ...over,
    characteristics: profilDeTest(over.characteristics),
  };
}

/** Le combattant `over` complété en combattant valide : `over.characteristics` surcharge le profil. */
export function combattantDeTest(over: SurchargeDeCombattant = {}): Combatant {
  const { wounds, ...reste } = over;
  const sansBlessures = sansBlessuresDeTest(reste);
  return { ...sansBlessures, wounds: blessuresPosees(sansBlessures, wounds?.max, wounds?.current) };
}

/** Le littéral de combattant `fixture` né sur son propre profil : ses Blessures (`max`, `current`) reposées
 *  par `blessuresPosees`, l'écart calculé sur `fixture.characteristics`. Un profil incomplet (littéral partiel
 *  fusionné plus loin) est rendu tel quel : le littéral qui le complète s'y repose. */
export function blessuresSurLeProfil<T extends { readonly wounds: { readonly current: number; readonly max: number } }>(fixture: T): T {
  const profil = (fixture as { characteristics?: Partial<Characteristics> }).characteristics;
  if (!profil || !CHAR_KEYS.every((k) => Number.isFinite(profil[k]))) return fixture;
  const sansBlessures = { ...sansBlessuresDeTest(), ...fixture } as Omit<Combatant, 'wounds'>;
  return { ...fixture, wounds: blessuresPosees(sansBlessures, fixture.wounds.max, fixture.wounds.current) };
}

/** Blessures de fixture : `base` au maximum à la naissance sur le profil de `porteur` (par défaut celui
 *  de `combattantDeTest`), `current` restantes ; le maximum suit ensuite ce profil (`blessuresPosees`). */
export function blessuresDeBase(base: number, current: number = base, porteur: Omit<Combatant, 'wounds'> = sansBlessuresDeTest()): Combatant['wounds'] {
  return blessuresPosees(porteur, base, current);
}

/** `combattantDeTest` blessé : `restantes` Points de Blessure sur le maximum de sa naissance. */
export function blesseDeTest(restantes: number, over: SurchargeDeCombattant = {}): Combatant {
  const c = combattantDeTest(over);
  poserLesBlessures(c, { ...c.wounds, current: restantes });
  return c;
}

/** Le combattant `c` tombé à 0 Point de Blessure, ses États posés par `applyZeroWounds`. LDB 18 l.15 */
export function tombeDeTest(c: Combatant): Combatant {
  poserLesBlessures(c, { ...c.wounds, current: 0 });
  applyZeroWounds(c, null, []);
  return c;
}

/** L'effet distrait que pose un Distraire du LDB gagné (`effetDurable` des `effects` du Talent `distraire`), `left` Rounds à
 *  courir, borné à la rencontre. LDB 10 l.362 */
export const distraitDeTest = (left = 2): ActiveEffect => ({ label: 'Distrait', effectId: EFFET_DISTRAIT, bonus: 0, duration: { scale: 'rounds', left }, finDeRencontre: true });

/** Un clone de `c`, l'objet `it` rangé dans son inventaire (`rangerLesObjets`). */
export function avecObjet(c: Combatant, it: ItemInstance, cat?: Catalogue): Combatant {
  const clone: Combatant = structuredClone(c);
  rangerLesObjets(clone, [structuredClone(it)], cat);
  return clone;
}
