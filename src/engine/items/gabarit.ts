import type { Combatant, ItemInstance, ItemKind, Weapon } from '../types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { poolDeSpecs } from '../../data/schemas/catalogue/ids';
import { entreeDuCoeurDe, entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { avecLaQualite, qualityInstance } from '../../data/schemas/catalogue/objets';
import type { TrappingData, TrappingResolver } from '../../data/schemas/trappings.types';
import type { TrappingRef } from '../../data/schemas/grammaire/reference';
import { localisationsDeLoc } from '../classementDeTrait';
import { dansLaSousListe } from '../../data/schemas/grammaire/lectures-d-ids';
import type { RefDesignee } from '../../data/schemas/grammaire/ref';
import { INSTANCIABLE_PAR_ID } from '../../data/schemas/grammaire/sousListes';
import { sujetDeLObjet } from '../remedesDuCommerce';
import type { FabriqueDId } from '../fabriqueDId';
import type { ObjetTenu } from '../faits';
import { dataLabel } from '../../data/schemas/dataLabel';
import type { InventaireDAuteur } from '../../data/schemas/defs-scenes/scene';
import { weaponIdentity, buildWeapon, copierIntrinseques, armeDeLaDonnee } from './arme';
import type { WeaponSpec } from './arme';
import type { ContexteDeNaissanceDObjet } from './naissance';
import { deciderALaNaissance } from './naissance';
import { garanti } from '../../lib/garanti';

/** Le Domaine de Magie auquel l'objet de sorcier `it` est lié (`ItemInstance.spec`), `undefined` sans lien. VDM 72 l.19, VDM 73 l.11 ; CRB 099 l.9 */
export const domaineDeLObjet = (it: Pick<ItemInstance, 'trappingId' | 'spec'>, cat: Catalogue): string | undefined =>
  (estLieAUnDomaine(it, cat) ? it.spec : undefined);

/** L'objet tenu d'un fait d'objet (`FaitDObjet`) : l'arme par son identité (`weaponIdentity`), l'objet d'inventaire par
 *  son trapping, sinon son uid, un artefact au nom tu (`nomTu`) par son uid ; chacun par son libellé à la naissance du fait. */
export function objetTenu(x: Weapon | ItemInstance): ObjetTenu {
  if (x.nomTu !== undefined) return { id: garanti(x.uid, x.trappingId, 'uid d’un artefact au nom tu'), nom: dataLabel(x.label) };
  return 'type' in x ? { id: weaponIdentity(x), nom: dataLabel(x.label) } : { id: x.trappingId ?? x.uid, nom: dataLabel(x.label) };
}

/** Variante ItemInstance (objet d'inventaire) : RÉUTILISE `buildWeapon` pour le cœur (Dégâts, uid,
 *  qualities copiées, défauts) puis ne fait que la bascule `Weapon`→`ItemInstance` (`type`→`kind` + les
 *  champs propres à l'OBJET : enc/equipped/conjured). Utilisé par l'arme INVOQUÉE (op `grantWeapon`) posée
 *  dans un set d'armes dédié. */
export function weaponItem(spec: WeaponSpec & { conjured?: boolean }): ItemInstance {
  const { type, ...rest } = buildWeapon(spec);
  return {
    ...rest,
    kind: type,
    uid: spec.uid,
    enc: 0,
    equipped: false,
    ...(spec.conjured ? { conjured: true } : {}),
  };
}

/** PONT catalogue → runtime : la CATÉGORIE de catalogue (`TrappingData.categorie`) se TRADUIT en
 *  `ItemKind` (`ItemInstance.kind`). Deux vocabulaires distincts, jamais une recopie. */
export function kindOf(categorie: string): ItemKind {
  if (categorie === 'melee') return 'melee';
  if (categorie === 'distance') return 'distance';
  if (categorie === 'armor') return 'armor';
  if (categorie === 'ammunition') return 'ammo';
  return 'misc';
}

/** Le GABARIT d'un objet : tout ce qu'une instance porte, sauf son identité (`uid`). Ce que prend un site qui
 *  LIT un objet sans le faire entrer dans l'état (qualités d'un butin, profil d'une arme de créature, étal,
 *  galerie) : il n'a pas de quoi forger un id. Seul le site qui fait entrer l'objet dans l'état lui en donne
 *  un (`itemFromTrappingById`, `itemFromGive`, `inventaireDesDotations`). #2907 */
export type GabaritDObjet = Omit<ItemInstance, 'uid'>;

/** Les objets locaux gardent leur fiche. Une fiche globale naît sous le seul cœur de la partie (`entreeDuCoeurDe`),
 *  celle d'une armure sous les règles en vigueur, que l'objet porte en état (`armuresSousLesRegles`). ADE3 26 l.5-33 */
export function fichePourLeGabarit(id: string, resolveTrapping: TrappingResolver | undefined, cat: Catalogue): TrappingData | undefined {
  const enVigueur = entreeDe('trappings', id, cat);
  const fiche = resolveTrapping ? resolveTrapping(id) : enVigueur;
  return fiche && fiche === enVigueur && fiche.categorie !== 'armor' ? entreeDuCoeurDe('trappings', id, cat) : fiche;
}

/** Gabarit d'objet depuis le catalogue par son `id` STABLE, PUR. Pose `trappingId` (réf de re-dérivation).
 *  Id inconnu → null (objet hors-base → `customTrapping`). L'entrée RÉSOLUE hors de `INSTANCIABLE_PAR_ID`
 *  lève (`dansLaSousListe`). */
export function gabaritDObjet(
  id: string,
  resolveTrapping: TrappingResolver | undefined = undefined,
  contexte: ContexteDeNaissanceDObjet | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): GabaritDObjet | null {
  const resolu = fichePourLeGabarit(id, resolveTrapping, cat);
  if (!resolu) return null;
  if (!dansLaSousListe(INSTANCIABLE_PAR_ID, resolu))
    throw new Error(`gabaritDObjet: "${resolu.id}" porte un marqueur hors de INSTANCIABLE_PAR_ID (${INSTANCIABLE_PAR_ID.horsMarqueurs.join(', ')}) : pas un objet possédable.`);
  return deciderALaNaissance(gabaritDuCatalogue(resolu), contexte, resolveTrapping, undefined, cat);
}

/** Les unités que porte un objet né d'un lot de la fiche `t` : son paquet pour une munition, qui naît avec ses unités ; une
 *  sinon, le lot (« Épingles (6) ») étant un seul objet. LDB 62 l.113 ; LDB 65 l.19 */
export const unitesDuLot = (t: Pick<TrappingData, 'categorie' | 'packSize'>): number => (kindOf(t.categorie) === 'ammo' ? (t.packSize ?? 1) : 1);

/** Le prix de fiche de l'objet `i` de fiche `t` : celui que sa spécialisation lui fixe (`sujetDeLObjet`), sinon celui
 *  de sa fiche, sinon, des ingrédients d'une potion, celui qu'elle en dit. LECTEUR UNIQUE du prix au sujet. CRB 097 l.15-17 ; VDM 75 l.253 */
export const prixDeFicheDeLObjet = (i: Pick<ItemInstance, 'spec'>, t: Pick<TrappingData, 'id' | 'price' | 'specsSource'>, cat: Catalogue): TrappingData['price'] =>
  sujetDeLObjet(t, i.spec, cat)?.price ?? t.price ?? (t.specsSource === 'potions' ? entreeDe('trappings', i.spec, cat)?.fabrication?.brassage?.ingredients : undefined) ?? null;

/** Projection commune d’une fiche d’objet ou d’engin vers le gabarit du moteur. */
export function gabaritDuCatalogue(fiche: TrappingData): GabaritDObjet {
  const { categorie, localisation, id, label, damage, qualities, pa, enc, desc, subType, weaponGroup, munitions, derivedWeapon, hands, packSize } = fiche;
  const t = structuredClone({ categorie, localisation, id, label, damage, qualities, pa, enc, desc, subType, weaponGroup, munitions, derivedWeapon, hands, packSize }); // #2097
  const kind = kindOf(t.categorie);
  const locs = t.localisation != null ? localisationsDeLoc(t.localisation) : undefined;
  return {
    ...copierIntrinseques({ ...fiche, range: fiche.range ?? null }),
    trappingId: t.id,
    label: t.label,
    kind,
    damage: t.damage ?? undefined, // #379 #339
    qualities: (t.qualities ?? []).map(qualityInstance), // QualityRef[] (donnée) → QualityInstance[] runtime (structuré, frais)
    pa: t.pa ?? undefined,
    locs: locs && locs.length ? locs : undefined,
    enc: typeof t.enc === 'number' ? t.enc : 0, // 'ND' (ateliers) / 'Variable' (arme improvisée) → non-encombrant (0), jamais NaN
    equipped: false,
    desc: t.desc,
    subType: t.subType?.id,
    ...(t.weaponGroup ? { weaponGroup: t.weaponGroup.id } : {}),
    ...(t.munitions?.length ? { defaultAmmo: t.munitions[0] } : {}),
    ...(t.derivedWeapon ? { derivedWeapon: 'id' in t.derivedWeapon ? t.derivedWeapon : armeDeLaDonnee(t.derivedWeapon) } : {}),
    hands: kind === 'melee' || kind === 'distance' ? (t.hands === 2 ? 2 : 1) : undefined, // champ typé (LDB 62)
    qty: kind === 'ammo' ? unitesDuLot(t) : undefined,
  };
}

/** L'objet du gabarit `g` qui ENTRE dans l'état, sous l'uid `uid`. */
export const instanceDuGabarit = (g: GabaritDObjet, uid: string): ItemInstance => ({ uid, ...g });

/** Instance d'objet depuis le catalogue par son `id` STABLE : le gabarit (`gabaritDObjet`) qui entre dans
 *  l'état sous un uid neuf. Id inconnu → null. */
export function itemFromTrappingById(
  id: string,
  idNeuf: FabriqueDId,
  resolveTrapping: TrappingResolver | undefined = undefined,
  contexte: ContexteDeNaissanceDObjet | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): ItemInstance | null {
  const g = gabaritDObjet(id, resolveTrapping, contexte, cat);
  return g ? instanceDuGabarit(g, idNeuf('it')) : null;
}

/** Un objet de l'inventaire d'auteur (`InventaireDAuteur`). */
export type ObjetDAuteur = InventaireDAuteur[string];
/** L'objet d'auteur `v` est-il porté ? */
export const estPorte = (v: ObjetDAuteur): boolean => v === true || (typeof v === 'object' && v.porte === true);
/** L'objet d'auteur `v` au port `porte`, son nombre et sa somme gardés. MyEdO/game#5816 */
export function auPort(v: ObjetDAuteur, porte: boolean): ObjetDAuteur {
  if (typeof v !== 'object') return porte;
  const { porte: _p, ...reste } = v;
  return Object.keys(reste).length ? { ...reste, ...(porte ? { porte: true as const } : {}) } : porte;
}

/**
 * Matérialise une `TrappingRef` RÉSOLUE (`{id, spec?, count?, qualities?}` — après
 * `resolveTrappingChoices`) en objet de sac. COUTURE UNIQUE ref → objet : le catalogue donne les
 * stats (`itemFromTrappingById`), la REF donne ce que la dotation ajoute par-dessus — la
 * spécialisation imprimée entre parenthèses (`ItemInstance.spec`) et les Atouts ATTACHÉS. Le `count`
 * de la ref se lit à `resoudreLesDotations`.
 */
export function itemFromTrappingRef(
  ref: Extract<TrappingRef, { id: string; type?: never }>,
  idNeuf: FabriqueDId,
  resolveTrapping: TrappingResolver | undefined = undefined,
  contexte: ContexteDeNaissanceDObjet | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): ItemInstance | null {
  const g = gabaritDeLaRef(ref, resolveTrapping, contexte, cat);
  return g ? instanceDuGabarit(g, idNeuf('it')) : null;
}

/** L'objet du trapping `id`, à la spécialisation `spec`, tient-il le rôle `role` pour la Compétence `metier` : son
 *  `outillage` le déclare, pour le seul Métier que nomme `spec` quand elle est du registre du trapping (`specsSource`),
 *  sinon pour ceux qu'il liste, tous sans liste. LDB 23 l.74 ; LDB 69 l.5-30 ; CRB 093 l.5-34 */
export function sertLeMetier(
  { id, spec }: { id: string | undefined; spec?: string }, role: NonNullable<TrappingData['outillage']>['role'], metier: RefDesignee, cat: Catalogue = catalogueDuProcessus(),
): boolean {
  const t = entreeDe('trappings', id, cat);
  if (t?.outillage?.role !== role) return false;
  if (spec !== undefined && t.specsSource && poolDeSpecs({ specsSource: t.specsSource }, cat).includes(spec)) return spec === metier.spec;
  return !t.outillage.metiers || t.outillage.metiers.some((x) => x === metier.spec);
}

/** Le gabarit (`GabaritDObjet`) d'une `TrappingRef` résolue : la couture de `itemFromTrappingRef`, sans uid. */
export function gabaritDeLaRef(
  ref: Extract<TrappingRef, { id: string; type?: never }>,
  resolveTrapping: TrappingResolver | undefined,
  contexte: ContexteDeNaissanceDObjet | undefined,
  cat: Catalogue,
): GabaritDObjet | null {
  const it = gabaritSpecialise(ref, resolveTrapping, cat);
  return it && deciderALaNaissance(it, contexte, resolveTrapping, ref.appearance, cat);
}

/** Le gabarit du trapping `ref.id` et ce que la ref qui le donne ajoute par-dessus : sa spécialisation
 *  (`ItemInstance.spec`) et ses Atouts ATTACHÉS, avant l'apparence. Tronc de `gabaritDeLaRef` et de `gabaritDuDon`. */
export function gabaritSpecialise(
  ref: Pick<Extract<TrappingRef, { id: string; type?: never }>, 'spec' | 'qualities'> & { id: string },
  resolveTrapping: TrappingResolver | undefined,
  cat: Catalogue,
): GabaritDObjet | null {
  const it = gabaritDObjet(ref.id, resolveTrapping, undefined, cat);
  if (!it) return null;
  if (ref.spec) it.spec = ref.spec;
  if (ref.qualities?.length) {
    // #657
    it.qualities = ref.qualities.map(qualityInstance).reduce((base, q) => avecLaQualite(base, q, cat), it.qualities ?? []);
  }
  return it;
}

/** La première instance que `c` porte du trapping `trappingId` (lookup par id STABLE), `undefined` sinon. */
export function objetDuTrapping(c: Pick<Combatant, 'items'>, trappingId: string): ItemInstance | undefined {
  return objetsDuTrapping(c, trappingId)[0];
}

/** Les instances de `c` que l'entrée de catalogue `trappingId` décrit, dans l'ordre de ses objets. */
export const objetsDuTrapping = (c: Pick<Combatant, 'items'>, trappingId: string): ItemInstance[] =>
  (c.items ?? []).filter((i) => i.trappingId === trappingId);

/** L'objet `it` se lie-t-il à un Domaine, que porte sa Spécialisation (`trappings.specsSource`) ; sans Spécialisation, il n'est
 *  encore lié à aucun. VDM 72 l.5-7, l.19, VDM 73 l.11 ; CRB 099 l.9 */
export function estLieAUnDomaine(it: Pick<ItemInstance, 'trappingId'>, cat: Catalogue = catalogueDuProcessus()): boolean {
  return entreeDe('trappings', it.trappingId, cat)?.specsSource === 'arcaneDomains';
}

/** Les Vents, en Spécialisations de Focalisation, qui canalisent le Domaine `domaine` (`domains.focalisation`), le sien à
 *  défaut ; aucun sans Domaine. LDB 09 l.44 ; LDB 50 l.43 */
export function canauxDuDomaine(domaine: string | undefined, cat: Catalogue = catalogueDuProcessus()): string[] {
  return domaine === undefined ? [] : entreeDe('domains', domaine, cat)?.focalisation ?? [domaine];
}

/** L'objet lié au Domaine `lie` sert-il le Domaine `domaine` : le sien, ou un que son Vent canalise. VDM 72 l.19, VDM 73 l.11 ;
 *  LDB 50 l.43 */
export const sertLeDomaine = (lie: string, domaine: string | undefined, cat: Catalogue): boolean =>
  lie === domaine || canauxDuDomaine(domaine, cat).includes(lie);
