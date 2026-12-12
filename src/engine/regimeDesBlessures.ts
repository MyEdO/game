import { coeurDeLaPartie, entreeDe, regle, regleOffertePour, type Catalogue } from '../data/schemas/catalogue/catalogue';

/** AA 06 l.556 ; CRB 116 l.7 ; #6164 */
export function blessuresAuxArmesOffertes(cat: Catalogue): boolean {
  const option = entreeDe('reglesOptionnelles', 'combat-aa-blessures', cat);
  return !!option && regleOffertePour(option, coeurDeLaPartie(cat)) && !!entreeDe('books', 'aux-armes', cat);
}

/** AA 06 l.556 ; CRB 116 l.7 ; #6164 */
export function regimeDesBlessures(cat: Catalogue): { coeur: 'ldb' | 'crb'; regime: 'ldb' | 'crb' | 'aa' } {
  const coeur = coeurDeLaPartie(cat) === '5e' ? 'crb' : 'ldb';
  const auxArmes = 'combat-aa-blessures' in cat.composition.regles
    && blessuresAuxArmesOffertes(cat) && regle('combat-aa-blessures', cat) === 'aa';
  return { coeur, regime: auxArmes ? 'aa' : coeur };
}
