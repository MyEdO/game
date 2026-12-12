import { coeurDeLaPartie, varianteDesBlessures, type Catalogue } from '../data/schemas/catalogue/catalogue';
export { blessuresAuxArmesOffertes } from '../data/schemas/catalogue/catalogue';

/** AA 06 l.556 ; CRB 116 l.7 ; #6164 */
export function regimeDesBlessures(cat: Catalogue): { coeur: 'ldb' | 'crb'; regime: 'ldb' | 'crb' | 'aa' } {
  const coeur = coeurDeLaPartie(cat) === '5e' ? 'crb' : 'ldb';
  const auxArmes = varianteDesBlessures(cat) === 'aa';
  return { coeur, regime: auxArmes ? 'aa' : coeur };
}
