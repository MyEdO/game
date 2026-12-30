/**
 * L'Empoignade : la relation symétrique `grapplingWith` des deux Empoignés, et ses lectures. PUR. LDB 14 l.155-169 ;
 * LDB 85 l.405 ; CRB 036 l.225-229
 */
import { elanDe, regleDElanJoue } from './elan';
import type { Combatant } from './types';
import type { LigneDeModificateur } from './types';
import { ligneDeRegle } from './reglesChiffrees';
import { isInanimate } from './structures';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { reglesDEmpoignade } from '../data/schemas/catalogue/documentsDeCombat';

/** LDB 14 l.159 ; AA 10 l.96 ; MDG 13 l.610 ; EDOC 07 l.314 ; #1595 c.6230022636. */
export function peutEtreEmpoigne(target: Pick<Combatant, 'bodyShape' | 'inert'>): boolean {
  return !isInanimate(target);
}

/** Deux combattants sont-ils mutuellement Empoignés (LDB 14 l.159) ? Relation SYMÉTRIQUE (posée par
 *  paire) — un seul côté suffit donc à la lire. Pure. */
export function areGrappling(a: Combatant, b: Combatant): boolean {
  return !!a.grapplingWith?.includes(b.id) || !!b.grapplingWith?.includes(a.id);
}

/** Pose l'Empoignade symétriquement (LDB 14 l.159 : « vous ET votre adversaire êtes Empoignés »).
 *  Idempotent. L'État *Empêtré* de l'adversaire est posé À PART (donnée, via `poserLEtat`). */
export function setGrapple(a: Combatant, b: Combatant): void {
  for (const [x, y] of [[a, b], [b, a]] as const) {
    x.grapplingWith ??= [];
    if (!x.grapplingWith.includes(y.id)) x.grapplingWith.push(y.id);
  }
}

/** La prise neuve de `a` sur `b` : l'Empoignade posée (`setGrapple`), et `membre`, l'attaque naturelle de `a` dont la
 *  touche la pose, noté chez `a` (`prisesParMembre`), et chacun la sait nouée depuis son Tour (`prisesDepuisSonTour`) ;
 *  une prise antérieure de la paire s'oublie. LDB 14 l.161 ; LDB 85 l.405 */
export function empoigner(a: Combatant, b: Combatant, membre?: string): void {
  oublierLaPrise(a, b.id);
  oublierLaPrise(b, a.id);
  setGrapple(a, b);
  for (const [x, y] of [[a, b], [b, a]] as const) x.prisesDepuisSonTour = [...(x.prisesDepuisSonTour ?? []).filter((id) => id !== y.id), y.id];
  if (membre) a.prisesParMembre = { ...a.prisesParMembre, [b.id]: membre };
}

/** Retire l'Empoignade A↔B des deux côtés (Brisée, ou une partie hors d'action). Idempotent. */
export function clearGrapple(a: Combatant, b: Combatant): void {
  for (const [x, y] of [[a, b], [b, a]] as const) {
    if (x.grapplingWith) x.grapplingWith = x.grapplingWith.filter((id) => id !== y.id);
    oublierLaPrise(x, y.id);
  }
}

/** Retire de `c` la prise par membre qu'il tient sur `id`. */
export function oublierLaPrise(c: Combatant, id: string): void {
  if (!c.prisesParMembre?.[id]) return;
  const { [id]: _oubliee, ...reste } = c.prisesParMembre;
  c.prisesParMembre = reste;
}

/** L'attaque naturelle par laquelle `holder` tient `foe` en Empoignade, s'ils sont Empoignés : la note suit le lien,
 *  qu'un Destin qui évite le coup repose (`setGrapple`). LDB 85 l.405 */
export function membreDeLaPrise(holder: Combatant, foe: Combatant): string | undefined {
  return areGrappling(holder, foe) ? holder.prisesParMembre?.[foe.id] : undefined;
}

/** La clé de `freeAttacksThisTurn` de la prise sur `foe` résolue ce tour. LDB 14 l.161 ; LDB 85 l.405 */
export const cleDeLaPriseResolue = (foe: Pick<Combatant, 'id'>): string => `empoignade:${foe.id}`;

/** `a` tient-il plus d'Avantage que `b`, son partenaire d'Empoignade. LDB 14 l.161, l.169 */
export const dominePartenaireDEmpoignade = (a: Combatant, b: Combatant): boolean => elanDe(a) > elanDe(b);

/** Ce que l'Empoigné `a` fait de son tour face à `b` quand briser lui est ouvert (`brisDEmpoignadeParAvantageSuperieur`,
 *  `dominePartenaireDEmpoignade`, le tour commencé Empoigné, `prisesDepuisSonTour`, ni la prise résolue ce tour, `cleDeLaPriseResolue`, ni l'Action dépensée,
 *  `actionDepensee`, hors la prise que tient son Tentacule, `membreDeLaPrise`) : briser s'il garde sa distance
 *  (`gardeSaDistance`), sinon le Test opposé de Force ; `null` quand briser ne lui est pas ouvert. LDB 14 l.161 ;
 *  LDB 85 l.405 ; CRB 036 l.225 */
export function voieDEmpoignade(a: Combatant, b: Combatant, actionDepensee: boolean, gardeSaDistance: boolean, cat: Catalogue = catalogueDuProcessus()): 'briser' | 'tester' | null {
  if (a.freeAttacksThisTurn?.[cleDeLaPriseResolue(b)] || a.prisesDepuisSonTour?.includes(b.id) || (actionDepensee && membreDeLaPrise(a, b) !== 'tentacules')
    || !regleDElanJoue('brisDEmpoignadeParAvantageSuperieur', cat) || !dominePartenaireDEmpoignade(a, b)) return null;
  return gardeSaDistance ? 'briser' : 'tester';
}

/** L'issue d'un Test opposé d'Empoignade gagné, clé de `win` (`grapple.json`). LDB 14 l.161 */
export type IssueDEmpoignade = keyof ReturnType<typeof reglesDEmpoignade>['win'];

/**
 * Bonus de tiers (LDB 14 l.169) : un attaquant qui n'est PAS partie à l'Empoignade, selon que l'Empoigné
 * visé a l'Avantage le PLUS FAIBLE ou le plus IMPORTANT des deux. `partner` = l'AUTRE Empoigné (celui avec
 * qui `target` est Empoigné). Renvoie null si la cible n'est pas Empoignée, si l'attaquant EST partie à
 * l'Empoignade, ou si le partenaire est introuvable. Égalité d'Avantage → traité comme « le plus faible ». PUR.
 * `famille: 'circonstance'` : c'est l'immobilisation de l'ADVERSAIRE qui l'ouvre, pas une ressource
 * du tiers (l'Avantage n'y CHOISIT que la valeur) — critère de `combineMods`, donc plafonné.
 */
export function grappleTierMod(
  attacker: Combatant, target: Combatant, partner: Combatant | undefined, cat: Catalogue = catalogueDuProcessus(),
): LigneDeModificateur | null {
  if (!target.grapplingWith?.length || areGrappling(attacker, target) || !partner) return null;
  const rangee = dominePartenaireDEmpoignade(target, partner) ? 'avantage-le-plus-fort' : 'avantage-le-plus-faible';
  return ligneDeRegle('empoignade', rangee, {}, cat);
}

/** Résout le partenaire d'Empoignade de `target` dans la liste de combat puis applique `grappleTierMod`
 *  (LDB 14 l.169). Source du modificateur injecté en `env` par `attackEnv` (mêlée ET tir). */
export function grappleEnvMod(attacker: Combatant, target: Combatant, all: Combatant[], cat: Catalogue = catalogueDuProcessus()): LigneDeModificateur | null {
  if (!target.grapplingWith?.length || areGrappling(attacker, target)) return null;
  const partner = all.find((c) => target.grapplingWith!.includes(c.id));
  return grappleTierMod(attacker, target, partner, cat);
}
