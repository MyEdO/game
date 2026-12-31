/**
 * Tableau des OBSESSIONS — Compagnon T1 (EDOC), chapitre 8, folio 69 (« ### OBSESSIONS », 2d10).
 *
 * Table de CIBLES (`tableDeCiblesSchema`, `grammaire/mecanique/valeursDOp.ts`) : la rangée tirée désigne un Groupe
 * (`groups.json`), la Cible du Trait octroyé. EDOC 084 l.119, l.166, l.183. Données dans `obsessions.json`
 * (source + folio, dé de tirage `die`) ; tirage `rollDice` + lookup partagé `findTableEntry`.
 */
import type { DeDeTable } from '../engine/tables';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { obsessionsDie as lireLeDe } from './schemas/catalogue/obsessions';
import type * as obsessions from './schemas/defs/personnages/obsessions';
import { rangeesDe, type RangeeDe } from './schemas/rangees';
import obsessionsJson from './obsessions.json';

/** Le Tableau des Obsessions : plage du dé de tirage → id du Groupe-Cible. */
type Obsession = RangeeDe<typeof obsessions>;
export const OBSESSIONS: Obsession[] = rangeesDe<typeof obsessions>(obsessionsJson);
/** Le dé du Tableau des Obsessions, lu à l'appel. */
export const obsessionsDie = (): DeDeTable => lireLeDe(catalogueDuProcessus());
