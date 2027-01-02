/**
 * LES RÉGLAGES QU'UNE FENÊTRE NOMME (#2928) : un choix ou une bascule d'un lecteur de fenêtre (`fenetreDAttaque`,
 * `fenetreDeDefense`), ou l'argument de l'étape de cascade courante (`VERBES_D_INTERACTION`), nomme le geste qui le
 * règle (`GesteDuJeu` : `jetRegler` et son flux et son réglage pour un jet) ; ce module les relève, chacun avec la
 * valeur courante de son argument et, pour un choix, les valeurs que l'état ouvre, chacune avec son libellé. Un hôte
 * rend l'argument d'un geste d'après son réglage, sinon d'après sa forme ; il ne devine jamais le geste d'un choix.
 * Module feuille : la cascade (`combatAuto.ts`) y prend ses réglages d'étape sans rien importer d'autre.
 */
import type { CodexTarget } from '../engine/ruleRefs';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { CascadeStep } from './pendings/cascade';
import type { GesteDuJeu } from './modalArbiter';
import { VERBE_DE_REGLAGE, declarationDuReglageNomme, type EffetDuChoix, type FluxRegle, type ReglageDuJet } from './reglagesDuJet';
import { declarationDuChoixNomme } from './choixDesFenetres';
import type { SansMarqueNonAffichable } from '../i18n/playerText';

/** Une valeur qu'un argument prend : celle que le verbe reçoit, son libellé, ce qu'elle engage (`detail`), le Test qu'elle coûte (`exige`), la raison
 *  qui la ferme (`null` : ouverte), et si la donnée la recommande (`recommandee`). */
export interface ValeurDuReglage { valeur: string | number | boolean | readonly string[] | null; libelle: SansMarqueNonAffichable; /** La fiche de Codex dont la prose suit le libellé. MyEdO/game#6769 */ rangee?: CodexTarget; refus: RaisonDuRefus | null; detail?: string; exige?: string; recommandee?: boolean }

/** Un choix d'une fenêtre : le geste qui le règle (`GesteDuJeu`), le paramètre qu'il règle (absent : le premier argument
 *  libre du verbe), la rangée qu'il règle quand la fenêtre en joue plusieurs, son libellé, la valeur retenue et les valeurs
 *  offertes, chacune avec la raison qui la ferme (absente ou `null` : ouverte). */
export interface ChoixNomme<V extends string | number | boolean = string> {
  geste: GesteDuJeu;
  parametre?: string;
  rangee?: string;
  libelle: string;
  choisie: V | null;
  options: { valeur: V | null; libelle: SansMarqueNonAffichable; detail?: string; refus?: RaisonDuRefus | null }[];
}

/** Une sélection d'une fenêtre : le geste qui la règle, son libellé, les valeurs retenues et les options offertes, chacune
 *  avec la liste que son clic pose (le réglage reçoit une liste absolue) et la raison qui la ferme (`null` : ouverte). */
export interface SelectionNommee<V extends string = string> {
  geste: GesteDuJeu;
  libelle: string;
  choisies: V[];
  options: { valeur: V[]; libelle: SansMarqueNonAffichable; refus: RaisonDuRefus | null; detail?: string }[];
}

/** Une bascule d'une fenêtre : le geste qui la règle, son libellé, son état, et la note qui en dit l'effet (`null` :
 *  aucune). */
export interface BasculeNommee { geste: GesteDuJeu; libelle: string; active: boolean; note: string | null }

/** Une quantité d'une fenêtre : le geste qui la règle, son libellé, la valeur retenue et ses bornes. */
export interface QuantiteNommee { geste: GesteDuJeu; libelle: string; courante: number; bornes: NonNullable<Reglage['bornes']> }

/** Le réglage d'un argument d'un geste : le paramètre qu'il règle (absent : le premier argument libre du verbe), son
 *  libellé, la valeur courante de l'argument, ses valeurs (`null` : la forme de l'argument les dit), ses bornes
 *  (`null` : aucune), la note qui en dit l'effet. */
export interface Reglage {
  /** Texte libre non vide, hors des listes de valeurs et des bornes numériques. */
  texteLibre?: true;
  geste: GesteDuJeu;
  parametre?: string;
  /** La rangée qu'il règle ; absente : le geste, quelle que soit sa rangée. */
  rangee?: string;
  libelle: string | null;
  courant: string | number | boolean | readonly string[] | null;
  valeurs: ValeurDuReglage[] | null;
  bornes: { min: number; max: number; pas: number | null } | null;
  note: string | null;
}

/** Une valeur offerte dont le refus se juge à sa lecture (`jugee`, `src/noyau/vocabulaireDesChoix.ts`). */
export type ValeurAJuger = Omit<ValeurDuReglage, 'refus'> & { refus: ValeurDuReglage['refus'] | (() => ValeurDuReglage['refus']) };

/** Un réglage dont les valeurs restent à juger. */
export type ReglageAJuger = Omit<Reglage, 'valeurs'> & { valeurs: readonly ValeurAJuger[] | null };

/** L'effet du geste `g` qui choisit, réglage de jet (`jetRegler`) ou choix de fenêtre (`fenetreChoisir`), tel que sa
 *  déclaration le dit (`REGLAGES_DU_JET`, `CHOIX_DES_FENETRES`) ; `null` : le geste ne choisit pas. */
export const effetDuGeste = (g: GesteDuJeu): EffetDuChoix | null =>
  (g.axe ? g.fenetre && declarationDuChoixNomme(g.fenetre, g.axe) : g.flux && g.reglage ? declarationDuReglageNomme(g.flux, g.reglage) : null)?.effet ?? null;

/** Le geste qui règle le réglage `reglage` du jet du flux `flux` (`jetRegler`). */
export const gesteDuReglage = (flux: FluxRegle, reglage: ReglageDuJet): GesteDuJeu => ({ verbe: VERBE_DE_REGLAGE, flux, reglage });

const estNomme = (e: unknown): e is ChoixNomme<string | number | boolean> | SelectionNommee | BasculeNommee | QuantiteNommee => typeof e === 'object' && e !== null && 'geste' in e;

/** Les réglages des éléments nommés d'une fenêtre lue (`fenetreDAttaque`, `fenetreDeDefense`) : chaque champ qui
 *  nomme son geste, ou chaque élément nommé d'un champ qui en liste (`FenetreDIncantation.crans`). */
export function reglagesDesElements(fenetre: object | null): Reglage[] {
  return Object.values(fenetre ?? {}).flatMap((v: unknown) => (Array.isArray(v) ? v : [v])).filter(estNomme).map((e): Reglage => {
    if ('choisies' in e) return { geste: e.geste, libelle: e.libelle, courant: e.choisies, valeurs: e.options.map((o) => ({ valeur: o.valeur, libelle: o.libelle, refus: o.refus, ...(o.detail ? { detail: o.detail } : {}) })), bornes: null, note: null };
    if ('bornes' in e) return { geste: e.geste, libelle: e.libelle, courant: e.courante, valeurs: null, bornes: e.bornes, note: null };
    return 'options' in e
      ? { geste: e.geste, ...(e.parametre ? { parametre: e.parametre } : {}), ...(e.rangee === undefined ? {} : { rangee: e.rangee }), libelle: e.libelle, courant: e.choisie, valeurs: e.options.map((o) => ({ valeur: o.valeur, libelle: o.libelle, refus: o.refus ?? null, ...(o.detail ? { detail: o.detail } : {}) })), bornes: null, note: null }
      : { geste: e.geste, libelle: e.libelle, courant: e.active, valeurs: null, bornes: null, note: e.note };
  });
}

/** Le réglage d'un choix d'étape de cascade (`options`, `chosen`) par le geste `geste`. */
export function reglageDuChoix(geste: GesteDuJeu): (e: CascadeStep) => Reglage {
  return (e) => ({
    geste,
    libelle: e.label ?? null,
    courant: e.chosen ?? null,
    valeurs: (e.options ?? []).map((o) => ({ valeur: o.key, libelle: o.label, ...(o.rangee ? { rangee: o.rangee } : {}), refus: o.refus ?? null, ...(o.detail ? { detail: o.detail } : {}), ...(o.exige ? { exige: o.exige } : {}) })),
    bornes: null,
    note: null,
  });
}

/** Le réglage d'une quantité d'étape de cascade (`quantity`, `amount`) par le geste `geste`. */
export function reglageDeLaQuantite(geste: GesteDuJeu): (e: CascadeStep) => Reglage {
  return (e) => ({
    geste,
    libelle: e.label ?? null,
    courant: e.amount ?? null,
    valeurs: null,
    bornes: e.quantity ? { min: e.quantity.min, max: e.quantity.max, pas: e.quantity.step ?? null } : null,
    note: e.quantity?.unit ?? null,
  });
}
