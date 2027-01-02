/**
 * Les issues de Test qu'un porteur peut décider, chacune une fois par séance (op passive `issueDeSeance`) ou sans compte (op
 * passive `reussiteDOffice`), et la réussite acquise au prochain Test (`prochainTestDOffice`) : le Test visé, la source dont l'usage se compte (`usagesDeSeance`), et ce que la décision change
 * à un jet posé. L'issue se pose par la voie des jets forcés (`ForcedResolve.decidee`, verbe `deciderLIssue`).
 * LDB 10 l.1012-1016 ; CRB 021 l.514 ; HEPG 17 l.21 ; ADE3 16 l.19 ; DSLF 024 l.27
 */
import type { ActiveEffect, Combatant, ContexteDeTest } from './types';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { valeurSansTirage } from './formule';
import type { CodexTarget } from './ruleRefs';
import { contexteTenu } from './tests';
import { type IssueDecidee, type VerdictDuJet } from './paliersDeTest';
import { evalCondition } from './conditionsDuFlux';
import { contexteDuTesteur } from './skills';
import type { EtatTestCtx } from './porteeDUnTest';
import { effetsAgissants, passifsPosesSur } from './suspension';
import { passiveMods } from './trauma';
import { usagesDeSeancePris } from './usagesDeSeance';

/** La source d'un usage de séance : l'entité émettrice, et la spécialisation de l'instance qui la porte. */
export interface SourceDUsage extends CodexTarget {
  spec?: string;
}

/** Une issue que son porteur peut encore décider : la source de l'usage qu'elle compte (`null` : aucun), son moment, le DR d'une réussite
 *  (absent : celui que le Test exige, 0 sans exigence). */
export type IssueOfferte = { issue: VerdictDuJet; dr?: number } & ({ de: SourceDUsage; avantLeJet: boolean } | { de: null; avantLeJet: false });

/** Les issues que `c` peut décider pour le Test `jet`, une par issue et par source : celles dont l'usage de la séance reste à prendre, puis la réussite sans compte. */
export function issuesOffertes(c: Combatant, jet: Omit<EtatTestCtx, 'menace'> & { menace?: string }, cat: Catalogue = catalogueDuProcessus()): IssueOfferte[] {
  const deSeance = passiveMods(c, cat).flatMap(({ op, src, spec }): IssueOfferte[] => {
    if (op.op !== 'issueDeSeance' || !src) return [];
    if (op.contexte ? !contexteTenu(op.contexte, jet, cat) : jet.menace === undefined || spec !== jet.menace) return [];
    const de: SourceDUsage = { ...src, ...(spec ? { spec } : {}) };
    if (usagesDeSeancePris(c, de) > 0) return [];
    const dr = op.dr === undefined ? {} : { dr: valeurSansTirage(op.dr, c, cat) };
    return op.issues.map((issue) => ({ issue, de, avantLeJet: op.moment === 'avantLeJet', ...dr }));
  });
  const dOffice = passifsPosesSur(c).some((op) => op.op === 'reussiteDOffice' && !op.prochainTest && (!op.skills || op.skills.some((id) => id === jet.skill?.id))
    && (!op.contre || op.contre.some((id) => id === jet.competenceAdverse)) && (!op.menaces || op.menaces.some((id) => id === jet.menace)) && (!op.when || evalCondition(op.when, contexteDuTesteur(c, jet, cat), cat)));
  return dOffice ? [...deSeance, { issue: 'reussite', de: null, avantLeJet: false }] : deSeance;
}

/** La réussite que `c` tient de ses ops `reussiteDOffice` au `prochainTest`, quand ce Test est l'un d'eux : les effets qui la
 *  portent, tous pris par lui, et le meilleur des DR figés à leur pose ; `null` sans elle. HEPG 47 l.175, l.181 */
export function prochainTestDOffice(c: Combatant, jet: { skill?: RefDesignee; contexte?: ContexteDeTest }, cat: Catalogue): { effets: ActiveEffect[]; dr: number } | null {
  const { skill } = jet;
  const pris = effetsAgissants(c).flatMap((effet) => (effet.passive ?? []).flatMap((op) => {
    if (op.op !== 'reussiteDOffice' || !op.prochainTest) return [];
    const { dr, sauf, ouContexte } = op.prochainTest;
    const deSesCompetences = !!skill && !!op.skills?.some((id) => id === skill.id) && !sauf?.some((s) => refCouvre(s, skill));
    if (typeof dr !== 'number' || (!deSesCompetences && !(ouContexte && contexteTenu(ouContexte, jet, cat)))) return [];
    return [{ effet, dr }];
  }));
  return pris.length ? { effets: pris.map((p) => p.effet), dr: Math.max(...pris.map((p) => p.dr)) } : null;
}

/** L'issue décidée change-t-elle l'issue posée ? Elle la remplace, sans s'y ajouter. LDB 10 l.1016 */
export function changeLIssue(decidee: IssueDecidee, posee: { won: boolean; sl: number }): boolean {
  return decidee.issue === 'reussite' ? !posee.won || posee.sl < decidee.sl : posee.won;
}
