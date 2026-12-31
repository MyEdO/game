/**
 * TERRAINS — façade de lecture du dataset `src/data/terrains.json` (#1690). Ajouter un terrain =
 * ajouter une entrée au dataset ; aucun module TS ne déclare de sol.
 *
 * C'est le SEAM unique : la walkability, le raccord d'arêtes, la Ligne de Vue, les builders de rendu
 * et l'éditeur passent tous par les accesseurs ci-dessous, jamais par le tableau brut.
 *
 */
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../../../data/schemas/catalogue/catalogue';
import type { EntreeDe } from '../../../data/schemas/datasets';
import type * as terrainsDef from '../../../data/schemas/defs/scene/terrains';
import { memoParIdentite } from '../../../lib/memoParIdentite';
import type { Terrain } from '../../../data/schemas/defs-scenes/scene';
import { hash32, seedStream } from '../../../lib/hash';
import { DIR4_ORDER, type Dir4 } from '../../../geometry/dir8';
import { ROLES_DES_TERRAINS, type RoleDeTerrain } from '../../../data/schemas/defs/scene/terrains';


type TerrainDef = EntreeDe<typeof terrainsDef>;
type KitDEscalier = NonNullable<TerrainDef['kitDEscalier']>;

/** Les entrées du dataset, dans l'ordre authoré (palette de l'éditeur, audits de plan). */
export function tousLesTerrains(cat: Catalogue = catalogueDuProcessus()): readonly TerrainDef[] {
  return collectionDuCatalogue('terrains', cat);
}

/**
 * Arrêts d'une rampe de terrain, ORDONNÉS par offset croissant — source UNIQUE des émetteurs de
 * `<linearGradient>` du rendu et de la fiche Codex.
 * SVG lit les `<stop>` dans l'ordre d'ÉMISSION et clampe un offset qui recule sur son prédécesseur :
 * un arrêt émis hors ordre est inerte, sans un mot. L'ordre est aussi exigé au PARSE
 * (`schemas/defs/scene/terrains.ts`) ; le tri ici rend l'émission indépendante de l'ordre des clés du Record.
 */
export const terrainStopsOrdonnes = (stops: TerrainDef['stops']): [string, string][] =>
  Object.entries(stops).sort((a, b) => Number.parseInt(a[0], 10) - Number.parseInt(b[0], 10));

/** Ids du dataset, dans l'ordre authoré. */
export function terrainIds(cat: Catalogue = catalogueDuProcessus()): string[] {
  return tousLesTerrains(cat).map((t) => t.id);
}

/** L'entrée d'un id, ou `undefined` — le seul accès brut, pour un appelant qui porte son propre repli. */
export function terrainEntree(id: string, cat: Catalogue = catalogueDuProcessus()): TerrainDef | undefined {
  return entreeDe('terrains', id, cat);
}

/** Nom d'auteur d'un terrain, id garanti au parse (`idDe('terrain')`) : un id inconnu LÈVE (#3031). */
export function terrainLabel(id: string, cat: Catalogue = catalogueDuProcessus()): string {
  const entree = terrainEntree(id, cat);
  if (!entree) throw new Error(`terrainLabel : terrain inconnu « ${id} »`);
  return entree.label;
}

export function terrainWalkable(id: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  return terrainEntree(id, cat)?.walkable ?? false;
}
export function terrainPriority(id: string, cat: Catalogue = catalogueDuProcessus()): number {
  return terrainEntree(id, cat)?.priority ?? 0;
}
/** Le terrain coupe la Ligne de Vue (`lineOfSightCover`, brouillard de vision). */
export function terrainOpaque(id: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  return terrainEntree(id, cat)?.opaque === true;
}
/** Le terrain est un plein de matière, roche, mur ou futaie, que seul traverse qui passe les obstacles (`obstacleSolide`). */
export function terrainSolide(id: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  return terrainEntree(id, cat)?.solide === true;
}
/** Surface BÂTIE : construction qui PORTE l'étage posé dessus. */
export function terrainBuilt(id: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  return terrainEntree(id, cat)?.built === true;
}
/**
 * LES RÔLES ADRESSÉS (#1789) — le moteur ne récite aucun id : il demande au dataset QUI tient le
 * rôle. `absence` = la non-tuile (ce qu'une couche porte là où rien n'est bâti) ; `bordDuMonde` = ce
 * que la grille rend au-delà de ses bornes ; `coqueDeNavire` = ce que la pose d'un navire met sous ses
 * ponts (#4106). Le schéma (`defs/scene/terrains.ts`, `affinerDataset`) exige
 * qu'EXACTEMENT une entrée porte chacun : le porteur est donc une FONCTION du dataset, vivante comme
 * l'index, et l'absence de porteur est un dataset ROMPU, pas un cas à replier en silence.
 */
function porteurDuRole(lesTerrains: readonly TerrainDef[], role: RoleDeTerrain): Terrain {
  const porteurs = lesTerrains.filter((t) => t[role] === true);
  if (porteurs.length !== 1)
    throw new Error(
      `terrains : le rôle « ${role} » est porté par ${porteurs.length} entrée(s) (${porteurs.map((t) => t.id).join(', ') || 'aucune'}) — il en faut EXACTEMENT une`,
    );
  return porteurs[0].id;
}

const absenceDuCatalogue = memoParIdentite((cat: Catalogue) => porteurDuRole(tousLesTerrains(cat), 'absence'));
const bordDuCatalogue = memoParIdentite((cat: Catalogue) => porteurDuRole(tousLesTerrains(cat), 'bordDuMonde'));
const coqueDuCatalogue = memoParIdentite((cat: Catalogue) => porteurDuRole(tousLesTerrains(cat), 'coqueDeNavire'));

/** Le terrain qui EST l'absence de tuile — ce qu'une couche porte là où rien n'est bâti. */
export function terrainAbsent(cat: Catalogue = catalogueDuProcessus()): Terrain {
  return absenceDuCatalogue(cat);
}

/** Ce terrain est-il l'absence de tuile ? Un id INCONNU n'est pas une absence : c'est un id inconnu. */
export function estAbsent(id: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  return terrainEntree(id, cat)?.absence === true;
}

/** Le terrain que la grille rend AU-DELÀ de ses bornes (`tileAt` hors grille) — ses propriétés font
 *  la Ligne de Vue et les piliers au bord du monde ; aucun raccord d'arêtes n'y déborde (`edgeBlends`). */
export function terrainHorsGrille(cat: Catalogue = catalogueDuProcessus()): Terrain {
  return bordDuCatalogue(cat);
}

/** Le terrain que la pose d'un navire met sous ses ponts (`poserLeNavire`, `src/noyau/planDeNavire.ts`). */
export function terrainDeCoque(cat: Catalogue = catalogueDuProcessus()): Terrain {
  return coqueDuCatalogue(cat);
}

/** Ce terrain est-il la coque sous les ponts d'un navire (`terrainDeCoque`) ? */
export function estDeLaCoque(id: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  return terrainEntree(id, cat)?.coqueDeNavire === true;
}

/**
 * TERRAINS ÉLECTIFS (#1789) — ceux qu'un AUTEUR peut élire comme terrain de référence d'une op
 * (`offTerrainMod` : « la créature se meut dans un élément que le marcheur ne foule pas »). Un porteur
 * de RÔLE n'en est pas : l'absence de tuile n'est pas un élément où l'on nage, et le bord du monde
 * n'est pas un lieu, ni la coque sous un pont un élément. Le filtre se dérive des DRAPEAUX du dataset, jamais d'une liste d'ids récitée :
 * un rôle déposé demain sur une autre entrée la retire de la palette le jour même.
 */
const electifsDuCatalogue = memoParIdentite((cat: Catalogue) =>
  tousLesTerrains(cat).filter((t) => ROLES_DES_TERRAINS.every((role) => t[role] !== true)),
);

/** Les terrains ÉLECTIBLES par un auteur — le dataset MOINS les porteurs de rôle, ordre authoré. */
export function terrainsElectifs(cat: Catalogue = catalogueDuProcessus()): readonly TerrainDef[] {
  return electifsDuCatalogue(cat);
}

/**
 * GLYPHE D'AUTHORING (#1789) — le caractère qui pose ce terrain dans une carte ASCII. C'est une
 * DONNÉE de l'entrée (`terrains.json › ascii`, unique et hors grammaire du plan, tenu au parse) : la
 * légende de base d'un plan se DÉRIVE du dataset au lieu d'être récitée par le lecteur, et un terrain
 * déposé demain au Codex avec son glyphe s'écrit dans les plans le jour même.
 */
const glyphesDesTerrains = (lesTerrains: readonly TerrainDef[]): Readonly<Record<string, Terrain>> =>
  Object.fromEntries(lesTerrains.filter((t) => typeof t.ascii === 'string').map((t) => [t.ascii as string, t.id]));
const glyphesDuCatalogue = memoParIdentite((cat: Catalogue) => glyphesDesTerrains(tousLesTerrains(cat)));

/** Le glyphe d'authoring d'un terrain, ou `undefined` — tous n'en portent pas. */
export function glypheDe(id: string, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  return terrainEntree(id, cat)?.ascii;
}

/** La LÉGENDE DE BASE de toute carte ASCII : glyphe déclaré → id de terrain, index vivant. Une `legend`
 *  de scène se pose PAR-DESSUS (elle surcharge, elle ne remplace pas). */
export function terrainsAvecGlyphe(cat: Catalogue = catalogueDuProcessus()): Readonly<Record<string, Terrain>> {
  return glyphesDuCatalogue(cat);
}

/** Le décor que le terrain `terrain` pose sur la case MONDE (x, y, z) : l'un de ses `overlayProps` (id de
 *  `props.json`) et son cap cardinal, tous deux tirés du flux `seedStream(hash32('decor', x, y, z))` — la même case rend le même
 *  décor dans tous les rendus, sans état. `undefined` pour un terrain qui ne pose aucun décor. */
export function decorDuTerrain(terrain: string, x: number, y: number, z: number, cat: Catalogue = catalogueDuProcessus()): { prop: string; cap: Dir4 } | undefined {
  const essences = terrainEntree(terrain, cat)?.overlayProps;
  if (!essences) return undefined;
  const r = seedStream(hash32('decor', x, y, z));
  return { prop: essences[Math.floor(r() * essences.length)], cap: DIR4_ORDER[Math.floor(r() * DIR4_ORDER.length)] };
}
/** Hauteur (m) du BLOC PLEIN d'un terrain (rendu seulement — s'ajoute à `heightAt` pour l'AFFICHAGE), 0 sinon. */
export function terrainSolidHeightM(id: string, cat: Catalogue = catalogueDuProcessus()): number {
  return terrainEntree(id, cat)?.solidHeightM ?? 0;
}
/** MATIÈRE des faces verticales du BLOC PLEIN d'un terrain (#1691) — id de `materials.json` domaine
 *  `relief`, lu par `noyau/monde/volume/floors.ts`. `undefined` sur un terrain sans bloc plein : le
 *  schéma exige le champ si et seulement si `solidHeightM` est posée, l'appelant n'a donc à le
 *  demander que pour un bloc. */
export function terrainMatiere(id: string, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  return terrainEntree(id, cat)?.matiere?.id;
}
/** Famille du kit 3D d'escalier d'un terrain (#4471), lue par `noyau/monde/cotesDeMarches.ts`. `undefined` hors d'un
 *  terrain bâti sans bloc plein : le schéma l'exige sur chacun, seuls à porter des marches. */
export function terrainKitDEscalier(id: string, cat: Catalogue = catalogueDuProcessus()): KitDEscalier | undefined {
  return terrainEntree(id, cat)?.kitDEscalier;
}
