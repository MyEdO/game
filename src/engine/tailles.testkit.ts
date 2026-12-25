/** Les barèmes des Tailles de fixture (`sizes.json`) : crans du 5e, Blessures, dosage du poison. CRB 115 l.206-216 ;
 *  CRB 040 l.15-21 */
import { bibliothequeDe, composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const PAR_TAILLE = { minuscule: 1, tresPetite: 1, petite: 1, moyenne: 1, grande: 1, enorme: 1, monstrueuse: 1 };

/** Les Blessures de fixture de chaque Taille : F + 2 × E + FM d'un être Moyen, doublées à chaque Taille de plus, moins de
 *  termes dessous. LDB 85 l.391-401 */
export const BLESSURES_DU_BANC = (() => {
  const force = { n: 1, bonus: 'force' as const }, endurance = { n: 2, bonus: 'endurance' as const }, mentale = { n: 1, bonus: 'force-mentale' as const };
  const moyenne = [force, endurance, mentale];
  return {
    minuscule: { termes: [{ n: 1 }], facteur: 1 }, tresPetite: { termes: [{ ...endurance, n: 1 }], facteur: 1 }, petite: { termes: [endurance, mentale], facteur: 1 },
    moyenne: { termes: moyenne, facteur: 1 }, grande: { termes: moyenne, facteur: 2 }, enorme: { termes: moyenne, facteur: 4 }, monstrueuse: { termes: moyenne, facteur: 8 },
  };
})();

/** Le barème que tout porteur lit : les Blessures de sa Taille, et des mesures neutres. Tout catalogue de fixture le porte
 *  (`catalogueDeTest`), sauf à déclarer le sien. */
export const TAILLES_DU_BANC = {
  id: 'sizes', type: 'sizes', label: 'Tailles de test', source: { book: 'livre-de-test' }, valeur: {},
  provenanceDeLaValeur: { maison: 'fixture' },
  blessures: BLESSURES_DU_BANC, cranCRB: { minuscule: 0, tresPetite: 0, petite: 1, moyenne: 1, grande: 2, enorme: 3, monstrueuse: 4 },
  compteAuSurnombre: PAR_TAILLE, shipboardEnc: PAR_TAILLE, vehicleEnc: PAR_TAILLE, footprintSide: PAR_TAILLE,
} satisfies NonNullable<LivreDeTest['sizes.json']>;

export const TAILLES_DOSEES = {
  ...TAILLES_DU_BANC,
  dosage: { menace: 'poison', parCran: [{ compte: 4, pour: 1 }, { compte: 1, pour: 1 }, { compte: 1, pour: 2 }, { compte: 1, pour: 5 }, { compte: 1, pour: 20 }] },
} satisfies NonNullable<LivreDeTest['sizes.json']>;

/** Un barème des Tailles de fixture dont les Dégâts de Taille suivent l'écart, et le Bonus de Force au cœur 5e.
 *  LDB 85 l.360-362 ; CRB 115 l.218-226 */
export const TAILLES_DU_COUP = {
  id: 'sizes', type: 'sizes', label: 'Dégâts de test', source: { book: 'livre-de-test' }, valeur: {},
  provenanceDeLaValeur: { maison: 'fixture' },
  blessures: BLESSURES_DU_BANC, cranCRB: TAILLES_DOSEES.cranCRB, compteAuSurnombre: PAR_TAILLE, shipboardEnc: PAR_TAILLE, vehicleEnc: PAR_TAILLE, footprintSide: PAR_TAILLE,
  degatsDeTaille: { parEcart: [{ ecart: 1, atouts: ['devastatrice'] }, { ecart: 2, atouts: ['devastatrice', 'percutante'] }], frappeMortelle: 1 },
  variants: [{ when: { coeur: '5e' }, source: { book: 'livre-de-test' }, degatsDeTaille: { enBonusDeForce: { grande: 1, enorme: 1, monstrueuse: 2 } } }],
} satisfies NonNullable<LivreDeTest['sizes.json']>;

/** Le catalogue `cat` sous ce barème, au cœur `coeur`. */
export const sousLesTaillesDuCoup = (cat: Catalogue, coeur?: '5e'): Catalogue =>
  composer({ ...bibliothequeDe(cat), 'sizes.json': TAILLES_DU_COUP }, { ...cat.composition, ...(coeur ? { coeur } : {}) });
