/**
 * BÂTIMENTS — façade de lecture du dataset `src/data/buildings.json` (#1715) et helper PUR du cutaway
 * de toit. Ajouter un bâtiment = ajouter une entrée au dataset ; aucun module TS ne déclare de type de
 * bâtiment.
 *
 * C'est le SEAM unique : la palette de l'éditeur, les ornements du rendu et la dérivation des toitures
 * (`toitureEffective`, `noyau/sceneEdit/toitures.ts`) passent par les accesseurs ci-dessous, jamais par le
 * tableau brut. La façade vit dans `src/noyau/monde` — patron `noyau/monde/terrain/index.ts` (#1690, même
 * domicile) : une façade de DONNÉE lue par l'état obligerait sinon l'état à importer le rendu, alors
 * que le rendu dépend de l'état et jamais l'inverse (AGENTS.md règle 3, mur
 * `murs/purete-imports`, `scripts/guards/lib/couches.mjs`).
 *
 * Le CUTAWAY, plus bas, est l'autre moitié du domaine : la structure réelle d'un bâtiment est faite de
 * murs d'arête (`WallSeg`, destructibles via `structure`) sur un sol de terrain — la walkability et la
 * vue passent par le terrain + `wallBetween`, jamais par une empreinte de bâtiment. Le RENDU du toit
 * (masses de `ArchitectureBody`, `noyau/monde/volume/toits.ts`) se lève en cutaway quand un allié entre
 * dans l'empreinte.
 */
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import type { RectDeCases } from '../../data/schemas/grammaire/valeurs/plan';
import { memoParIdentite } from '../../lib/memoParIdentite';

type BuildingDef = EntreeDuDataset<'buildings'>;
type BuildingFeature = NonNullable<BuildingDef['features']>[number];

/** Ce qu'un porteur de type de bâtiment NOMME à l'écran : l'id qu'il référence et son libellé FR. */
export type BuildingMeta = Pick<BuildingDef, 'id' | 'label'>;

const metasDuCatalogue = memoParIdentite((cat: Catalogue): Readonly<Record<string, BuildingMeta>> =>
  Object.fromEntries(collectionDuCatalogue('buildings', cat).map(({ id, label }) => [id, { id, label }])),
);

export function buildingsMeta(cat: Catalogue = catalogueDuProcessus()): Readonly<Record<string, BuildingMeta>> {
  return metasDuCatalogue(cat);
}

/** COUVERTURE de référence d'un TYPE de bâtiment (`buildings.json › roofMaterial`) : une forge est
 *  couverte d'ardoise par son type. Rendue à `toitureEffective` (`noyau/sceneEdit/toitures.ts`), qui l'insère
 *  entre la surcharge du corps et la toiture de la scène. Corps SANS type, ou type inconnu du dataset
 *  (un id hors dataset est refusé au parse) : `undefined` — l'étage suivant tranche. Une référence NEUVE : la
 *  masse qui la reçoit ne partage pas l'objet du dataset (#2097). */
export function buildingRoofMaterial(style: { id: string } | undefined, cat: Catalogue = catalogueDuProcessus()): { id: string } | undefined {
  const couverture = entreeDe('buildings', style?.id, cat)?.roofMaterial;
  return couverture && { id: couverture.id };
}

/** Ornements d'identité d'un type de bâtiment (clocheton/cheminée/enseigne/étal), repli `[]` — lus par
 *  `ornementsDIdentite` (`./volume/ornements`), un ornement par masse du corps typé. SÉPARÉ des métas d'éditeur.
 *  Un corps SANS type de bâtiment (`ArchitectureBody.style` absent : bourg, hameau) n'en porte aucun. */
export function buildingFeatures(style: { id: string } | undefined, cat: Catalogue = catalogueDuProcessus()): BuildingFeature[] {
  return entreeDe('buildings', style?.id, cat)?.features ?? [];
}

/** Union des rectangles d'une emprise (`BuildingMass.footprint`, plusieurs rectangles) en un ensemble de
 *  cellules (clés « x,y »). */
export function massFootprintCells(footprint: readonly RectDeCases[]): Set<string> {
  const out = new Set<string>();
  for (const rect of footprint)
    for (let y = rect.y; y < rect.y + rect.h; y++)
      for (let x = rect.x; x < rect.x + rect.w; x++) out.add(`${x},${y}`);
  return out;
}

/** Boîte englobante d'une empreinte de masse (`BuildingMass.footprint`, plusieurs rectangles). */
export function massFootBBox(footprint: readonly RectDeCases[]): RectDeCases {
  const x = Math.min(...footprint.map((r) => r.x));
  const y = Math.min(...footprint.map((r) => r.y));
  const x1 = Math.max(...footprint.map((r) => r.x + r.w));
  const y1 = Math.max(...footprint.map((r) => r.y + r.h));
  return { x, y, w: x1 - x, h: y1 - y };
}

/** Le toit d'un bâtiment composé doit-il être masqué (cutaway) ? Vrai dès qu'un allié se tient dans
 *  l'empreinte du toit — l'intérieur est tout-en-scène, sans scène-intérieur séparée. */
export function roofHidden(foot: RectDeCases, allies: { x: number; y: number }[]): boolean {
  return allies.some((a) => a.x >= foot.x && a.x < foot.x + foot.w && a.y >= foot.y && a.y < foot.y + foot.h);
}
