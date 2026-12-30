/**
 * LA MÉTÉO À L'ÉCRAN (#3625) : la porte unique de ce que la météo du lieu montre (`fxDuLieu`) et ce que chaque regard
 * en montre (`meteoDuRegard`), que tout hôte du noyau pose tel quel. Densité, chute, vent, taille, teinte, plafond et
 * nappes viennent de la donnée (`ambiance.json › iso.weather` par temps, `iso.precipitations` par degré de précipitations, `iso.visibilite` par palier de visibilité) ;
 * aucun temps ni palier n'est nommé ici. Repère des builders :
 * X = est, Y = haut, Z = sud, en mètres, la case centrée sur l'entier.
 */
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Regard } from './aretes';
import { sonDEffet, type SonDEffet } from '../../data/schemas/sons/registre';
import { heightAt, type Scene } from './scene';
import type { MeteoDuLieu } from '../meteoDuLieu';
import { sceneMetresPerTile } from '../../geometry/grid';
import { shelterField, shelterSectionAt } from './volume/abris';

type RegistreMeteo = Catalogue['ambiance.json']['iso']['weather'];
type RegistreVisibilite = Catalogue['ambiance.json']['iso']['visibilite'];
type WeatherFxDef = NonNullable<RegistreMeteo[keyof RegistreMeteo]>;
type VisibiliteFxDef = NonNullable<RegistreVisibilite[keyof RegistreVisibilite]>;
type WeatherPrecipDef = NonNullable<WeatherFxDef['precip']>;

/** Plafond du nombre de particules d'une scène : au-delà de quelques milliers, la pluie est déjà un rideau plein. */
export const MAX_PRECIP = 4000;

/** Ce que la météo du lieu montre : le rendu de son temps, sinon de ses précipitations, et celui de sa visibilité, chacun `null` sans entrée au
 *  catalogue. */
export interface FxDuLieu {
  temps: WeatherFxDef | null;
  visibilite: VisibiliteFxDef | null;
}

/** PORTE UNIQUE de la météo à l'écran (#1176 P2-6) : ce que montre la météo du lieu `meteo` (`meteoDuLieu`, vide en
 *  intérieur). */
export function fxDuLieu(meteo: MeteoDuLieu, cat: Catalogue = catalogueDuProcessus()): FxDuLieu {
  const parTemps: Partial<Record<string, WeatherFxDef>> | undefined = cat['ambiance.json']?.iso.weather;
  const parPrecipitations: Partial<Record<string, WeatherFxDef>> | undefined = cat['ambiance.json']?.iso.precipitations;
  const parVisibilite: Partial<Record<string, VisibiliteFxDef>> | undefined = cat['ambiance.json']?.iso.visibilite;
  return {
    temps: (meteo.temps ? parTemps?.[meteo.temps] : meteo.precipitations && parPrecipitations?.[meteo.precipitations]) || null,
    visibilite: (meteo.visibilite && parVisibilite?.[meteo.visibilite]) || null,
  };
}

/** Les voiles de `fx` (son temps, puis sa visibilité) : la teinte, l'opacité et la brume de chacun. */
export const voilesDuLieu = (fx: FxDuLieu): (WeatherFxDef | VisibiliteFxDef)[] =>
  [fx.temps, fx.visibilite].filter((v): v is WeatherFxDef | VisibiliteFxDef => v !== null);

/** Cotes extrêmes (m) du sol de la carte, toutes couches confondues : la référence verticale de la météo. Ce qui tombe
 *  part du plafond au-dessus du sol le plus haut et cesse au sol le plus bas (une particule passée sous une butte est
 *  cachée par le terrain) ; les nappes s'empilent sur le sol le plus bas. */
export function sceneGroundSpan(scene: Scene): { groundM: number; topGroundM: number } {
  const { w, h } = scene.dimensions;
  let groundM = Infinity;
  let topGroundM = -Infinity;
  for (const layer of scene.layers)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const cote = heightAt(scene, x, y, layer.z);
        if (cote < groundM) groundM = cote;
        if (cote > topGroundM) topGroundM = cote;
      }
  return {
    groundM: Number.isFinite(groundM) ? groundM : 0,
    topGroundM: Number.isFinite(topGroundM) ? topGroundM : 0,
  };
}

/** Une bande continue de colonnes à ciel ouvert sur la rangée `y`, de `x0` à `x1` inclus. */
export interface OpenRun {
  y: number;
  x0: number;
  x1: number;
}

/** Les bandes à ciel ouvert de la carte, rangée par rangée : une colonne coiffée par une masse (`shelterField`, la
 *  vérité d'abri du dépôt) en est exclue à toute hauteur. */
export function openSkyRuns(scene: Scene, cat: Catalogue = catalogueDuProcessus()): OpenRun[] {
  const abris = shelterField(scene, cat);
  const { w, h } = scene.dimensions;
  const runs: OpenRun[] = [];
  for (let y = 0; y < h; y++) {
    let debut = -1;
    for (let x = 0; x <= w; x++) {
      const ouvert = x < w && shelterSectionAt(abris, x, y) === null;
      if (ouvert && debut < 0) debut = x;
      if (!ouvert && debut >= 0) {
        runs.push({ y, x0: debut, x1: x - 1 });
        debut = -1;
      }
    }
  }
  return runs;
}

/** Une averse : la boîte (centre et demi-étendues, m) d'où tombent `nombre` particules au-dessus d'une bande. */
export interface Averse {
  centre: [number, number, number];
  demiEtendue: [number, number, number];
  nombre: number;
}

/** Ce qui tombe : les averses, le sens unitaire de la chute vent compris et sa vitesse (m/s), la taille d'une
 *  particule (m), le temps qu'elle tombe du plafond au sol le plus bas (s), sa teinte et son opacité. */
export interface PluieDuRegard {
  averses: Averse[];
  sens: { x: number; y: number; z: number };
  vitesseMs: number;
  largeurM: number;
  traineeM: number;
  dureeS: number;
  couleur: string;
  opacite: number;
}

/** Une nappe de brume : ses triangles plats (m) au-dessus des bandes à ciel ouvert, sa teinte, son opacité. */
export interface NappeDeBrume {
  positions: number[];
  couleur: string;
  alpha: number;
}

/** La météo qu'un regard montre : ce qui tombe, les nappes de brume, et le son qu'elle joue en boucle (#3834), quel
 *  que soit le regard. */
export interface MeteoDuRegard {
  pluie: PluieDuRegard | null;
  nappes: NappeDeBrume[];
  son: SonDEffet | null;
}

/** Les averses au-dessus des bandes `runs`, `densite` particules par m² de sol écrêtées au plafond du nombre, chacune
 *  posée à la cote `yM`. */
function averses(runs: readonly OpenRun[], mpt: number, densite: number, yM: number): Averse[] {
  const surfaces = runs.map((r) => (r.x1 - r.x0 + 1) * mpt * mpt);
  const total = densite * surfaces.reduce((a, s) => a + s, 0);
  const part = total > MAX_PRECIP ? MAX_PRECIP / total : 1;
  return runs
    .map((r, i) => ({
      centre: [((r.x0 + r.x1) / 2) * mpt, yM, r.y * mpt] as [number, number, number],
      demiEtendue: [((r.x1 - r.x0 + 1) / 2) * mpt, 0, mpt / 2] as [number, number, number],
      nombre: Math.round(densite * surfaces[i] * part),
    }))
    .filter((a) => a.nombre > 0);
}

/** La vitesse (m/s) d'une particule, chute et vent composés. */
const vitesse = (precip: WeatherPrecipDef): number => Math.hypot(precip.windMs.x, precip.fallMs, precip.windMs.z);

/** Deux triangles plats par bande, à la cote `yM` (m). */
export function positionsDeNappe(runs: readonly OpenRun[], mpt: number, yM: number): number[] {
  return runs.flatMap((run) => {
    const x0 = (run.x0 - 0.5) * mpt;
    const x1 = (run.x1 + 0.5) * mpt;
    const z0 = (run.y - 0.5) * mpt;
    const z1 = (run.y + 0.5) * mpt;
    return [x0, yM, z0, x1, yM, z0, x1, yM, z1, x0, yM, z0, x1, yM, z1, x0, yM, z1];
  });
}

/**
 * Ce que la météo `fx` montre sous le regard `regard` (`REGARDS`) au-dessus des bandes à ciel ouvert `runs`
 * de cases de `mpt` mètres, entre les cotes `sol` du sol : la part de `meteoDuRegard` qui ne lit aucune `Scene`, que
 * compose aussi la vitrine des effets (#4081). Ce qui tombe ne tombe qu'au-dessus des bandes, sauf au plateau, où une
 * particule vue dans l'axe de sa chute n'est qu'un point. La brume se pose en nappes en tactique ; au plateau,
 * l'empilement vu d'en haut dégénérerait en voile plein écran ; en immersion, elle resserre la brume de profondeur depuis
 * l'œil (`lumiereDeLaScene`).
 */
export function meteoSurLesBandes(
  fx: FxDuLieu,
  runs: readonly OpenRun[],
  mpt: number,
  { groundM, topGroundM }: { groundM: number; topGroundM: number },
  regard: Regard,
): MeteoDuRegard {
  const precip = regard === 'plateau' ? null : fx.temps?.precip ?? null;
  const brumes = regard === 'tactique' && runs.length ? voilesDuLieu(fx).flatMap((v) => (v.brume ? [v.brume] : [])) : [];
  return {
    pluie: precip && {
      averses: averses(runs, mpt, precip.density, topGroundM + precip.ceilingM),
      sens: { x: precip.windMs.x / vitesse(precip), y: -precip.fallMs / vitesse(precip), z: precip.windMs.z / vitesse(precip) },
      vitesseMs: vitesse(precip),
      largeurM: precip.largeurM,
      traineeM: precip.longueurM,
      dureeS: (topGroundM + precip.ceilingM - groundM) / precip.fallMs,
      couleur: precip.couleur,
      opacite: precip.opacity,
    },
    nappes: brumes.flatMap((brume) => brume.layers.map((couche) => ({ positions: positionsDeNappe(runs, mpt, groundM + couche.hauteurM), couleur: brume.couleur, alpha: couche.alpha }))),
    son: fx.temps?.son ? sonDEffet(fx.temps.son.id) : null,
  };
}

/** La météo du lieu `meteo` (`meteoDuLieu`) sur la scène sous le regard `regard` (`meteoSurLesBandes`), au-dessus de
 *  ses bandes à ciel ouvert (`openSkyRuns`), entre les cotes de son sol (`sceneGroundSpan`), `null` sans météo à
 *  montrer (`fxDuLieu`). */
export function meteoDuRegard(scene: Scene, meteo: MeteoDuLieu, regard: Regard, cat: Catalogue = catalogueDuProcessus()): MeteoDuRegard | null {
  const fx = fxDuLieu(meteo, cat);
  return fx.temps || fx.visibilite ? meteoSurLesBandes(fx, openSkyRuns(scene, cat), sceneMetresPerTile(scene), sceneGroundSpan(scene), regard) : null;
}
