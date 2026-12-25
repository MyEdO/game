/** Un barème des Tailles de fixture (`sizes.json`) : les crans du 5e et le dosage du poison du CRB. CRB 115 l.206-216 ;
 *  CRB 040 l.15-21 */
import { bibliothequeDe, composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const PAR_TAILLE = { minuscule: 1, tresPetite: 1, petite: 1, moyenne: 1, grande: 1, enorme: 1, monstrueuse: 1 };

export const TAILLES_DOSEES = {
  id: 'sizes', type: 'sizes', label: 'Barèmes de test', source: { book: 'livre-de-test' }, valeur: {},
  provenanceDeLaValeur: { maison: 'fixture' },
  cranCRB: { minuscule: 0, tresPetite: 0, petite: 1, moyenne: 1, grande: 2, enorme: 3, monstrueuse: 4 },
  compteAuSurnombre: PAR_TAILLE, shipboardEnc: PAR_TAILLE, vehicleEnc: PAR_TAILLE, footprintSide: PAR_TAILLE,
  dosage: { menace: 'poison', parCran: [{ compte: 4, pour: 1 }, { compte: 1, pour: 1 }, { compte: 1, pour: 2 }, { compte: 1, pour: 5 }, { compte: 1, pour: 20 }] },
} satisfies NonNullable<LivreDeTest['sizes.json']>;

/** Un barème des Tailles de fixture dont les Dégâts de Taille suivent l'écart, et le Bonus de Force au cœur 5e.
 *  LDB 85 l.360-362 ; CRB 115 l.218-226 */
export const TAILLES_DU_COUP = {
  id: 'sizes', type: 'sizes', label: 'Dégâts de test', source: { book: 'livre-de-test' }, valeur: {},
  provenanceDeLaValeur: { maison: 'fixture' },
  cranCRB: TAILLES_DOSEES.cranCRB, compteAuSurnombre: PAR_TAILLE, shipboardEnc: PAR_TAILLE, vehicleEnc: PAR_TAILLE, footprintSide: PAR_TAILLE,
  degatsDeTaille: { parEcart: [{ ecart: 1, atouts: ['devastatrice'] }, { ecart: 2, atouts: ['devastatrice', 'percutante'] }], frappeMortelle: 1 },
  variants: [{ when: { coeur: '5e' }, source: { book: 'livre-de-test' }, degatsDeTaille: { enBonusDeForce: { grande: 1, enorme: 1, monstrueuse: 2 } } }],
} satisfies NonNullable<LivreDeTest['sizes.json']>;

/** Le catalogue `cat` sous ce barème, au cœur `coeur`. */
export const sousLesTaillesDuCoup = (cat: Catalogue, coeur?: '5e'): Catalogue =>
  composer({ ...bibliothequeDe(cat), 'sizes.json': TAILLES_DU_COUP }, { ...cat.composition, ...(coeur ? { coeur } : {}) });
