import type { Combatant, LigneDeDR, VehicleData } from './types';
import type { MilieuDeNavigation } from './shipBuild';
import type { CombatantAvecMilieuNaval } from './vehicle';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { FamilleDEngin } from '../data/schemas/grammaire/valeurs';
import { memoParIdentite } from '../lib/memoParIdentite';
import { findTableEntryIndex, tableOuverte } from './tables';
import { passiveMods } from './trauma';
import { refLabel } from '../data/schemas/catalogue/libelles';

type ShipSize = EntreeDuDataset<'shipHullSizes'>['size'];

export type CoqueAvecContexteNaval = Pick<CombatantAvecMilieuNaval, 'creatureId' | 'milieuNaval'>;
export type ContexteDeTrajetNaval = { river?: unknown; sea?: unknown } | null;

/** MSRC 07 l.48-58, l.172-178 ; MDG 13 l.568-582 */
export function milieuNavalDeclare(coque: CoqueAvecContexteNaval, trajet?: ContexteDeTrajetNaval): MilieuDeNavigation | undefined {
  if (trajet?.river) return 'fluvial';
  if (trajet?.sea) return 'maritime';
  return coque.milieuNaval;
}

/** MSRC 07 l.172-178 ; MDG 12 l.85-91 */
export function milieuDeLaCoque(
  coque: CoqueAvecContexteNaval,
  trajet: ContexteDeTrajetNaval | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): MilieuDeNavigation {
  const declare = milieuNavalDeclare(coque, trajet);
  if (declare) return declare;
  return entreeDe('vehicles', coque.creatureId, cat)?.hull?.propulsion === 'fluvial' ? 'fluvial' : 'maritime';
}

/** Ce que les États de la coque `c` lui font porter en navigation : le Mouvement et, au Test de Navigation, leurs DR nommés.
 *  MDG 13 l.392 ; SYL 09 l.137 */
export function navigationSousSesEtats(c: Combatant, cat: Catalogue): { mMod: number; surLeDR: LigneDeDR[] } {
  const passifs = passiveMods(c, cat).filter((m) => m.kind === 'etat');
  return {
    mMod: passifs.reduce((n, { op }) => (op.op === 'moveMod' ? n + op.mod : n), 0),
    surLeDR: passifs.flatMap(({ op, src }) => (op.op === 'testMod' && op.unite === 'dr' && src
      ? [{ label: refLabel(src.category, { id: src.id }, undefined, cat), famille: 'jet' as const, dr: op.amount, ref: src }] : [])),
  };
}

/** EDOC 07 l.332-334 ; MDG 13 l.568-582 */
export function isVehicle(c: Pick<Combatant, 'bodyShape'>): boolean {
  return c.bodyShape === 'vehicule';
}

/** EDOC 07 l.184-186 */
export const estCoqueTerrestre = (vehiculeId: string | undefined, cat: Catalogue = catalogueDuProcessus()): boolean =>
  entreeDe('vehicles', vehiculeId, cat)?.hull?.propulsion === 'terrestre';

/** MDG 12 l.85-91 */
export function profilNavalDe(
  c: Pick<Combatant, 'bodyShape' | 'creatureId'>,
  cat: Catalogue = catalogueDuProcessus(),
): NonNullable<VehicleData['ship']> | undefined {
  return isVehicle(c) ? entreeDe('vehicles', c.creatureId, cat)?.ship : undefined;
}

export function estNavire(c: Pick<Combatant, 'bodyShape' | 'creatureId'>, cat: Catalogue = catalogueDuProcessus()): boolean {
  return profilNavalDe(c, cat) !== undefined;
}

/** Rang des Tailles de bateau. MDG 12 l.122-129 */
export const SHIP_SIZE_ORDER: Record<ShipSize, number> = {
  minuscule: 0, 'tres-petite': 1, petite: 2, moyenne: 3, grande: 4, enorme: 5, monstrueuse: 6,
};

/** MDG 12 l.118-129 */
const standardLookup = memoParIdentite((cat: Catalogue) =>
  tableOuverte(collectionDuCatalogue('shipHullSizes', cat).map(({ lengthM, size }) => ({ ...lengthM, size })))
    .sort((a, b) => a.min - b.min),
);

/** MDG 12 l.122-129 */
export function shipSizeOfLength(lengthM: number, cat: Catalogue = catalogueDuProcessus()): ShipSize {
  const lookup = standardLookup(cat);
  const i = findTableEntryIndex(lookup, lengthM);
  if (i < 0) {
    throw new Error(
      `shipSizeOfLength : la longueur ${lengthM} m ne tombe dans aucune bande de la colonne « Taille » (MDG 12 l.122-129) — le tableau couvre les longueurs ENTIÈRES à partir de 1 m, sans plafond.`,
    );
  }
  return lookup[i].size;
}

/** Les postes de la première des `familles` que porte la coque, dans l'ordre du repli. MDG 13 l.763, l.765 */
export function postesDeLaFamille(
  hull: Pick<Combatant, 'postes'>, familles: readonly FamilleDEngin[], cat: Catalogue = catalogueDuProcessus(),
): NonNullable<Combatant['postes']> {
  const postes = hull.postes ?? [];
  const deFamille = (f: FamilleDEngin) => postes.filter((p) => entreeDe('siegeEngines', p.item.trappingId, cat)?.famille === f);
  return familles.map(deFamille).find((trouves) => trouves.length > 0) ?? [];
}

/** MDG 12 l.118-129 */
export function hullShipSize(hull: Pick<Combatant, 'bodyShape' | 'creatureId'>, cat: Catalogue = catalogueDuProcessus()): ShipSize | undefined {
  const lengthM = profilNavalDe(hull, cat)?.lengthM;
  return lengthM === undefined ? undefined : shipSizeOfLength(lengthM, cat);
}
