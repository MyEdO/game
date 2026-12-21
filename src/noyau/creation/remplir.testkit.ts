/** Le remplissage d'un brouillon hors partie pour les bancs : les défauts de la création (`remplirJusquAuTirage`), chaque
 *  tirage répondu par la transition même que joue l'applier de son étape (`creationEnCours.ts`), au jet donné. #6118 */
import { avecLaFaceDeCaracteristique, avecLeJetDeCarriere, avecLeJetDEspece, avecLeJetDuSigne, type CreatorDraft, type StepId } from './brouillon';
import { CHAR_KEYS } from '../../engine/types';
import { remplirJusquAuTirage } from './defauts';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { humanizeRefus } from '../codex/humanize';

/** Les jets que reçoivent les tirages d'un remplissage : celui de l'espèce et celui de la carrière, 1 par défaut (la
 *  première rangée) ; les faces des dix 2d10, 5 chacune par défaut. Le signe tombe sur la première rangée. */
export interface JetsDuRemplissage { espece?: number; carriere?: number; caracteristiques?: readonly number[] }

/** Le brouillon `d` aux faces `faces` des dix 2d10, dans l'ordre de `CHAR_KEYS` (`avecLaFaceDeCaracteristique`, que joue
 *  l'applier `jetDeCaracteristique`). */
export const avecLesFaces = (d: CreatorDraft, faces: readonly number[] = CHAR_KEYS.flatMap(() => [5, 5])): CreatorDraft =>
  faces.reduce(avecLaFaceDeCaracteristique, d);

/** Le brouillon `d` aux dix 2d10 de totaux `totaux`, chacun en deux faces aussi égales que possible. */
export const avecLesJets = (d: CreatorDraft, totaux: readonly number[]): CreatorDraft =>
  avecLesFaces(d, totaux.flatMap((total) => [Math.ceil(total / 2), Math.floor(total / 2)]));

/** Le brouillon `d` rempli jusqu'à l'étape `upto` incluse, chaque tirage répondu par sa transition au jet de `jets`
 *  (`avecLeJetDEspece`, `avecLeJetDeCarriere`, `avecLesFaces`, `avecLeJetDuSigne`, que jouent les appliers
 *  `tirageDEspece`, `tirageDeCarriere`, `jetDeCaracteristique` et `tirageDuSigne`) ; le refus d'une étape lève. */
export function brouillonAuxJets(d: CreatorDraft, upto: StepId, cat: Catalogue = catalogueDuProcessus(), jets: JetsDuRemplissage = {}): CreatorDraft {
  let cur = d;
  for (;;) {
    const pas = remplirJusquAuTirage(cur, upto, cat);
    if ('refus' in pas) throw new Error(humanizeRefus(pas.refus, cat));
    if (!pas.tirage) return pas.brouillon;
    const { geste } = pas.tirage;
    if (geste === 'tirerLEspece') cur = avecLeJetDEspece(pas.brouillon, jets.espece ?? 1, cat);
    else if (geste === 'tirerLaCarriere') cur = avecLeJetDeCarriere(pas.brouillon, jets.carriere ?? 1, cat);
    else if (geste === 'tirerLesCaracteristiques') cur = avecLesFaces(pas.brouillon, jets.caracteristiques);
    else if (geste === 'tirerLeSigne') cur = avecLeJetDuSigne(pas.brouillon, 1, undefined, cat);
    else throw new Error(`tirage sans transition au banc : ${geste}`);
  }
}
