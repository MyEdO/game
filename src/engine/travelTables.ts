/** Les tables que tire un moment du voyage (`tables.json`, `kind: 'voyage'`).
 *  EDOC 043 l.13-39, EDOC 044 l.72-105 ; SWC 05 l.91-95, l.169-174 ; MDG 78 l.30-37, MDG 79 l.52-95, l.158-181 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { rangeeNommee, type EffectTableRow } from '../data/schemas/catalogue/effectTables';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { sequelleDeMonteSchema } from '../data/schemas/grammaire/tablesDeVoyage';
import type { z } from 'zod';
import type { Allure } from './mountTravel';
import type { Possession } from './possession';

/** La table de chaque moment du voyage. */
export const TABLES_DE_VOYAGE = {
  monte: 'incidents-monte', vehicule: 'problemes-vehicule', bord: 'evenements-de-bord', escale: 'mer-evenement-de-port', rapide: 'mer-voyage-rapide',
} as const;
/** Une rangée d'une table de voyage : son id et son nom y sont toujours. */
export type RangeeDeVoyage = EffectTableRow & Required<Pick<EffectTableRow, 'id' | 'label'>>;
/** Séquelle d'un Incident de monte, lue par `engine/mountTravel.ts`. EDOC 043 l.22-39 */
export type MountIncidentEffects = z.output<typeof sequelleDeMonteSchema>;

/** La rangée `id` de la table du `moment`, tirée ou seulement nommée ; `undefined` : absente. */
export const rangeeDeVoyage = (moment: keyof typeof TABLES_DE_VOYAGE, id: string, cat: Catalogue = catalogueDuProcessus()): RangeeDeVoyage | undefined =>
  rangeeNommee(TABLES_DE_VOYAGE[moment], id, cat) as RangeeDeVoyage | undefined;

/** Ce que les séquelles d'une bête lisent d'elle : leurs ids et l'ordre de son maître. */
export type BeteAuxSequelles = Pick<Extract<Possession, { nature: 'bete' }>, 'mountInjuries' | 'forcage'>;

/** Les Incidents de monte dont la bête `p` porte la séquelle, dans l'ordre où ils sont venus. EDOC 043 l.22-39 */
export const sequellesDeLaBete = (p: BeteAuxSequelles, cat: Catalogue = catalogueDuProcessus()): RangeeDeVoyage[] =>
  (p.mountInjuries ?? []).flatMap((id) => rangeeDeVoyage('monte', id, cat) ?? []);

/** Ce que les séquelles de la bête `p` lui interdisent ensemble : un cavalier, une charge, plus que la moitié de la marche,
 *  plus que chacune des `allures` imposées. Une séquelle à prix ou à suite (`siForcee`) n'interdit rien à la bête forcée.
 *  EDOC 043 l.22-39 */
export function interditsDesSequelles(p: BeteAuxSequelles, cat: Catalogue = catalogueDuProcessus()): { cavalier: boolean; charge: boolean; moitieDeLaMarche: boolean; allures: Allure[] } {
  const pesent = sequellesDeLaBete(p, cat).flatMap(({ mount }) => (mount && !(p.forcage?.ordre && mount.siForcee) ? [mount] : []));
  return {
    cavalier: pesent.some((m) => m.preventsMount), charge: pesent.some((m) => m.preventsLoad),
    moitieDeLaMarche: pesent.some((m) => m.halfWalkPace), allures: pesent.flatMap((m) => m.forcedAllure ?? []),
  };
}
