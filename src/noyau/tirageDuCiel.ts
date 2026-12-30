/**
 * LE TIRAGE DU CIEL (#6655), à terre comme en mer : chaque table de `weather.json › saisons[]` jette un dé par axe qu'elle
 * tire, la rangée portant l'id du degré ; la route choisit la table (`saisonDeLaRoute`) et son décalage
 * (`decalageDuCielDeLaRoute`), borné à elle (MyEdO/game#5490). EDOC 052 l.5-21 ; EDOC 054 l.51 ; MDG 63 l.5-23
 */
import { axesTires, deDuCiel, degreDuCiel, rangeesDuCiel, type Ciel } from '../engine/ciel';
import type { SaisonDeMeteo } from '../engine/travelStages';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { AxeDuCiel } from '../data/schemas/grammaire/valeurs/meteo';
import { findTableEntry } from '../engine/tables';
import { memoParIdentite } from '../lib/memoParIdentite';
import { t } from '../i18n';
import type { TableStepDef } from './tableDEtape';
import { decalageDeMeteoDesVoyageurs, type VoyageursDuTrajet } from './compagnies';
import type { JeuDuNoyau } from './machinerieDuNoyau';
import type { CascadeStep } from './pendings/cascade';
import type { TableSpec } from './etapesATable';
import { decalageDuCielDeLaRoute, saisonDeLaRoute } from './meteoDeLaRoute';

const PREFIXE = 'ciel';
/** L'id de la table tirable de l'axe `axe` de la table de météo `table`. */
export const tableDeLAxe = (axe: AxeDuCiel, table: string): string => `${PREFIXE}-${axe}-${table}`;

/** Les tables tirables du ciel de `cat`, une par table de météo et par axe qu'elle tire. */
export const tablesDuCiel = memoParIdentite((cat: Catalogue) => new Map<string, TableStepDef>(
  collectionDuCatalogue('weather', cat).flatMap(({ id }) => axesTires(id, cat).map((axe) => {
    const rows = rangeesDuCiel(id, axe, cat);
    return [tableDeLAxe(axe, id), { label: t(`step.ciel.${axe}`), die: deDuCiel(id, cat), rows, lines: (die: number) => [degreDuCiel(axe, findTableEntry(rows, die).id, cat).label] }];
  })),
));

/** Le jet de l'axe `axe` pour les `voyageurs` de la route `route`, à la table `saison` de cette route, `enPlus` ajouté à ses
 *  décalages. EDOC 052 l.17-21 ; EDOC 054 l.51 ; MDG 63 l.5-7 */
export function jetDuCiel(s: JeuDuNoyau, route: string, voyageurs: VoyageursDuTrajet, axe: AxeDuCiel, enPlus = 0, saison: SaisonDeMeteo = saisonDeLaRoute(s, route, s.catalogue)): TableSpec['table'] {
  const mod = decalageDuCielDeLaRoute(s, route, saison, axe, s.catalogue) + decalageDeMeteoDesVoyageurs(s, voyageurs) + enPlus;
  return { tableId: tableDeLAxe(axe, saison.id), ...(mod ? { mod, clamp: 'plage' } : {}) };
}

/** Le degré que les étapes jouées `steps` ont tiré à l'axe `axe`, absent sans son dé. */
export const degreDesEtapes = <A extends AxeDuCiel>(steps: readonly CascadeStep[], axe: A): Ciel[A] =>
  steps.find((s) => s.table?.tableId.startsWith(`${PREFIXE}-${axe}-`))?.table?.result?.id as Ciel[A];
