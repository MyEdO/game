/** Les Types de Dégâts (`damage-types.json`) d'un coup, lus de la donnée. LDB 85 l.174 ; ADE II 04 l.366 ; HEPG 09 l.80-85 */
import type { SourceDeDegats } from './mitigation';
import type { Combatant, HitLocation, Weapon } from './types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { spellEffectOps, type EffectOp, type Flow } from './flowCore';
import { capacitesDeLArmureA, paNette, piecesPorteesA, qualitesEnVigueur } from './pieceDArmure';
import { LOCALISATIONS_DE_COUP } from './localisations';
import { estMagique, resolveQualities } from './qualities/dispatch';

/** Les Types des Blessures qu'infligent les flux `flux` et des États qu'ils posent : une flamme qui embrase brûle. */
export const typesDesFlux = (flux: readonly (Flow<EffectOp> | undefined)[], cat: Catalogue): string[] =>
  flux.flatMap((flow) => spellEffectOps(flow).flatMap((o) => (o.op === 'condition' ? entreeDe('etats', o.id.id, cat)?.typeDeDegats?.id ?? [] : o.op === 'wounds' ? o.typeDeDegats?.id ?? [] : [])));

/** Les Types des Dégâts de l'arme `arme` : les siens, et ceux des États qu'elle pose à la touche. VDM 06 l.315, l.484 */
export function typesDeLArme(arme: Weapon, cat: Catalogue = catalogueDuProcessus()): string[] {
  const deSesQualites = resolveQualities(arme, cat).flatMap((q) => q.effects.filter((e) => e.trigger === 'onHit').map((e) => e.flow));
  return [...(arme.typesDeDegats ?? []), ...typesDesFlux([...(arme.onHitEffects ?? []).map((e) => e.flow), ...deSesQualites], cat)];
}

/** La source de Dégâts qu'est un coup de `arme` par `attaquant`, à mains nues sans elle. LDB 85 l.134 ; DPG 34 l.149 */
export const sourceDuCoup = (arme: Weapon | undefined, attaquant: Combatant | undefined, cat: Catalogue): SourceDeDegats =>
  ({ types: arme ? typesDeLArme(arme, cat) : [], magique: estMagique(arme, cat), provenance: arme?.type ?? 'melee', ...(arme?.matiere ? { matiere: arme.matiere } : {}), ...(attaquant ? { attaquant } : {}) });

/** Les Types des Dégâts du Sort `sortId` lancé au Domaine `domaine` : ceux de ce Domaine, et ceux des États qu'il pose. */
export function typesDuSort(sortId: string | undefined, domaine: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): string[] {
  const sort = entreeDe('spells', sortId, cat);
  if (!sort) return [];
  const duDomaine = domaine ?? sort.domain?.id;
  return [...(cat['damage-types.json'] ?? []).filter((t) => duDomaine != null && t.domain?.id === duDomaine).map((t) => t.id), ...typesDesFlux([sort.effects], cat)];
}

/** L'un de ces Types est-il de feu (`damage-types.json`, `deFeu`) ? LDB 85 l.298 ; CRB 115 l.202 */
export const estDeFeu = (types: readonly string[], cat: Catalogue): boolean => types.some((id) => entreeDe('damageTypes', id, cat)?.deFeu === true);

/** Une pièce que `c` porte à `loc` atténue-t-elle l'un de ces Types (`attenue`) ? */
export const typeAttenueA = (c: Combatant, loc: HitLocation, types: readonly string[], cat: Catalogue = catalogueDuProcessus()): boolean =>
  types.length > 0 && capacitesDeLArmureA(c, loc, cat).some(({ attenue }) => attenue?.some((type) => types.includes(type)));

/** Les Dégâts `degats` de ces Types à `loc`, divisés par 2 par l'armure qui les atténue, arrondis au supérieur (`maison`,
 *  `tables.json`). ADE II 04 l.366 */
export const degatsAttenues = (c: Combatant, loc: HitLocation, types: readonly string[], degats: number, cat: Catalogue = catalogueDuProcessus()): number =>
  (typeAttenueA(c, loc, types, cat) ? Math.ceil(degats / 2) : degats);

/** Les pièces de `c` à `loc` qui résistent à l'un des `types`. */
const piecesResistantes = (c: Combatant, loc: HitLocation, types: readonly string[], cat: Catalogue) =>
  (types.length ? piecesPorteesA(c, loc, cat) : []).filter((i) => qualitesEnVigueur(c, i, cat).some((r) => r.caps?.resisteAuxDegats?.some((t) => types.includes(t))));

/** Les PA de `c` à `loc` contre une attaque de Types `types`, des `bruts` dont l'attaque laisse `restants` : les pièces qui
 *  y résistent ne sont pas ignorées et comptent double. HEPG 09 l.84-85 */
export function paContreLesTypes(
  c: Combatant, loc: HitLocation, { bruts, restants }: { bruts: number; restants: number }, types: readonly string[], cat: Catalogue = catalogueDuProcessus(),
): number {
  const resistants = Math.min(Math.max(0, bruts), piecesResistantes(c, loc, types, cat).reduce((n, i) => Math.max(n, paNette(i, loc, cat)), 0));
  return Math.max(restants, resistants) + resistants;
}

/** L'armure de `c` écarte-t-elle l'État `etat` : sa pièce résiste à son Type à `loc`, ou, sans Localisation, à toutes.
 *  HEPG 09 l.80 */
export function etatEcarteParLArmure(c: Combatant, etat: string, loc: HitLocation | undefined, cat: Catalogue): boolean {
  const type = entreeDe('etats', etat, cat)?.typeDeDegats?.id;
  return type !== undefined && !!c.items?.length && (loc ? [loc] : LOCALISATIONS_DE_COUP).every((l) => piecesResistantes(c, l, [type], cat).length > 0);
}
