import { entreeDeLaCollection, type Catalogue } from './catalogue';
import { garanti } from '../../../lib/garanti';
import { memoParIdentite } from '../../../lib/memoParIdentite';
import type { ShipLocation } from '../../../engine/combat';
import type { GameOp } from '../../../engine/ops';
import { deDeLaTableTiree, type DeDeTable } from '../../../engine/tables';
import type * as shipCriticalsDef from '../defs/ship-criticals';
import type * as riverCriticalsDef from '../defs/river-criticals';

type CritiquesMaritimes = Catalogue['ship-criticals.json'];

export type ShipCritTable = CritiquesMaritimes['tables']['coque'];
export type ShipCritEntry = ShipCritTable[number];
/** Ce qu'un Critique de coque fait à l'ÉQUIPAGE (`crewHit`) : QUI encaisse (`crewTarget`), et une épreuve (`test`) ou des
 *  ops certaines (`ops`). MDG 13 l.763 ; MSRC 07 l.78, l.82, l.86, l.94 */
export type ShipCrewHit = NonNullable<ShipCritEntry['crewHit']>;
export type CrewTarget = ShipCrewHit['crewTarget'];

/** Localisations de navire dotées d'une table de Critiques (l'Équipage utilise les Critiques de
 *  personnage ; les Équipements n'ont pas d'enum de coque touchable hors leur propre table). */
export type ShipCritKey = Exclude<ShipLocation, 'equipage'>;

/** Table de hauteur de chute (« Tomber du gréement », `MDG 13 l.684-688`) — la cible de l'op `fall`
 *  (`{ hauteur: { table } }`) ; ses bandes lisent la hauteur PAR CLÉ de station (`stations.json`). */
type FallHeightTable = CritiquesMaritimes['tablesDeChute'][number];

export interface ShipCritSet {
  die: DeDeTable | null;
  /** id STABLE du jeu — la valeur que nomme une voie (`voies-de-deplacement.json`, `criticalTable`). */
  id: string;
  /** Fichier du jeu, racine de l'espace de ses tables (`categorieDeLaNiche`), lié par le type au `file`
   *  de son def. */
  fichier: typeof shipCriticalsDef.file | typeof riverCriticalsDef.file;
  /** Effet des Éclats — le SEUL jeu qui en porte est MDG (mot-clé « Éclats N », ch.13) ; MSRC ne
   *  l'emploie jamais. Absent ⇒ aucune rangée du jeu ne peut porter d'Indice, et `appliquerCritiqueDeNavire`
   *  le dit par une anomalie nommée plutôt que par un repli muet. */
  shrapnelHit?: GameOp[];
  /** Localisation qui encaisse un coup à l'Équipage quand PERSONNE n'est exposé — `MDG 13 l.584`
   *  (« le coup touche la Coque », RAW) et `MSRC 07 l.70` (le livre laisse le choix au MJ ; il n'y a
   *  pas de MJ, l'arbitrage est AUTHORÉ et éditable). Le coup n'est jamais abandonné. */
  replisSansExpose: { cible: ShipCritKey; maison?: string };
  /** Tables de hauteur de CHUTE que ce jeu imprime (`MDG 13 l.678-688`) — le fleuve n'en a aucune. */
  tablesDeChute?: FallHeightTable[];
  tables: Partial<Record<ShipCritKey, ShipCritTable>>;
}

/** MSRC 07 l.72-94 */
export function jeuDesCritiquesFluviales(cat: Catalogue): ShipCritSet {
  const fichier = 'river-criticals.json';
  const document: Catalogue['river-criticals.json'] = cat['river-criticals.json'];
  const { id, replisSansExpose, tables } = garanti(document, fichier, 'document de critiques fluviales');
  return { id, fichier, die: null, replisSansExpose, tables };
}

/** MDG 13 l.655-699 */
export function jeuDesCritiquesMaritimes(cat: Catalogue) {
  const fichier = 'ship-criticals.json';
  const document: CritiquesMaritimes = cat['ship-criticals.json'];
  const livre = garanti(document, fichier, 'document de critiques maritimes');
  return {
    id: livre.id,
    fichier,
    die: deDeLaTableTiree(livre),
    replisSansExpose: livre.replisSansExpose,
    shrapnelHit: livre.shrapnelHit,
    tablesDeChute: livre.tablesDeChute,
    tables: livre.tables,
  } satisfies ShipCritSet;
}

export const jeuxDesCritiquesDeNavire = memoParIdentite((cat: Catalogue): readonly ShipCritSet[] => [
  ...(cat['ship-criticals.json'] ? [jeuDesCritiquesMaritimes(cat)] : []),
  ...(cat['river-criticals.json'] ? [jeuDesCritiquesFluviales(cat)] : []),
]);

export function jeuDeCritiquesParId(id: string | null | undefined, cat: Catalogue): ShipCritSet {
  if (!id) return jeuDesCritiquesMaritimes(cat);
  const jeux = jeuxDesCritiquesDeNavire(cat);
  const jeu = jeux.find((candidat) => candidat.id === id);
  if (!jeu) throw new Error(`shipCritSet : jeu de Critiques de coque inconnu « ${id} » (attendu : ${jeux.map((candidat) => candidat.id).join(' | ')}).`);
  return jeu;
}

/** MDG 13 l.678-688 */
export function findFallTable(id: string, cat: Catalogue): FallHeightTable | undefined {
  return entreeDeLaCollection(cat['ship-criticals.json']?.tablesDeChute ?? [], id, cat);
}
