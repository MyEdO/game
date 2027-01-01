/**
 * La mécanique des Tests sous chaque cœur de règles, lue par ses champs (`getTestPolicy`, `testPolicy.ts`) : aucun
 * lecteur ne teste le cœur. LDB 12 ; CRB 024 ; CRB 076 l.85-115
 */
import type { Coeur } from './modeleDeProgression';

/** Le sens des bandes automatiques, ou leur absence. */
export type BandsMode = 'normal' | 'inverted' | 'off';
/** La façon de compter le DR d'un Test. */
export type SLMode = 'standard' | 'fast';

/** Seuils de DR des paliers du Tableau des Résultats : « ou mieux » = ≥ ce seuil. LDB 12 l.104-114 ; CRB 024 l.97-108 */
export interface SeuilsDesPaliers {
  readonly normal: number;
  readonly impressionnant: number;
  readonly stupefiant: number;
}

/** La politique des Tests d'un cœur. */
export interface PolitiqueDuCoeur {
  /** La colonne de la Difficulté : un modificateur de la valeur, ou de DR. LDB 12 l.92-94 ; CRB 024 l.58-75 */
  readonly echelle: 'valeur' | 'dr';
  /** Ce qui juge la réussite : le dé contre la valeur et ses bandes, ou le signe du DR. LDB 12 l.28, l.102 ; CRB 024 l.24-48 ; CRB 076 l.91 */
  readonly verdict: 'valeur' | 'dr';
  /** Ce qui départage deux DR égaux d'un Test opposé. LDB 12 l.160 ; CRB 024 l.81-83 */
  readonly departage: 'valeur' | 'initiateur';
  /** Le Test étendu : chaque Round compte au moins un DR, un Round sur un double au moins le palier stupéfiant
   *  (`critique`), et un cumul sous 0 repart de 0 ou échoue. LDB 12 l.170-185 ; CRB 076 l.111-113 ; CRB 024 l.45-46 */
  readonly etendu: { readonly drMinimum: boolean; readonly critique: boolean; readonly sousZero: 'repart' | 'echoue' };
  readonly paliers: SeuilsDesPaliers;
  /** Inverser le dé : un verbe offert au jet, ou l'Avantage du jet. LDB 12 l.42 ; CRB 024 l.50-54 */
  readonly inversion: 'verbe' | 'avantage';
  /** Les bandes automatiques et les bornes de la valeur d'un cœur qui les fixe ; absentes, les règles optionnelles du
   *  LDB les règlent (`getTestPolicy`). */
  readonly bandes?: {
    /** 01..autoSuccessMax = bande basse. */
    autoSuccessMax: number;
    /** autoFailMin..00 = bande haute. */
    autoFailMin: number;
    bandsMode: BandsMode;
    slMode: SLMode;
    targetMin: number;
    targetMax: number;
  };
}

/** La politique des Tests de chaque cœur. */
export const POLITIQUES_DU_COEUR: Readonly<Record<Coeur, PolitiqueDuCoeur>> = {
  '4e': {
    echelle: 'valeur',
    verdict: 'valeur',
    departage: 'valeur',
    etendu: { drMinimum: false, critique: false, sousZero: 'repart' },
    paliers: { normal: 2, impressionnant: 4, stupefiant: 6 },
    inversion: 'verbe',
  },
  // CRB 024 l.14, l.39
  '5e': {
    echelle: 'dr',
    verdict: 'dr',
    departage: 'initiateur',
    etendu: { drMinimum: true, critique: true, sousZero: 'echoue' },
    paliers: { normal: 1, impressionnant: 3, stupefiant: 5 },
    inversion: 'avantage',
    bandes: { autoSuccessMax: 5, autoFailMin: 96, bandsMode: 'normal', slMode: 'standard', targetMin: 1, targetMax: Number.POSITIVE_INFINITY },
  },
};

/** Le DR d'un modificateur en pourcentage, lu sous un cœur à l'échelle des DR : son zéro retiré. CRB 116 l.19 */
export const drDuPourcentage = (valeur: number): number => valeur / 10;
