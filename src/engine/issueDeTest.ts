/**
 * L'ISSUE d'un Test : verdict, DR et Maladresse, fabriqués ici seulement et transmis ensemble en un champ `issue`
 * (`OpsCtx`, `ConditionCtx`, clôtures). L'objet est du JSON simple : une sauvegarde et la coop le transportent tel quel.
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { isFumble } from './oups';
import { getTestPolicy } from './testPolicy';
import { auDRRequis, estJete, issueAgregee, verdictNaturel, type DR, type EchecSansJet, type JetPose, type Verdict } from './tests';

declare const MARQUE_ISSUE: unique symbol;

/** L'issue d'un Test, telle que ses branches et leurs ops la lisent. Marque de type seule : `issueDeTest` et `issueDeMarge`
 *  en fabriquent. #6204 */
export interface IssueDeTest {
  readonly reussi: Verdict;
  readonly sl: DR;
  /** Échec sur un double. LDB 12 l.127 ; CRB 024 l.43-46 */
  readonly maladresse: boolean;
  readonly [MARQUE_ISSUE]: true;
}

/** Comment lire un jet : au DR exigé `requis` (0 sans exigence), ou sous le verdict `branche` que l'appelant a tranché
 *  (opposition, DR exigé), la Maladresse se lisant alors au verdict naturel du dé (`verdictNaturel`). */
type LectureDuTest = { readonly requis: number } | { readonly branche: boolean };

// eslint-disable-next-line murs/marques -- #6204 : l'unique cast d'`IssueDeTest`, frappé par les deux fabriques de ce module.
const fabriquer = (reussi: Verdict, sl: DR, maladresse: boolean): IssueDeTest => ({ reussi, sl, maladresse }) as IssueDeTest;

/** L'issue du Test que `jet` résout, lue par `lecture`. Un Test sans jet échoue, sans Maladresse. LDB 12 l.92-94, l.127 */
export function issueDeTest(jet: JetPose | EchecSansJet, lecture: LectureDuTest, cat: Catalogue): IssueDeTest {
  if ('requis' in lecture) return fabriquer(auDRRequis(jet, lecture.requis), jet.sl, estJete(jet) && isFumble(jet.roll, jet.success));
  return fabriquer(issueAgregee(jet.sl, lecture.branche).success, jet.sl, estJete(jet) && isFumble(jet.roll, verdictNaturel(jet, getTestPolicy(cat))));
}

/** L'issue d'un DR qui n'est pas celui d'un Test à branches (marge d'une touche, DR d'une Incantation) : aucune Maladresse à
 *  dire. */
export function issueDeMarge(marge: number): IssueDeTest {
  const { sl, success } = issueAgregee(marge, marge >= 0);
  return fabriquer(success, sl, false);
}
