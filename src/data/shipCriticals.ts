import { catalogueDuProcessus } from './catalogueDuProcessus';
import {
  findFallTable as tableDeChuteSousCatalogue, jeuDeCritiquesParId,
  jeuDesCritiquesFluviales, jeuDesCritiquesMaritimes, jeuxDesCritiquesDeNavire,
  type ShipCritSet,
} from './schemas/catalogue/shipCriticals';

export type { ShipCrewHit, ShipCritKey, ShipCritSet, ShipCritTable } from './schemas/catalogue/shipCriticals';

const maritime = () => jeuDesCritiquesMaritimes(catalogueDuProcessus());
const fluvial = () => jeuDesCritiquesFluviales(catalogueDuProcessus());

/** MDG 13 l.655-699 */
export const SHIP_CRITICAL_TABLES = {
  get cargaison() { return maritime().tables.cargaison; },
  get greement() { return maritime().tables.greement; },
  get coque() { return maritime().tables.coque; },
  get avirons() { return maritime().tables.avirons; },
  get equipements() { return maritime().tables.equipements; },
};

/** MDG 13 l.655-699 */
export const SHIP_CRIT_SET: ShipCritSet = {
  get id() { return maritime().id; },
  fichier: 'ship-criticals.json',
  get die() { return maritime().die; },
  get shrapnelHit() { return maritime().shrapnelHit; },
  get replisSansExpose() { return maritime().replisSansExpose; },
  get tablesDeChute() { return maritime().tablesDeChute; },
  get tables() { return maritime().tables; },
};

/** MSRC 07 l.72-94 */
export const RIVER_CRIT_SET: ShipCritSet = {
  get id() { return fluvial().id; },
  fichier: 'river-criticals.json',
  die: null,
  get replisSansExpose() { return fluvial().replisSansExpose; },
  get tables() { return fluvial().tables; },
};

export const shipCritSetIds = (): string[] => jeuxDesCritiquesDeNavire(catalogueDuProcessus()).map((jeu) => jeu.id);

/** MDG 13 l.678-688 */
export const findFallTable = (id: string) => tableDeChuteSousCatalogue(id, catalogueDuProcessus());

/** MDG 13 l.655-699 ; MSRC 07 l.72-94 */
export const shipCritSet = (id?: string | null): ShipCritSet => jeuDeCritiquesParId(id, catalogueDuProcessus());
