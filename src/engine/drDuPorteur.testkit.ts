/** Les sommes de DR d'un porteur que jugent les tests : ses bonus à une Compétence, ses Niveaux de Talent à un sujet. */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { skillDRBonusLines } from './ops/passifs';
import { niveauxAuDR } from './talentsPossedes';
import { sommeDesModificateursDR, type Combatant } from './types';

/** La somme des lignes de `skillDRBonusLines`. */
export const skillDRBonus = (c: Combatant, skill: Parameters<typeof skillDRBonusLines>[1], contexte: Parameters<typeof skillDRBonusLines>[2] = {}, cat = catalogueDuProcessus()): number =>
  sommeDesModificateursDR(skillDRBonusLines(c, skill, contexte, cat));

/** La somme des Niveaux de Talent au DR (`niveauxAuDR`), aucune Condition tenue par défaut. */
export const talentTestSLBonus = (c: Combatant, sujet: Parameters<typeof niveauxAuDR>[1], tenue: Parameters<typeof niveauxAuDR>[2] = () => false, cat = catalogueDuProcessus()): number =>
  sommeDesModificateursDR(niveauxAuDR(c, sujet, tenue, cat));
