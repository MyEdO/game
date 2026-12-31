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
import { parseHex } from '../lib/couleurHex';
import type { Regard } from './monde/aretes';
import type { FeuDuBati, PointDeBati } from './monde/bati/atelier';
import { fxDuLieu, voilesDuLieu } from './monde/meteo';
import { meteoDuLieu } from './meteoDuLieu';
import { isIndoor, tileAt, type Scene } from './monde/scene';
import { terrainOpaque, terrainWalkable } from './monde/terrain';
import { couleurDeMatiere, nomDeMatiere } from './monde/volume/matieres';
import { catalogEntry, MISSING_ID, MISSING_LABEL, MISSING_TONE } from './monde/volume/missing';
import { shelterField, shelterSectionAt } from './monde/volume/toits';
import { ambientScalar, hauteurDeLaFlamme, mapLights, type LightSource } from './monde/vision';
import { sceneSun } from './monde/soleil';
import { sceneLightSources } from './visionState';
import type { Jeu } from './etat';

type LightToneDef = EntreeVivante<EntreeDuDataset<'lightTones'>>;
import { caseEnVue, porteurEnVue, type EntreesDeLaConnaissance } from './visionDuGroupe';

/** Énergie du soleil haut, et l'élévation (degrés) sous laquelle il s'allume en fondu depuis l'horizon. */
const ENERGIE_DU_SOLEIL = 1.3;
const FONDU_DU_SOLEIL_DEG = 15;
/** Teinte du soleil à l'horizon et en hauteur, et l'élévation (degrés) où il a pris sa teinte de jour. */
const SOLEIL_RASANT = '#ffb070';
const SOLEIL_HAUT = '#fff3df';
const TEINTE_DE_JOUR_DEG = 30;
/** Énergie de l'ambiante dans le noir complet et en plein jour. */
const AMBIANTE_NOIRE = 0.08;
const AMBIANTE_PLEINE = 1.0;
/** Teintes de l'ambiante, du ciel et de la brume de nuit, vers lesquelles le palier de lumière les tire. */
const NUIT = '#141c33';
/** Teinte de l'ambiante d'un intérieur. */
const AMBIANTE_INTERIEURE = '#e8c9a0';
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

/** Le sol du hors-carte : la matière du terrain qu'il prolonge (`terrain--<id>`) et sa couleur de base. */
interface SolDuHorsCarte {
  matiere: string;
  couleur: string;
}

/**
 * La lumière de la scène à l'heure de la
 * partie, que le noyau calcule entière : l'hôte n'en pose que les valeurs. Le soleil (`soleil` : la direction unitaire
 * vers lui dans le repère du monde, sa couleur `#rrggbb`, son énergie ; `null` en intérieur et la nuit) suit l'heure et
 * le nord de la scène (`src/noyau/monde/soleil.ts`) ; l'ambiante (`ambiante`), dehors la moyenne du ciel, de son zénith à son horizon, suit le palier de lumière
 * (`ambientScalar`) ; le blanc (`blanc`), l'énergie du soleil haut plus l'ambiante pleine, où la courbe de l'écran rend
 * blanc pur un albédo 1 ; le ciel (`ciel` : zénith et horizon, `null` en intérieur et hors de l'immersion, dont le fond est
 * la brume) et la brume de profondeur (`brume` : sa couleur, la pénombre du hors-carte hors de l'immersion, puis où
 * elle commence et où elle couvre tout, en cases au-delà du point que la caméra vise, ou depuis l'œil en immersion,
 * et la puissance `courbe` à laquelle elle s'épaissit entre les deux,
 * `depuisLOeil` : celle d'un intérieur quand le groupe est sous un toit, sinon resserrée par la brume de la météo,
 * `povTightenK`) viennent de l'ambiance du lieu, la nuit et la météo les teintent ; chaque source ponctuelle (`sources`
 * : sa clé, la même d'une vue à l'autre, son foyer en cases, sa couche, sa hauteur en mètres, son rayon en cases, sa
 * couleur, son énergie, son vacillement ou `null`, ce qu'elle montre, `visuel` (`feu`, `flammeche`, `lueur`) ou `null`,
 * et le son qu'elle joue en boucle, `son` ou `null`, tous deux de son ton, `lightTones.json`, #3783) vient des lumières
 * posées et portées de la scène (`sceneLightSources`, `sourceDuTon`). Au-delà des bords de la carte, le hors-carte
 * (`horsCarte`, #4392). Ce que le groupe ne voit pas ne se montre pas (#3950) : une source portée par un porteur hors
 * de vue (`porteurEnVue`) n'est pas servie ; une source posée sur une case que le groupe ne voit pas garde sa lampe,
 * sans `visuel` ni `son`.
 */
export interface LumiereDeLaScene {
  /** Direction unitaire VERS le soleil, null sans soleil (intérieur, nuit). */
  soleil: { vers: { x: number; y: number; z: number }; couleur: string; energie: number } | null;
  ambiante: { couleur: string; energie: number };
  /** L'énergie qui rend blanc pur une surface d'albédo 1 : le soleil haut plus l'ambiante pleine. La courbe de l'écran
   *  s'y cale, si bien qu'un albédo clair reste clair en plein soleil sans s'écrêter. */
  blanc: number;
  /** Dégradé du ciel d'un extérieur en immersion ; null en intérieur et hors de l'immersion, dont le fond est la
   *  brume. */
  ciel: { zenith: string; horizon: string } | null;
  /** Ce que la caméra voit au-delà des bords de la carte (#4392) : le sol de son pourtour (`terrainDuPourtour`), sa matière
   *  et sa couleur de base, perdu dans la brume en `fonduCases` cases depuis le bord, hors de l'immersion ; `null` en
   *  immersion, où seule la brume de profondeur le voile. */
  horsCarte: { sol: SolDuHorsCarte | null; fonduCases: number | null };
  /** Brume de profondeur : sa teinte, la pénombre du hors-carte hors de l'immersion (`ambiance.json › iso.stageBg`),
   *  puis où elle commence et où elle couvre tout, en cases au-delà du point visé, ou depuis l'œil (`depuisLOeil`) en
   *  immersion : celle d'un intérieur quand le groupe est sous un toit (`shelterField`), sinon resserrée par la brume de la météo (`povTightenK`) ;
   *  entre les deux, elle s'épaissit à la puissance `courbe` de la part du chemin parcouru (`fogGamma`). */
  brume: { couleur: string; debutCases: number; finCases: number; courbe: number; depuisLOeil: boolean };
  sources: SourceDeLumiere[];
}

const versHex = (c: [number, number, number]): string => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/** Mélange de deux couleurs `#rrggbb` : `t = 0` rend `a`, `t = 1` rend `b`. */
function melange(a: string, b: string, t: number): string {
  const [ca, cb] = [parseHex(a)!, parseHex(b)!];
  return versHex([0, 1, 2].map((i) => ca[i] + (cb[i] - ca[i]) * t) as [number, number, number]);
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

/** La lumière de la scène de `etat` à son heure, sous le regard `regard`, telle que le groupe la voit. */
export function lumiereDeLaScene(etat: Pick<Jeu, 'battle' | 'travelPlan' | 'meteosDuCiel' | 'compagnieDuGroupe'> & EntreesDeLaConnaissance & { scene: Scene }, regard: Regard, cat: Catalogue = catalogueDuProcessus()): LumiereDeLaScene {
  const { scene, gameTime } = etat;
  const vue = { ...etat, catalogue: cat };
  const interieur = isIndoor(scene);
  const palier = ambientScalar(scene, gameTime, etat.lightLevel, cat);
  const voiles = voilesDuLieu(fxDuLieu(meteoDuLieu(etat), cat));
  const sousLaMeteo = (c: string): string => voiles.reduce((teinte, v) => melange(teinte, v.tint, v.alpha), c);
  const deNuit = (c: string): string => sousLaMeteo(melange(NUIT, c, palier));
  const course = sceneSun(scene, gameTime, cat);
  const soleil = course && course.elevationDeg > 0
    ? {
        vers: course.dir,
        couleur: sousLaMeteo(melange(SOLEIL_RASANT, SOLEIL_HAUT, Math.min(1, course.elevationDeg / TEINTE_DE_JOUR_DEG))),
        energie: ENERGIE_DU_SOLEIL * palier * Math.min(1, course.elevationDeg / FONDU_DU_SOLEIL_DEG) * voiles.reduce((part, v) => part * (1 - v.alpha), 1),
      }
    : null;
  const ambiance = cat['ambiance.json'];
  const { pov } = ambiance;
  const depuisLOeil = regard === 'immersion';
  const dedans = interieur || (depuisLOeil && shelterSectionAt(shelterField(scene, cat), etat.partyPos.x, etat.partyPos.y) !== null);
  const profondeur = dedans ? pov.depth.indoor : pov.depth.outdoor;
  const resserrement = depuisLOeil && !dedans ? Math.min(1, ...voiles.map((v) => v.brume?.povTightenK ?? 1)) : 1;
  const deHaut = horsCarteVuDeHaut(cat);
  const pourtour = terrainDuPourtour(scene, cat);
  const ref = pourtour === null ? null : { domain: 'terrain', id: pourtour } as const;
  return {
    soleil,
    ambiante: {
      couleur: interieur ? AMBIANTE_INTERIEURE : deNuit(melange(pov.skyTop, pov.fogOutdoor, 0.5)),
      energie: AMBIANTE_NOIRE + (AMBIANTE_PLEINE - AMBIANTE_NOIRE) * palier,
    },
    blanc: ENERGIE_DU_SOLEIL + AMBIANTE_PLEINE,
    ciel: interieur || !depuisLOeil ? null : { zenith: deNuit(pov.skyTop), horizon: deNuit(pov.fogOutdoor) },
    horsCarte: { sol: ref && { matiere: nomDeMatiere(ref), couleur: couleurDeMatiere(ref, cat) }, fonduCases: depuisLOeil ? null : deHaut.fonduCases },
    brume: {
      couleur: !depuisLOeil ? deHaut.penombre : dedans ? pov.fogIndoor : deNuit(pov.fogOutdoor),
      debutCases: profondeur.fogStartT * resserrement,
      finCases: profondeur.farTiles * resserrement,
      courbe: profondeur.fogGamma,
      depuisLOeil,
    },
    sources: sceneLightSources(vue, cat).flatMap((s): SourceDeLumiere[] => {
      if (s.carried && s.srcId && !porteurEnVue(vue, s.srcId)) return [];
      const source = sourceDeLaScene(scene, s, cat);
      return [s.carried || caseEnVue(vue, { x: s.pos.x, y: s.pos.y, z: source.z }) ? source : { ...source, visuel: null, son: null }];
    }),
  };
}
