/**
 * Verdicts « EN COMBAT » des gestes de la FICHE, en module feuille : chaque famille de geste de la fiche
 * (inventaire, background, Faveur, dépense de PX) est refusée pendant un combat par UN verdict, que le
 * geste applique en tête (`refuseSi`) et que l'écran lit sans recalculer.
 */
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { regleActive } from '../data/schemas/catalogue/catalogue';
import { refuserGeste } from './refusVisible';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';

/** Un verdict de geste : la raison du refus dans cet état, ou `null`. */
export type VerdictDeGeste = (s: Pick<Jeu, 'battle'>) => RaisonDuRefus | null;

/** Refus de toucher à un objet de la fiche (porter, ranger, donner, évaluer, utiliser, tenir une arme,
 *  gérer ses sets) : en combat, l'équipement se gère depuis la barre d'action. L'apparence d'un objet
 *  (`poserLApparence`), cosmétique et sans règle qui la ferme, ne l'est pas. */
export const refusDInventaire: VerdictDeGeste = (s) => (s.battle ? { motif: 'inventoryLocked' } : null);

/** Refus d'éditer le background (Motivation, Ambitions) en combat : parité de l'écran d'avant (champs
 *  fermés en combat), sans appui au Source — le geste écrit pourtant les deux copies (`ecrireActeur`). */
export const refusDuBackground: VerdictDeGeste = (s) => (s.battle ? { motif: 'backgroundInCombat' } : null);

/** Refus de tirer au sort sur la fiche : celui du background, ou une séquence de jets déjà ouverte. */
export const refusDuTirageDeFiche = (s: Pick<Jeu, 'battle' | 'pendingCascade'>): RaisonDuRefus | null =>
  refusDuBackground(s) ?? (s.pendingCascade ? { motif: 'mainTenue' } : null);

/** Ce que lit `refusDepensePx` ; `horsPartie`, un achat simulé hors de toute partie. */
export type EtatDeLaDepense = Partial<CatalogueDeLaPartie>
  & ((Pick<Jeu, 'battle' | 'interlude'> & { readonly horsPartie?: undefined }) | (Pick<Jeu, 'battle'> & { readonly horsPartie: true }));

/** Refus d'une dépense de PX : la raison affichée, ou `null` ; sous `depense-px-entre-aventures`, hors de l'entre-deux-aventures aussi.
 *  LDB 06 l.589 */
export const refusDepensePx = (s: EtatDeLaDepense): RaisonDuRefus | null =>
  (s.battle ? { motif: 'xpInCombat' } : !s.horsPartie && !s.interlude && regleActive('depense-px-entre-aventures', catalogueDu(s)) ? { motif: 'xpEntreLesAventures' } : null);

/** Refus de rompre une Faveur due en plein combat : parité de l'écran d'avant, sans appui au Source. */
export const refusDeRompreUneFaveur: VerdictDeGeste = (s) => (s.battle ? { motif: 'breakInCombat' } : null);

/** Applique `verdict` en tête d'un geste : rend `true` (le geste s'arrête) quand il refuse, et le refus se
 *  DIT (`refuserGeste`) ; `false` sinon. Le verdict lit l'état entier (`refusDActivite`, `noyau/verdictsDInterlude/revenus.ts`). */
export function refuseSi(get: Get, set: Set, verdict: (s: Jeu) => RaisonDuRefus | null): boolean {
  const refus = verdict(get());
  return refus ? refuserGeste(get, set, refus) : false;
}
