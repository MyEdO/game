import type { Combatant, HitLocation, ItemInstance } from './types';
import { isImprovised } from './weaponDamage';
import { essaiPour } from './items/charge';
import { objetAuProfilEffectif } from './items/profilEffectif';
import { itemCapability } from './capabilities';
import { refKey } from './careerSlots';
import { hasSkillAdvance } from './skills';
import { featuresOf } from './combatFeatures/dispatch';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { paDeLaPiece } from './pieceDArmure';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { critTableKeyFor } from '../data/schemas/catalogue/criticals';
import { entreeDe, regle, regleActive, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { maxBy } from './pick';
import { partDeReparation } from './items/etat';
import { avecLaQualite } from '../data/schemas/catalogue/objets';
import type { QualityRef } from '../data/schemas/grammaire/reference';

type ObjetAReparer = Pick<ItemInstance, 'kind' | 'pa' | 'locs' | 'mesures' | 'trappingId' | 'damage' | 'damageTaken' | 'usure' | 'qualities' | 'subType' | 'capabilities' | 'etat'>;
type PieceAReparer = Pick<ItemInstance, 'pa' | 'usure' | 'qualities' | 'subType' | 'locs' | 'mesures'>;
type ArmeAReparer = Pick<ItemInstance, 'trappingId' | 'damage' | 'damageTaken' | 'qualities'>;

/** Dégâts subis par l'objet : PA perdus sur tous ses Emplacements pour une armure (LDB 63 l.64), Dégâts d'arme
 *  sinon (LDB 62 l.135). */
export function degatsSubis(item: Pick<ItemInstance, 'kind' | 'damageTaken' | 'usure'>): number {
  if (item.kind !== 'armor') return item.damageTaken ?? 0;
  return Object.values(item.usure ?? {}).reduce((n, v) => n + (v ?? 0), 0);
}

/** Les points que l'ouvrage doit rendre à l'objet `item` : ceux qu'il a perdus (`degatsSubis`) ; l'armure ajustée au héros `pour`, ceux de la pièce
 *  neuve (`paDeLaPiece`) sur chaque Localisation de la table des armures (les deux Bras comptent une fois, les deux Jambes aussi), au moins 1 PA
 *  par Localisation (maison, `armure-recuperee`), moins l'ouvrage déjà fait, jusqu'au dernier. ADE3 22 l.27 ; ADE3 24 l.32 */
export function paARendre(item: PieceAReparer & Pick<ItemInstance, 'kind' | 'damageTaken'>, cat: Catalogue, pour?: Pick<Combatant, 'id'>): number {
  if (!pour) return degatsSubis(item);
  const localisations = new Set((item.locs ?? []).map(critTableKeyFor)).size;
  return Math.max(1, localisations * Math.max(1, paDeLaPiece(item, cat)) - (item.mesures?.ouvrage ?? 0));
}

/** La clé d'un travail sur l'objet `uid` : le réparer, au besoin à moitié prix (`aRabais`), ou (`ajuster`) l'ajuster à son porteur. ADE3 22 l.27 ; VDM 12 l.391 */
export const cleDuTravail = (uid: string, ajuster: boolean, aRabais = false): string => refKey(uid, ajuster ? 'ajustement' : aRabais ? 'rabais' : undefined);

/** Le Défaut que laisse à l'objet hors d'usage `item` une réparation à moitié prix ; `undefined` : il ne se répare qu'au prix plein. VDM 12 l.391 */
export const defautARabais = (item: Pick<ItemInstance, 'etat'>, cat: Catalogue): QualityRef | undefined =>
  (partDeReparation(item, cat) === undefined ? undefined : entreeDe('etatsDObjet', item.etat?.id, cat)?.defautARabais);

/** Répare à moitié prix l'objet `item` : remis en état, il en garde le Défaut (`defautARabais`). VDM 12 l.391 */
export function reparerARabais(item: ItemInstance, cat: Catalogue): void {
  const defaut = defautARabais(item, cat);
  remettreEnEtat(item, cat);
  if (defaut) item.qualities = avecLaQualite(item.qualities, { id: defaut.id }, cat);
}

/** L'objet réparé : plus aucun Dégât ; `pa`, ceux qu'on lui ôte, d'une armure un à un à l'Emplacement alors le plus abîmé ; sans
 *  `pa`, l'artisan rend aussi son mécanisme libre. L'armure ajustée au héros `pour` garde ses Dégâts : `pa` PA d'ouvrage,
 *  tous sans `pa`, et au dernier elle est faite pour lui (sans `mesures`). LDB 62 l.135 ; LDB 63 l.64 ;
 *  ADE3 22 l.27 ; ADE3 24 l.11-24 ; ADE3 27 l.28 */
export function remettreEnEtat(item: ItemInstance, cat: Catalogue, pa?: number, pour?: Pick<Combatant, 'id'>): void {
  if (pour) {
    if (pa === undefined || pa >= paARendre(item, cat, pour)) delete item.mesures;
    else item.mesures = { essais: {}, ...item.mesures, ouvrage: (item.mesures?.ouvrage ?? 0) + pa };
    return;
  }
  if (pa === undefined) delete item.mecanismeBloque;
  if (pa === undefined && partDeReparation(item, cat) !== undefined) delete item.etat;
  if (pa === undefined || pa >= degatsSubis(item)) {
    delete item.damageTaken;
    delete item.usure;
    return;
  }
  if (item.kind !== 'armor') {
    item.damageTaken = degatsSubis(item) - pa;
    return;
  }
  const usure: Partial<Record<HitLocation, number>> = { ...item.usure };
  for (let reste = pa; reste > 0; reste--) {
    const pire = maxBy(Object.keys(usure) as HitLocation[], (l) => usure[l] ?? 0)!.item;
    const apres = usure[pire]! - 1;
    if (apres > 0) usure[pire] = apres;
    else delete usure[pire];
  }
  item.usure = usure;
}

/** Remet l'objet `it` en état s'il est endommagé ou détruit ; sinon il gagne `qualite`, ajoutée à celle qu'il porte déjà quand
 *  elle a un Indice. Rend ce qui s'est joué. LSS 41 l.113 ; LDB 60 l.26 ; VDM 05 l.501 ; ISS 09 l.47 */
export function reprendreLObjet(it: ItemInstance, qualite: QualityRef | undefined, cat: Catalogue): 'reparee' | 'amelioree' | undefined {
  if (it.destroyed || it.mecanismeBloque || partDeReparation(it, cat) !== undefined || degatsSubis(it) > 0) {
    delete it.destroyed;
    remettreEnEtat(it, cat);
    return 'reparee';
  }
  if (!qualite) return undefined;
  const portee = it.qualities.find((q) => q.id === qualite.id);
  if (!portee) it.qualities.push(structuredClone(qualite)); // #2097
  else if (qualite.value !== undefined) portee.value = (portee.value ?? 0) + qualite.value;
  return 'amelioree';
}

/** Ce que demande à un héros la réparation de l'objet abîmé `item` (`isRepairable`), de l'armure à son Groupe
 *  (`weaponGroups.reparation`), de l'arme à sa règle, ou l'ajustement d'une armure au héros `pour` à qui elle va mal
 *  (`essaiPour`), par un Test étendu (`difficulty`) ou à ses heures (`reparation-dr-par-heure`) ; `undefined` : aucun héros ne le
 *  travaille. LDB 62 l.135 ; LDB 63 l.66 ; ADE3 22 l.27 ; CRB 031 l.17, l.21 */
export function reparationParUnHeros(item: ItemInstance, cat: Catalogue, pour?: Pick<Combatant, 'id' | 'size'>) {
  if (item.destroyed || (!pour && partDeReparation(item, cat) !== undefined) || (pour ? item.kind !== 'armor' || essaiPour(item, pour, cat) !== 'mal' : !isRepairable(item, cat))) return undefined;
  const reparation = item.kind === 'armor' ? entreeDe('weaponGroups', item.subType, cat)?.reparation : entreeDe('regles', 'reparer-une-arme-par-le-metier', cat)?.reparation;
  return reparation && (reparation.difficulty || regleActive('reparation-dr-par-heure', cat) !== undefined) ? reparation : undefined;
}

/** Les heures que prend à un héros, sans Test, l'ouvrage entier de l'objet `item` (`paARendre`). LDB 62 l.135 ; LDB 63 l.66 */
export const heuresDeReparation = (item: ItemInstance, drParPoint: number, cat: Catalogue, pour?: Pick<Combatant, 'id'>): number =>
  Math.floor(drParPoint / regle('reparation-dr-par-heure', cat)) * paARendre(item, cat, pour);

/** Ce qui divise le temps que met `artisan` à une réparation de son `metier`, s'il y a une Augmentation (`reparationPlusRapide`) ;
 *  1 sans rien qui l'abrège. CRB 021 l.688 */
export const diviseurDeReparation = (artisan: Combatant, metier: RefDesignee | undefined, cat: Catalogue): number =>
  metier && hasSkillAdvance(artisan, metier, cat) ? Math.max(1, ...featuresOf(artisan, cat).map(({ def }) => def.reparationPlusRapide ?? 1)) : 1;

/** Coût de l'ouvrage d'une armure (`paARendre`), en sous de cuivre. LDB 63 l.21, l.64 ; ADE3 22 l.27 ; #4973 */
export function repairCostBrass(item: PieceAReparer, basePriceBrass: number, cat: Catalogue = catalogueDuProcessus(), pour?: Pick<Combatant, 'id'>): number {
  const lost = paARendre({ ...item, kind: 'armor' }, cat, pour);
  if (lost <= 0) return 0;
  const brisee = !pour && Object.values(item.usure ?? {}).some((v) => paDeLaPiece(item, cat) - (v ?? 0) < 0);
  return Math.round(basePriceBrass * Math.max(brisee ? 0.30 : 0, 0.10 * lost));
}

/** LDB 62 l.135 */
function weaponImprovised(item: ArmeAReparer, cat: Catalogue): boolean {
  const { damage, damageTaken, qualities } = objetAuProfilEffectif(item, cat);
  return damage !== undefined && isImprovised({ damage, damageTaken, qualities }, cat);
}

/** Coût de réparation d'une ARME, en sous de cuivre. RAW LDB 62 « Dégâts d'Arme » l.135 : « Les armes
 *  peuvent être réparées par des artisans appropriés pour 10 % du coût de l'arme par point de Dégâts
 *  subi. » Une arme réduite à l'état improvisé est IRRÉPARABLE → 0 (cf. `isRepairable`). */
export function repairWeaponCostBrass(item: ArmeAReparer, basePriceBrass: number, cat: Catalogue = catalogueDuProcessus()): number {
  const lost = item.damageTaken ?? 0;
  if (lost <= 0 || weaponImprovised(item, cat)) return 0;
  return Math.round(basePriceBrass * 0.10 * lost);
}

/** Un objet endommagé est-il réparable par un artisan ? Armure : toujours (une pièce brisée se répare à
 *  30 %). Arme : sauf réduite à l'état improvisé (LDB 62 l.135). Tout objet que son état met hors d'usage (`partDeReparation`, VDM 12 l.427-432). Non endommagé ou `irreparable` (TOS 20 l.9) → false. */
export function isRepairable(item: ObjetAReparer, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (partDeReparation(item, cat) !== undefined) return !itemCapability(item, 'irreparable');
  if (degatsSubis(item) <= 0 || itemCapability(item, 'irreparable')) return false;
  if (item.kind === 'melee' || item.kind === 'distance') return !weaponImprovised(item, cat);
  return item.kind === 'armor';
}

/** Coût de réparation UNIFIÉ (armure ou arme), en sous de cuivre — dispatch par `kind`, ou d'ajustement d'une armure au
 *  héros `pour`. SOURCE UNIQUE du prix de réparation (armures LDB 63 l.64, ADE3 22 l.27 · armes LDB 62 l.135 · objet hors d'usage VDM 12 l.427-432), partagée
 *  par le marchand et l'UI. */
export function itemRepairCostBrass(item: ObjetAReparer, basePriceBrass: number, cat: Catalogue = catalogueDuProcessus(), pour?: Pick<Combatant, 'id'>, aRabais = false): number {
  const part = pour ? undefined : partDeReparation(item, cat);
  if (part !== undefined) return Math.round(basePriceBrass * part / (aRabais ? 200 : 100));
  return item.kind === 'melee' || item.kind === 'distance'
    ? repairWeaponCostBrass(item, basePriceBrass, cat)
    : repairCostBrass(item, basePriceBrass, cat, pour);
}
