/**
 * L'ISSUE d'un Test : verdict, DR et Maladresse, fabriqués ici seulement et transmis ensemble en un champ `issue`
 * (`OpsCtx`, `ConditionCtx`, clôtures). L'objet est du JSON simple : une sauvegarde et la coop le transportent tel quel.
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { isFumble } from './oups';
import { getTestPolicy } from './testPolicy';
import {
  auDRRequis,
  estJete,
  issueAgregee,
  verdictNaturel,
  type DR,
  type EchecSansJet,
  type JetDeTest,
  type JetPose,
  type Verdict,
  isDoubleRoll,
} from './tests';
import { verdictStupefiantAuDouble, type VerdictDuJet } from './paliersDeTest';

declare const MARQUE_ISSUE: unique symbol;

/** L'issue d'un Test, telle que ses branches et leurs ops la lisent. Marque de type seule : `issueDeTest` et `issueDeMarge`
 *  en fabriquent. #6204 */
export interface IssueDeTest {
  readonly reussi: Verdict;
  readonly sl: DR;
  /** Échec sur un double. LDB 12 l.127 ; CRB 024 l.43-46 */
  readonly maladresse: boolean;
  /** Le jet est un double ; absent, il n'en est pas un ou n'en a pas. VDM 49 l.29 */
  readonly double?: true;
  /** Le verdict que le double du jet rend Stupéfiant (`verdictStupefiantAuDouble`) ; absent d'un Test de groupe. LDB 12 l.127 */
  readonly stupefiant?: VerdictDuJet;
  /** Réussite, au dé comme au DR exigé, sur un double ; absent d'un jet forcé et d'un Test de groupe. CRB 024 l.43-45 */
  readonly critique?: true;
  readonly [MARQUE_ISSUE]: true;
}

/** L'issue d'un Test joué, à son propre DR, son dé naturel (`null` : aucun dé, ou un dé dont la Colère s'est jouée au
 *  corps du geste), le Test, `tue` : elle naît d'une issue de Test, seule sa Colère se joue, comme à l'égalité d'un Test
 *  opposé (`statuQuo`), dont `oppose` dit l'issue ; `peche` : les Points de Péché d'avant le Test, absents quand rien n'a pu les changer depuis.
 *  `contrecoupJoue` : le geste de son Sort joue ce que le dé coûte (`suitesDuTest`). LDB 40 l.36, l.46 ; EDO 21 l.25 */
export interface IssueDuTest { issue: IssueDeTest; de: number | null; jet: JetDeTest; tue?: boolean; peche?: number; contrecoupJoue?: true; statuQuo?: true; oppose?: 'gagne' | 'perdu' }

/** Comment lire un jet. Au DR exigé `requis` (0 sans exigence) ; de groupe, `rangees` dit les jets de chacun, où la
 *  Maladresse se lit (une seule suffit), vide pour un Test d'équipage, dont le total n'est pas un dé (valeurs maison,
 *  #6204) ; combiné, `lectures` dit le dé contre chacune de ses valeurs, qu'une Maladresse rate toutes. Opposé :
 *  `gagne` et le DR `net` signé, vus du jeteur, la Maladresse au verdict naturel du jet porté à son DR final (`bumpSL`), ou celle que
 *  l'arme et la main lui donnent (`maladroit`, LDB 62 l.313 ; LDB 18 l.249).
 *  LDB 12 l.92-94, l.127, l.164, l.206 ; LDB 14 l.15 ; CRB 024 l.81 ; CRB 036 l.96 ; EDOC 054 l.48 ; MDG 72 l.9 */
type LectureDuTest =
  | {
    readonly requis: number;
    readonly rangees?: readonly (JetPose | EchecSansJet | null | undefined)[];
    readonly lectures?: readonly { readonly roll: number; readonly success: boolean }[];
  }
  | { readonly gagne: boolean; readonly net: number; readonly maladroit?: boolean };

type DuDe = Pick<IssueDeTest, 'stupefiant' | 'critique' | 'double'>;

// eslint-disable-next-line murs/marques -- #6204 : l'unique cast d'`IssueDeTest`, frappé par les deux fabriques de ce module.
const fabriquer = (reussi: Verdict, sl: DR, maladresse: boolean, duDe: DuDe = {}): IssueDeTest => ({ reussi, sl, maladresse, ...(duDe.stupefiant ? { stupefiant: duDe.stupefiant } : {}), ...(reussi && duDe.critique ? { critique: true } : {}), ...(duDe.double ? { double: true } : {}) }) as IssueDeTest;

/** Ce que dit d'un Test le double de son `jet`. LDB 12 l.127 ; CRB 024 l.43-45 */
function lectureDuDouble(jet: JetPose, cat: Catalogue): DuDe {
  const stupefiant = verdictStupefiantAuDouble(jet, cat);
  const double = isDoubleRoll(jet.roll);
  const critique = !jet.forcee && double && verdictNaturel(jet, getTestPolicy(cat), cat);
  return { ...(stupefiant ? { stupefiant } : {}), ...(critique ? { critique } : {}), ...(double ? { double } : {}) };
}

/** L'issue du Test que `jet` résout, lue par `lecture`. Un Test sans jet échoue, sans Maladresse. LDB 12 l.92-94, l.127 */
export function issueDeTest(jet: JetPose | EchecSansJet, lecture: LectureDuTest, cat: Catalogue): IssueDeTest {
  const duDe = estJete(jet) && !('rangees' in lecture) ? lectureDuDouble(jet, cat) : {};
  if ('requis' in lecture) {
    const maladresse = lecture.lectures
      ? lecture.lectures.every((l) => isFumble(l.roll, l.success))
      : (lecture.rangees ?? [jet]).some((r) => estJete(r) && isFumble(r.roll, r.success));
    return fabriquer(auDRRequis(jet, lecture.requis), jet.sl, maladresse, duDe);
  }
  const { sl, success } = issueAgregee(lecture.net, lecture.gagne);
  return fabriquer(success, sl, lecture.maladroit || (estJete(jet) && isFumble(jet.roll, verdictNaturel(jet, getTestPolicy(cat), cat))), duDe);
}

/** L'issue d'une cible qui oppose son `jet` au Test d'un lanceur : `resiste` et la Maladresse sont les siens, le DR est la
 *  `marge` positive du lanceur, que lisent les ops du Sort. LDB 12 l.164 ; LDB 14 l.15 ; CRB 024 l.81 */
export function issueDeLaCible(jet: JetPose, { resiste, marge }: { readonly resiste: boolean; readonly marge: number }, cat: Catalogue): IssueDeTest {
  return issueDeTest(jet, { gagne: resiste, net: marge }, cat);
}

/** L'issue d'un DR qui n'est pas celui d'un Test à branches (marge d'une touche, DR d'une Incantation), Maladresse comprise
 *  quand son jet en est une. LDB 46 l.24, l.34 */
export function issueDeMarge(marge: number, maladresse = false): IssueDeTest {
  const { sl, success } = issueAgregee(marge, marge >= 0);
  return fabriquer(success, sl, maladresse);
}
