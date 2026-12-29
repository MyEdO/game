/**
 * L'équipement : le catalogue et ce qu'il vend, l'encombrement (LDB 61).
 */
import {
  damageString,
  refusDeConsommer,
  objetDuNarratif,
  bandesDe,
  findQualityById,
  findTrappingById,
  gabaritDObjet,
  refLabel,
  testSkillLabel,
  trappingsEnVente,
  trappingsInstanciables,
  prixDAchat,
  toBrass,
  weaponGroups,
  itemsEncumbrance,
  maxEncumbrance,
  totalEncumbrance,
  wornArmourPoints,
  ammoFamily,
  chargeLArme,
  isOffHandEligible,
  isShieldTrapping,
  opposeSansMainSecondaire,
  reachRankOf,
  profilDArmeDuGabarit,
  encumbrancePenalties,
  malusDAgiliteDEncombrement,
  penalitesEnVigueur,
  consommableDe,
  isConsumable,
  attackTestOf,
  combatBaseValue,
  hasWeaponGroupSkill,
  forceDuPorteur,
  effectiveWeaponDamage,
  ZONES_D_ARMURE,
  armourCastDRPenalty,
  domainesPratiques,
  type ArmourPoints,
  type Availability,
  type Catalogue,
  type Combatant,
  type GabaritDObjet,
  type ItemInstance,
  type Jeu,
  type TestDesigne, humanizeRefus,
} from '../../../../src/noyau';
export {
  equipConflicts, gabaritDObjet, isWearable, AVAILABILITIES as DISPONIBILITES,
  type Availability as Disponibilite, type GabaritDObjet,
} from '../../../../src/noyau';

/** L'armure d'une pièce (`armure-regles-rapides`) que l'objet `trappingId` est, ou la plus petite dans laquelle il se lit (`bandesDe`) ;
 *  `undefined` hors de l'option, et pour une armure de monture ou ce qui n'est pas une armure. LDB 63 l.97 ; #4208 */
export const armureRapideDe = (trappingId: string): string | undefined => bandesDe(trappingId)[0]?.id;

/** Les pièces d'armure telles qu'elles se lisent une fois revêtues. */
const piecesRevetues = (pieces: readonly GabaritDObjet[]): GabaritDObjet[] =>
  pieces.map((p) => ({ ...p, equipped: true }));

/** Les DR qu'un lanceur de Magie des Arcanes perdrait à ses Tests d'Incantation s'il portait les pièces `pieces` à la
 *  place de toute son armure, 0 pour qui n'en est pas un. LDB 46 l.150-152 ; CRB 070 l.143 */
export function drPerdusSousLesPieces(c: Combatant, pieces: readonly GabaritDObjet[]): number {
  const [domaine] = domainesPratiques(c);
  return domaine === undefined ? 0 : armourCastDRPenalty(c, domaine, piecesRevetues(pieces));
}

/** Un objet que le catalogue vend : sa catégorie, sa Disponibilité, et s'il se consomme (`isConsumable`). */
export interface ObjetEnRayon { id: string; categorie: string; disponibilite: Availability; consommable: boolean }
/** Les objets que le noyau offre au joueur (`trappingsEnVente`) qui ont une Disponibilité du livre et un prix
 *  (`prixDAchat`). */
export function objetsEnRayon(): ObjetEnRayon[] {
  return trappingsEnVente().flatMap((t) => {
    const prix = prixDAchat(t.id);
    if (!t.availability || t.availability === 'ND' || !prix || !toBrass(prix)) return [];
    return [{ id: t.id, categorie: t.categorie, disponibilite: t.availability, consommable: isConsumable({ trappingId: t.id }, findTrappingById) }];
  });
}

/** La munition que reçoit chaque arme à distance du catalogue : la première que sa fiche nomme, sinon celle que
 *  `parFamille` donne à sa famille (`ammoFamily`), si elle la charge (`chargeLArme`) ; `null` pour une arme qui
 *  s'utilise seule. Une arme dont aucune munition n'est connue est absente. LDB 62 l.131 */
export function munitionsDesArmes(parFamille: Readonly<Record<string, string>>): Record<string, string | null> {
  const groupe = (id: string) => findTrappingById(id)?.subType?.id;
  return Object.fromEntries(trappingsInstanciables().filter((t) => t.categorie === 'distance').flatMap((t): [string, string | null][] => {
    const famille = ammoFamily(groupe(t.id));
    const m = t.munitions?.[0] ?? (famille ? parFamille[famille] : undefined);
    if (!m) return t.munitions?.length || famille ? [] : [[t.id, null]];
    return chargeLArme(findTrappingById, { trappingId: m, subType: groupe(m) }, { trappingId: t.id, subType: groupe(t.id) }) ? [[t.id, m]] : [];
  }));
}

/** L'objet `it` peut-il se tenir en main secondaire (`isOffHandEligible`) ? LDB 14 l.138 */
export const tenableEnMainSecondaire = (it: ItemInstance): boolean => isOffHandEligible(it);

/** Libellé d'un Groupe d'armes (`weaponGroups.json`). */
export const nomDeGroupe = (id: string): string => weaponGroups.find((g) => g.id === id)?.label ?? id;

/** Ce que le catalogue dit d'un objet : libellé, catégorie, Groupe, Encombrement, et pour une arme ses Dégâts, ses
 *  mains, son allonge ou sa portée, si c'est un Bouclier (LDB 62 l.33-35) et si son Groupe oppose sans malus de main secondaire (LDB 62 l.151), pour une armure ses PA et les zones qu'elle
 *  couvre, et ses qualités. Son prix se lit au marchand (`prixDAchat`). */
export interface ArticleDuCatalogue { label: string; categorie?: string; groupe?: string; enc: number; degats?: string; mains?: number; allonge?: string; portee?: number; bouclier?: true; opposeSansMainSecondaire?: true; pa?: number; zones?: string; qualites: Qualite[] }
export function articleDuCatalogue(id: string): ArticleDuCatalogue {
  const t = findTrappingById(id);
  return {
    label: t?.label ?? id, ...(t ? { categorie: t.categorie } : {}), ...(t?.subType ? { groupe: t.subType.id } : {}), enc: Number(t?.enc ?? 0),
    ...(t?.damage ? { degats: damageString(t.damage) } : {}),
    ...(t?.hands ? { mains: Number(t.hands) } : {}), ...(t?.reach ? { allonge: String(t.reach) } : {}), ...(typeof t?.range === 'number' ? { portee: t.range } : {}),
    ...(isShieldTrapping(id) ? { bouclier: true as const } : {}), ...(opposeSansMainSecondaire(t?.subType?.id) ? { opposeSansMainSecondaire: true as const } : {}), ...(t?.pa ? { pa: Number(t.pa) } : {}), ...(t?.localisation ? { zones: String(t.localisation) } : {}),
    qualites: qualitesDites((t?.qualities ?? []) as { id: string; value?: number }[]),
  };
}

/** Une qualité d'objet telle que le livre la dit (`qualities.json`), ou une pénalité de port renvoyant à sa Compétence
 *  (`skills`) : l'entrée qu'elle nomme, son nom, Indice compris, et si c'est un Défaut. */
export interface Qualite { categorie: 'qualities' | 'skills'; id: string; nom: string; defaut: boolean }
export const qualitesDites = (qs: readonly { id: string; value?: number }[]): Qualite[] =>
  qs.map((q) => {
    const d = findQualityById(q.id);
    const nom = refLabel('qualities', { id: q.id });
    return { categorie: 'qualities' as const, id: q.id, nom: q.value == null ? nom : `${nom} (${q.value})`, defaut: d?.polarite === 'defaut' };
  });

/** `maitrise` : une Spécialisation couvre le Groupe de l'arme sans lui faire perdre de qualité ni peser sur le DR
 *  (`hasWeaponGroupSkill`). LDB 62 l.139 ; LDB 62 l.180-192 */
export interface Maniement { attaque: number; designe: TestDesigne; test: string; maitrise: boolean; degats: number; rangDAllonge: number | null }
/** L'arme `id` du catalogue entre les mains de `c`, sous le catalogue de la partie `cat` : la valeur, la désignation et le nom de son Test d'attaque, si sa Compétence
 *  couvre le Groupe de l'arme, ses Dégâts au Bonus de Force du porteur, le rang de son allonge. LDB 09 l.44 */
export function maniement(c: Combatant, id: string, cat: Catalogue): Maniement {
  const arme = profilDArmeDuGabarit(gabaritDObjet(id)!);
  const genre = arme.type === 'distance' ? 'distance' : 'melee';
  const ctx = { cat };
  const designe = attackTestOf(c, arme, genre, ctx);
  return {
    attaque: combatBaseValue(c, genre, arme, ctx), designe, test: testSkillLabel(designe), maitrise: hasWeaponGroupSkill(c, arme, genre, ctx.cat),
    degats: effectiveWeaponDamage(arme, forceDuPorteur(c)), rangDAllonge: reachRankOf(arme.reach),
  };
}

/** Des Points d'Armure par localisation, par zone d'armure. */
const parZone = (a: ArmourPoints): { zone: string; pa: number }[] => ZONES_D_ARMURE.map((z) => ({ zone: z.label, pa: Math.max(...z.locs.map((l) => a[l])) }));
/** Les Points d'Armure que porte `c`, par zone d'armure. */
export const protection = (c: Combatant): { zone: string; pa: number }[] => parZone(c.armour);
/** Les Points d'Armure des pièces `pieces` revêtues ensemble (`wornArmourPoints`), par zone d'armure. */
export const protectionDesPieces = (pieces: readonly GabaritDObjet[]): { zone: string; pa: number }[] => parZone(wornArmourPoints(piecesRevetues(pieces)));
/** L'Encombrement des pièces `pieces` revêtues ensemble (`itemsEncumbrance`). LDB 61 l.21 */
export const encombrementDesPieces = (pieces: readonly GabaritDObjet[]): number => itemsEncumbrance(piecesRevetues(pieces));
/** Les qualités des pièces `pieces` revêtues ensemble (`qualitesDites`), chacune une fois, suivies de leurs pénalités de
 *  port, une par Compétence, au total que le noyau compte (`penalitesEnVigueur`). LDB 63 l.12, l.92 ; CRB 087 l.85 */
export function qualitesDesPieces(pieces: readonly GabaritDObjet[]): Qualite[] {
  const brutes = pieces.flatMap((p) => p.qualities ?? []);
  const qualites = qualitesDites(brutes.filter((q, i) => brutes.findIndex((x) => x.id === q.id && x.value === q.value) === i));
  const parCompetence = new Map<string, { value: number; unite: string }>();
  for (const e of penalitesEnVigueur({ items: piecesRevetues(pieces) })) {
    const t = parCompetence.get(e.competence.id) ?? { value: 0, unite: e.unite };
    parCompetence.set(e.competence.id, { ...t, value: t.value + e.value });
  }
  return [...qualites, ...[...parCompetence].map(([id, t]) => ({
    categorie: 'skills' as const, id, nom: `${t.value}${t.unite === 'dr' ? ' DR' : ' %'} en ${refLabel('skills', { id })}`, defaut: true,
  }))];
}

/** Le refus d'utiliser l'objet `uid`, lu dans la partie courante. */
export function refusDUsage(s: Jeu & { readonly catalogue?: Catalogue }, c: Combatant, uid: string): string | null {
  const it = c.items?.find((i) => i.uid === uid);
  const flux = it && consommableDe(it, objetDuNarratif(s.campaignNarratif));
  return !it || !flux ? 'Rien à utiliser.' : humanizeRefus(refusDeConsommer(s, c, it, flux), s.catalogue);
}

/** Encombrement porté et capacité sans pénalité (BF + BE). LDB 61 */
export const encombrement = (c: Combatant): { porte: number; capacite: number; mouvement: number; agilite: number; immobile: boolean } => {
  const p = encumbrancePenalties(c);
  return { porte: totalEncumbrance(c), capacite: maxEncumbrance(c), mouvement: p.movePenalty ?? 0, agilite: malusDAgiliteDEncombrement(c), immobile: p.immobile };
};
