/**
 * QUI TRANCHE (MyEdO/game#7769) : la position de chaque voix d'un gouvernement sur une délibération, et l'issue qui l'emporte. Le
 * seigneur présent décide ; sous un seuil, les voix qui l'atteignent décident pour lui ; sans lui, la majorité des présents.
 * PUR, sans dé. EERC 100 l.63 ; PDT 22 l.37-53
 */
import type { z } from 'zod';
import type { niveauDImpotSchema, soinDesRuesSchema } from '../data/schemas/grammaire/affaire-de-ville';
import type { Gouvernement, Siege, ThemesPeses } from '../data/schemas/grammaire/gouvernement';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { PA_PER_SC, statusBudgetBrass, type Status } from './money';

/** L'impôt par tête d'une ville. */
export type NiveauDImpot = z.output<typeof niveauDImpotSchema>;
/** Ce qu'une ville fait de ses rues. */
export type SoinDesRues = z.output<typeof soinDesRuesSchema>;
/** Le Statut d'un ouvrier des rues. NADJ 16 l.284 */
const STATUT_D_UN_OUVRIER: Status = { tier: 'bronze', standing: 3 };
/** Les valeurs d'un conseil : les Statuts de ses voix, ce que vaut un notable, les tentatives qui lassent une voix, les délais de ses sièges et l'humeur qui en destitue. Donnée maison. LDB 09 l.91 ; EDO 74 l.9 ; EERC 100 l.63 ; EERC 108 l.17-23 */
export const valeursDuConseil = (cat: Catalogue) => garanti(entreeDe('regles', 'peser-sur-un-conseil', cat)?.valeursDuConseil, 'peser-sur-un-conseil', 'valeurs d’un conseil');
/** Ce que lève l'impôt `impot`, en pour cent de l'ordinaire. EDOC 027 l.7 */
const partDeLImpot = (impot: NiveauDImpot, cat: Catalogue): number => (impot === 'ordinaire' ? 100 : regle(impot === 'bas' ? 'impot-bas-pct' : 'impot-haut-pct', cat));

/** Une issue proposée : son id, et les thèmes qu'elle sert ou dessert. */
export interface IssueProposee { readonly id: string; readonly themes?: ThemesPeses | undefined }
/** L'issue que soutient chaque siège, par id de siège ; un siège sans entrée est indécis. */
export type Positions = Readonly<Record<string, string | undefined>>;
/** Ce qui a tranché une délibération : le seigneur, les voix sur lui, le vote, qui départage, qui s'oppose à l'issue sans décision, ou
 *  personne. */
export type MotifDuVote = 'seigneur' | 'influence' | 'majorite' | 'departage' | 'veto' | 'sinon';
/** L'issue retenue et ce qui l'a tranchée. */
export interface Verdict { readonly issue: string; readonly par: MotifDuVote }

/** Ce que pèse la voix du siège `s`. */
export const poidsDuSiege = (s: Siege): number => (s.sansVote ? 0 : s.poids ?? 1);

/** Combien des siens il faut gagner au siège `s`, qui vote d'un bloc : leur majorité. Valeur maison. LDB 09 l.91 ; DSLF 096 l.7 */
export const personnesAGagner = (s: Siege): number => Math.floor(poidsDuSiege(s) / 2) + 1;

/** L'accord de `penchants` avec les thèmes d'une issue. */
export const accord = (penchants: ThemesPeses | undefined, issue: IssueProposee): number =>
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

/** Le siège à veto qui s'oppose à l'issue `issue` : il en a dit une autre, ou, sans rien dire, elle dessert ce dont il se soucie. */
export const oppositionA = (g: Gouvernement, issue: IssueProposee, dites: Positions = {}): Siege | undefined =>
  g.sieges.find((s) => s.veto && (dites[s.id] === undefined ? accord(s.penchants, issue) < 0 : dites[s.id] !== issue.id));

/** L'issue seule en tête des voix `voix` ; `undefined` à égalité. */
function enTete(voix: Readonly<Record<string, number>>): string | undefined {
  const [tete, suite] = Object.entries(voix).sort(([, a], [, b]) => b - a);
  return tete && tete[1] > 0 && tete[1] > (suite?.[1] ?? 0) ? tete[0] : undefined;
}

/** Ce que l'impôt rapporte par jour à une ville de `habitants` habitants, en sous de cuivre : `pistoles` par an et par habitant imposé, la
 *  part `imposes` (%) d'entre eux, portée à son niveau `impot`. EDOC 027 l.5-7 */
export const recettesDuJour = (habitants: number, { pistoles, imposes, joursParAn, impot }: { pistoles: number; imposes: number; joursParAn: number; impot: NiveauDImpot }, cat: Catalogue): number =>
  Math.round(habitants * pistoles * (imposes / 100) * (partDeLImpot(impot, cat) / 100) * PA_PER_SC / joursParAn);

/** Les ouvriers qui entretiennent les rues d'une ville de `habitants` âmes, un pour `parOuvrier` d'entre elles. MCLB 30 l.38 */
export const ouvriersDesRues = (habitants: number, parOuvrier: number): number => Math.ceil(habitants / parOuvrier);

/** Les gages de `ouvriers` ouvriers des rues par jour, en sous de cuivre. NADJ 16 l.284 */
export const gagesDesOuvriers = (ouvriers: number): number => ouvriers * statusBudgetBrass(STATUT_D_UN_OUVRIER.tier, STATUT_D_UN_OUVRIER.standing);

/** L'issue qui l'emporte au gouvernement `g`, ses voix à ce que donnent `dites`, sinon à leurs penchants. `seigneurPresent` : son seigneur
 *  est là ; `duSeigneur`, l'issue qu'il a dite, sinon celle de ses penchants ; `presents`, les sièges occupés (absent : tous). Personne ne
 *  l'emporte, ou un veto arrête l'issue : `sinon` vaut ; un veto l'arrête aussi : ce que préfère qui s'oppose. EERC 100 l.63 ; PDT 22 l.37-53 */
export function trancher(g: Gouvernement, issues: readonly IssueProposee[], dites: Positions, { seigneurPresent, duSeigneur, presents, sinon }: {
  seigneurPresent: boolean; duSeigneur?: string | undefined; presents?: ReadonlySet<string> | undefined; sinon: string;
}): Verdict {
  const la: Gouvernement = presents ? { ...g, sieges: g.sieges.filter((s) => presents.has(s.id)) } : g;
  const positions = positionsDesSieges(la, issues, dites);
  const voix = voixParIssue(la, issues, positions);
  const opposant = (id: string) => oppositionA(la, garanti(issues.find((i) => i.id === id), id, 'issue de la délibération'), dites);
  const verdict = (issue: string | undefined, par: MotifDuVote): Verdict => {
    if (issue !== undefined && !opposant(issue)) return { issue, par };
    const contre = opposant(sinon);
    const imposee = contre && (positions[contre.id] ?? issues.find((i) => !opposant(i.id))?.id);
    return imposee === undefined ? { issue: sinon, par: 'sinon' } : { issue: imposee, par: 'veto' };
  };
  if (g.seigneur && seigneurPresent) {
    const { seuil, penchants } = g.seigneur;
    const portee = seuil === undefined ? undefined : issues.find((i) => voix[i.id] >= seuil)?.id;
    return portee !== undefined ? verdict(portee, 'influence') : verdict(duSeigneur ?? issuePreferee(penchants, issues), 'seigneur');
  }
  const total = la.sieges.reduce((n, s) => n + poidsDuSiege(s), 0);
  const majoritaire = issues.find((i) => voix[i.id] * 2 > total)?.id;
  if (majoritaire !== undefined) return verdict(majoritaire, 'majorite');
  const arbitre = g.departage && la.sieges.some((s) => s.id === g.departage!.id) ? positions[g.departage.id] : undefined;
  return verdict(arbitre === undefined ? undefined : enTete({ ...voix, [arbitre]: voix[arbitre] + 1 }), 'departage');
}
