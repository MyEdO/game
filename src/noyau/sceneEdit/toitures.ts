import { garanti } from '../../lib/garanti';
import type { Id } from '../../data/schemas/grammaire/ref';
import type { RectDeCases } from '../../data/schemas/grammaire/valeurs/plan';
import type { Scene, ArchitectureBody, BuildingMass, RoofDefaults, SceneDesToits } from '../monde/scene';
import { tileAt } from '../monde/scene';
import { sceneMetresPerTile } from '../../geometry/grid';
import { memoByRefDeps } from '../monde/sceneMemo';
import { stairFlightCells, interiorCells } from '../planDefects';
import { estAbsent } from '../monde/terrain';
import { METRES_PER_LEVEL } from '../monde/relief';
import type { SceneRoofDefaults } from '../../data/schemas/defs-scenes/architecture';
import { buildingRoofMaterial, massFootprintCells } from '../monde/buildings';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';

export type Pt = { x: number; y: number };

export function boundedRect(scene: Scene, rect: RectDeCases): RectDeCases {
  const w = Math.max(1, Math.min(rect.w, scene.dimensions.w));
  const h = Math.max(1, Math.min(rect.h, scene.dimensions.h));
  return {
    x: Math.max(0, Math.min(scene.dimensions.w - w, rect.x)),
    y: Math.max(0, Math.min(scene.dimensions.h - h, rect.y)),
    w,
    h,
  };
}

/** Pose la lisière de `scene` (`Scene.lisiere`) à l'id `id` de `lisieres.json`, ou la retire (`null`). MyEdO/game#6459 */
export function setLisiere(scene: Scene, id: Id<'lisiere'> | null): Scene {
  const { lisiere: _avant, ...sans } = scene;
  if (id === null) return _avant ? sans : scene;
  return _avant?.id === id ? scene : { ...scene, lisiere: { id } };
}

/** Pose la zone jouable de `scene` au rectangle `rect` plafonné à la grille (`boundedRect`) ; `null`, ou un rectangle qui
 *  couvre toute la grille, la retire : toute la carte se joue (`rectJouable`). #4392 */
export function setZoneJouable(scene: Scene, rect: RectDeCases | null): Scene {
  const r = rect && boundedRect(scene, rect);
  const { zoneJouable: _avant, ...toute } = scene;
  if (!r || (r.w === scene.dimensions.w && r.h === scene.dimensions.h)) return _avant ? toute : scene;
  const a = scene.zoneJouable;
  if (a && a.x === r.x && a.y === r.y && a.w === r.w && a.h === r.h) return scene;
  return { ...scene, zoneJouable: { x: r.x, y: r.y, w: r.w, h: r.h } };
}

// ── Toiture DÉRIVÉE du plan (#829/#841) ──────────────────────────────────────────────────────────

/** Emprise RÉELLE d'un étage — RÈGLE PARTAGÉE par `validateBuildingMasses` (`noyau/validationDuDessin.ts`) et
 *  `deriveArchitectureMasses` : `z=0` se lit sur `interiorCells` (`planDefects.ts`, #881) — closes par
 *  les murs ET non déclarées à ciel ouvert (le rez peut avoir une cour à ciel ouvert, jamais toitée) ;
 *  `z>0` sur le PLANCHER RÉEL (terrain non-vide, PAS `isWalkable` — un décor multi-cases ne change pas
 *  la structure) : un étage est BÂTI par construction, y compris au-dessus d'une cour (galerie en
 *  anneau), mesuré sur La Diligence (#825ter). */
export function realFloorAt(scene: Pick<Scene, 'dimensions' | 'effectZones' | 'layers' | 'walls'>, cat: Catalogue = catalogueDuProcessus()): (z: number) => ReadonlySet<string> {
  const layerZs = new Set(scene.layers.map((l) => l.z));
  const { w, h } = scene.dimensions;
  const cache = new Map<number, Set<string>>();
  return (z: number): ReadonlySet<string> => {
    if (z === 0) return interiorCells(scene, 0);
    const cached = cache.get(z);
    if (cached) return cached;
    const out = new Set<string>();
    if (layerZs.has(z))
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!estAbsent(tileAt(scene, x, y, z, cat), cat)) out.add(`${x},${y}`);
    cache.set(z, out);
    return out;
  };
}

/** Cases retirées de la dérivation/couverture (#829) — indexées par étage, partagées par `validateBuildingMasses` (la
 *  couverture n'y est plus exigée) et `deriveArchitectureMasses` (le plancher réel y est ignoré) : celles que le corps
 *  déclare à ciel ouvert (`ArchitectureBody.roofExclusions`, cour à ÉTAGE), et toute l'emprise d'un corps dont le type
 *  de bâtiment est à ciel ouvert (`buildings.json › roofMaterial` absent, `bodyFootCellsByZ`). */
export function roofExclusionsByZ(body: ArchitectureBody, cat: Catalogue = catalogueDuProcessus()): Map<number, Set<string>> {
  const out = body.style && !buildingRoofMaterial(body.style, cat) ? bodyFootCellsByZ(body) : new Map<number, Set<string>>();
  for (const ex of body.roofExclusions ?? []) {
    const set = out.get(ex.z) ?? (out.set(ex.z, new Set()).get(ex.z)!);
    for (let y = ex.rect.y; y < ex.rect.y + ex.rect.h; y++)
      for (let x = ex.rect.x; x < ex.rect.x + ex.rect.w; x++) set.add(`${x},${y}`);
  }
  return out;
}

/**
 * TOITURE EFFECTIVE d'un corps — SEUL site qui lit ensemble les trois porteurs (#1715), dans cet
 * ordre : la SURCHARGE du corps (`ArchitectureBody.roofDefaults`), puis la couverture du TYPE de
 * bâtiment (`buildings.json › roofMaterial` — une forge est couverte d'ardoise par son type), puis la
 * toiture de la SCÈNE (`Scene.roofDefaults`, EXIGÉE au schéma : aucun repli en code ne reste).
 * Le type ne porte QUE la matière. La pente de RÉFÉRENCE se lit sur la SCÈNE SEULE — un `pitchDeg` de
 * corps POSE une pente qui ne s'adapte jamais à la portée (rendue telle quelle ci-dessous), il ne
 * surcharge pas la référence ; la borne de comble, elle, se lit corps > scène.
 *
 * `penteReference` est la pente la plus RAIDE que la dérivation pose : `fittedPitchDeg` la rabat
 * jusqu'à ce que le comble tienne dans `riseMaxStoreys` (#947). `profile`/`pitchDeg`/`eaveSide` sont
 * rendus tels que le corps les porte — absents, ils restent des CHOIX du socle : le profil se lit sur
 * la PORTÉE, la pente se dérive.
 */
export function toitureEffective(scene: Pick<Scene, 'roofDefaults'>, body: ArchitectureBody, cat: Catalogue = catalogueDuProcessus()): {
  material: SceneRoofDefaults['material'];
  riseMaxStoreys: number;
  penteReference: number;
  profile?: RoofDefaults['profilDuToit'];
  pitchDeg?: number;
  eaveSide?: RoofDefaults['eaveSide'];
} {
  const corps = body.roofDefaults;
  const scenique: SceneRoofDefaults = scene.roofDefaults;
  return {
    material: corps?.material ?? buildingRoofMaterial(body.style, cat) ?? scenique.material,
    riseMaxStoreys: corps?.riseMaxStoreys ?? scenique.riseMaxStoreys,
    penteReference: scenique.pitchDeg,
    ...(corps?.profilDuToit !== undefined ? { profile: corps.profilDuToit } : {}),
    ...(corps?.pitchDeg !== undefined ? { pitchDeg: corps.pitchDeg } : {}),
    ...(corps?.eaveSide !== undefined ? { eaveSide: corps.eaveSide } : {}),
  };
}

/**
 * Écrit UN champ de la SURCHARGE de toiture d'un corps (#1715) — pur, testé hors JSX. `undefined` =
 * « suivre » : le champ QUITTE le corps, et un corps qui ne surcharge plus rien perd `roofDefaults`
 * entier. C'est ce qui garde le premier réglage MINIMAL : régler la couverture ne matérialise ni
 * profil ni pente, donc la pente continue de s'adapter à la portée et le profil de suivre la portée.
 * Appelé par le panneau de CORPS de l'inspecteur (`ui/editor/Inspector.tsx`).
 */
export function poseToitureDeCorps(
  body: ArchitectureBody,
  // Le champ est une CLÉ, jamais un paramètre de type : la garde d'éditabilité (#841,
  // `scene-field-editability-guard`) crédite une clé calculée par les littéraux de chaîne de SON
  // type — un `K extends keyof …` ne lui rend rien, et les cinq champs passeraient pour orphelins.
  champ: keyof RoofDefaults,
  valeur: RoofDefaults[keyof RoofDefaults] | undefined,
): ArchitectureBody {
  const { [champ]: _retire, ...reste } = (body.roofDefaults ?? {}) as RoofDefaults;
  if (valeur !== undefined) {
    const roofDefaults: RoofDefaults = { ...reste, [champ]: valeur };
    return { ...body, roofDefaults };
  }
  if (Object.keys(reste).length === 0) {
    const { roofDefaults: _vide, ...sansToiture } = body;
    return sansToiture;
  }
  return { ...body, roofDefaults: reste };
}

/** Pente (°) d'une nappe DÉRIVÉE de portée `spanTiles` : la pente de RÉFÉRENCE, rabattue jusqu'à ce
 *  que le comble tienne dans `riseMaxStoreys` hauteurs d'étage. C'est la PENTE qui s'adapte à la
 *  portée — jamais la couverture qui se redécoupe (#947) : un corps profond porte un toit plus PLAT,
 *  comme le bâti réel. `montée = portée / 2 × tan(pente)` (`riseAt`, `noyau/monde/volume/toits.ts`) ⇒
 *  `pente ≤ atan(2 × montéeMax / portée)`. Arrondie au dixième de degré vers le BAS : la borne reste
 *  tenue et la pente écrite dans la masse reste lisible à l'inspecteur. AUCUN plancher de pente — une
 *  portée qui en exigerait une hors plage sensée sort en masse SIGNALÉE (`validateScene`), jamais
 *  repliée en silence sur une valeur arbitraire. */
export function fittedPitchDeg(spanTiles: number, metresPerTile: number, referencePitchDeg: number, riseMaxStoreys: number): number {
  return Math.floor(penteDeComble(spanTiles, metresPerTile, referencePitchDeg, riseMaxStoreys) * 10) / 10;
}

/** La pente (°) EXACTE que `fittedPitchDeg` arrondit : la référence, rabattue à la borne de comble. Une pente que rien
 *  n'écrit dans une masse (le champ commun d'un groupe de nappes, `noyau/monde/volume/toits.ts`) la prend sans arrondi,
 *  si bien que son faîte tombe sur la borne, à la cote du faîte d'une masse que la même borne rabat. */
export function penteDeComble(spanTiles: number, metresPerTile: number, referencePitchDeg: number, riseMaxStoreys: number): number {
  const capDeg = (Math.atan((2 * riseMaxStoreys * METRES_PER_LEVEL) / (spanTiles * metresPerTile)) * 180) / Math.PI;
  return Math.min(referencePitchDeg, capDeg);
}

/** Portée (m) au-delà de laquelle un corps ne se coiffe plus d'un simple PIGNON — la distance
 *  d'égout à égout qu'une nappe à deux pentes franchit en gardant un comble de proportion tenable.
 *  C'est une contrainte de FORME, jamais de NOMBRE : un corps plus profond garde UNE toiture, en
 *  CROUPE (`hip`) — ses extrémités s'abattent au lieu de dresser deux grands pignons triangulaires,
 *  et le volume se ferme. Valeur relevée sur la planche officielle (`art-ref/page012_img3.png`) :
 *  pour ~48 m de façade, les ailes du plan tiennent dans une bande de 4 à 8 m de profondeur, et leur
 *  élévation ne montre que des pignons. Convertie en cases par `metresPerTile` de la scène — la
 *  borne est MÉTRIQUE, jamais un nombre de cases figé. */
export const ROOF_GABLE_SPAN_MAX_M = 8;

function vkey(x: number, y: number): string { return `${x},${y}`; }

/** Cellules d'une emprise de masse. */
function footprintCells(footprint: readonly RectDeCases[]): Set<string> {
  const out = new Set<string>();
  for (const rect of footprint)
    for (let y = rect.y; y < rect.y + rect.h; y++)
      for (let x = rect.x; x < rect.x + rect.w; x++) out.add(vkey(x, y));
  return out;
}

/** EMPRISE d'un corps PAR ÉTAGE — les `foot` des volumes (`parts[]`) du `storey` de CE `z`. Un corps
 *  n'occupe pas les mêmes cases à tous ses niveaux (retraits, ailes basses, tour), et un bâtiment
 *  peut se décrire en PLUSIEURS corps qui se superposent (rez d'un corps, étage d'un autre) : juger
 *  la couverture sur l'union tous-étages exigerait d'un corps qu'il coiffe l'étage d'un voisin.
 *  Lue par `validateBuildingMasses` (`noyau/validationDuDessin.ts`, portée par-étage de la règle de couverture). */
export function bodyFootCellsByZ(body: ArchitectureBody): Map<number, Set<string>> {
  const out = new Map<number, Set<string>>();
  for (const storey of body.storeys ?? []) {
    const set = out.get(storey.z) ?? (out.set(storey.z, new Set<string>()).get(storey.z)!);
    for (const key of footprintCells(storey.parts.map((part) => part.foot))) set.add(key);
  }
  return out;
}

/** EMPRISE d'un corps, tous étages confondus — union de `bodyFootCellsByZ`. BORNE de ce qu'un corps
 *  peut revendiquer à la dérivation (`deriveArchitectureMasses`) : une colonne se lit du haut de la
 *  scène vers le bas, donc sur toutes ses cases sans distinction d'étage. Vide = corps NON BORNÉ (le
 *  résiduel qui prend tout le plancher que les autres n'ont pas déclaré — au plus un par scène,
 *  `validateArchitectureResiduals` de `noyau/validationDuDessin.ts`) : la dérivation y est sans borne. */
export function bodyFootCells(body: ArchitectureBody): Set<string> {
  const out = new Set<string>();
  for (const cells of bodyFootCellsByZ(body).values()) for (const key of cells) out.add(key);
  return out;
}

/** Composantes 4-connexes de `cells`. */
function componentsOf4(cells: ReadonlySet<string>): Set<string>[] {
  const remaining = new Set(cells);
  const out: Set<string>[] = [];
  while (remaining.size) {
    const start = remaining.values().next().value as string;
    remaining.delete(start);
    const component = new Set<string>([start]);
    const queue = [start];
    for (let i = 0; i < queue.length; i++) {
      const [x, y] = queue[i].split(',').map(Number);
      for (const next of [vkey(x - 1, y), vkey(x + 1, y), vkey(x, y - 1), vkey(x, y + 1)]) {
        if (!remaining.delete(next)) continue;
        component.add(next);
        queue.push(next);
      }
    }
    out.push(component);
  }
  return out;
}

/** Cases de la grille `w×h` ENCLOSES par `sheet` : hors de `sheet`, et sans chemin 4-connexe vers le
 *  DEHORS de la grille qui évite `sheet`. C'est la lecture géométrique d'un TROU — une trémie, un
 *  puits, une cour — par opposition à ce qui borde la nappe (une aile basse accolée communique avec le
 *  dehors, elle n'est enclose de rien). Lue par `deriveArchitectureMasses` : un trou enclos est TOITÉ
 *  par la nappe qui l'entoure. */
function enclosedHolesOf(sheet: ReadonlySet<string>, w: number, h: number): Set<string> {
  const outside = new Set<string>();
  const queue: [number, number][] = [];
  const push = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const key = vkey(x, y);
    if (sheet.has(key) || outside.has(key)) return;
    outside.add(key);
    queue.push([x, y]);
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i];
    push(x - 1, y); push(x + 1, y); push(x, y - 1); push(x, y + 1);
  }
  const holes = new Set<string>();
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const key = vkey(x, y);
      if (!sheet.has(key) && !outside.has(key)) holes.add(key);
    }
  return holes;
}

/** Les COURS de l'emprise `cells` : les cases qu'elle enclôt (`enclosedHolesOf`). Un appentis d'égout `cour`
 *  (`BuildingMass.eaveSide`) descend vers elles. */
export function coursDe(cells: ReadonlySet<string>): Set<string> {
  let w = 0, h = 0;
  for (const key of cells) {
    const [x, y] = key.split(',').map(Number);
    w = Math.max(w, x + 2);
    h = Math.max(h, y + 2);
  }
  return enclosedHolesOf(cells, w, h);
}

/** La masse `mass` est-elle un appentis d'égout `cour` dont l'emprise n'enclôt aucune cour (`coursDe`) ? Sa nappe
 *  resterait à plat : la donnée est refusée. */
export const appentisDeCourSansCour = (mass: Pick<BuildingMass, 'profilDuToit' | 'eaveSide' | 'footprint'>): boolean =>
  mass.profilDuToit === 'shed' && mass.eaveSide === 'cour' && !coursDe(massFootprintCells(mass.footprint)).size;

/** Cases de VOLÉE qui DÉBOUCHENT à l'étage `z` — leurs marches montent du plancher de `z-1` jusqu'à
 *  celui de `z` (`stairFlightCells`, `planDefects.ts`). Vide dès qu'une des deux couches manque : un
 *  trou n'est une trémie que s'il y a un plancher à trouer, et au dernier étage l'ouverture au-dessus
 *  d'une case est le CIEL. Indexée par l'étage de DÉBOUCHÉ, jamais par celui de la marche : c'est la
 *  seule nappe qu'une volée puisse ouvrir. */
export function flightOpeningsAt(scene: Pick<Scene, 'dimensions' | 'layers'>, z: number, cat: Catalogue = catalogueDuProcessus()): ReadonlySet<string> {
  const storeyZs = new Set(scene.layers.map((l) => l.z));
  if (!storeyZs.has(z) || !storeyZs.has(z - 1)) return new Set<string>();
  return stairFlightCells(scene, z - 1, z, cat);
}

/** Cases qu'une nappe d'étage `z` peut légitimement COIFFER sans porter de plancher à `z` — les deux
 *  lectures géométriques de l'ADOPTION (`deriveArchitectureMasses`) : trou ENCLOS du plancher de cet
 *  étage (`enclosedHolesOf` — puits, cage, trémie), ou case de volée qui y DÉBOUCHE
 *  (`flightOpeningsAt`). RÈGLE PARTAGÉE avec `validateBuildingMasses` (`noyau/validationDuDessin.ts`) : ce
 *  qu'une masse a le droit de couvrir sans plancher au sommet est exactement ce que la dérivation
 *  sait adopter. Hors de ces deux lectures, une case sans plancher est un trou d'authoring — et le
 *  ciel se DÉCLARE (`roofExclusions`). */
export function adoptableOpeningsAt(scene: Scene, z: number, cat: Catalogue = catalogueDuProcessus()): ReadonlySet<string> {
  const { w, h } = scene.dimensions;
  const out = enclosedHolesOf(realFloorAt(scene, cat)(z), w, h);
  for (const key of flightOpeningsAt(scene, z, cat)) out.add(key);
  return out;
}

/** Rectangle PLEIN d'aire maximale inscrit dans `cells` — histogramme de colonnes + pile, une passe
 *  en O(cases) : chaque rectangle maximal est examiné une fois, à la dépile de sa colonne la plus
 *  basse. Départage entièrement DÉTERMINISTE, du plus significatif au moins : aire, puis grand côté
 *  (le faîtage le plus long l'emporte à aire égale), puis `y` le plus petit, puis `x` le plus petit —
 *  aucun aléa, la même emprise rend toujours le même rectangle. `null` si `cells` est vide. */
function largestRectIn(cells: ReadonlySet<string>): RectDeCases | null {
  if (!cells.size) return null;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const key of cells) {
    const [x, y] = key.split(',').map(Number);
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  const width = maxX - minX + 1;
  const heights = new Array<number>(width).fill(0);
  const stack: number[] = [];
  let best: RectDeCases | null = null;
  const beats = (a: RectDeCases, b: RectDeCases | null): boolean => {
    if (!b) return true;
    if (a.w * a.h !== b.w * b.h) return a.w * a.h > b.w * b.h;
    const longA = Math.max(a.w, a.h), longB = Math.max(b.w, b.h);
    if (longA !== longB) return longA > longB;
    if (a.y !== b.y) return a.y < b.y;
    return a.x < b.x;
  };
  for (let y = minY; y <= maxY; y++) {
    for (let i = 0; i < width; i++) heights[i] = cells.has(vkey(minX + i, y)) ? heights[i] + 1 : 0;
    stack.length = 0;
    for (let i = 0; i <= width; i++) {
      const cur = i < width ? heights[i] : 0;
      while (stack.length && heights[stack[stack.length - 1]] > cur) {
        const bar = heights[stack.pop()!];
        const left = stack.length ? stack[stack.length - 1] + 1 : 0;
        const candidate = { x: minX + left, y: y - bar + 1, w: i - left, h: bar };
        if (beats(candidate, best)) best = candidate;
      }
      stack.push(i);
    }
  }
  return best;
}

/** Portées LOCALES d'une emprise le long de `axis` : pour chaque tranche (toutes les cellules de même
 *  coordonnée sur `axis`), l'intervalle `[lo, hi[` occupé sur l'axe CROISÉ, en coordonnées de SOMMETS
 *  (`hi` = dernière cellule + 1). Emprise réelle, jamais boîte englobante : une jupe étroite accolée à
 *  une aile large garde SA portée. SOURCE UNIQUE de la lecture de portée, partagée par la dérivation
 *  des masses (choix du faîtage et du profil) et par la formule de montée du builder de toitures
 *  (`riseAt`, `noyau/monde/volume/toits.ts`). */
export function localCrossSpans(cells: ReadonlySet<string>, axis: 'x' | 'y'): Map<number, { lo: number; hi: number }> {
  const rows = new Map<number, { lo: number; hi: number }>();
  for (const key of cells) {
    const [x, y] = key.split(',').map(Number);
    const along = axis === 'x' ? x : y;
    const cross = axis === 'x' ? y : x;
    const row = rows.get(along);
    if (!row) rows.set(along, { lo: cross, hi: cross + 1 });
    else { row.lo = Math.min(row.lo, cross); row.hi = Math.max(row.hi, cross + 1); }
  }
  return rows;
}

/** Portée MAXIMALE (cases) d'une emprise coiffée d'un faîtage porté par `ridge` — la plus large des
 *  tranches perpendiculaires au faîtage. C'est elle qui fixe la montée de la nappe (`montée =
 *  portée / 2 × tan(pente)`), donc la hauteur du comble. */
export function maxCrossSpan(cells: ReadonlySet<string>, ridge: 'x' | 'y'): number {
  let max = 0;
  for (const { lo, hi } of localCrossSpans(cells, ridge).values()) max = Math.max(max, hi - lo);
  return max;
}

/** Axe de faîtage d'une emprise DÉRIVÉE : celui qui donne la plus PETITE portée maximale — le faîtage
 *  court dans le sens de la longueur du corps, et le comble reste le plus bas que la forme permette.
 *  Départage déterministe à portée égale : le grand côté de la boîte englobante, puis 'x'. */
export function ridgeAxisOf(cells: ReadonlySet<string>): 'x' | 'y' {
  const spanX = maxCrossSpan(cells, 'x');
  const spanY = maxCrossSpan(cells, 'y');
  if (spanX !== spanY) return spanX < spanY ? 'x' : 'y';
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const key of cells) {
    const [x, y] = key.split(',').map(Number);
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  return maxX - minX >= maxY - minY ? 'x' : 'y';
}

/** COUVERTURE rectangulaire d'une emprise — extraction gloutonne du rectangle plein d'aire maximale
 *  (`largestRectIn`), répétée sur le reste jusqu'à épuisement. Le résultat PARTITIONNE `cells`
 *  exactement (aucun recouvrement, aucune case perdue) : c'est la forme sous laquelle un `footprint`
 *  (liste de rectangles) décrit un corps en L, en U ou en anneau autour d'une cour. DÉTERMINISTE, et
 *  la récurrence termine toujours — une case isolée est encore un rectangle 1×1. */
export function rectCoverOf(cells: ReadonlySet<string>): RectDeCases[] {
  const remaining = new Set(cells);
  const out: RectDeCases[] = [];
  while (remaining.size) {
    const rect = largestRectIn(remaining)!;
    out.push(rect);
    for (let y = rect.y; y < rect.y + rect.h; y++)
      for (let x = rect.x; x < rect.x + rect.w; x++) remaining.delete(vkey(x, y));
  }
  return out;
}

/** Portée maximale d'un PIGNON en CASES pour cette scène — `ROOF_GABLE_SPAN_MAX_M` ramenée à
 *  l'échelle de la grille, plancher à 1 case (une scène à très grosses cases garde le pignon sur une
 *  case de portée plutôt que sur aucune). */
export function gableSpanMaxTiles(scene: Pick<Scene, 'metresPerTile'>): number {
  return Math.max(1, Math.floor(ROOF_GABLE_SPAN_MAX_M / sceneMetresPerTile(scene)));
}

/** DÉRIVE les masses manquantes de CHAQUE corps depuis le plancher réel (#829, corrige #822 : éditer
 *  un mur ne devait jamais exiger de re-déclarer les toitures). Les masses AUTHORÉES (sans
 *  `BuildingMass.derived`) restent des SURCHARGES — leurs cellules sont retirées du pool à dériver sur
 *  toute la plage `z-levels+1..z` qu'elles couvrent ; `roofExclusions` retire des cellules SANS les
 *  couvrir (cour à ciel ouvert). Les masses PORTANT `derived` sont jetées puis recalculées : la
 *  fonction est IDEMPOTENTE et rejouable sur une scène déjà compilée — c'est ce qui permet à
 *  l'éditeur de faire suivre la toiture quand l'intention change (#841), sans repasser par `buildScene`.
 *  Note : plusieurs corps peuvent coexister sur la MÊME scène — `claimed` est un pool PARTAGÉ, rempli
 *  par les surcharges de TOUS les corps d'abord, puis par la dérivation des corps BORNÉS, puis des autres :
 *  un corps ne dérive JAMAIS une case déjà prise par un autre (surcharge ou dérivation précédente),
 *  sinon deux corps se disputeraient le même plancher et doubleraient le toit. L'ordre du tableau ne
 *  décide de rien : un corps à volumes DÉCLARÉS est BORNÉ à son emprise
 *  (`bodyFootCells`, tous étages confondus — une colonne se lit du haut vers le bas) et, hors d'elle,
 *  ne revendique rien. Un corps SANS volume, non borné, prend le reste : au plus UN par scène
 *  (`validateArchitectureResiduals`, `noyau/validationDuDessin.ts`), sinon l'attribution serait un tirage au sort.
 *  Le reste du plancher réel d'un corps se
 *  regroupe par colonne `(topZ, levels)` — le sommet naturel de la colonne (première case non prise en
 *  descendant depuis le haut de la scène) et le nombre de niveaux qu'elle porte en dessous (plancher
 *  contigu, mêmes retraits) ; une colonne OUVERTE au sommet (trémie de volée, trou enclos de la nappe)
 *  ADOPTE le groupe de ses voisines, le toit passe CONTINU au-dessus d'elle (#1181) — puis chaque
 *  groupe se décompose en composantes 4-connexes, et chaque
 *  composante porte UNE masse : un corps de bâtiment reçoit UN toit. Son emprise se décrit par une
 *  COUVERTURE de rectangles (`rectCoverOf` — un L, un U, un anneau autour d'une cour restent UNE masse),
 *  son faîtage court le long de sa plus grande dimension (`ridgeAxisOf`), et la portée ne règle que la
 *  FORME : au-delà de `gableSpanMaxTiles`, la nappe s'abat en CROUPE plutôt que de dresser deux grands
 *  pignons, et la HAUTEUR du comble est bornée par la pente (`fittedPitchDeg`, #947) : sur une
 *  grande portée la nappe s'aplatit au lieu de monter en pyramide. Profil/pente/matériau =
 *  `body.roofDefaults` — un profil et une pente AUTHORÉS passent avant la lecture de portée, croupe
 *  comprise ; faîtage TOUJOURS explicite pour ne jamais tomber sur le fail-fast
 *  « emprise carrée ». */
export function deriveArchitectureMasses(scene: SceneDesToits, cat: Catalogue = catalogueDuProcessus()): ArchitectureBody[] {
  const floorAt = realFloorAt(scene, cat);
  const layerZs = [...new Set(scene.layers.map((l) => l.z))].sort((a, b) => b - a);
  const { w, h } = scene.dimensions;
  const bodies = scene.architecture ?? [];

  // TRÉMIES de volée, indexées par l'étage de la MARCHE. Une case de volée porte bien un plancher (ses
  // marches) : ce qui la sépare du bâti voisin n'est PAS une ligne de toit, c'est l'ABSENCE de plancher
  // AU-DESSUS d'elle — l'ouverture par laquelle on monte. Sa colonne DÉBOUCHE donc sur la nappe du
  // dessus et en prend le groupe (adoption ci-dessous) : sans cette lecture, la dérivation en fait une
  // composante isolée, donc un édifice, dont l'égout se pose à la cote de la marche (`resolveMass` :
  // relief + `WALL_H_M`) — soit une nappe plantée DANS le volume que le bâti voisin enferme, qui
  // ressort en travers de sa façade.
  // La définition est celle des audits de plan (`stairFlightCells`, `planDefects.ts`) : la MÊME trémie
  // que `auditStairwells` déclare légitime et que `auditFacade` s'interdit de compter en mur manquant.
  // Une seule vérité géométrique — cotes de marches franchissables jusqu'au plancher du dessus —, jamais
  // un seuil de taille ni un test d'encerclement.
  // Indexées par l'étage de DÉBOUCHÉ (`flightOpeningsAt`), jamais par celui de la marche : une volée
  // n'ouvre QUE vers la nappe où elle monte.
  const openings = new Map<number, ReadonlySet<string>>();
  for (const z of layerZs) openings.set(z, flightOpeningsAt(scene, z, cat));

  const claimed = new Set<string>(); // `${x},${y},${z}` déjà pris (surcharge/exclusion de N'IMPORTE quel corps)
  for (const body of bodies) {
    for (const mass of body.masses) {
      if (mass.derived) continue;
      const cells = footprintCells(mass.footprint);
      for (let z = mass.z - mass.niveaux + 1; z <= mass.z; z++)
        for (const key of cells) claimed.add(`${key},${z}`);
    }
    for (const [z, cells] of roofExclusionsByZ(body, cat))
      for (const key of cells) claimed.add(`${key},${z}`);
  }

  // CIEL DÉCLARÉ : une `roofExclusions` vaut pour la COLONNE, pas pour le seul étage où elle est
  // écrite. Retirer la case du seul `z` déclaré laissait la colonne se rabattre d'un cran plus bas et
  // poser une nappe DANS le volume, sous le ciel que l'auteur venait d'ouvrir. Aucune masse d'aucun
  // étage ne coiffe une case déclarée à ciel ouvert.
  const sky = new Set<string>();
  for (const body of bodies)
    for (const cells of roofExclusionsByZ(body, cat).values()) for (const key of cells) sky.add(key);

  const deriver = (body: ArchitectureBody): ArchitectureBody => {
    const overrides = body.masses.filter((mass) => !mass.derived);
    const defaults = toitureEffective(scene, body, cat);
    // BORNE d'emprise : un corps ne dérive que SUR SON PROPRE plancher (`bodyFootCells`), jamais sur
    // celui d'un voisin — `floorAt` rend le plancher de la scène ENTIÈRE, tous corps confondus.
    // Emprise vide (corps sans volume déclaré) = aucune borne : le pool partagé `claimed` reste le
    // seul arbitre, comme pour un bâtiment en cours de saisie à l'éditeur.
    const foot = bodyFootCells(body);
    const bounded = foot.size > 0;

    // COLONNE de chaque case : son sommet naturel (première case non prise en descendant depuis le
    // haut de la scène) et le nombre de niveaux qu'elle porte en dessous.
    type Column = { topZ: number; levels: number };
    const tops = new Map<string, Column>(); // "x,y" → colonne
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (bounded && !foot.has(vkey(x, y))) continue;
        if (sky.has(vkey(x, y))) continue; // ciel déclaré : la colonne entière est hors nappe
        let topZ: number | null = null;
        for (const z of layerZs) {
          if (claimed.has(`${x},${y},${z}`)) continue;
          if (floorAt(z).has(vkey(x, y))) { topZ = z; break; }
        }
        if (topZ === null) continue;
        let levels = 0;
        for (let z = topZ; z >= 0; z--) {
          if (claimed.has(`${x},${y},${z}`)) break;
          if (!floorAt(z).has(vkey(x, y))) break;
          levels++;
        }
        if (!levels) continue;
        tops.set(vkey(x, y), { topZ, levels });
      }

    // ADOPTION des colonnes OUVERTES au sommet (#1181) : une case bâtie dont le plancher s'arrête plus
    // bas que la nappe qui la borde prend le GROUPE de cette nappe — le toit passe CONTINU au-dessus
    // d'elle, à la hauteur de ce qui l'entoure, au lieu de laisser un trou de couverture ou de poser
    // une nappe basse dans le volume. Deux lectures géométriques, jamais un cas « escalier » :
    // la case est un TROU ENCLOS de la nappe (`enclosedHolesOf` — puits de lumière, cage), ou sa
    // propre colonne DÉBOUCHE sur CETTE nappe (`openings`, indexé par l'étage de débouché : ses
    // marches montent jusqu'à ce plancher-là, pas jusqu'à celui d'une tour accolée qui le dépasse).
    // Ce qui borde la nappe sans être enclos ni déboucher — une aile basse accolée — garde
    // sa propre hauteur. Le CIEL OUVERT se DÉCLARE (`roofExclusions`) : ses colonnes n'ont pas de
    // sommet du tout (`sky`), aucune adoption ne les reprend. Une case sans plancher NULLE PART (cour
    // du rez déclarée `exterior`) n'a pas de colonne, donc rien à adopter. Point fixe : chaque adoption fait monter le
    // sommet d'une case, la boucle termine sur le nombre d'étages.
    for (;;) {
      const sheets = new Map<number, Set<string>>();
      for (const [key, col] of tops)
        (sheets.get(col.topZ) ?? sheets.set(col.topZ, new Set<string>()).get(col.topZ)!).add(key);
      const holes = new Map<number, Set<string>>();
      for (const [z, sheet] of sheets) holes.set(z, enclosedHolesOf(sheet, w, h));
      const moves: [string, Column][] = [];
      for (const [key, col] of tops) {
        const [x, y] = key.split(',').map(Number);
        let best: Column | null = null;
        for (const nk of [vkey(x - 1, y), vkey(x + 1, y), vkey(x, y - 1), vkey(x, y + 1)]) {
          const nc = tops.get(nk);
          if (!nc || nc.topZ <= col.topZ) continue;
          if (floorAt(nc.topZ).has(key)) continue; // la case a SON plancher là-haut : rien d'ouvert
          const debouche = nc.topZ === col.topZ + 1 && openings.get(nc.topZ)?.has(key);
          if (!debouche && !holes.get(nc.topZ)?.has(key)) continue;
          let free = true;
          for (let z = nc.topZ - nc.levels + 1; z <= nc.topZ; z++) if (claimed.has(`${key},${z}`)) free = false;
          if (!free) continue;
          if (!best || nc.topZ > best.topZ || (nc.topZ === best.topZ && nc.levels > best.levels)) best = nc;
        }
        if (best) moves.push([key, { topZ: best.topZ, levels: best.levels }]);
      }
      if (!moves.length) break;
      for (const [key, col] of moves) tops.set(key, col);
    }

    const groups = new Map<string, Set<string>>(); // "topZ:levels" → cellules "x,y"
    for (const [key, col] of tops) {
      // Trémie qu'AUCUNE nappe ne domine (dernier étage exclu par construction, ou débouché déjà pris
      // par une surcharge) : elle ne fonde pas d'édifice à la cote de ses marches.
      if (openings.get(col.topZ + 1)?.has(key)) continue;
      const gkey = `${col.topZ}:${col.levels}`;
      const set = groups.get(gkey) ?? (groups.set(gkey, new Set<string>()).get(gkey)!);
      set.add(key);
    }

    const derived: BuildingMass[] = [];
    const spanMaxTiles = gableSpanMaxTiles(scene);
    for (const [key, cells] of groups) {
      const [topZStr, levelsStr] = key.split(':');
      const topZ = Number(topZStr);
      const levels = Number(levelsStr);
      let index = 0;
      for (const component of componentsOf4(cells)) {
        const ridge = ridgeAxisOf(component);
        const span = maxCrossSpan(component, ridge);
        derived.push({
          id: `${body.id}-auto-z${topZ}-l${levels}-${index++}`,
          z: topZ,
          footprint: rectCoverOf(component),
          niveaux: levels,
          // La portée ne choisit plus un NOMBRE de toits, elle choisit une FORME : au-delà de la portée
          // de pignon, le corps garde sa nappe unique et s'abat en croupe.
          profilDuToit: defaults.profile
            ?? (span <= spanMaxTiles ? 'gable' : 'hip'),
          // La PENTE s'adapte à la portée sous la borne de comble ; une pente POSÉE par l'auteur ne
          // s'adapte jamais.
          pitchDeg: defaults.pitchDeg ?? fittedPitchDeg(
            span, sceneMetresPerTile(scene), defaults.penteReference, defaults.riseMaxStoreys,
          ),
          material: defaults.material,
          ridge,
          // `shed` : le côté d'égout bas vient de l'auteur (`RoofDefaults.eaveSide`) — la dérivation le
          // recopie, elle n'en invente aucun. Sans lui, la masse produite est signalée invalide
          // (`validateScene`) plutôt que repliée en silence sur un versant arbitraire.
          ...(defaults.profile === 'shed' && defaults.eaveSide ? { eaveSide: defaults.eaveSide } : {}),
          derived: true,
        });
        for (const cellKey of component)
          for (let z = topZ - levels + 1; z <= topZ; z++) claimed.add(`${cellKey},${z}`);
      }
    }
    return { ...body, masses: [...overrides, ...derived] };
  };
  const estBorne = (body: ArchitectureBody): boolean => bodyFootCells(body).size > 0;
  const derives = new Map([...bodies.filter(estBorne), ...bodies.filter((body) => !estBorne(body))].map((body) => [body, deriver(body)]));
  return bodies.map((body) => garanti(derives.get(body), body.id, 'corps dérivé'));
}

/** Corps d'architecture EFFECTIFS d'une scène — SOURCE UNIQUE lue au point de CONSOMMATION (#841) :
 *  l'intention (`roofDefaults`/`roofExclusions`, masses authorées) et le PLAN (zones intérieures au
 *  rez, plancher réel aux étages) sont les ENTRÉES ; les masses `derived` en sont le CALCUL, jamais un
 *  état à re-synchroniser après chaque mutation. Tout consommateur de `ArchitectureBody.masses` passe
 *  ICI : déplacer une pièce, peindre une case ou
 *  ajouter un étage fait suivre la toiture sans qu'aucune mutation n'ait à le savoir. Les masses
 *  AUTHORÉES (sans `derived`) traversent telles quelles — elles sont l'intention de l'auteur.
 *
 *  Mémoïsée par scène et catalogue, car la dérivation lit quels terrains représentent le vide. */
const derivedArchitecture = memoByRefDeps<SceneDesToits, ArchitectureBody[]>();

export function effectiveArchitecture(scene: SceneDesToits, cat: Catalogue = catalogueDuProcessus()): readonly ArchitectureBody[] {
  if (!scene.architecture?.length) return scene.architecture ?? [];
  return derivedArchitecture(scene, [cat], () => deriveArchitectureMasses(scene, cat));
}

/** MATÉRIALISE la dérivation DANS la scène : forme sous laquelle `buildScene` compile les masses et
 *  sous laquelle l'inspecteur les écrit. Instantané rejoué à la lecture par `effectiveArchitecture` —
 *  aucun consommateur ne s'y adosse. */
export function rederiveRoofMasses(scene: Scene, cat: Catalogue = catalogueDuProcessus()): Scene {
  if (!scene.architecture?.length) return scene;
  return { ...scene, architecture: deriveArchitectureMasses(scene, cat) };
}
