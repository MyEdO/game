/** LDB 63 l.19-21 ; ADE II 04 l.343-371 */
import type { HitLocation, ItemInstance, WeaponLoadout } from './types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { QualityCapabilities } from '../data/schemas/defs/qualities';
import { LOCALISATIONS_DE_COUP } from './localisations';
import { resolveQualities, type QualityCarrier, type ResolvedQuality } from './qualities/dispatch';
import { estAuFourreau, isHeld } from './weaponLoad';

type Porteur = { items?: readonly ItemInstance[] };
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

/** La pièce d'armure `i` est-elle utilisable à `loc` : PA nette ≥ 0 à cet Emplacement. LDB 63 l.19, l.21 */
export function armureUtilisableA(i: Piece & Pick<ItemInstance, 'destroyed'>, loc: HitLocation, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !i.destroyed && paDeLaPiece(i, cat) - (i.usure?.[loc] ?? 0) >= 0;
}

/** La pièce d'armure `i` est-elle utilisable à l'un de ses Emplacements ? LDB 63 l.21, l.64 */
export function armureUtilisable(i: ItemInstance, cat: Catalogue = catalogueDuProcessus()): boolean {
  return (i.locs ?? []).some((l) => armureUtilisableA(i, l, cat));
}

/** Pièces d'armure équipées et utilisables qui protègent `loc`. */
export function piecesPorteesA(c: Porteur, loc: HitLocation, cat: Catalogue = catalogueDuProcessus()): ItemInstance[] {
  return (c.items ?? []).filter((i) => i.equipped && i.kind === 'armor' && (i.pa ?? 0) > 0 && !!i.locs?.includes(loc) && armureUtilisableA(i, loc, cat));
}

/** Les Qualités de l'objet `it` qui agissent chez son porteur `c` : toutes, hors celles d'une armure à porter complète
 *  (`armureComplete`) dont les pièces portées ne couvrent pas toutes les Localisations. ADE II 04 l.353, l.365 */
export function qualitesEnVigueur(c: Porteur, it: ItemInstance, cat: Catalogue = catalogueDuProcessus()): ResolvedQuality[] {
  const qualites = resolveQualities(it, cat);
  const complete = (id: string): boolean =>
    LOCALISATIONS_DE_COUP.every((loc) => piecesPorteesA(c, loc, cat).some((p) => resolveQualities(p, cat).some((q) => q.id === id)));
  const dormantes = qualites.filter((q) => q.caps?.armureComplete && !complete(q.id)).map((q) => q.id);
  return dormantes.length ? resolveQualities({ ...it, removedQualities: dormantes }, cat) : qualites;
}

type PorteurDObjets = Porteur & { weapons?: readonly { uid?: string }[]; loadouts?: readonly WeaponLoadout[] };

/** Les Qualités de l'objet `it` qui servent `c` : toutes celles en vigueur s'il le porte ou le tient (`isHeld`), celles
 *  `auFourreau` d'une arme rangée. ADE II 04 l.212 */
export function qualitesQuiServent(c: PorteurDObjets, it: ItemInstance, cat: Catalogue = catalogueDuProcessus()): ResolvedQuality[] {
  if (isHeld(c, it)) return qualitesEnVigueur(c, it, cat);
  return estAuFourreau(c, it.uid) ? resolveQualities(it, cat).filter((q) => q.data?.auFourreau) : [];
}

/** Les Qualités des objets qui servent `c` (`qualitesQuiServent`), chacune une fois, ses ops de chaque objet réunies.
 *  LDB 60 l.54 ; CRB 084 l.47 ; ADE II 04 l.212, l.216 */
export function qualitesPortees(c: PorteurDObjets, cat: Catalogue = catalogueDuProcessus()): ResolvedQuality[] {
  const lues = new Map<string, ResolvedQuality>();
  for (const it of c.items ?? []) for (const q of qualitesQuiServent(c, it, cat)) {
    const deja = lues.get(q.id);
    lues.set(q.id, deja ? { ...deja, caps: { ...deja.caps, ...q.caps }, passive: [...new Set([...deja.passive, ...q.passive])] } : q);
  }
  return [...lues.values()];
}

/** Les capacités en vigueur des pièces portées à `loc`. ADE II 04 l.353 */
export const capacitesDeLArmureA = (c: Porteur, loc: HitLocation, cat: Catalogue = catalogueDuProcessus()): QualityCapabilities[] =>
  piecesPorteesA(c, loc, cat).flatMap((i) => qualitesEnVigueur(c, i, cat).flatMap((q) => q.caps ?? []));

/** Les objets que `c` tient ou porte en service, hors les pièces d'armure. */
const objetsTenus = (c: Porteur): ItemInstance[] => (c.items ?? []).filter((i) => i.equipped && !i.destroyed && i.kind !== 'armor');

/** Le DR que `c` gagne à dissiper un Projectile magique : le meilleur des objets qu'il tient. ADE II 04 l.395 */
export const drContreLesProjectilesMagiques = (c: Porteur, cat: Catalogue = catalogueDuProcessus()): number =>
  Math.max(0, ...objetsTenus(c).flatMap((i) => qualitesEnVigueur(c, i, cat).map((q) => q.caps?.drContreLesProjectilesMagiques ?? 0)));

/** Les sauvegardes qu'offrent à `c` les objets qu'il porte contre un coup à `loc` : une pièce d'armure là où elle est
 *  portée, un autre objet partout ; chacune une fois par Qualité. ADE II 04 l.353, l.368, l.370, l.395 */
export function sauvegardesDesObjets(
  c: Porteur, loc: HitLocation, projectileMagique: boolean, cat: Catalogue = catalogueDuProcessus(),
): { id: string; sauvegarde: NonNullable<QualityCapabilities['sauvegarde']> }[] {
  const offertes = new Map([...piecesPorteesA(c, loc, cat), ...objetsTenus(c)].flatMap((i) => qualitesEnVigueur(c, i, cat).flatMap(({ id, caps }) =>
    (caps?.sauvegarde && (!caps.sauvegarde.contre || projectileMagique) ? [[id, caps.sauvegarde] as const] : []))));
  return [...offertes].map(([id, sauvegarde]) => ({ id, sauvegarde }));
}
