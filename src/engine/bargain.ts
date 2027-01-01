/**
 * Marchandage RAW — achat (LDB 59 l.43) et vente (LDB 59 l.54) d'objets du commerce courant ; négoce
 * de cargaison (MDG 81 l.29/78, MSRC 40 l.124/154 → WFJDR p.291 = LDB 59 l.43).
 */
import type { TestDesigne } from './skills';
import type { OpposedResult } from './testOppose';
import { getTestPolicy } from './testPolicy';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { regle, type Catalogue } from '../data/schemas/catalogue/catalogue';

/** Le sens d'un prix marchandé : ce que le groupe achète ou ce qu'il vend. */
export type SensDuPrix = 'achat' | 'vente';

/** Le Test opposé de Marchandage, du joueur comme de l'opposant. LDB 59 l.43 */
export const MARCHANDAGE: TestDesigne = { skill: { id: 'marchandage' } };

/** Issue d'un Test opposé de Marchandage, vue de l'acheteur (LDB 59 l.43). */
export interface BargainOutcome {
  won: boolean;
  /** DR net de l'Opposé. */
  drNet: number;
  negotiator: boolean;
}

/** L'issue, vue de l'acheteur, du Test opposé de Marchandage `opp` (le groupe attaquant) au négociateur `negotiator` :
 *  perdue tant que l'Opposé n'est pas tranché. LDB 59 l.43 */
export function issueDuMarchandage(opp: Pick<OpposedResult, 'attackerWins' | 'netSL'> | null, negotiator: boolean): BargainOutcome {
  return { won: opp?.attackerWins ?? false, drNet: opp?.netSL ?? 0, negotiator };
}

/** Points de pourcentage du Talent Négociateur `negotiator`, une fois : LDB 10 l.814, l.11, l.19 ; arbitrage #2547 (2026-10-09). */
export const pctDuNegociateur = (negotiator: boolean, cat: Catalogue): number => (negotiator ? regle('marchandage-negociateur-pct', cat) : 0);
/** Le prix sans Marchandage, ou au Marchandage perdu, en pourcent de la base du sens : le listé à l'achat (LDB 59 l.43),
 *  la part `vente-sans-marchandage-pct` de la base ½ du listé à la vente (LDB 59 l.54). */
const sansMarchandagePct = (sens: SensDuPrix, cat: Catalogue): number => (sens === 'achat' ? 100 : regle('vente-sans-marchandage-pct', cat));
/** Facteur appliqué à la base de vente sans Marchandage (`sansMarchandagePct`). */
export const facteurDeVenteSansMarchandage = (cat: Catalogue): number => sansMarchandagePct('vente', cat) / 100;

/** Points de pourcentage au-delà du Marchandage gagné : LDB 59 l.43, LDB 10 l.814 ; arbitrage #2547 (2026-10-09). */
function bargainExtraPct(drNet: number, negotiator: boolean, cat: Catalogue): number {
  return (drNet >= getTestPolicy(cat).paliers.stupefiant ? regle('marchandage-stupefiant-pct', cat) : 0) + pctDuNegociateur(negotiator, cat);
}

/** Ampleur d'un Marchandage, en points de pourcentage : LDB 59 l.43, LDB 10 l.814 ; arbitrage #2547 (2026-10-09). */
export function bargainPct(won: boolean, drNet: number, negotiator: boolean, cat: Catalogue = catalogueDuProcessus()): number {
  return won ? regle('marchandage-gagne-pct', cat) + bargainExtraPct(drNet, negotiator, cat) : 0;
}

/** Hausse d'une vente marchandée gagnée, en points de pourcentage sur la base ½ du listé : LDB 59 l.54, LDB 10 l.814 ;
 *  arbitrage #2547 (2026-10-09). */
export function hausseDeVente(issue: BargainOutcome, cat: Catalogue = catalogueDuProcessus()): number {
  return issue.won ? bargainExtraPct(issue.drNet, issue.negotiator, cat) : 0;
}

/** Le prix qu'un Marchandage du groupe fait dans le sens `sens`, en pourcent de la base du sens (`sansMarchandagePct`). */
function prixMarchandePct(issue: BargainOutcome, sens: SensDuPrix, cat: Catalogue): number {
  if (sens === 'achat') return 100 - bargainPct(issue.won, issue.drNet, issue.negotiator, cat);
  return issue.won ? 100 + hausseDeVente(issue, cat) : sansMarchandagePct('vente', cat);
}

/** Variation signée, en points de pourcentage, qu'un Marchandage du groupe fait dans le sens `sens` au prix sans
 *  Marchandage (`sansMarchandagePct`), celui que le marchand affiche avant lui. LDB 59 l.43, l.54 ; LDB 10 l.814 ;
 *  arbitrage #2547 (2026-10-09). */
export function variationDuMarchandage(issue: BargainOutcome, sens: SensDuPrix, cat: Catalogue = catalogueDuProcessus()): number {
  return (100 * prixMarchandePct(issue, sens, cat)) / sansMarchandagePct(sens, cat) - 100;
}

/** Les termes propres d'un négoce dans un sens du prix : la variation signée du groupe qui gagne, et de celui qui perd
 *  (`contrebande.json › marchandage`). Salzenmund 71 l.59, l.81 */
export type TermesDuNegoce = Catalogue['contrebande.json']['marchandage'][SensDuPrix];

/** Variation signée, en points de pourcentage, qu'un négoce de cargaison fait au prix dans le sens `sens`, le groupe
 *  attaquant de l'Opposé `opp` ; `negociateur` : qui porte le Talent Négociateur ; `termes` : ceux du négoce, à défaut ceux
 *  du commerce. MSRC 40 l.124, l.154 ; MDG 81 l.29, l.78 ; LDB 59 l.43 ; Salzenmund 71 l.59, l.81 */
export function variationDuNegoce(
  opp: Pick<OpposedResult, 'winner' | 'netSL'>, sens: SensDuPrix, negociateur: { joueur: boolean; marchand: boolean },
  termes?: TermesDuNegoce, cat: Catalogue = catalogueDuProcessus(),
): number {
  if (opp.winner === 'egalite') return 0;
  const joueur = opp.winner === 'attaquant';
  if (termes) {
    const issue = joueur ? termes.gagne : termes.perdu;
    return negociateur.joueur ? issue.pctNegociateur ?? issue.pct : issue.pct;
  }
  const ampleur = bargainPct(true, opp.netSL, joueur ? negociateur.joueur : negociateur.marchand, cat);
  return joueur === (sens === 'vente') ? ampleur : -ampleur;
}

/** Facteur appliqué au prix d'ACHAT. */
export function bargainBuyFactor(issue: BargainOutcome, cat: Catalogue = catalogueDuProcessus()): number {
  return prixMarchandePct(issue, 'achat', cat) / 100;
}

/** Facteur appliqué à la base de VENTE. */
export function bargainSellFactor(issue: BargainOutcome, cat: Catalogue = catalogueDuProcessus()): number {
  return prixMarchandePct(issue, 'vente', cat) / 100;
}
