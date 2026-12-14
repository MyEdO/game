import { coeurDeLaPartie, entreeDe, varianteDesBlessures, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { JeuDeCritique } from '../data/schemas/catalogue/criticals';
import { garanti } from '../lib/garanti';
export { blessuresAuxArmesOffertes } from '../data/schemas/catalogue/catalogue';

/** AA 06 l.556 ; CRB 116 l.7 ; #6164 */
export function regimeDesBlessures(cat: Catalogue): { regime: JeuDeCritique; tablesDuCoeur: JeuDeCritique } {
  const tablesDuCoeur = coeurDeLaPartie(cat) === '5e' ? 'crb' : 'ldb';
  return { regime: varianteDesBlessures(cat) === 'aa' ? 'aa' : tablesDuCoeur, tablesDuCoeur };
}

/** LDB 18 l.296 ; CRB 038 l.13 */
export function momentDeLaRecuperation(cat: Catalogue): 'apresLeSommeil' | 'finDuJour' {
  return garanti(entreeDe('regles', 'guerison-des-blessures', cat)?.momentDeLaRecuperation, 'guerison-des-blessures', 'moment de la récupération');
}
