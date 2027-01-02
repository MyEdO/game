/** LDB 62 l.268 ; LDB 63 l.13 ; LDB 85 l.39 */
import type { ActiveEffect, Combatant, HitLocation, ArmourBypass, ItemInstance, Weapon } from './types';
import type { TraitInstance } from './statEntry';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { armourBypassCategorieSchema, type MatiereDArmure } from '../data/schemas/grammaire/valeurs/armure';
import { coucheDeLaMatiere, matieresDoublees } from '../data/schemas/catalogue/objets';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { paParMatiereA } from './items/usure';
import { wornArmourPoints } from './items/armure';
import { paNette, pieceEtendue, piecesPorteesA, qualitesEnVigueur } from './pieceDArmure';
import { bouclierQuiCompte, estUnObjetMagique } from './qualities/dispatch';
import { LOCALISATIONS_DE_COUP } from './localisations';
import { mutationArmourBonus } from './corruption';
import { armureOtee, effetsAgissants, traitsAgissants } from './suspension';
export type { ArmourBypass };

/** L'instance `t` est-elle celle d'un Trait à PA (`parLocalisation` au catalogue) ? LDB 85 l.37-39 */
export const estUnTraitDArmure = (t: Pick<TraitInstance, 'id'>, cat: Catalogue = catalogueDuProcessus()): boolean =>
  !!entreeDe('traits', t.id, cat)?.parLocalisation;

/** LDB 46 l.153 ; #1463 */
export interface SourceDArmure { pa: number; matiere: MatiereDArmure | undefined; portee: boolean }

/** Ce que lisent les PA d'un porteur : son armure, ses Traits, ses mutations, et ce qui la lui ôte (`armureOtee`). */
type PorteurDArmure = Pick<Combatant, 'armour' | 'traits' | 'mutations' | 'activeEffects' | 'passifsProjetes'>;

/** LDB 63 l.13 ; LDB 85 l.39 ; CRB 087 l.89 ; #1463 ; #6986 */
export function sourcesDArmureA(c: Combatant, loc: HitLocation, cat: Catalogue = catalogueDuProcessus()): SourceDArmure[] {
  const pieces = piecesPorteesA(c, loc, cat).flatMap((i) => paParMatiereA(pieceEtendue(c.items, i, cat), loc, cat).map((p): SourceDArmure => ({ ...p, portee: true })));
  return [...pieces, ...sourcesDuTraitA(c, loc, cat).filter((s) => s.pa > 0 && !(s.portee && armureOtee(c)))];
}

/** Les PA du bouclier qui compte pour `c` (`bouclierQuiCompte`), 0 sans lui. CRB 021 l.592 ; CRB 087 l.34 */
export function paDuBouclier(c: Pick<Combatant, 'weapons' | 'bouclierAFrappe' | 'items'>, cat: Catalogue = catalogueDuProcessus()): number {
  return bouclierQuiCompte(c, undefined, 'melee', cat)?.pa ?? 0;
}

/** Les PA PORTÉS par `c`, sommés sur ses Localisations : ceux de `armourPhysiqueAt` hors l'armure du Trait qui n'est pas
 *  portée (`SourceDArmure.portee`). Lustria 53 l.73 ; LDB 85 l.39 */
export const paPortes = (c: PorteurDArmure, cat: Catalogue = catalogueDuProcessus()): number => paUnParUn(c, cat).length;

/** La Localisation de chaque PA porté par `c`, un par un. HEPG 42 l.35 */
export const paUnParUn = (c: PorteurDArmure, cat: Catalogue): HitLocation[] => (armureOtee(c) ? [] : LOCALISATIONS_DE_COUP.flatMap((loc) => {
  const portees = sourcesDuTraitA(c, loc, cat).filter((s) => s.portee);
  return Array<HitLocation>((c.armour?.[loc] ?? 0) + sommeDesPA(portees)).fill(loc);
}));

/** La somme des PA de `sources`. */
export const sommeDesPA = (sources: readonly SourceDArmure[]): number => sources.reduce((n, s) => n + s.pa, 0);

/** Une couche d'armure de Trait à une Localisation : l'instance qui la donne, et sa source. */
interface CoucheDeTrait { trait: TraitInstance; source: SourceDArmure }

/** Les couches que les Traits de `c` donnent à `loc`, de l'extérieure à l'intérieure, la peau la dernière : une par matière,
 *  la plus haute ; de deux armures de tout le corps dont l'une double l'autre (`matieresDoublees`), la plus haute seule.
 *  LDB 63 l.72 ; LDB 85 l.39 ; CRB 087 l.26, l.89 ; CRB 106 l.107-111 ; #7378 */
function couchesDeTraitA(c: Pick<Combatant, 'traits'>, loc: HitLocation, cat: Catalogue): CoucheDeTrait[] {
  const couches: CoucheDeTrait[] = [];
  const rang = ({ matiere, portee }: SourceDArmure): number => (portee ? coucheDeLaMatiere(matiere!, cat) : matiere === undefined ? -1 : -2);
  const doublee = (a: CoucheDeTrait, b: CoucheDeTrait): boolean => !a.trait.parLocalisation && !b.trait.parLocalisation
    && a.source.matiere !== undefined && b.source.matiere !== undefined && matieresDoublees(b.source.matiere, cat).has(a.source.matiere);
  const candidates = traitsAgissants(c).filter((t) => estUnTraitDArmure(t, cat)).map((trait): CoucheDeTrait => ({
    trait, source: { pa: paNetsDuTrait(trait, loc), matiere: trait.matiere, portee: trait.matiere !== undefined && trait.matiere !== 'peau' },
  })).sort((a, b) => b.source.pa - a.source.pa || rang(b.source) - rang(a.source));
  for (const x of candidates) {
    if (!couches.some((y) => y.source.matiere === x.source.matiere || doublee(x, y) || doublee(y, x))) couches.push(x);
  }
  return couches.sort((a, b) => rang(b.source) - rang(a.source));
}

/** Les sources d'armure des Traits de `c` à `loc` (`couchesDeTraitA`). LDB 85 l.39 ; #1463 */
export const sourcesDuTraitA = (
  c: Pick<Combatant, 'traits'>,
  loc: HitLocation,
  cat: Catalogue = catalogueDuProcessus(),
): SourceDArmure[] => couchesDeTraitA(c, loc, cat).map((x) => x.source);

function paNetsDuTrait(trait: TraitInstance, loc: HitLocation): number {
  const indice = trait.parLocalisation?.[loc] ?? trait.value ?? 0;
  return Math.max(0, indice - (trait.usure?.[loc] ?? 0));
}

/** PA de la Localisation hors effets `apAll` et `apAt`. */
export function armourPhysiqueAt(
  c: PorteurDArmure,
  loc: HitLocation,
  cat: Catalogue = catalogueDuProcessus(),
): number {
  if (armureOtee(c)) return mutationArmourBonus(c, loc) + sommeDesPA(sourcesDuTraitA(c, loc, cat).filter((s) => !s.portee));
  return (c.armour?.[loc] ?? 0) + sommeDesPA(sourcesDuTraitA(c, loc, cat));
}

/** Use d'un PA la couche de Trait la plus extérieure de `c` à `loc` à qui il en reste, de matière `matiere` si l'appelant en
 *  désigne une ; faux sans elle. LDB 63 l.19, l.30 ; LDB 85 l.39 */
export function userLePADuTrait(c: Combatant, loc: HitLocation, cat: Catalogue = catalogueDuProcessus(), matiere?: MatiereDArmure): boolean {
  const trait = couchesDeTraitA(c, loc, cat).find(({ source: s }) => s.pa > 0 && (matiere === undefined || s.matiere === matiere))?.trait;
  if (!trait) return false;
  const use = { ...trait, usure: { ...trait.usure, [loc]: (trait.usure?.[loc] ?? 0) + 1 } };
  c.traits = c.traits?.map((t) => (t === trait ? use : t));
  return true;
}

/** Somme des PA à `loc` dont la matière CONNUE satisfait `pred` ; une matière inconnue n'est retenue par aucun
 *  lecteur. */
function typedAPAt(c: Combatant, loc: HitLocation, pred: (m: MatiereDArmure) => boolean, cat: Catalogue): number {
  return sommeDesPA(sourcesDArmureA(c, loc, cat).filter((s) => s.matiere !== undefined && pred(s.matiere)));
}

/** PA de l'armure portée de matière `matiere` à `loc`. ADE3 80 l.15 ; ADE3 84 l.7 */
export const armurePorteeDe = (c: Combatant, loc: HitLocation, matiere: MatiereDArmure, cat: Catalogue): number =>
  (armureOtee(c) ? 0 : typedAPAt(c, loc, (m) => m === matiere, cat));

/** PA MÉTALLIQUES à `loc`. */
export const metalAPAt = (c: Combatant, loc: HitLocation, cat: Catalogue = catalogueDuProcessus()): number =>
  typedAPAt(c, loc, (m) => m === 'metal', cat);

/** PA de matière connue autre que le métal, à `loc`. */
export const nonMetalTypedAPAt = (c: Combatant, loc: HitLocation, cat: Catalogue = catalogueDuProcessus()): number =>
  typedAPAt(c, loc, (m) => m !== 'metal', cat);

/** Ce que l'armure lit de l'arme dont elle mitige le coup ; un type ou une matière qu'elle ne dit pas ne retient aucun PA réservé. */
export type ArmeMitigee = Partial<Pick<Weapon, 'type' | 'matiere'>>;

/** Les PA que porte un effet, ou l'op `ap` d'une aura subie. */
type PADEffet = Pick<ActiveEffect, 'apAll' | 'apAt' | 'apContre' | 'apNonCumules'>;

/** Les PA que les auras projettent sur `c` (op `ap` de `passifsProjetes`). HEPG 46 l.155 */
const paDesAuras = (c: Pick<Combatant, 'passifsProjetes'>): PADEffet[] => (c.passifsProjetes ?? []).flatMap(({ op }) => (op.op === 'ap' && typeof op.amount === 'number'
  ? [{ ...(op.localisation ? { apAt: { [op.localisation]: op.amount } } : { apAll: op.amount }), ...(op.attackType || op.matiere ? { apContre: { ...(op.attackType ? { type: op.attackType } : {}), ...(op.matiere ? { matiere: op.matiere } : {}) } } : {}), apNonCumules: op.nonCumules }] : []));

/** Les effets actifs et les auras subies dont les PA valent contre `attaque` : ceux de tout type, et ceux réservés à son type ou à sa matière (`apContre`).
 *  LDB 48 l.134 ; CRB 071 l.229 */
export const effetsDArmureContre = (c: Pick<Combatant, 'activeEffects' | 'passifsProjetes'>, attaque: ArmeMitigee | undefined): PADEffet[] =>
  [...effetsAgissants(c), ...paDesAuras(c)].filter(({ apContre: v }) => !v || (!!attaque && (v.type ?? attaque.type) === attaque.type && (v.matiere ?? attaque.matiere) === attaque.matiere));

/** Les attaques auxquelles un effet de `c` réserve ses PA (`apContre`), chacune une fois. LDB 48 l.134 ; #6157 */
export const attaquesDesPAReserves = (c: Pick<Combatant, 'activeEffects' | 'passifsProjetes'>): ArmeMitigee[] =>
  [...new Map([...effetsAgissants(c), ...paDesAuras(c)].flatMap(({ apContre: v }) => (v ? [[`${v.type}/${v.matiere}`, v] as const] : []))).values()];

/** Ce que le plus fort des effets `apNonCumules` ajoute aux PA portés à `loc` : son excédent sur eux. HEPG 42 l.49 */
export const excedentDePA = (c: Combatant, loc: HitLocation, attaque: ArmeMitigee | undefined, cat: Catalogue): number =>
  Math.max(0, ...effetsDArmureContre(c, attaque).filter((e) => e.apNonCumules).map((e) => (e.apAll ?? e.apAt?.[loc] ?? 0) - armourPhysiqueAt(c, loc, cat)));

/** PA magiques à `loc` portés par les effets actifs `apAll` qui valent contre `attaque`. */
const magicAPOf = (c: Combatant, loc: HitLocation, attaque: ArmeMitigee | undefined, cat: Catalogue): number =>
  Math.max(0, effetsDArmureContre(c, attaque).reduce((s, e) => s + (e.apNonCumules ? 0 : e.apAll ?? 0), 0)) + excedentDePA(c, loc, attaque, cat);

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
 *  d'un bouclier magique que le coup oppose. ADE II 21 l.139, l.347, l.383 ; RM 31 l.33 */
export function bypassedAP(
  target: Combatant,
  loc: HitLocation,
  bypass: ArmourBypass | undefined,
  totalAP: number,
  cat: Catalogue = catalogueDuProcessus(),
  attaque?: ArmeMitigee,
  paMagiquesDuCoup = 0,
): number {
  if (!bypass || totalAP <= 0) return 0;
  if (bypass === 'all') return totalAP;
  if (typeof bypass === 'number') return Math.min(totalAP, Math.max(0, bypass));
  if (typeof bypass === 'object') return Math.min(totalAP, bypass.nonMetal, nonMetalTypedAPAt(target, loc, cat)); // DPG 21 l.91
  if (bypass === 'metal') return Math.min(totalAP, metalAPAt(target, loc, cat));
  if (bypass === 'nonMagic' || bypass === 'magic') {
    const magiques = Math.min(totalAP, magicAPOf(target, loc, attaque, cat) + paDesPieces(target, loc, (i) => estUnObjetMagique(i, cat), cat) + paMagiquesDuCoup);
    return bypass === 'magic' ? magiques : totalAP - magiques;
  }
  // ADE II 21 l.139
  if (bypass === 'pointsFaibles') return Math.min(totalAP, paDesPieces(target, loc, (i) => qualitesEnVigueur(target, i, cat).some((q) => q.caps?.apIgnoredOnImpaleCrit), cat));
  // LDB 62 l.268
  if (bypass === 'nonMetal') return Math.min(totalAP, nonMetalTypedAPAt(target, loc, cat));
  return 0;
}
