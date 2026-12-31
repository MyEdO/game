/** L'usage que laisse à un objet son état (`ItemInstance.etat`, `etats-d-objet.json`). VDM 75 l.320-325 */
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { ItemInstance } from '../types';

/** La part du prix, en pour cent, que coûte la réparation de l'objet `it` que son état met hors d'usage ; `undefined` : il sert. VDM 75 l.320-325 */
export const partDeReparation = (it: Pick<ItemInstance, 'etat'>, cat: Catalogue): number | undefined => entreeDe('etatsDObjet', it.etat?.id, cat)?.reparation;

/** L'objet `it` peut-il servir : ni détruit, ni hors d'usage (`partDeReparation`) ? VDM 75 l.320-325 */
export const enEtatDeServir = (it: Pick<ItemInstance, 'etat' | 'destroyed'>, cat: Catalogue): boolean => !it.destroyed && partDeReparation(it, cat) === undefined;
