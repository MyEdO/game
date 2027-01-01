import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { poserLEtat } from './poseDesEtats';
import type { Applique } from './faits';
import { passiveMods } from './trauma';
import type { Combatant } from './types';

/** `c` reconnaît-il la marchandise altérée et la fausse monnaie (op `demasquerLeFaux`) ? DPG 34 l.189 */
export const demasqueLeFaux = (c: Combatant, cat: Catalogue): boolean => passiveMods(c, cat).some(({ op }) => op.op === 'demasquerLeFaux');

/** `c` profane les morts, en les dépouillant ou par un Sort du Domaine `domaine` : chaque op `chatieLesProfanateurs` qu'il
 *  porte pose son État. DPG 34 l.313 */
export const chatierLeProfanateur = (c: Combatant, cat: Catalogue, domaine?: string): Applique =>
  passiveMods(c, cat).flatMap(({ op }) => (op.op === 'chatieLesProfanateurs' && (domaine === undefined || op.domain.id === domaine)
    ? poserLEtat(c, op.etat.id, 1, cat, { auteur: null }) : []));
