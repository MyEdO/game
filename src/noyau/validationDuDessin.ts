/** Ce qu’une carte dessinée doit tenir : ses restes d’architecture, ses bâtiments et le soutien de ses étages. */
import type { Scene } from './monde/scene';
import { tileAt } from './monde/scene';
// PLAGE de pente : la source UNIQUE est le schéma de scène, qui en borne DÉJÀ le parse
// (`sceneRoofDefaultsSchema`/`roofDefaultsSchema`).
import { PENTE_TOIT_DEG } from '../data/schemas/grammaire/bati';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
// SOLS NUS : la primitive PARTAGÉE de l'audit de plan (`terrains.json › built`, complément) — la CLI
// `map:check` (famille `etage-sans-appui`) et cette porte jugent le même appui sur le même ensemble.
import { groundTerrains } from './planDefects';
import { estAbsent } from './monde/terrain';
import { massFootprintCells } from './monde/buildings';
import { realFloorAt, roofExclusionsByZ, bodyFootCellsByZ, bodyFootCells, adoptableOpeningsAt, appentisDeCourSansCour } from './sceneEdit/toitures';

/** Un corps NON BORNÉ (aucun `storeys[].parts[].foot` — `bodyFootCells` vide) dérive sur TOUT le
 *  plancher que les autres n'ont pas pris : c'est le RÉSIDUEL de la scène, et il n'en tient qu'un. À
 *  DEUX, la dérivation (`deriveArchitectureMasses`) les départage sur le seul ORDRE du tableau
 *  `architecture` — mesuré sur La Diligence : ordre déclaré → `diligence` prend les 654 cases et ses 5
 *  masses, ordre inversé → `architecture-0` les prend toutes. Un tirage au sort silencieux n'est pas
 *  une attribution : `buildScene` REFUSE.
 *  Deux verdicts, dans cet ordre (le second n'est SAIN qu'une fois le premier tenu : à résiduel unique,
 *  ce qu'il dérive ne dépend plus de l'ordre) :
 *  1. CONCURRENCE — ≥2 corps non bornés alors qu'au moins une case de plancher réel n'est déclarée par
 *     personne (hors emprise d'un corps borné, hors masse authorée, hors ciel ouvert).
 *  2. DONNÉE MORTE — un corps non borné qui ne déclare RIEN (aucun `part`, `roomZoneIds`, façade, masse
 *     authorée ni `roofExclusions`) et ne porte AUCUNE masse dérivée : il ne décrit aucun bâti. */
export function validateArchitectureResiduals(scene: Scene, cat: Catalogue = catalogueDuProcessus()): void {
  const bodies = scene.architecture ?? [];
  const unbounded = bodies.filter((body) => bodyFootCells(body).size === 0);
  if (!unbounded.length) return;

  const floorAt = realFloorAt(scene, cat);
  const spokenFor = new Set<string>();
  for (const body of bodies) {
    for (const key of bodyFootCells(body)) spokenFor.add(key);
    for (const mass of body.masses) {
      if (mass.derived) continue;
      for (const key of massFootprintCells(mass.footprint)) spokenFor.add(key);
    }
    for (const cells of roofExclusionsByZ(body, cat).values()) for (const key of cells) spokenFor.add(key);
  }
  const claimable = new Set<string>();
  for (const z of new Set([0, ...scene.layers.map((layer) => layer.z)]))
    for (const key of floorAt(z)) if (!spokenFor.has(key)) claimable.add(key);

  if (unbounded.length > 1 && claimable.size) {
    const noms = unbounded.map((body) => `« ${body.id} »`).join(', ');
    throw new Error(`corps NON BORNÉS en concurrence (${noms}) : ${claimable.size} case(s) de plancher ne relèvent d'aucune emprise déclarée, et leur attribution ne tient qu'à l'ORDRE du tableau \`architecture\` — déclare l'emprise (\`storeys[].parts[].foot\`) de l'un des deux, ou supprime le corps de trop`);
  }

  for (const body of unbounded) {
    const declare = body.masses.some((mass) => !mass.derived)
      || body.storeys.some((storey) => storey.parts.length || (storey.roomZoneIds ?? []).length)
      || body.facades.length > 0
      || (body.roofExclusions ?? []).length > 0;
    if (declare) continue;
    if (body.masses.some((mass) => massFootprintCells(mass.footprint).size)) continue;
    throw new Error(`corps « ${body.id} » : ne déclare RIEN (aucun volume, zone de pièce, façade, masse ni exclusion) et ne porte aucune masse dérivée — donnée MORTE, retire-le de \`architecture\``);
  }
}

/** Les règles FAIL-FAST d'une masse de bâtiment (#823) — l'auteur est un agent qui ne peut pas juger
 *  son résultat à l'œil : `buildScene` REFUSE une masse incohérente plutôt que de compiler un bâtiment
 *  troué. Chaque message nomme la case/masse fautive et dit QUOI corriger. Une masse à `niveaux` niveaux
 *  COUVRE tous les étages depuis `z − levels + 1` jusqu'à `z` : c'est sur CETTE PLAGE que les règles
 *  comparent, pas seulement l'étage `z` de la masse — sinon un étage entièrement couvert par une masse
 *  à étage serait accusé à tort d'un « plancher sans masse ».
 *  Note #829 : cette fonction tourne sur les masses FINALES (surcharges déclarées + dérivées par
 *  `deriveArchitectureMasses`, cf. `buildScene`). Deux portées : le CORPS (chaque règle se juge sur
 *  les masses d'un corps et, PAR ÉTAGE, sur l'emprise que ce corps y déclare — `bodyFootCellsByZ`,
 *  jamais sur le plancher de la scène entière que `realFloorAt` rend tous corps confondus) ; puis la
 *  SCÈNE (toute case de plancher réel relève d'un corps — masse ou exclusion à ciel ouvert). */
export function validateBuildingMasses(scene: Scene, cat: Catalogue): void {
  validateArchitectureResiduals(scene, cat); // à qui revient le plancher non déclaré : à UN seul corps
  const isContiguous = (cells: ReadonlySet<string>): boolean => {
    if (cells.size <= 1) return true;
    const start = [...cells][0];
    const seen = new Set([start]);
    const queue = [start];
    for (let i = 0; i < queue.length; i++) {
      const [x, y] = queue[i].split(',').map(Number);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const key = `${x + dx},${y + dy}`;
        if (cells.has(key) && !seen.has(key)) { seen.add(key); queue.push(key); }
      }
    }
    return seen.size === cells.size;
  };
  const layerZs = new Set(scene.layers.map((l) => l.z));
  const floorAt = realFloorAt(scene, cat);
  /** Ce que CHAQUE corps couvre (masses par étage) ou dispense (ciel ouvert) — relu par la règle de
   *  COMPLÉTUDE de scène, une fois tous les corps passés. */
  const covered: { coverage: Map<number, Map<string, string>>; sky: ReadonlySet<string> }[] = [];

  for (const body of scene.architecture ?? []) {
    // CIEL DÉCLARÉ à la COLONNE : une `roofExclusions` dispense la case de couverture à TOUS ses
    // étages, comme la dérivation qui n'y pose aucune masse (`deriveArchitectureMasses`) —
    // l'exiger à l'étage du dessous réclamerait un toit sous le ciel que l'auteur vient d'ouvrir.
    const sky = new Set<string>();
    for (const cells of roofExclusionsByZ(body, cat).values()) for (const key of cells) sky.add(key);
    // EMPRISE du corps PAR ÉTAGE (`bodyFootCellsByZ`) : `floorAt` rend le plancher de la scène
    // ENTIÈRE (tous corps confondus) et un bâtiment peut se décrire en plusieurs corps SUPERPOSÉS
    // (rez de l'un, étage de l'autre) — la couverture ne s'exige d'un corps qu'aux étages où il
    // déclare un volume, et seulement sur les cases de ce volume.
    const footByZ = bodyFootCellsByZ(body);
    for (const mass of body.masses) {
      if (!Number.isInteger(mass.niveaux) || mass.niveaux < 1)
        throw new Error(`masse « ${mass.id} » (corps « ${body.id} ») : \`niveaux\` invalide (${mass.niveaux}) — entier ≥ 1 attendu`);
      if (!Number.isFinite(mass.pitchDeg) || mass.pitchDeg < PENTE_TOIT_DEG.min || mass.pitchDeg > PENTE_TOIT_DEG.max)
        throw new Error(`masse « ${mass.id} » (corps « ${body.id} ») : pente ${mass.pitchDeg}° hors plage sensée [${PENTE_TOIT_DEG.min}°, ${PENTE_TOIT_DEG.max}°] — corrige \`pitchDeg\``);
      const cells = massFootprintCells(mass.footprint);
      if (!cells.size)
        throw new Error(`masse « ${mass.id} » (corps « ${body.id} ») : emprise vide — \`footprint\` doit contenir au moins un rectangle`);
      if (!isContiguous(cells))
        throw new Error(`masse « ${mass.id} » (corps « ${body.id} ») : emprise NON CONTIGUË — une masse est un seul bloc connexe (4-adjacence) ; scinde-la en plusieurs masses`);
      if ((mass.profilDuToit === 'gable' || mass.profilDuToit === 'hip') && !mass.ridge) {
        const xs = [...cells].map((k) => Number(k.split(',')[0]));
        const ys = [...cells].map((k) => Number(k.split(',')[1]));
        const bw = Math.max(...xs) - Math.min(...xs) + 1;
        const bh = Math.max(...ys) - Math.min(...ys) + 1;
        if (bw === bh)
          throw new Error(`masse « ${mass.id} » (corps « ${body.id} ») : emprise carrée (${bw}×${bh}) — l'axe de faîtage (\`ridge\`) est ambigu, déclare-le ('x' ou 'y')`);
      }
      if (mass.profilDuToit === 'shed' && !mass.eaveSide)
        throw new Error(`masse « ${mass.id} » (corps « ${body.id} ») : profil \`shed\` sans \`eaveSide\` déclaré — précise le côté d'égout bas ('N'|'E'|'S'|'O'|'cour')`);
      if (appentisDeCourSansCour(mass))
        throw new Error(`masse « ${mass.id} » (corps « ${body.id} ») : égout \`cour\` sans cour — l'emprise n'enclôt aucun vide ; ferme l'anneau ou déclare un côté ('N'|'E'|'S'|'O')`);
      if (mass.z !== 0 && !layerZs.has(mass.z))
        throw new Error(`masse « ${mass.id} » (corps « ${body.id} ») : étage ${mass.z} inexistant — ajoute la couche ou corrige \`z\``);
    }

    // Règle 1 (silhouette assertée) : au sommet `mass.z` d'une masse — le SEUL étage où son empreinte
    // est une AFFIRMATION explicite de l'auteur — toute case doit être BÂTIE : plancher réel à cet
    // étage, ou OUVERTURE que la dérivation sait coiffer (#1181) — trou enclos de la nappe, case de
    // volée qui débouche à cet étage — portant un plancher plus bas dans la plage de la masse. La
    // géométrie est celle de l'ADOPTION (`adoptableOpeningsAt`, `noyau/sceneEdit/toitures.ts`), partagée et non
    // recopiée : ce qu'une masse a le droit de couvrir sans plancher au sommet est exactement ce que
    // la dérivation adopte. Une encoche de BORD — jamais enclose, sans marche qui y monte — reste
    // refusée quel que soit `niveaux`, et le ciel ouvert se DÉCLARE (`roofExclusions`).
    // Règle 2/3 (couverture/chevauchement) : sur TOUTE la plage `z − levels + 1 … z`, PAS seulement le
    // sommet — une masse à étage COUVRE structurellement ses niveaux inférieurs par construction (les
    // murs vont jusqu'en bas), donc son empreinte y compte comme couverture SANS devoir coïncider
    // exactement avec le plancher intérieur du dessous (une pièce du rez peut être plus subdivisée /
    // moins étiquetée que la silhouette de l'étage qui la coiffe — mesuré sur La Diligence : 48 cases
    // d'étage sans étiquette de zone au rez, légitimes). Chevaucher DEUX masses au même étage reste
    // toujours une erreur, à N'IMPORTE quel niveau de la plage.
    const coverage = new Map<number, Map<string, string>>(); // z → (cellKey → massId propriétaire)
    for (const mass of body.masses) {
      const cells = massFootprintCells(mass.footprint);
      const floorTop = floorAt(mass.z);
      const adoptable = adoptableOpeningsAt(scene, mass.z, cat);
      const bearing = (key: string): boolean => {
        if (!adoptable.has(key)) return false;
        for (let z = mass.z - mass.niveaux + 1; z < mass.z; z++) if (floorAt(z).has(key)) return true;
        return false;
      };
      for (const key of cells)
        if (!floorTop.has(key) && !bearing(key)) {
          const [x, y] = key.split(',').map(Number);
          throw new Error(`masse « ${mass.id} » (corps « ${body.id} ») : case (${x},${y}) hors du plancher réel de l'étage ${mass.z} — retire-la de l'emprise, ou étends/déclare la zone/le plancher qui la justifie`);
        }
      for (let z = mass.z - mass.niveaux + 1; z <= mass.z; z++) {
        const at = coverage.get(z) ?? (coverage.set(z, new Map()).get(z)!);
        for (const key of cells) {
          const owner = at.get(key);
          if (owner && owner !== mass.id) {
            const [x, y] = key.split(',').map(Number);
            throw new Error(`corps « ${body.id} » : case (${x},${y}) à l'étage ${z} CHEVAUCHÉE par les masses « ${owner} » et « ${mass.id} » — les masses doivent partitionner le plancher sans recouvrement`);
          }
          at.set(key, mass.id);
        }
      }
    }
    // Couverture exigée sur TOUT étage où le corps DÉCLARE un volume — pas seulement sur ceux où il
    // a POSÉ une masse : un corps dont l'emprise est bâtie mais qui finit SANS aucune masse (masses
    // authorées retirées et dérivation empêchée — cases déjà revendiquées par la surcharge d'un
    // autre corps) laisserait sinon son plancher nu sans que rien ne le dise.
    for (const [z, foot] of [...footByZ].sort((a, b) => a[0] - b[0])) {
      const at = coverage.get(z) ?? new Map<string, string>();
      const floor = floorAt(z);
      for (const key of floor) {
        if (!foot.has(key)) continue;
        if (sky.has(key)) continue; // #829 : cour à ciel ouvert déclarée — aucune masse n'est due
        if (!at.has(key)) {
          const [x, y] = key.split(',').map(Number);
          throw new Error(`corps « ${body.id} » : case de plancher (${x},${y}) à l'étage ${z} n'appartient à AUCUNE masse — ajoute-la à une masse existante ou crée une masse qui la couvre`);
        }
      }
    }
    covered.push({ coverage, sky });
  }

  // COMPLÉTUDE DE SCÈNE : la règle par-corps ci-dessus ne juge un corps que sur SON emprise déclarée
  // (`bodyFootCellsByZ`) — un `foot` plus PETIT que l'intérieur réellement clos par les murs laissait
  // donc la différence hors de toute masse SANS que rien ne le dise (mesuré : mur 4×4, `foot` 2×2 →
  // 12 cases nues, aucune erreur). Le plancher réel de la scène se juge donc AUSSI en entier : chaque
  // case appartient à la masse d'un corps, ou à l'exclusion à ciel ouvert d'un corps.
  for (const z of [...new Set([0, ...layerZs])].sort((a, b) => a - b)) {
    for (const key of floorAt(z)) {
      if (covered.some(({ coverage, sky }) => coverage.get(z)?.has(key) || sky.has(key))) continue;
      const [x, y] = key.split(',').map(Number);
      throw new Error(`case de plancher (${x},${y}) à l'étage ${z} n'est couverte par AUCUN corps — étends le \`foot\` du corps qui la contient, déclare une masse qui la couvre, ou une \`roofExclusions\` si elle est à ciel ouvert`);
    }
  }
}


/** Une case d'étage (z>0) doit REPOSER sur quelque chose — plancher/pavé au sol, ou une masse de
 *  l'étage inférieur — jamais un sol NU, c.-à-d. tout terrain sans `built` (#825ter, mesuré : 5 cases de La Diligence
 *  posées sur l'herbe, rien ne le détectait). Portée aux SEULS étages qui portent une masse de
 *  bâtiment (`ArchitectureBody.masses`) : un chemin de ronde (corps d'ouvrage de `cells.wall`, sans masse) est un
 *  système DÉJÀ validé à part (#818) — sa surface porte sur la maçonnerie du rempart, jamais un
 *  plancher/pavé, et ce n'est pas ce que cette règle vérifie. `tolerated` = cases DÉJÀ mesurées
 *  fautives sur un plan EXISTANT (`MapSpec.knownUnsupportedFloor`), tolérées ICI le temps du lot de
 *  correction du plan qui les traite — jamais un contournement silencieux : chaque case tolérée est
 *  NOMMÉE par son auteur. */
export function validateFloorSupport(scene: Scene, tolerated: ReadonlySet<string>, cat: Catalogue): void {
  if (!(scene.architecture ?? []).some((body) => body.masses.length)) return; // aucun bâtiment authoré
  const { w, h } = scene.dimensions;
  // Sols NUS lus à la DONNÉE (`groundTerrains`, complément de `built`) : réciter trois ids laissait
  // les 14 autres sols nus (`sable`, `boue`, `neige`, `eau`, `lave`…) hors de la règle — la même case
  // d'étage levait sur « herbe » et passait en silence sur « sable ».
  const solsNus = groundTerrains(cat);
  for (const layer of scene.layers) {
    if (layer.z <= 0) continue;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (estAbsent(tileAt(scene, x, y, layer.z, cat), cat)) continue;
        if (tolerated.has(`${x},${y},${layer.z}`)) continue;
        const belowZ = layer.z - 1;
        const belowTerrain = tileAt(scene, x, y, belowZ, cat);
        if (!solsNus.has(belowTerrain)) continue;
        const built = (scene.architecture ?? []).some((body) =>
          body.masses.some((mass) => belowZ >= mass.z - mass.niveaux + 1 && belowZ <= mass.z
            && mass.footprint.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)));
        if (built) continue;
        throw new Error(`case d'étage (${x},${y},z${layer.z}) posée sur « ${belowTerrain} » — un plancher d'étage doit reposer sur une SURFACE BÂTIE (\`terrains.json › built\`) ou sur une masse de l'étage inférieur, jamais sur un sol nu (\`MapSpec.knownUnsupportedFloor\` pour tolérer un défaut de plan déjà mesuré)`);
      }
  }
}
