export type Cutaway = 'hidden' | 'visible';

/** ESPACE DÉGAGÉ par les alliés — résolu UNE fois par pas par `clearedSpace` (`noyau/monde/volume/abris.ts`,
 *  qui tient les emprises de masse) et lu par la loi `cutawayForSection` : toits, murs, planchers et
 *  façades s'effacent sur le MÊME espace. Un espace habité s'identifie par sa PIÈCE quand il en a une
 *  (`zoneIds`, et `zoneCells` = les cases de ces pièces), et par l'EMPRISE du bâtiment qui abrite
 *  l'allié quand aucune pièce n'est déclarée (`roomlessCells`).
 *
 *  `overheadCells` = le COUVERCLE au-dessus de la TÊTE : les cases des masses qui surplombent un allié
 *  dans le MONDE, aux niveaux strictement au-dessus du sien, et l'emprise de sa pièce aux couches
 *  au-dessus de la sienne. C'est ce qui sépare « le bâti où je me
 *  tiens » de « ce qui est posé par-dessus ma tête » — un passage couvert est abrité par une masse dont
 *  l'allié n'occupe AUCUN niveau, et l'étage au-dessus d'une salle n'appartient à aucune de ses pièces.
 *  Tout y tombe, la DALLE comprise : cette dalle est le plafond de l'allié.
 *
 *  `overheadCellsByAlly` = ce couvercle allié par allié, sous la clé `x,y,z` de sa case (`spaceCellKey`) ;
 *  `overheadCells` en est l'union. MyEdO/game#6953 */
export interface ClearedSpace {
  zoneIds: ReadonlySet<string>;
  zoneCells: ReadonlyMap<string, ReadonlySet<string>>;
  roomlessCells: ReadonlySet<string>;
  overheadCells: ReadonlySet<string>;
  overheadCellsByAlly: ReadonlyMap<string, ReadonlySet<string>>;
}

export const spaceCellKey = (x: number, y: number, z: number) => `${x},${y},${z}`;

/** L'espace qu'enferme un élément d'architecture : ses pièces (`roomZoneIds` — masse de toit,
 *  panneau de façade) et ses cases `x,y,z` (emprise × niveaux couverts d'une masse, case bordée d'un
 *  panneau). */
export interface EnclosedSpace {
  roomZoneIds?: readonly string[];
  cells: Iterable<string>;
}

/** LOI de dégagement de l'architecture, UNIQUE pour toute la scène : un élément s'efface quand
 *  l'espace qu'il enferme est dégagé — par sa PIÈCE, ou, à défaut de pièce déclarée, par ses CASES —
 *  ou quand il COIFFE cet espace (`overheadCells`). Toits (`noyau/monde/volume/toits.ts`), planchers et murs
 *  passent tous par ici : un bâti sans zone déclarée se dégage
 *  toiture ET façade, jamais l'une sans l'autre, et un étage entier tombe d'un bloc avec son toit.
 *
 *  Le RETRAIT est binaire, à l'échelle de la SECTION : une masse dégagée s'ôte entière, jamais
 *  panneau par panneau, et jamais en translucide. */
export function cutawayForSection(section: EnclosedSpace, cleared: ClearedSpace): Cutaway {
  if (section.roomZoneIds?.some((id) => cleared.zoneIds.has(id))) return 'hidden';
  for (const key of section.cells) if (cleared.roomlessCells.has(key) || cleared.overheadCells.has(key)) return 'hidden';
  return 'visible';
}
