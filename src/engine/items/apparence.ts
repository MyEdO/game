import type { ItemInstance, Weapon } from '../types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { TrappingResolver } from '../../data/schemas/trappings.types';
import { candidatsDApparenceDObjet, referenceDApparenceDObjet } from '../../data/schemas/catalogue/apparences';
import type { EntityAppearance } from '../authoringAppearance';

/** #2967 */
export type SourceDeForme = Pick<Weapon, 'shape' | 'apparence' | 'natural' | 'trappingId'>;

/** #2967 */
export function apparencesCandidates(x: SourceDeForme, cat: Catalogue = catalogueDuProcessus()): string[] {
  if (x.natural || !x.shape) return [];
  const apparence = entreeDe('apparences', x.apparence, cat);
  const racine = apparence?.shape?.id ?? apparence?.id;
  return apparence && racine === x.shape.id && apparence.id !== racine
    ? [apparence.id, x.shape.id] : [x.shape.id];
}

/** #2967 */
export function choisirApparenceDObjet<T extends Pick<ItemInstance, 'trappingId' | 'apparence' | 'shape'>>(
  objet: T, apparence: string, resolveTrapping: TrappingResolver,
  cat: Catalogue = catalogueDuProcessus(),
): boolean {
  const candidats = candidatsDApparenceDObjet(objet.trappingId, apparence, resolveTrapping, cat);
  if (candidats[0] !== apparence) return false;
  const racine = racineDesCandidats(candidats);
  if (!racine) return false;
  objet.shape = { id: racine };
  const reference = referenceDApparenceDObjet(objet.trappingId, apparence, resolveTrapping, cat);
  if (reference) objet.apparence = reference.id;
  else delete objet.apparence;
  return true;
}

/** Les apparences d'objet choisies pour un porteur, keyées par trapping : celle de l'auteur (`override`), sinon celle
 *  de sa créature. #2967 */
export const apparencesObjetsDe = (
  override: Pick<EntityAppearance, 'apparencesObjets'> | undefined,
  creatureId: string | undefined,
  cat: Catalogue = catalogueDuProcessus(),
): NonNullable<EntityAppearance['apparencesObjets']> =>
  ({ ...entreeDe('creatures', creatureId, cat)?.appearance?.apparencesObjets, ...override?.apparencesObjets });

/** #2967 */
export function deciderApparencesDesArmes(
  resolveTrapping: TrappingResolver,
  weapons: Weapon[],
  override: Pick<EntityAppearance, 'apparencesObjets'> | undefined,
  creatureId: string | undefined,
  instances: readonly ItemInstance[] = [],
  cat: Catalogue = catalogueDuProcessus(),
): void {
  const choisies = apparencesObjetsDe(override, creatureId, cat);
  const uids = new Set(instances.map((i) => i.uid));
  for (const w of weapons) {
    if (!w.trappingId || (w.uid !== undefined && uids.has(w.uid))) continue;
    const apparence = choisies[w.trappingId]?.id;
    if (apparence !== undefined) choisirApparenceDObjet(w, apparence, resolveTrapping, cat);
  }
}

/** Racine de la forme dessinée : dernière entrée des candidats. */
export const racineDesCandidats = (candidats: readonly string[]): string | undefined => candidats[candidats.length - 1];

/** Forme résolue d'une SourceDeForme : racine de ses apparences candidates. */
export const formeResolue = (
  x: SourceDeForme,
  cat: Catalogue = catalogueDuProcessus(),
): string | undefined => racineDesCandidats(apparencesCandidates(x, cat));
