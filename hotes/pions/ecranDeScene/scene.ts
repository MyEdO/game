/** Ce que tient l'écran de la grande scène. */
import type { terrainDeLaScene } from '../../../src/hote/projection';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import type { DessinsDeLHote } from '../../kit/elements';
import type { VueDeLaGrandeScene } from '../../kit/grandeScene';
import { monterLeFondDeLaCite } from '../citeVivante';
import type { SolDuCombat } from '../plateau';

export type Etat = ReturnType<PartieDeLHote['partie']['etat']>;
export type Decor = Parameters<typeof terrainDeLaScene>[0];
export type Porteur = VueDeLaGrandeScene['scene']['porteurs'][number];

/** Ce qui se lit de l'histoire, du groupe et du lieu, par-dessus la scène. */
export const DEVANT_LA_SCENE = '.gs-but, .gs-pourquoi, .gs-appel, .gs-bourse, .gs-outils, .gs-equipe > *, .gs-lieu, .gs-nouvelles';

/** Un rectangle de l'écran. */
export interface Cadre { x: number; y: number; l: number; h: number }

/** Un point du plateau et son rang de profondeur. */
export type Pas = readonly [px: number, py: number, rang: number];

/** Le verbe qu'un clic du champ joue, sur une case ou sur une chose. */
export type ClicDeScene = (cible: { x: number; y: number; z: number }, id?: string) => void;

export const boite = (classe: string) => Object.assign(document.createElement('div'), { className: classe });

/** Une sortie, à sa case et à son point du plateau. */
export interface Seuil { bouton: HTMLButtonElement; pos: { x: number; y: number }; px: number; py: number; large: number }

/** Un nom, à son point du plateau et à sa taille. */
export interface Etiquette { el: HTMLElement; px: number; py: number; l: number; h: number }

export interface SceneMontee {
  readonly racine: HTMLElement;
  readonly champ: HTMLElement;
  readonly plateau: HTMLElement;
  readonly pose: HTMLElement;
  readonly noms: HTMLElement;
  readonly sorties: HTMLElement;
  readonly dessins: DessinsDeLHote;
  readonly fondDeLaCite: ReturnType<typeof monterLeFondDeLaCite>;
  readonly cliquer: ClicDeScene;
  sol: SolDuCombat | null;
  cran: number;
  /** Où regarde la vue, dans le repère du plateau ; le joueur l'a glissée jusqu'à ce que le meneur bouge. */
  regard: [number, number];
  /** La scène et la case du meneur, et son id. */
  meneur: string;
  enTete: string;
  /** Ce que le meneur occupe au-dessus de ses pieds, en cotes du plateau. */
  stature: number;
  parle: boolean;
  porteurs: Map<string, Porteur>;
  seuils: Seuil[];
  /** Les noms, le plus attendu d'abord ; et ce qui se tient devant la scène. */
  etiquettes: Etiquette[];
  devant: Cadre[];
  /** Où chaque héros se montre, pas après pas. */
  figures: Map<string, Pas>;
  /** La marche en cours : ce qui la finit d'un coup, ce qui reste au meneur à parcourir, et ce qui attend son arrivée. */
  marche: { finir: () => void; arreter: () => Pas[]; attendue: boolean; puis: (() => void) | null } | null;
  nette?: ReturnType<typeof setTimeout>;
  /** Un doigt n'a pas de survol : ce qu'il touche dit d'abord son nom, puis agit. */
  auDoigt: boolean;
  /** Le sol dont l'image est posée, la scène qu'elle montre, et vrai pendant qu'une autre se peint. */
  peint: SolDuCombat | null;
  scenePeinte: string;
  sePeint: boolean;
  /** Le terrain du dernier décor montré hors de la scène jouée. */
  horsScene: { decor: Decor; catalogue: Etat['catalogue']; terrain: ReturnType<typeof terrainDeLaScene> } | null;
  /** La taille de l'écran et l'unité de ses cotes : relues quand l'un d'eux change, jamais pendant la marche. */
  taille: { l: number; h: number; u: number };
  /** L'id dont le nom est dit. */
  dite: string;
}

/** Monte l'écran vide et caché dans `racine`. */
export function ouvrirLaScene(racine: HTMLElement, dessins: DessinsDeLHote, cliquer: ClicDeScene): SceneMontee {
  racine.className = 'grande-scene noms';
  racine.hidden = true;
  const [champ, plateau, pose, noms, sorties] = ['gs-champ', 'plateau', 'gs-pose', 'gs-noms', 'gs-sorties'].map(boite);
  champ.append(plateau);
  racine.replaceChildren(champ, boite('gs-lumiere'), boite('gs-ombre'), sorties, pose);
  return {
    racine, champ, plateau, pose, noms, sorties, dessins, cliquer,
    fondDeLaCite: monterLeFondDeLaCite(racine, pose, `${DEVANT_LA_SCENE}, .gs-panneau`, dessins),
    sol: null, cran: 1, regard: [0, 0], meneur: '', enTete: '', stature: 0, parle: false,
    porteurs: new Map(), seuils: [], etiquettes: [], devant: [], figures: new Map(), marche: null,
    auDoigt: false, peint: null, scenePeinte: '', sePeint: false, horsScene: null, taille: { l: 0, h: 0, u: 0 }, dite: '',
  };
}
