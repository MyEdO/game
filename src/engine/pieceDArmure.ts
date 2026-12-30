/** LDB 63 l.19-21 ; ADE II 04 l.343-371 ; DPG 33 l.19, 34 l.119 */
import type { Combatant, HitLocation, ItemInstance, Main, WeaponLoadout } from './types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { groupeDeLArme } from '../data/schemas/catalogue/objets';
import { memoParIdentite } from '../lib/memoParIdentite';
import type { QualityCapabilities } from '../data/schemas/defs/objets/qualities';
import { refKey } from './careerSlots';
import { LOCALISATIONS_DE_COUP } from './localisations';
import { D10_AU_MOINS, sauveDe, type CoupASauver, type SeuilDeSauvegarde, type SourceDeSauvegarde } from './traits/dispatch';
import { armureOtee } from './suspension';
import { resolveQualities, type QualityCarrier, type ResolvedQuality } from './qualities/dispatch';
import {
  estAuFourreau,
  isHeld,
} from './weaponLoad';

type Porteur = { items?: readonly ItemInstance[]; weapons?: readonly { uid?: string; hand?: Main }[] } & { readonly [K in 'activeEffects' | 'passifsProjetes']?: Readonly<Combatant[K]> };
type Piece = QualityCarrier & Pick<ItemInstance, 'pa' | 'usure'>;

/** Les PA de la pièce neuve : ceux de sa fiche et la variation de ses Qualités (`paDelta`). SEULE somme des PA d'une
 *  pièce. LDB 63 l.19 ; ADE II 04 l.343 */
export function paDeLaPiece(it: QualityCarrier & Pick<ItemInstance, 'pa'>, cat: Catalogue = catalogueDuProcessus()): number {
  return it.pa ? resolveQualities(it, cat).reduce((n, { caps }) => n + (caps?.paDelta ?? 0), it.pa) : 0;
}

/** PA d'une pièce d'armure à `loc`, nette des Dégâts subis à cet Emplacement. LDB 63 l.19 */
export function paNette(it: Piece, loc: HitLocation, cat: Catalogue = catalogueDuProcessus()): number {
  return Math.max(0, paDeLaPiece(it, cat) - (it.usure?.[loc] ?? 0));
}

/** Les dons que plusieurs objets font au même porteur, chacun gardé chez le seul objet qui le porte en plus d'exemplaires, le
 *  premier à égalité : une liste par objet, dans l'ordre reçu. SEULE règle de cumul entre objets. DPG 33 l.19 */
export function donsRetenus<T>(objets: readonly (readonly T[])[], cle: (don: T) => unknown): T[][] {
  const retenu = new Map<unknown, { rang: number; exemplaires: number }>();
  objets.forEach((dons, rang) => {
    const comptes = new Map<unknown, number>();
    for (const d of dons) comptes.set(cle(d), (comptes.get(cle(d)) ?? 0) + 1);
    for (const [k, exemplaires] of comptes) if (exemplaires > (retenu.get(k)?.exemplaires ?? 0)) retenu.set(k, { rang, exemplaires });
  });
  return objets.map((dons, rang) => dons.filter((d) => retenu.get(cle(d))?.rang === rang));
}

/** Les genres de rune que chaque pièce du catalogue reçoit par extension (`runique.etendueA`). DPG 34 l.119 */
const genresEtendus = memoParIdentite((cat: Catalogue): ReadonlyMap<string, readonly string[]> => {
  const parPiece = new Map<string, string[]>();
  for (const { id, runique } of collectionDuCatalogue('artefacts', cat)) for (const piece of runique?.etendueA ?? []) parPiece.set(piece, [...(parPiece.get(piece) ?? []), id]);
  return parPiece;
});

/** La pièce `it` telle que la portent les `items` de son porteur : elle-même, ou sa copie aux runes qu'une autre pièce portée
 *  lui étend (`genresEtendus`). DPG 34 l.119 */
export function pieceEtendue<I extends Piece & Pick<ItemInstance, 'trappingId' | 'equipped' | 'destroyed'>>(items: readonly I[] | undefined, it: I, cat: Catalogue): I {
  const genres = it.trappingId && it.equipped ? genresEtendus(cat).get(it.trappingId) : undefined;
  if (!genres) return it;
  const runes = (p: I) => resolveQualities(p, cat).filter(({ data }) => data?.rune && data.artefacts?.some((g) => genres.includes(g))).map((q) => q.instance);
  const autres = (items ?? []).filter((p) => p.equipped && !p.destroyed && p.trappingId !== it.trappingId).map(runes);
  if (!autres.some((r) => r.length)) return it;
  const propres = runes(it);
  return { ...it, qualities: [...it.qualities.filter((q) => !propres.includes(q)), ...donsRetenus([propres, ...autres], (q) => refKey(q.id, q.arg)).flat()] };
}

/** La pièce d'armure `i` est-elle utilisable à `loc` : PA nette ≥ 0 à cet Emplacement. LDB 63 l.19, l.21 */
export function armureUtilisableA(i: Piece & Pick<ItemInstance, 'destroyed'>, loc: HitLocation, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !i.destroyed && paDeLaPiece(i, cat) - (i.usure?.[loc] ?? 0) >= 0;
}

/** La pièce d'armure `i` est-elle utilisable à l'un de ses Emplacements ? LDB 63 l.21, l.64 */
export function armureUtilisable(i: ItemInstance, cat: Catalogue = catalogueDuProcessus()): boolean {
  return (i.locs ?? []).some((l) => armureUtilisableA(i, l, cat));
}

/** Pièces d'armure équipées et utilisables qui protègent `loc`, aucune chez qui les a ôtées (`armureOtee`). */
export function piecesPorteesA(c: Porteur, loc: HitLocation, cat: Catalogue = catalogueDuProcessus()): ItemInstance[] {
  if (armureOtee(c)) return [];
  return (c.items ?? []).filter((i) => i.equipped && i.kind === 'armor' && (i.pa ?? 0) > 0 && !!i.locs?.includes(loc) && armureUtilisableA(pieceEtendue(c.items, i, cat), loc, cat));
}

/** Les Qualités de l'objet `it` qui agissent chez son porteur `c` : toutes, hors celles d'une armure à porter complète
 *  (`armureComplete`) dont les pièces portées ne couvrent pas toutes les Localisations. ADE II 04 l.353, l.365 */
export function qualitesEnVigueur(c: Porteur, it: ItemInstance, cat: Catalogue = catalogueDuProcessus()): ResolvedQuality[] {
  const piece = pieceEtendue(c.items, it, cat);
  const qualites = resolveQualities(piece, cat);
  const complete = (id: string): boolean =>
    LOCALISATIONS_DE_COUP.every((loc) => piecesPorteesA(c, loc, cat).some((p) => resolveQualities(pieceEtendue(c.items, p, cat), cat).some((q) => q.id === id)));
  const dormantes = qualites.filter((q) => q.caps?.armureComplete && !complete(q.id)).map((q) => q.id);
  return dormantes.length ? resolveQualities({ ...piece, removedQualities: dormantes }, cat) : qualites;
}

/** Ce que porte un porteur : ses objets, ses sets, et les armes du set actif, qui disent lesquels il tient (`isHeld`). */
export type PorteurDObjets = Porteur & { loadouts?: readonly WeaponLoadout[] };

type QualiteDuCatalogue = EntreeDuDataset<'qualities'>;

/** Lit si un objet a, en propre ou de famille, une Qualité que `retient` garde, ou qui en confère une (`confere`).
 *  ADE II 04 l.171, l.212, l.216 */
export function lecteurDeQualites(retient: (q: QualiteDuCatalogue) => boolean): (it: QualityCarrier, cat: Catalogue) => boolean {
  const retenues = memoParIdentite((cat: Catalogue): { ids: ReadonlySet<string>; groupes: ReadonlySet<string> } => {
    const qualites = collectionDuCatalogue('qualities', cat);
    const directes = new Set(qualites.filter(retient).map((q) => q.id));
    const conferees = (q: QualiteDuCatalogue) => [...(q.confere ?? []), ...(q.selonLObjet ?? []).flatMap((c) => c.confere ?? [])];
    const ids = new Set([...directes, ...qualites.filter((q) => conferees(q).some((x) => directes.has(x.id))).map((q) => q.id)]);
    return { ids, groupes: new Set(collectionDuCatalogue('weaponGroups', cat).filter((g) => g.qualities?.some((q) => ids.has(q.id))).map((g) => g.id)) };
  });
  return (it, cat) => {
    const { ids, groupes } = retenues(cat);
    if (it.qualities?.some((q) => ids.has(q.id))) return true;
    const groupe = groupes.size ? groupeDeLArme(it, cat) : undefined;
    return !!groupe && groupes.has(groupe);
  };
}

/** L'objet agit-il au fourreau ou au sac par une Qualité à portée (`agit`) ? ADE II 04 l.171, l.212 */
const agitHorsDuPort = lecteurDeQualites((q) => q.agit !== undefined);

/** Les Qualités de l'objet `it` qui agissent sur `c` : toutes celles en vigueur s'il le porte ou le tient (`isHeld`), sinon
 *  celles que leur portée (`agit`) sert encore, au fourreau ou au sac. ADE II 04 l.171, l.212 */
export function qualitesQuiServent(c: PorteurDObjets, it: ItemInstance, cat: Catalogue = catalogueDuProcessus()): ResolvedQuality[] {
  if (isHeld(c, it)) return qualitesEnVigueur(c, it, cat);
  if (!agitHorsDuPort(it, cat)) return [];
  const rangee = estAuFourreau(c, it.uid);
  return resolveQualities(it, cat).filter(({ data }) => data?.agit === 'sac' || (rangee && data?.agit === 'fourreau'));
}

/** Les capacités en vigueur des pièces portées à `loc`. ADE II 04 l.353 */
export const capacitesDeLArmureA = (c: Porteur, loc: HitLocation, cat: Catalogue = catalogueDuProcessus()): QualityCapabilities[] =>
  piecesPorteesA(c, loc, cat).flatMap((i) => qualitesEnVigueur(c, i, cat).flatMap((q) => q.caps ?? []));

/** Les objets que `c` tient ou porte en service (`isHeld`), hors les pièces d'armure. */
const objetsTenus = (c: Porteur): ItemInstance[] => (c.items ?? []).filter((i) => isHeld(c, i) && !i.destroyed && i.kind !== 'armor');

/** Le DR que `c` gagne à dissiper un Projectile magique : celui du meilleur des objets qu'il tient, et la Qualité qui le donne. ADE II 04 l.395 */
export const drContreLesProjectilesMagiques = (c: Porteur, cat: Catalogue = catalogueDuProcessus()): { objet: ItemInstance; qualite: ResolvedQuality; dr: number } | undefined =>
  objetsTenus(c)
    .flatMap((objet) => qualitesEnVigueur(c, objet, cat).flatMap((q) => (q.caps?.drContreLesProjectilesMagiques
      ? [{ objet, qualite: q, dr: q.caps.drContreLesProjectilesMagiques }] : [])))
    .sort((a, b) => b.dr - a.dr)[0];

/** Le dé qui rattrape contre `c` le coup qui l'a manqué (`coupManqueRattrape`), le plus bas de ses objets ; `undefined` sans.
 *  VDM 12 l.866 */
export const rattrapageDuCoupManque = (c: PorteurDObjets & Pick<Combatant, 'items'>, cat: Catalogue): SeuilDeSauvegarde | undefined =>
  (c.items ?? []).flatMap((it) => qualitesQuiServent(c, it, cat).flatMap(({ id, caps, instance }) => (caps?.coupManqueRattrape
    ? [{ ...D10_AU_MOINS, indice: caps.coupManqueRattrape, source: { kind: 'qualite' as const, id, ...(instance.tue ? { tue: true as const } : {}) }, dome: false }] : [])))
    .sort((a, b) => a.indice - b.indice)[0];

/** Les sauvegardes qu'offrent à `c` les objets qu'il porte contre un coup à `loc` : une pièce d'armure là où elle est
 *  portée, un autre objet partout ; chacune une fois par Qualité. ADE II 04 l.353, l.368, l.370, l.395 */
export function sauvegardesDesObjets(
  c: Porteur, loc: HitLocation, coup: CoupASauver, cat: Catalogue = catalogueDuProcessus(),
): { source: SourceDeSauvegarde; sauvegarde: NonNullable<QualityCapabilities['sauvegarde']> }[] {
  const offertes = new Map([...piecesPorteesA(c, loc, cat), ...objetsTenus(c)].flatMap((i) => qualitesEnVigueur(c, i, cat).flatMap((q) =>
    (q.caps?.sauvegarde && sauveDe(q.caps.sauvegarde, coup) ? [[q.id, { source: { kind: 'qualite', id: q.id, ...(q.instance.tue ? { tue: true as const } : {}) }, sauvegarde: q.caps.sauvegarde }] as const] : []))));
  return [...offertes.values()];
}
