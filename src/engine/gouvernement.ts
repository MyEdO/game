/**
 * QUI TRANCHE (MyEdO/game#7769) : la position de chaque voix d'un gouvernement sur une délibération, et l'issue qui l'emporte. Le
 * seigneur présent décide ; sous un seuil, les voix qui l'atteignent décident pour lui ; sans lui, la majorité des présents.
 * PUR, sans dé. EERC 100 l.63 ; PDT 05 l.122-140
 */
import type { z } from 'zod';
import type { niveauDImpotSchema } from '../data/schemas/grammaire/affaire-de-ville';
import type { Gouvernement, Siege, ThemesPeses } from '../data/schemas/grammaire/gouvernement';
import { PA_PER_SC } from './money';

/** L'impôt par tête d'une ville. */
export type NiveauDImpot = z.output<typeof niveauDImpotSchema>;
/** Ce que lève un impôt bas ou haut, à la part de l'ordinaire. Valeur maison. EDOC 05 l.240 */
const PART_DE_L_IMPOT: Readonly<Record<NiveauDImpot, number>> = { bas: 0.75, ordinaire: 1, haut: 1.25 };

/** Une issue proposée : son id, et les thèmes qu'elle sert ou dessert. */
export interface IssueProposee { readonly id: string; readonly themes?: ThemesPeses | undefined }
/** L'issue que soutient chaque siège, par id de siège ; un siège sans entrée est indécis. */
export type Positions = Readonly<Record<string, string | undefined>>;
/** Ce qui a tranché une délibération : le seigneur, les voix sur lui, le vote, ou qui départage. */
export type MotifDuVote = 'seigneur' | 'influence' | 'majorite' | 'departage';
/** L'issue retenue et ce qui l'a tranchée ; `null` : personne ne l'emporte, ou un veto l'arrête. */
export type Verdict = { readonly issue: string; readonly par: MotifDuVote } | null;

/** Ce que pèse la voix du siège `s`. */
export const poidsDuSiege = (s: Siege): number => (s.sansVote ? 0 : s.poids ?? 1);

/** L'accord de `penchants` avec les thèmes d'une issue. */
const accord = (penchants: ThemesPeses | undefined, issue: IssueProposee): number =>
  Object.entries(issue.themes ?? {}).reduce((n, [theme, poids]) => n + poids * (penchants?.[theme as keyof ThemesPeses] ?? 0), 0);

/** L'issue que des `penchants` préfèrent parmi `issues` ; `undefined` à égalité en tête : indécis. */
export function issuePreferee(penchants: ThemesPeses | undefined, issues: readonly IssueProposee[]): string | undefined {
  const notes = issues.map((i) => ({ id: i.id, note: accord(penchants, i) })).sort((a, b) => b.note - a.note);
  const [tete, suite] = notes;
  return tete && (!suite || tete.note > suite.note) ? tete.id : undefined;
}

/** Les positions des sièges de `g` sur `issues` : celle que `dites` donne, sinon celle de leurs penchants. */
export const positionsDesSieges = (g: Gouvernement, issues: readonly IssueProposee[], dites: Positions = {}): Positions =>
  Object.fromEntries(g.sieges.map((s) => [s.id, s.id in dites ? dites[s.id] : issuePreferee(s.penchants, issues)]));

/** Les voix de chaque issue parmi `issues`, sous les positions `positions`. */
export const voixParIssue = (g: Gouvernement, issues: readonly IssueProposee[], positions: Positions): Readonly<Record<string, number>> =>
  Object.fromEntries(issues.map((i) => [i.id, g.sieges.filter((s) => positions[s.id] === i.id).reduce((n, s) => n + poidsDuSiege(s), 0)]));

/** Un siège à veto refuse-t-il l'issue `issue` : sa position en est une autre. */
const refusee = (g: Gouvernement, positions: Positions, issue: string): boolean =>
  g.sieges.some((s) => s.veto && positions[s.id] !== undefined && positions[s.id] !== issue);

/** L'issue seule en tête des voix `voix` ; `undefined` à égalité. */
function enTete(voix: Readonly<Record<string, number>>): string | undefined {
  const [tete, suite] = Object.entries(voix).sort(([, a], [, b]) => b - a);
  return tete && tete[1] > 0 && tete[1] > (suite?.[1] ?? 0) ? tete[0] : undefined;
}

/** Ce que l'impôt rapporte par jour à une ville de `habitants` habitants, en sous de cuivre : `pistoles` par an et par habitant imposé, la
 *  part `imposes` (%) d'entre eux, portée à son niveau `impot`. EDOC 05 l.238-240 */
export const recettesDuJour = (habitants: number, { pistoles, imposes, joursParAn, impot }: { pistoles: number; imposes: number; joursParAn: number; impot: NiveauDImpot }): number =>
  Math.round(habitants * pistoles * (imposes / 100) * PART_DE_L_IMPOT[impot] * PA_PER_SC / joursParAn);

/** L'issue qui l'emporte au gouvernement `g`. `seigneurPresent` : son seigneur est là ; `duSeigneur`, l'issue qu'il a dite, sinon
 *  celle de ses penchants ; `presents`, les sièges occupés (absent : tous). EERC 100 l.63 ; PDT 05 l.122-140 */
export function trancher(g: Gouvernement, issues: readonly IssueProposee[], positions: Positions, { seigneurPresent, duSeigneur, presents }: {
  seigneurPresent: boolean; duSeigneur?: string | undefined; presents?: ReadonlySet<string> | undefined;
}): Verdict {
  const la: Gouvernement = presents ? { ...g, sieges: g.sieges.filter((s) => presents.has(s.id)) } : g;
  const voix = voixParIssue(la, issues, positions);
  const verdict = (issue: string | undefined, par: MotifDuVote): Verdict => (issue !== undefined && !refusee(la, positions, issue) ? { issue, par } : null);
  if (g.seigneur && seigneurPresent) {
    const { seuil, penchants } = g.seigneur;
    const portee = seuil === undefined ? undefined : issues.find((i) => voix[i.id] >= seuil)?.id;
    return portee !== undefined ? verdict(portee, 'influence') : verdict(duSeigneur ?? issuePreferee(penchants, issues), 'seigneur');
  }
  const total = la.sieges.reduce((n, s) => n + poidsDuSiege(s), 0);
  const majoritaire = issues.find((i) => voix[i.id] * 2 > total)?.id;
  if (majoritaire !== undefined) return verdict(majoritaire, 'majorite');
  const arbitre = g.departage && la.sieges.some((s) => s.id === g.departage!.id) ? positions[g.departage.id] : undefined;
  return arbitre === undefined ? null : verdict(enTete({ ...voix, [arbitre]: voix[arbitre] + 1 }), 'departage');
}
