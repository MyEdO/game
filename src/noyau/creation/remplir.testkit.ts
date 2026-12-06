/** Le remplissage d'un brouillon hors partie pour les bancs : les défauts de la création (`remplirJusquAuTirage`), chaque
 *  tirage répondu par la transition même que joue l'applier de son étape (`creationEnCours.ts`), au jet donné. #6118 */
import { avecLeJetDeCarriere, avecLeJetDEspece, type CreatorDraft, type StepId } from './brouillon';
import { remplirJusquAuTirage } from './defauts';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

/** Les jets que reçoivent les tirages d'un remplissage : celui de l'espèce et celui de la carrière, 1 par défaut (la
 *  première rangée). */
export interface JetsDuRemplissage { espece?: number; carriere?: number }

/** Le brouillon `d` rempli jusqu'à l'étape `upto` incluse, chaque tirage répondu par sa transition au jet de `jets`
 *  (`avecLeJetDEspece`, `avecLeJetDeCarriere`, que jouent les appliers `tirageDEspece` et `tirageDeCarriere`) ; le
 *  refus d'une étape lève. */
export function brouillonAuxJets(d: CreatorDraft, upto: StepId, cat: Catalogue = catalogueDuProcessus(), jets: JetsDuRemplissage = {}): CreatorDraft {
  let cur = d;
  for (;;) {
    const pas = remplirJusquAuTirage(cur, upto, cat);
    if ('refus' in pas) throw new Error(pas.refus);
    if (!pas.tirage) return pas.brouillon;
    const { geste } = pas.tirage;
    if (geste === 'tirerLEspece') cur = avecLeJetDEspece(pas.brouillon, jets.espece ?? 1, cat);
    else if (geste === 'tirerLaCarriere') cur = avecLeJetDeCarriere(pas.brouillon, jets.carriere ?? 1, cat);
    else throw new Error(`tirage sans transition au banc : ${geste}`);
  }
}
