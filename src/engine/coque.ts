import type { CargoOverload } from './seaVoyage';
import type { Combatant, LigneDeDR, VehicleData } from './types';
import type { CombatantEnVoie } from './vehicle';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { FamilleDEngin } from '../data/schemas/grammaire/valeurs/enums';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import { findTableEntryIndex, tableOuverte } from './tables';

type ShipSize = EntreeDuDataset<'shipHullSizes'>['size'];

/** Un pied, en mètres. */
export const METRES_PAR_PIED = 0.3048;

/** Ce qui dit la voie d'une coque : son véhicule et la voie qu'elle suit. */
export type CoqueEnVoie = Pick<CombatantEnVoie, 'creatureId' | 'voie' | 'altitude'>;
/** Ce qu'un trajet dit de sa voie : celle de la coque qu'il mène (`CombatantEnVoie.voie`). */
export type TrajetEnVoie = { readonly vehicle?: Pick<CombatantEnVoie, 'voie'> } | null;

/** La voie sous la surface du véhicule `vehiculeId`, s'il plonge. DPG 30 l.107-119 */
export const voieDePlongee = (vehiculeId: string | undefined, cat: Catalogue): string | undefined =>
  entreeDe('vehicles', vehiculeId, cat)?.voies.find(({ voie }) => procedureDeLaVoie(voie.id, cat) === 'plongee')?.voie.id;

/** Les pieds dont la coque `c` dépasse la profondeur sûre de son véhicule (`vehicles.json › profondeurSure`), 0 au-dessus.
 *  DPG 30 l.115, l.119 */
export const excesDeProfondeur = ({ creatureId, altitude = 0 }: Pick<Combatant, 'creatureId' | 'altitude'>, cat: Catalogue): number =>
  Math.max(0, -altitude - (entreeDe('vehicles', creatureId, cat)?.profondeurSure ?? Infinity));

/** La voie en vigueur d'une coque : sous la surface, celle où elle plonge ; sinon celle du trajet, sinon la sienne, sinon la première de son véhicule.
 *  MSRC 29 l.7-17, MSRC 32 l.21-27 ; MDG 59 l.9, MDG 68 l.4-18 ; DPG 30 l.115 */
export function voieEnVigueur(
  coque: CoqueEnVoie, trajet: TrajetEnVoie | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): string | undefined {
  return ((coque.altitude ?? 0) < 0 ? voieDePlongee(coque.creatureId, cat) : undefined) ?? trajet?.vehicle?.voie ?? coque.voie ?? premiereVoie(coque.creatureId, cat);
}

/** La première voie du véhicule `vehiculeId`. */
export const premiereVoie = (vehiculeId: string | undefined, cat: Catalogue = catalogueDuProcessus()): string | undefined =>
  entreeDe('vehicles', vehiculeId, cat)?.voies[0]?.voie.id;

/** Ce qui se joue sur une voie : la route, le fleuve ou la mer. */
export type ProcedureDeVoie = EntreeDuDataset<'voiesDeDeplacement'>['procedure'];

/** La procédure de la voie `voie` ; sans voie, celle de la route. */
export const procedureDeLaVoie = (voie: string | undefined, cat: Catalogue = catalogueDuProcessus()): ProcedureDeVoie =>
  entreeDe('voiesDeDeplacement', voie, cat)?.procedure ?? 'route';

/** Le véhicule `vehiculeId` va-t-il, par l'une de ses voies, là où se joue `procedure` ? */
export const vaParLaProcedure = (vehiculeId: string | undefined, procedure: ProcedureDeVoie, cat: Catalogue): boolean =>
  !!entreeDe('vehicles', vehiculeId, cat)?.voies.some(({ voie }) => procedureDeLaVoie(voie.id, cat) === procedure);

/** Le véhicule `vehiculeId` va-t-il sur un fleuve (`vaParLaProcedure`) ? */
export const vaSurLeFleuve = (vehiculeId: string | undefined, cat: Catalogue): boolean => vaParLaProcedure(vehiculeId, 'fleuve', cat);

/** Le véhicule `vehiculeId` va-t-il sur l'eau, fleuve ou mer (`vaParLaProcedure`) ? */
export const vaSurLEau = (vehiculeId: string | undefined, cat: Catalogue): boolean => vaSurLeFleuve(vehiculeId, cat) || vaParLaProcedure(vehiculeId, 'mer', cat);

/** Les mètres qu'un point de Mouvement avance en un Round de combat sur la voie `voie` ; sans voie, sur celle de la route.
 *  MDG 61 l.13 ; DPG 28 l.19 */
export const metresParPoint = (voie: string | undefined, cat: Catalogue): number =>
  garanti(entreeDe('voiesDeDeplacement', voie, cat) ?? voieSansVehicule(cat), voie, 'voie de la coque').metresParPoint;

/** La voie `voie` se fait-elle par la route ; sans voie, oui. */
export const estVoieTerrestre = (voie: string | undefined, cat: Catalogue = catalogueDuProcessus()): boolean =>
  procedureDeLaVoie(voie, cat) === 'route';

/** La voie d'un trajet sans véhicule : la première que joue la route. LDB 51 l.178-189 */
export const voieSansVehicule = (cat: Catalogue = catalogueDuProcessus()): EntreeDuDataset<'voiesDeDeplacement'> | undefined =>
  collectionDuCatalogue('voiesDeDeplacement', cat).find((v) => v.procedure === 'route');

/** La ligne de DR que la `surcharge` donne à qui tient la barre, liée à sa table `ref` ; aucune sans palier. MSRC 32 l.31 ; EER 014 l.37. PUR. */
export const ligneDeSurcharge = (surcharge: CargoOverload, ref: LigneDeDR['ref']): LigneDeDR[] =>
  (surcharge.drDeManoeuvre !== 0 ? [{ label: surcharge.label, dr: surcharge.drDeManoeuvre, famille: 'circonstance', ref }] : []);

/** EDOC 047 l.23-25 ; MDG 68 l.4-18 */
export function isVehicle(c: Pick<Combatant, 'bodyShape'>): boolean {
  return c.bodyShape === 'vehicule';
}

/** `c` est-il un véhicule attelé, ou une monture, en marche ? SWC 05 l.49, l.101 ; EDOC 047 l.5, l.21 */
export const seDeplace = (c: Pick<Combatant, 'conduite'> | undefined): boolean => !!c?.conduite?.allure;

/** Ce que contient le véhicule `v`, en Points d'Encombrement : son chargement, sinon la somme de ceux de ses bords. EDOC 044 l.50-62 ;
 *  EW 16 l.17 */
export function chargementDuVehicule(v: Pick<VehicleData, 'chargement' | 'bords'> | undefined): number | undefined {
  const bords = v?.bords?.flatMap((b) => b.chargement ?? []) ?? [];
  return v?.chargement ?? (bords.length ? bords.reduce((n, enc) => n + enc, 0) : undefined);
}

/** Comment le véhicule `c` se défend en mêlée (`vehicles.json › defense`) ; `undefined` : il ne se défend pas. EW 19 l.116 */
export const defenseDuVehicule = (c: Pick<Combatant, 'bodyShape' | 'creatureId'>, cat: Catalogue): VehicleData['defense'] =>
  (isVehicle(c) ? entreeDe('vehicles', c.creatureId, cat)?.defense : undefined);

/** EDOC 044 l.3-5 */
export const estCoqueTerrestre = (vehiculeId: string | undefined, cat: Catalogue = catalogueDuProcessus()): boolean =>
  entreeDe('voiesDeDeplacement', premiereVoie(vehiculeId, cat), cat)?.procedure === 'route';

/** MDG 54 l.86-92 */
export function profilNavalDe(
  c: Pick<Combatant, 'bodyShape' | 'creatureId'>,
  cat: Catalogue = catalogueDuProcessus(),
): NonNullable<VehicleData['ship']> | undefined {
  return isVehicle(c) ? entreeDe('vehicles', c.creatureId, cat)?.ship : undefined;
}

/** `c` porte-t-il un profil naval au catalogue `cat` ? */
export function estNavire(c: Pick<Combatant, 'bodyShape' | 'creatureId'>, cat: Catalogue = catalogueDuProcessus()): boolean {
  return profilNavalDe(c, cat) !== undefined;
}

/** Les mâts du navire `c` : ceux de sa fiche (`ship.mats`), sinon les décors `mat` de son plan. HEPG 11 l.58 ; HEPG 46 l.149 ; TOS 23 l.9-21 */
export function matsDuNavire(c: Pick<Combatant, 'bodyShape' | 'creatureId'>, cat: Catalogue): number {
  const v = isVehicle(c) ? entreeDe('vehicles', c.creatureId, cat) : undefined;
  return v?.ship?.mats ?? v?.amenagement?.decors?.filter((d) => d.kind === 'prop' && !!entreeDe('props', d.decor?.id, cat)?.mat).length ?? 0;
}

/** Rang des Tailles de bateau. MDG 55 l.17-24 */
export const SHIP_SIZE_ORDER: Record<ShipSize, number> = {
  minuscule: 0, 'tres-petite': 1, petite: 2, moyenne: 3, grande: 4, enorme: 5, monstrueuse: 6,
};

/** MDG 55 l.13-24 */
const standardLookup = memoParIdentite((cat: Catalogue) =>
  tableOuverte(collectionDuCatalogue('shipHullSizes', cat).map(({ longueurM, size }) => ({ ...longueurM, size })))
    .sort((a, b) => a.min - b.min),
);

/** MDG 55 l.17-24 */
export function shipSizeOfLength(longueurM: number, cat: Catalogue = catalogueDuProcessus()): ShipSize {
  const lookup = standardLookup(cat);
  const i = findTableEntryIndex(lookup, longueurM);
  if (i < 0) {
    throw new Error(
      `shipSizeOfLength : la longueur ${longueurM} m ne tombe dans aucune bande de la colonne « Taille » (MDG 55 l.17-24) — le tableau couvre les longueurs ENTIÈRES à partir de 1 m, sans plafond.`,
    );
  }
  return lookup[i].size;
}

/** Les postes de la première des `familles` que porte la coque, dans l'ordre du repli. MDG 70 l.109, l.111 */
export function postesDeLaFamille(
  hull: Pick<Combatant, 'postes'>, familles: readonly FamilleDEngin[], cat: Catalogue = catalogueDuProcessus(),
): NonNullable<Combatant['postes']> {
  const postes = hull.postes ?? [];
  const deFamille = (f: FamilleDEngin) => postes.filter((p) => entreeDe('siegeEngines', p.item.trappingId, cat)?.famille === f);
  return familles.map(deFamille).find((trouves) => trouves.length > 0) ?? [];
}

/** MDG 55 l.13-24 */
export function hullShipSize(hull: Pick<Combatant, 'bodyShape' | 'creatureId'>, cat: Catalogue = catalogueDuProcessus()): ShipSize | undefined {
  const longueurM = profilNavalDe(hull, cat)?.longueurM;
  return longueurM === undefined ? undefined : shipSizeOfLength(longueurM, cat);
}
