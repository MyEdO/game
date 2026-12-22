/** Un barème des Tailles de fixture (`sizes.json`) : les crans du 5e et le dosage du poison du CRB. CRB 115 l.206-216 ;
 *  CRB 040 l.15-21 */
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const PAR_TAILLE = { minuscule: 1, tresPetite: 1, petite: 1, moyenne: 1, grande: 1, enorme: 1, monstrueuse: 1 };

export const TAILLES_DOSEES = {
  id: 'sizes', type: 'sizes', label: 'Barèmes de test', source: { book: 'livre-de-test' }, valeur: {},
  provenanceDeLaValeur: { maison: 'fixture' },
  cranCRB: { minuscule: 0, tresPetite: 0, petite: 1, moyenne: 1, grande: 2, enorme: 3, monstrueuse: 4 },
  compteAuSurnombre: PAR_TAILLE, shipboardEnc: PAR_TAILLE, footprintSide: PAR_TAILLE,
  dosage: { menace: 'poison', parCran: [{ compte: 4, pour: 1 }, { compte: 1, pour: 1 }, { compte: 1, pour: 2 }, { compte: 1, pour: 5 }, { compte: 1, pour: 20 }] },
} satisfies NonNullable<LivreDeTest['sizes.json']>;
