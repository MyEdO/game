/**
 * Les Blessures qu'un adversaire Engagé et plus fort inflige au porteur, rendues au prochain coup du porteur qui le blesse
 * (`ActiveEffect.reportDesBlessures`, op `reportDesBlessures`). DSLF 024 l.11
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { effectiveChar } from './characteristics';
import { isEngagedWith } from './engagement';
import { effetsAgissants } from './suspension';
import type { Combatant } from './types';

const CARACTERISTIQUES_COMPAREES = ['force', 'endurance', 'capacite-de-combat'] as const;

/** `a` dépasse-t-il `b` sur au moins deux des trois Caractéristiques comparées ? DSLF 024 l.11 */
const plusFort = (a: Combatant, b: Combatant, cat: Catalogue): boolean =>
  CARACTERISTIQUES_COMPAREES.filter((c) => effectiveChar(a, c, cat) > effectiveChar(b, c, cat)).length >= 2;

/** Les effets de report qui agissent chez `c`. */
const reportsDe = (c: Combatant): { label: string; dues: Record<string, number> }[] =>
  effetsAgissants(c).flatMap((e) => (e.reportDesBlessures ? [{ label: e.label, dues: e.reportDesBlessures }] : []));

/** Garde sur `porteur` les `perte` Blessures d'une attaque de `adversaire`, si elles dépassent celles qu'il lui doit déjà.
 *  DSLF 024 l.11 */
export function garderLesBlessures(porteur: Combatant, adversaire: Combatant, perte: number, cat: Catalogue): void {
  if (perte <= 0 || !isEngagedWith(porteur, adversaire, cat)) return;
  const reports = reportsDe(porteur);
  if (!reports.length || !plusFort(adversaire, porteur, cat)) return;
  for (const { dues } of reports) dues[adversaire.id] = Math.max(dues[adversaire.id] ?? 0, perte);
}

/** Les Blessures que `porteur` rend à `adversaireId` au prochain coup qui le blesse. */
export const blessuresARendre = (porteur: Combatant, adversaireId: string): number =>
  Math.max(0, ...reportsDe(porteur).map(({ dues }) => dues[adversaireId] ?? 0));

/** `porteur` les a rendues : il ne doit plus rien à `adversaireId`. Rend le libellé de chaque effet qui les gardait. */
export function rendreLesBlessures(porteur: Combatant, adversaireId: string): string[] {
  const gardiens = reportsDe(porteur).filter(({ dues }) => adversaireId in dues);
  for (const { dues } of gardiens) delete dues[adversaireId];
  return gardiens.map(({ label }) => label);
}
