/** Les Types de Dégâts (`damage-types.json`) d'un coup, lus de la donnée. LDB 85 l.174 ; ADE II 04 l.366 */
import type { Combatant, HitLocation, Weapon } from './types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { spellEffectOps, type EffectOp, type Flow } from './flowCore';
import { capacitesDeLArmureA } from './pieceDArmure';
import { resolveQualities } from './qualities/dispatch';

/** Les Types des États que posent les flux `flux` : une flamme qui embrase brûle. */
const typesDesFlux = (flux: readonly (Flow<EffectOp> | undefined)[], cat: Catalogue): string[] =>
  flux.flatMap((flow) => spellEffectOps(flow).flatMap((o) => (o.op === 'condition' ? entreeDe('etats', o.id.id, cat)?.typeDeDegats?.id ?? [] : [])));

/** Les Types des Dégâts de l'arme `arme` : ceux des États qu'elle pose à la touche. */
export function typesDeLArme(arme: Weapon, cat: Catalogue = catalogueDuProcessus()): string[] {
  const deSesQualites = resolveQualities(arme, cat).flatMap((q) => (entreeDe('qualities', q.id, cat)?.effects ?? []).filter((e) => e.trigger === 'onHit').map((e) => e.flow));
  return typesDesFlux([...(arme.onHitEffects ?? []).map((e) => e.flow), ...deSesQualites], cat);
}

/** Les Types des Dégâts du Sort `sortId` lancé au Domaine `domaine` : ceux de ce Domaine, et ceux des États qu'il pose. */
export function typesDuSort(sortId: string | undefined, domaine: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): string[] {
  const sort = entreeDe('spells', sortId, cat);
  if (!sort) return [];
  const duDomaine = domaine ?? sort.domainId?.id;
  return [...(cat['damage-types.json'] ?? []).filter((t) => duDomaine != null && t.domaine?.id === duDomaine).map((t) => t.id), ...typesDesFlux([sort.effects], cat)];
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
