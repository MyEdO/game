/** Le remplissage d'un brouillon hors partie pour les bancs : les défauts de la création (`remplirJusquAuTirage`), chaque
 *  tirage répondu par la transition même que joue l'applier de son étape (`creationEnCours.ts`), au jet donné. #6118 */
import { avecLeJetDEspece, type CreatorDraft, type StepId } from './brouillon';
import { remplirJusquAuTirage } from './defauts';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

/** Les jets que reçoivent les tirages d'un remplissage : celui de l'espèce, 1 par défaut (la première rangée). */
export interface JetsDuRemplissage { espece?: number }

/** Le brouillon `d` rempli jusqu'à l'étape `upto` incluse, chaque tirage répondu par sa transition au jet de `jets`
 *  (`avecLeJetDEspece`, que joue l'applier `tirageDEspece`) ; le refus d'une étape lève. */
export function brouillonAuxJets(d: CreatorDraft, upto: StepId, cat: Catalogue = catalogueDuProcessus(), jets: JetsDuRemplissage = {}): CreatorDraft {
  let cur = d;
  for (;;) {
    const pas = remplirJusquAuTirage(cur, upto, cat);
    if ('refus' in pas) throw new Error(pas.refus);
    if (!pas.tirage) return pas.brouillon;
    cur = avecLeJetDEspece(pas.brouillon, jets.espece ?? 1, cat);
  }
}
