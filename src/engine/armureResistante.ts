/** L'armure qui résiste à un Type de Dégâts (capacité `resisteAuxDegats` de ses qualités). HEPG 09 l.80-85 */
import type { Combatant, HitLocation, Weapon } from './types';
import { flowPorteUneOp, type EffectOp, type Flow, type TriggeredEffect } from './flowCore';
import { paNette, piecesPorteesA } from './items';
import { LOCALISATIONS_DE_COUP } from './localisations';
import { resolveQualities } from './qualities/dispatch';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';

/** Les pièces de `c` à `loc` qui résistent à l'un des `types`. */
const piecesResistantes = (c: Combatant, loc: HitLocation, types: readonly string[], cat: Catalogue) =>
  piecesPorteesA(c, loc).filter((i) => resolveQualities(i, cat).some((r) => r.caps?.resisteAuxDegats?.some((t) => types.includes(t))));

/** Les Types de Dégâts des États que posent `flows` (`typeDeDegats` de l'État). */
const typesDesEtatsPoses = (flows: readonly Flow<EffectOp>[], cat: Catalogue): string[] =>
  collectionDuCatalogue('etats', cat).flatMap((e) => (e.typeDeDegats && flows.some((f) => flowPorteUneOp(f, (o) => o.op === 'condition' && o.id.id === e.id)) ? [e.typeDeDegats.id] : []));

/** Les Types de Dégâts de l'arme `w` : ceux des États que posent ses effets et ceux de ses qualités. HEPG 09 l.82 */
export const typesDeDegatsDeLArme = (w: Weapon, cat: Catalogue): string[] =>
  typesDesEtatsPoses([...(w.onHitEffects ?? []), ...resolveQualities(w, cat).flatMap((r): readonly TriggeredEffect[] => r.data?.effects ?? [])].map((e) => e.flow), cat);

/** Les Types de Dégâts d'un Sort : ceux de son Domaine et ceux des États qu'il pose. HEPG 09 l.82 ; ZI 08 l.28 */
export const typesDeDegatsDuSort = (sort: { domainId?: { id: string }; effects?: Flow<EffectOp> }, cat: Catalogue): string[] => [
  ...collectionDuCatalogue('damageTypes', cat).filter((t) => t.domaine && t.domaine.id === sort.domainId?.id).map((t) => t.id),
  ...typesDesEtatsPoses(sort.effects ? [sort.effects] : [], cat),
];

/** Les PA de `c` à `loc` contre une attaque de Types `types`, des `bruts` dont l'attaque laisse `restants` : les pièces qui
 *  y résistent ne sont pas ignorées et comptent double. HEPG 09 l.84-85 */
export function paContreLesTypes(
  c: Combatant, loc: HitLocation, { bruts, restants }: { bruts: number; restants: number }, types: () => readonly string[], cat: Catalogue = catalogueDuProcessus(),
): number {
  if (!piecesPorteesA(c, loc).some((i) => resolveQualities(i, cat).some((r) => r.caps?.resisteAuxDegats))) return restants;
  const resistants = Math.min(Math.max(0, bruts), piecesResistantes(c, loc, types(), cat).reduce((n, i) => Math.max(n, paNette(i, loc)), 0));
  return Math.max(restants, resistants) + resistants;
}

/** L'armure de `c` écarte-t-elle l'État `etat` : sa pièce résiste à son Type à `loc`, ou, sans Localisation, à toutes.
 *  HEPG 09 l.80 */
export function etatEcarteParLArmure(c: Combatant, etat: string, loc: HitLocation | undefined, cat: Catalogue): boolean {
  const type = entreeDe('etats', etat, cat)?.typeDeDegats?.id;
  return type !== undefined && !!c.items?.length && (loc ? [loc] : LOCALISATIONS_DE_COUP).every((l) => piecesResistantes(c, l, [type], cat).length > 0);
}
