/** Ce que l'immersion demande à sa page, et ce qu'elle lui rend. */
import {
  ACESFilmicToneMapping,
  AgXToneMapping,
  CineonToneMapping,
  NoToneMapping,
  type PerspectiveCamera,
  type Scene,
  type ToneMapping,
  type WebGLRenderer,
} from 'three';
import type { Combatant, Main, PorteDuBati, Pt, RoleDAnimation } from '../../../src/noyau/index';
import type { VueDeLOeil } from '../oeil';
import type { AdresseDeVille } from '../adresses';
import type { Panorama } from '../panorama';
import type { EtatDesPortes } from '../portes';
import type { EvenementEnVue } from '../evenements';
import type { Habitant, Parole, Presence, PresenceAuPoste } from '../habitants';
import type { InstantDuCiel } from '../atmosphere';
import type { respiration } from '../respiration';
import type { Attache } from '../objetTenu';

/** Les courbes de l'écran qu'on peut juger : `aucune` garde celle de `grade` (`lens`), les autres la remplacent par la
 *  leur ; sous la lumière de contrôle, `aucune` n'en pose aucune. */
export const COURBES: Readonly<Record<string, ToneMapping>> = { aucune: NoToneMapping, filmic: CineonToneMapping, aces: ACESFilmicToneMapping, agx: AgXToneMapping };

/** Une surface d'un kit d'arête (`Surface`, `hotes/godot/asset/surfaces.ts`) : le matériau du GLB qu'elle nomme, le rang de sa couleur dans la palette d'une arête et sa matière (`<domaine>--<id>`), si elle en a une. */
export interface SurfaceDeKit { nom: string; palette: string; matiere?: string }
export interface ModeleServi {
  modele: string;
  fichier: string;
  surfaces: readonly SurfaceDeKit[];
  selon?: unknown;
  clips?: Readonly<Partial<Record<RoleDAnimation, string>>>;
}
type ObjetsTenus = ReadonlyMap<Main, { fichier: string; source: Attache; fin?: number }>;
export interface BaseServie extends ModeleServi {
  porteur: { taille: NonNullable<Combatant['size']>; echelleDArt: number };
  prises?: Readonly<Record<Main, Attache>>;
  prisesOccupees?: Readonly<Record<string, readonly Main[]>>;
  objets?: ObjetsTenus;
  objetsDeGeste?: ReadonlyMap<string, ObjetsTenus>;
}

/** Ce que la page sert à côté d'elle : les textures sous `textures`, leurs fichiers et la couleur moyenne des `compressees`, les kits d'arête sous `modeles`,
 *  par famille et les décors rigides par type de décor. */
export interface Servis {
  textures: string;
  releve?: string;
  fichiers: ReadonlySet<string>;
  compressees: ReadonlyMap<string, string>;
  kits: ReadonlyMap<string, ModeleServi>;
  decors: ReadonlyMap<string, ModeleServi>;
  vehicules: ReadonlyMap<string, ModeleServi>;
  corps: ReadonlyMap<string, BaseServie>;
}

/** Les réglages de l'image : sa courbe (`COURBES`), sa finesse (pixels de l'écran par pixel CSS), et la lumière
 *  neutre de contrôle (une ambiante blanche qui rend chaque albédo tel quel, sans soleil, ciel, brume ni ombre) ;
 *  `depart`, la case ou l'arrivée d'où la ville se dessine, et `actionnerLaPorte`, ce que joue le visiteur debout en `pied` sur une porte : le refus à lui dire, `null` jouée. */
export interface Reglages {
  /** La planche joue le geste ou, si la phase est fournie, le fige à cette fraction de sa durée. */
  instantDuBestiaire?: {
    role?: string;
    phase?: number;
    equipement?: { profil: string; objets: ObjetsTenus };
  };
  courbe: keyof typeof COURBES; finesse: (largeur: number, hauteur: number) => number; controle: boolean; depart: VueDeLOeil['case'] | AdresseDeVille['arrivee'] | (PlaceDuVisiteur & Pick<VueDeLOeil, 'oeilM' | 'champDeg'>); apercu?: boolean; /** Un appareil à court de mémoire graphique : téléphone, tablette. */ leger?: boolean; /** L'heure et le temps qu'il fait, à défaut ceux de la partie. */ climat?: () => InstantDuCiel; actionnerLaPorte?: (porte: PorteDuBati, pied: Pt) => string | null }

/** Une place dans la ville, en mètres du relevé, et la hauteur de son sol au-dessus de la rue. */
export type PlaceDuVisiteur = AdresseDeVille['arrivee'] & { hautM: number };

/** L'immersion montée : son rendu, sa scène et son œil three, le dessin d'une image, l'œil posé à une vue (sa place,
 *  son regard, son champ et sa hauteur au-dessus du sol, gardée à la marche), et son démontage. */
export interface ImmersionMontee {
  cadrerLeBestiaire?(profil: string, vues: VueDeLOeil[], aspect: number, comparer?: string): VueDeLOeil[];
  readonly adresses: readonly AdresseDeVille[];
  rendu: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  survoler(vue: Panorama | null): void;
  /** Regarde à la verticale le point `centre` de la scène, sur `hauteurM` mètres de haut, la ville coupée au-dessus du sol où se
   *  tient `coupe` (`COUPE_M`). */
  plonger(centre: { x: number; y: number }, hauteurM: number, coupe: Pt): void;
  /** Tient les portes de la ville dans l'état des drapeaux de `scene`, le battant de chacune qui change rejoué. */
  accorderLesPortes(scene: EtatDesPortes): void;
  /** Où se tient le visiteur, `hautM` mètres au-dessus de la rue ; `null` quand il monte une volée ou qu'une navette le porte. */
  place(): PlaceDuVisiteur | null;
  /** Remet le visiteur à `place`, à son étage ; au plus près dans la rue s'il ne peut plus s'y tenir. */
  reprendre(place: PlaceDuVisiteur): void;
  /** Les habitants de la ville ; aucun tant qu'ils ne sont pas chargés. */
  habitants(): readonly Presence[];
  /** Les événements de la ville, tenus en ce moment ou non ; aucun tant que ses habitants ne sont pas chargés. */
  evenements(): readonly EvenementEnVue[];
  /** Suspend la marche et les gestes du visiteur, qui lit autre chose. */
  attendre(pause: boolean): void;
  /** Arrête le visiteur devant qui lui parle ; `null` lui rend la rue. */
  converser(parole: Parole | null): void;
  /** Mène le visiteur sans clavier : un pas de `droite` et d'`avant`, de -1 à 1 chacun, tenu jusqu'au suivant. */
  pousser(droite: number, avant: number): void;
  poserAdresse(arrivee: AdresseDeVille['arrivee'], emprise?: string, vue?: VueDeLOeil): void;
  dessiner(): void;
  poser(vue: VueDeLOeil): void;
  demonter(): void;
}

/** Le champ de vision vertical de l'œil, en degrés, sous une vue qui n'en porte pas. */
export const CHAMP_DE_L_OEIL = 75;

export interface Ville {
  base: string;
  habitants?: Habitant[];
  adresses: readonly AdresseDeVille[];
  auPoste?: PresenceAuPoste;
  /** Le visiteur aborde cet habitant, à l'adresse où il se tient, ou l'adresse que nul ne tient. */
  aborder: (habitant: Habitant | undefined, adresse: AdresseDeVille | undefined) => void;
  /** Vrai si quoi que ce soit se fait à cette adresse sans y trouver personne. */
  sOffre?: (adresse: AdresseDeVille) => boolean;
}

export type Respirer = ReturnType<typeof respiration>;
