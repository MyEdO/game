/**
 * Les issues de Test qu'un porteur peut décider, chacune une fois par séance (op passive `issueDeSeance`) : le Test visé, la
 * source dont l'usage se compte (`usagesDeSeance`), et ce que la décision change à un jet posé. L'issue se pose par la voie
 * des jets forcés (`ForcedResolve.decidee`, verbe `deciderLIssue`). LDB 10 l.1016-1020 ; CRB 021 l.514 ; HEPG 17 l.21
 */
import type { Combatant, ContexteDeTest } from './types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { valeurSansTirage } from './formule';
import type { CodexTarget } from './ruleRefs';
import type { IssueDecidee, VerdictDuJet } from './tests';
import { passiveMods } from './trauma';
import { usagesDeSeancePris } from './usagesDeSeance';

/** La source d'un usage de séance : l'entité émettrice, et la spécialisation de l'instance qui la porte. */
export interface SourceDUsage extends CodexTarget {
  spec?: string;
}

/** Une issue que son porteur peut encore décider : la source de l'usage qu'elle compte, son moment, le DR d'une réussite
 *  (absent : celui que le Test exige, 0 sans exigence). */
export interface IssueOfferte {
  issue: VerdictDuJet;
  de: SourceDUsage;
  avantLeJet: boolean;
  dr?: number;
}

/** Les issues que `c` peut encore décider cette séance pour un Test de cette menace et de ce contexte, une par issue et par
 *  source. */
export function issuesOffertes(c: Combatant, jet: { menace?: string; contexte?: ContexteDeTest }, cat: Catalogue = catalogueDuProcessus()): IssueOfferte[] {
  return passiveMods(c, cat).flatMap(({ op, src, spec }) => {
    if (op.op !== 'issueDeSeance' || !src) return [];
    if ('contexte' in op ? op.contexte !== jet.contexte : jet.menace === undefined || spec !== jet.menace) return [];
    const de: SourceDUsage = { ...src, ...(spec ? { spec } : {}) };
    if (usagesDeSeancePris(c, de) > 0) return [];
    const dr = op.dr === undefined ? {} : { dr: valeurSansTirage(op.dr, c, cat) };
    return op.issues.map((issue) => ({ issue, de, avantLeJet: op.moment === 'avantLeJet', ...dr }));
  });
}

/** L'issue décidée change-t-elle l'issue posée ? Elle la remplace, sans s'y ajouter. LDB 10 l.1020 */
export function changeLIssue(decidee: IssueDecidee, posee: { won: boolean; sl: number }): boolean {
  return decidee.issue === 'reussite' ? !posee.won || posee.sl < decidee.sl : posee.won;
}
