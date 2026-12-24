/** LDB 62 l.270 ; LDB 63 l.13 ; LDB 85 l.39 */
import type { ActiveEffect, Combatant, HitLocation, ArmourBypass, ItemInstance, Weapon } from './types';
import type { TraitInstance } from './statEntry';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { armourBypassCategorieSchema, type MatiereDArmure } from '../data/schemas/grammaire/valeurs';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { paParMatiereA, wornArmourPoints } from './items';
import { paNette, pieceEtendue, piecesPorteesA, qualitesEnVigueur } from './pieceDArmure';
import { bouclierQuiCompte, estUnObjetMagique } from './qualities/dispatch';
import { LOCALISATIONS_DE_COUP } from './localisations';
import { effetsAgissants } from './suspension';
export type { ArmourBypass };

/** LDB 85 l.37-39 */
export const armureDuTrait = (
  traits: readonly TraitInstance[] | undefined,
  cat: Catalogue = catalogueDuProcessus(),
): TraitInstance | undefined => traits?.find((t) => entreeDe('traits', t.id, cat)?.parLocalisation);

/** LDB 46 l.150 ; #1463 */
export interface SourceDArmure { pa: number; matiere: MatiereDArmure | undefined; portee: boolean }

/** LDB 63 l.13 ; LDB 85 l.39 ; CRB 087 l.89 ; #1463 ; #6986 */
export function sourcesDArmureA(c: Combatant, loc: HitLocation, cat: Catalogue = catalogueDuProcessus()): SourceDArmure[] {
  const pieces = piecesPorteesA(c, loc, cat).flatMap((i) => paParMatiereA(pieceEtendue(c.items, i, cat), loc, cat).map((p): SourceDArmure => ({ ...p, portee: true })));
  const trait = sourceDuTraitA(c, loc, cat);
  return trait ? [...pieces, trait] : pieces;
}

/** Les PA du bouclier qui compte pour `c` (`bouclierQuiCompte`), 0 sans lui. CRB 021 l.592 ; CRB 087 l.34 */
export function paDuBouclier(c: Pick<Combatant, 'weapons' | 'bouclierAFrappe' | 'items'>, cat: Catalogue = catalogueDuProcessus()): number {
  return bouclierQuiCompte(c, undefined, 'melee', cat)?.pa ?? 0;
}

/** Les PA PORTÉS par `c`, sommés sur ses Localisations : ceux de `armourPhysiqueAt` hors l'armure du Trait qui n'est pas
 *  portée (`SourceDArmure.portee`). Lustria 53 l.73 ; LDB 85 l.39 */
export function paPortes(c: Pick<Combatant, 'armour' | 'traits'>, cat: Catalogue = catalogueDuProcessus()): number {
  return LOCALISATIONS_DE_COUP.reduce((n, loc) => {
    const trait = sourceDuTraitA(c, loc, cat);
    return n + (c.armour?.[loc] ?? 0) + (trait?.portee ? trait.pa : 0);
  }, 0);
}

/** LDB 85 l.39 ; #1463 */
export function sourceDuTraitA(
  c: Pick<Combatant, 'traits'>,
  loc: HitLocation,
  cat: Catalogue = catalogueDuProcessus(),
): SourceDArmure | undefined {
  const trait = armureDuTrait(c.traits, cat);
  if (!trait) return undefined;
  const pa = paNetsDuTrait(trait, loc);
  return { pa, matiere: trait.matiere, portee: trait.matiere !== undefined && trait.matiere !== 'peau' };
}

function paNetsDuTrait(trait: TraitInstance, loc: HitLocation): number {
  const indice = trait.parLocalisation?.[loc] ?? trait.value ?? 0;
  return Math.max(0, indice - (trait.usure?.[loc] ?? 0));
}

/** PA de la Localisation hors effets `apAll` et `apAt`. */
export function armourPhysiqueAt(
  c: Pick<Combatant, 'armour' | 'traits'>,
  loc: HitLocation,
  cat: Catalogue = catalogueDuProcessus(),
): number {
  return (c.armour?.[loc] ?? 0) + (sourceDuTraitA(c, loc, cat)?.pa ?? 0);
}

/** LDB 63 l.19, l.30 ; LDB 85 l.39. */
export function userLePADuTrait(c: Combatant, loc: HitLocation, cat: Catalogue = catalogueDuProcessus()): boolean {
  const traits = c.traits ?? [];
  const trait = armureDuTrait(traits, cat);
  if (!trait || paNetsDuTrait(trait, loc) <= 0) return false;
  const index = traits.indexOf(trait);
  const use = { ...trait, usure: { ...trait.usure, [loc]: (trait.usure?.[loc] ?? 0) + 1 } };
  c.traits = [...traits.slice(0, index), use, ...traits.slice(index + 1)];
  return true;
}

/** Somme des PA à `loc` dont la matière CONNUE satisfait `pred` ; une matière inconnue n'est retenue par aucun
 *  lecteur. */
function typedAPAt(c: Combatant, loc: HitLocation, pred: (m: MatiereDArmure) => boolean, cat: Catalogue): number {
  return sourcesDArmureA(c, loc, cat)
    .filter((s) => s.matiere !== undefined && pred(s.matiere))
    .reduce((n, s) => n + s.pa, 0);
}

/** PA MÉTALLIQUES à `loc`. */
export const metalAPAt = (c: Combatant, loc: HitLocation, cat: Catalogue = catalogueDuProcessus()): number =>
  typedAPAt(c, loc, (m) => m === 'metal', cat);

/** PA de matière connue autre que le métal, à `loc`. */
export const nonMetalTypedAPAt = (c: Combatant, loc: HitLocation, cat: Catalogue = catalogueDuProcessus()): number =>
  typedAPAt(c, loc, (m) => m !== 'metal', cat);

/** Les effets actifs dont les PA valent contre `attaque` : ceux de tout type, et ceux réservés à ce type (`apContre`).
 *  LDB 48 l.134 */
export const effetsDArmureContre = (c: Pick<Combatant, 'activeEffects'>, attaque: Weapon['type'] | undefined): ActiveEffect[] =>
  effetsAgissants(c).filter((e) => e.apContre === undefined || e.apContre === attaque);

/** PA magiques portés par les effets actifs `apAll` qui valent contre `attaque`. */
const magicAPOf = (c: Combatant, attaque: Weapon['type'] | undefined): number =>
  Math.max(0, effetsDArmureContre(c, attaque).reduce((s, e) => s + (e.apAll ?? 0), 0));

/** Les PA que `bypass` ignore, en clair : un nombre, ou une matière. */
export const libelleDesPAIgnores = (bypass: Exclude<ArmourBypass, object>): string =>
  (typeof bypass === 'number' ? String(bypass) : libelleDeValeur(armourBypassCategorieSchema, bypass));

/** Les PA à `loc` des pièces portées que retient `garde`, comptés avec leur couche. */
const paDesPieces = (c: Combatant, loc: HitLocation, garde: (i: ItemInstance) => boolean, cat: Catalogue): number =>
  wornArmourPoints(c.items ?? [], (i, l) => (garde(i) ? paNette(i, l, cat) : 0), cat)[loc];

/** Les PA à `loc` des pièces dont rien de l'attaquant ne réduit les PA (`paIrreductibles`). DPG 34 l.167 */
export const paIrreductiblesA = (c: Combatant, loc: HitLocation, cat: Catalogue): number =>
  paDesPieces(c, loc, (i) => qualitesEnVigueur(c, i, cat).some((q) => q.caps?.paIrreductibles), cat);

/** `bypass` ignore-t-il toute l'armure de sa matière, au lieu d'en réduire les PA ? DPG 34 l.167 */
export const ignoreLArmure = (bypass: ArmourBypass | undefined): boolean => bypass === 'all' || bypass === 'metal' || bypass === 'nonMagic';

/** Points de PA IGNORÉS par `bypass` à la Localisation `loc`, bornés à `totalAP` (jamais négatif) ; `paMagiquesDuCoup`, ceux
 *  d'un bouclier magique que le coup oppose. ADE II 04 l.139, l.349, l.385 ; RM 31 l.33 */
export function bypassedAP(
  target: Combatant,
  loc: HitLocation,
  bypass: ArmourBypass | undefined,
  totalAP: number,
  cat: Catalogue = catalogueDuProcessus(),
  attaque?: Weapon['type'],
  paMagiquesDuCoup = 0,
): number {
  if (!bypass || totalAP <= 0) return 0;
  if (bypass === 'all') return totalAP;
  if (typeof bypass === 'number') return Math.min(totalAP, Math.max(0, bypass));
  if (typeof bypass === 'object') return Math.min(totalAP, bypass.nonMetal, nonMetalTypedAPAt(target, loc, cat)); // DPG 21 l.91
  if (bypass === 'metal') return Math.min(totalAP, metalAPAt(target, loc, cat));
  if (bypass === 'nonMagic' || bypass === 'magic') {
    const magiques = Math.min(totalAP, magicAPOf(target, attaque) + paDesPieces(target, loc, (i) => estUnObjetMagique(i, cat), cat) + paMagiquesDuCoup);
    return bypass === 'magic' ? magiques : totalAP - magiques;
  }
  // ADE II 04 l.139
  if (bypass === 'pointsFaibles') return Math.min(totalAP, paDesPieces(target, loc, (i) => qualitesEnVigueur(target, i, cat).some((q) => q.caps?.apIgnoredOnImpaleCrit), cat));
  // LDB 62 l.270
  if (bypass === 'nonMetal') return Math.min(totalAP, nonMetalTypedAPAt(target, loc, cat));
  return 0;
}
