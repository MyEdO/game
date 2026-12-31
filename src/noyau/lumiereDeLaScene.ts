/**
 * LA LUMIÈRE D'UNE SCÈNE (#3476, lot B), que tout hôte du noyau pose telle quelle : le soleil de l'heure (`monde/soleil`),
 * l'ambiante du palier de lumière (`ambientScalar`, `lightLevels.json`), le ciel et la brume de profondeur du lieu
 * (`ambiance.json › pov`), la teinte de la météo du lieu (`fxDuLieu`) et les sources ponctuelles de la scène
 * (`sceneLightSources`, ton `lightTones.json`, un ton hors catalogue au repli visible `MISSING_TONE`), chacune avec la
 * flamme et le son en boucle de son ton (#3783). Les énergies et les teintes de nuit sont des choix de RENDU, aucune
 * règle ne les chiffre. Repère des builders : X = est, Y = haut, Z = sud, en cases.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { EntreeVivante } from '../data/schemas/datasets';
import type { VisuelDeLumiere } from '../data/schemas/grammaire/marque';
import { sonDEffet, type SonDEffet } from '../data/schemas/sons/registre';
import type { FeuDuBati, PointDeBati } from './monde/bati/atelier';
import { isIndoor, tileAt, type Scene } from './monde/scene';
import { terrainOpaque, terrainWalkable } from './monde/terrain';
import { catalogEntry, MISSING_ID, MISSING_LABEL, MISSING_TONE } from './monde/volume/missing';
import { hauteurDeLaFlamme, mapLights, type LightSource } from './monde/vision';

type LightToneDef = EntreeVivante<EntreeDuDataset<'lightTones'>>;

/** La largeur (cases) du fondu où le sol du hors-carte se perd dans la pénombre, hors de l'immersion. */
const FONDU_DU_HORS_CARTE_CASES = 6;
/** Énergie d'une source de ton d'intensité 1. */
const ENERGIE_DES_SOURCES = 2.5;
/** Ton d'une source qui ne nomme pas le sien. */
const TON_PAR_DEFAUT = 'flamme';
/** Le ton de repli visible d'un id hors de `lightTones.json` : la couleur d'alarme, sans vacillement. */
const TON_HORS_CATALOGUE: LightToneDef = { id: MISSING_ID, type: 'lightTones', label: MISSING_LABEL, couleur: MISSING_TONE, intensity: 1 };

export interface SourceDeLumiere {
  /** Sa clé, la même d'une vue à l'autre : ce qui la porte (`LightSource.srcId`), posé (`posee/<id>`) ou qui se
   *  déplace (`portee/<id>`). L'hôte y réconcilie son foyer (#3947). */
  cle: string;
  /** Foyer en cases (x, y), sa couche, et sa hauteur (m) au-dessus du zéro de la scène. */
  x: number;
  y: number;
  z: number;
  hM: number;
  rayonCases: number;
  couleur: string;
  energie: number;
  /** Vacillement d'une flamme : part d'énergie qui oscille, et sa fréquence (Hz). */
  scintillement: { amplitude: number; hz: number } | null;
  /** Ce que la source montre à son foyer, et le son qu'elle joue en boucle, ceux de son ton. */
  visuel: VisuelDeLumiere | null;
  son: SonDEffet | null;
}

/** La source du ton `ton` (`lightTones.json`) au foyer `foyer`, sous sa clé, qui éclaire `rayonCases` cases. */
export function sourceDuTon(ton: LightToneDef, foyer: Pick<SourceDeLumiere, 'cle' | 'x' | 'y' | 'z' | 'hM'>, rayonCases: number): SourceDeLumiere {
  return {
    ...foyer,
    rayonCases,
    couleur: ton.couleur,
    energie: ENERGIE_DES_SOURCES * ton.intensity,
    scintillement: ton.flicker ?? null,
    visuel: ton.visuel ?? null,
    son: ton.son ? sonDEffet(ton.son.id) : null,
  };
}

const tonDeLumiere = (ton: string, cat: Catalogue) => catalogEntry((id) => entreeDe('lightTones', id, cat), ton, 'lightTones', TON_HORS_CATALOGUE);

/** La source de lumière de `scene` qu'émet `s` (`sceneLightSources`), au ton qu'elle nomme (`lightTones.json`, la flamme
 *  à défaut), son foyer à sa hauteur au-dessus de sa case. */
function sourceDeLaScene(scene: Scene, s: LightSource, cat: Catalogue = catalogueDuProcessus()): SourceDeLumiere {
  const z = s.z ?? 0;
  return sourceDuTon(tonDeLumiere(s.tone ?? TON_PAR_DEFAUT, cat), {
    cle: `${s.carried ? 'portee' : 'posee'}/${s.srcId ?? ''}`,
    x: s.pos.x + (s.foyer?.x ?? 0),
    y: s.pos.y + (s.foyer?.y ?? 0),
    z,
    hM: hauteurDeLaFlamme(scene, s, cat),
  }, s.radiusTiles);
}

/** Les sources de lumière posées de `scene` (`mapLights` : ses décors qui éclairent), sans la vision du groupe. */
export const sourcesPoseesDeLaScene = (scene: Scene, cat: Catalogue = catalogueDuProcessus()): SourceDeLumiere[] =>
  mapLights(scene, cat).map((s) => sourceDeLaScene(scene, s, cat));

/** La source du décor `prop`, à son pied, une case faisant un mètre ; absente d'un décor qui n'éclaire pas. */
export function sourceDuDecor(prop: string, cat: Catalogue = catalogueDuProcessus()): SourceDeLumiere | undefined {
  const lumiere = entreeDe('props', prop, cat)?.light;
  return lumiere && sourceDuTon(tonDeLumiere(lumiere.tone?.id ?? TON_PAR_DEFAUT, cat), { cle: `posee/${prop}`, x: 0, y: 0, z: 0, hM: 0 }, lumiere.radiusM);
}

/** La portée (m) d'un feu du bâti, celle du décor de même feu : `lampadaire`, `brasero`, `chandelier`. */
const PORTEE_DU_FEU_M: Readonly<Record<FeuDuBati['ton'], number>> = { lanterne: 20, flamme: 8, chandelle: 10 };

/** La source du feu `feu` du bâti, une case faisant `mpc` mètres. */
export function sourceDuBati({ ton, foyer: [x, y, z] }: { ton: FeuDuBati['ton']; foyer: Readonly<PointDeBati> }, mpc: number, cat: Catalogue = catalogueDuProcessus()): SourceDeLumiere {
  return sourceDuTon(tonDeLumiere(ton, cat), { cle: `bati/${x}/${y}/${z}`, x: x / mpc, y: z / mpc, z: 0, hM: y }, PORTEE_DU_FEU_M[ton] / mpc);
}

/** Le terrain du pourtour de `scene`, que le hors-carte prolonge : le plus fréquent parmi les cases de sol du bord de
 *  sa couche 0 (marchables, sans le vantail opaque d'une porte), le premier rencontré à égalité ; `null` en intérieur
 *  ou sans case de sol au bord. */
export function terrainDuPourtour(scene: Scene, cat: Catalogue = catalogueDuProcessus()): string | null {
  if (isIndoor(scene)) return null;
  const { w, h } = scene.dimensions;
  const comptes = new Map<string, number>();
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
    if (x > 0 && y > 0 && x < w - 1 && y < h - 1) continue;
    const terrain = tileAt(scene, x, y, 0, cat);
    if (terrainWalkable(terrain, cat) && !terrainOpaque(terrain, cat)) comptes.set(terrain, (comptes.get(terrain) ?? 0) + 1);
  }
  const [premier] = [...comptes].sort(([, a], [, b]) => b - a);
  return premier ? premier[0] : null;
}

/** Le hors-carte vu de haut, hors de l'immersion : la largeur en cases du fondu où le sol du pourtour
 *  (`terrainDuPourtour`) se perd, et la pénombre où il se perd (`ambiance.json › iso.stageBg`). */
export function horsCarteVuDeHaut(cat: Catalogue = catalogueDuProcessus()): { fonduCases: number; penombre: string } {
  return { fonduCases: FONDU_DU_HORS_CARTE_CASES, penombre: cat['ambiance.json'].iso.stageBg };
}

