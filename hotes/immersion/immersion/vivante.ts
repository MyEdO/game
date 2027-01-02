/** L'immersion en train de se jouer, et ce qui s'en lit. */
import type { Lieu } from './lieu';
import type { MondeMonte } from './monde';
import type { Reglages, Respirer, Ville } from './contrat';
import type { Euler, Matrix4, Vector2, Vector3, WebGLRenderer } from 'three';
import type { suivreLaCadence } from '../cadence';
import type { InstantDuCiel } from '../atmosphere';
import type { espaceDeLaScene } from '../../../src/noyau/index';
import type { eclairer } from '../lumiere';
import type { precipitations } from '../precipitations';
import type { allumerLesFeux } from '../feux';
import type { suivreLesOccultations } from '../occultation';
import type { Compiler } from '../prechauffe';
import type { piloterLePanorama } from '../panorama';
import type { dessinerAutour } from '../autourDeLOeil';
import type { MobilierAutour } from '../mobilierAutour';
import type { installerLesHabitants } from '../habitants';
import type { menerLOeil } from '../oeil';
import type { suivreLesEscaliers } from '../escaliers';
import type { poserLesPortes } from '../portes';
import type { suivreLesNavettes } from '../passeurs';
import type { poserLeBestiaire } from '../bestiaire';

/** L'immersion en train de se jouer : le lieu lu, le monde monté, et ce que l'œil, le ciel et les portes y tiennent. */
export interface Immersion extends Lieu, MondeMonte {
  racine: HTMLElement;
  reglages: Reglages;
  ville?: Ville;
  toile: HTMLCanvasElement;
  rendu: WebGLRenderer;
  /** Rend le rendu et le transcodeur de ses textures. */
  rendre: () => void;
  vie: AbortController;
  indications: HTMLElement;
  taille: ResizeObserver;
  tampon: Vector2;
  respirer: Respirer;
  instantFixe: InstantDuCiel;
  jouee: Lieu['scene3d'];
  espace: ReturnType<typeof espaceDeLaScene>;
  demonte: boolean;
  discussions: number;
  enParole: boolean;
  aDessiner: boolean;
  temps: number;
  /** Depuis quand (s de `temps`) les ombres ne disent plus tout ce qui paraît. */
  ombresVieillies?: number;
  oeilDuVisiteurM: number;
  derniere?: number;
  /** La part des pixels peints, et le dernier regard que son relevé a vu. */
  cadence: ReturnType<typeof suivreLaCadence>;
  regardVu: Matrix4;
  peindre?: () => void;
  compiler?: Compiler;
  ciel?: ReturnType<typeof eclairer>;
  averses?: ReturnType<typeof precipitations>;
  feux?: ReturnType<typeof allumerLesFeux>;
  occultations?: ReturnType<typeof suivreLesOccultations>;
  survol?: { pilote: ReturnType<typeof piloterLePanorama>; position: Vector3; rotation: Euler; fov: number; near: number };
  quartiers?: ReturnType<typeof dessinerAutour>;
  mobilier?: MobilierAutour;
  habitants?: Awaited<ReturnType<typeof installerLesHabitants>>;
  oeil: ReturnType<typeof menerLOeil> | null;
  etages?: ReturnType<typeof suivreLesEscaliers>;
  battants: Awaited<ReturnType<typeof poserLesPortes>>;
  navettes?: ReturnType<typeof suivreLesNavettes>;
  bestiaire?: Awaited<ReturnType<typeof poserLeBestiaire>>;
}

/** Le temps (s) que des ombres vieillies attendent d'être refaites, si l'œil ne les refait pas d'ici là. */
const OMBRES_AU_PLUS_S = 2;
/** Les ombres sont à refaire à la prochaine image : ce qui les porte a bougé. */
export function refaireLesOmbres(im: Immersion) {
  im.rendu.shadowMap.needsUpdate = true;
  im.ombresVieillies = undefined;
  im.ciel?.ombrer();
  im.feux?.ombrer();
}
/** Ce qui paraît ou s'efface au loin vieillit les ombres : elles se refont avec les prochaines, ou un peu plus tard. */
export function vieillirLesOmbres(im: Immersion) { im.ombresVieillies ??= im.temps; }
export const ombresTropVieilles = (im: Immersion) => im.ombresVieillies !== undefined && im.temps - im.ombresVieillies >= OMBRES_AU_PLUS_S;

export const visible = (im: Immersion) => !im.demonte && im.racine.isConnected && im.racine.clientWidth > 0 && im.racine.clientHeight > 0;
export const instantDuCiel = (im: Immersion) => im.reglages.climat?.() ?? im.instantFixe;
