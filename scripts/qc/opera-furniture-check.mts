/**
 * QC (assertions) — vérifie le placement du MOBILIER de `opera/furnished` (`scenarioEntities`) contre la
 * géométrie `opera/floorplan` : aucun prop
 * (z=0) ne doit tomber DANS un mur (case non marchable), sur le PARTERRE (une case, un siège),
 * ni hors de la grille. Liste les anomalies. Exit 0 si propre.  npx tsx scripts/qc/opera-furniture-check.mts
 */
import { buildOperaFloorplan, parterreSeatCells } from '../../src/scenes/opera/floorplan';
import { scenarioEntities } from '../../src/scenes/opera/furnished';
import { tileAt } from '../../src/noyau/monde/scene';
import { sceneMetresPerTile } from '../../src/geometry/grid';
import { propFootTiles } from '../../src/noyau/monde/footprint';
import { terrainWalkable } from '../../src/noyau/monde/terrain';
import { emprise } from '../../src/noyau/monde/volume/decorVolumique.testkit';
import { entreeDe } from '../../src/data/schemas/catalogue/catalogue';
import { composerLeJeu } from '../../src/hote/catalogue';

const catalogue = composerLeJeu({ regles: {} });
const scene = buildOperaFloorplan(catalogue);
const W = scene.dimensions.w, H = scene.dimensions.h;
const seatSet = new Set(parterreSeatCells().map((c) => `${c.x},${c.y}`));
const bad: string[] = [];

/** L'objet `id` pend-il au-dessus du sol : aucune primitive de son volume ne le touche. */
const suspendu = (id: string): boolean => !!entreeDe('props', id, catalogue)?.volume?.primitives.every((p) => emprise(p).bas > 0);
/** Les objets posés sur chaque case du parterre. */
const auParterre = new Map<string, string[]>();

const entites = scenarioEntities();
for (const e of entites) {
  if (e.kind !== 'prop' || !e.decor || suspendu(e.decor.id)) continue;
  const z = e.z ?? 0;
  for (const { x, y } of propFootTiles(e.decor.id, e.pos, e, sceneMetresPerTile(scene))) {
    if (x < 0 || y < 0 || x >= W || y >= H) { bad.push(`${e.id} HORS-GRILLE (${x},${y})`); continue; }
    const t = tileAt(scene, x, y, z);
    if (!terrainWalkable(t)) bad.push(`${e.id} DANS UN MUR/vide (${x},${y}) tile=${t} z=${z}`);
    if (z === 0 && seatSet.has(`${x},${y}`)) auParterre.set(`${x},${y}`, [...(auParterre.get(`${x},${y}`) ?? []), e.id]);
  }
}

// Une case du parterre ne porte que son siège.
for (const [case_, ids] of auParterre) if (ids.length > 1) bad.push(`${ids.join(' + ')} SUR LE PARTERRE (${case_})`);

if (bad.length) {
  console.error(`KO: ${bad.length} anomalies de placement :`);
  for (const b of bad) console.error('  - ' + b);
  process.exit(1);
}
const props = entites.filter((e) => e.kind === 'prop' && e.decor).length;
console.log(`OK: ${props} props placés, 0 anomalie (aucun dans un mur / sur le parterre / hors grille).`);
