/** Ce que l'hôte attend du projet de l'Atelier, et ce que tient sa page montée. */
import type { OngletDeFiche } from '../../../src/hote/ficheEnScene';
import type { VueDuPersonnage } from '../../kit/personnageDeScene';
import { creationDAtelier, type CreationAMener } from '../creationDAtelier';
import { brancherLesGestesDAtelier, type SaisieDAtelier } from '../gestesDAtelier';
import type { DialogueDesRencontres, PageDesRencontres } from '../rencontresDAtelier';
import { monterLaSceneDesRencontres, type RencontreAPlacer } from '../sceneDesRencontres';
import type {
  CreationLaissee,
  DialogueDAtelier,
  DonneesDAtelier,
  FicheDAtelier,
  EncadreDAtelier,
  LieuDAtelier,
  MembreRegarde,
  OngletDAtelier,
  PersonnagesDAtelier,
  SorteDeCreation,
} from '../vueDAtelier';
import { dessinsSansPartie, installerLaPage } from '../page';
import type { SourceVivante } from '../figurinesDuCombat';
import type { PlateauDuProjet } from '../../../src/hote/plateauxDesProjets';

type Scene = PlateauDuProjet['scene'];
export type Onglet = OngletDAtelier['onglet'];

/** Ce qu'on regarde de Personnages : tous, un seul, ou ses réglages. */
export type Vue = 'liste' | 'fiche' | 'reglages';
type Gestes = Parameters<typeof brancherLesGestesDAtelier>[1];

/** Un geste que la page joue d'elle-même, sans rien saisir. */
export const SANS_SAISIE: SaisieDAtelier = { valeur: '', rang: 0, cochee: false, nombre: false, i: 0 };

/** Le projet fournit le document et ses commandes. Les transitions et la fréquence du rendu restent dans l'hôte. */
export interface ProjetDAtelier extends Pick<Gestes, 'saisir' | 'fiche'> {
  /** Garde ce que lit le texte d'un fichier, et rend le lieu où il est entré. */
  importer: (texte: string) => Promise<LieuDAtelier | undefined>;
  onglets: [Onglet, string][];
  donnees: () => DonneesDAtelier;
  saisie: (onglet: Onglet, reserves: ReadonlySet<string>) => OngletDAtelier;
  memoriser: () => void;
  /** Reprend ce qu'un autre onglet a gardé ; vrai s'il y en avait. */
  reprendre: () => boolean;
  message: (texte: string) => void;
  personnages: () => Omit<PersonnagesDAtelier, 'laissees'>;
  aSupprimer: (choisies: boolean) => string[];
  troupe: () => Extract<DialogueDAtelier, { sorte: 'troupe' }>['troupe'];
  rencontre: (nom: string) => RencontreAPlacer;
  pageDesRencontres: {
    donnees: () => PageDesRencontres;
    dialogue: () => DialogueDesRencontres | undefined;
    /** Le membre dont on regarde la fiche. */
    regarde: () => MembreRegarde | undefined;
    saisir: Gestes['saisir'];
    /** Joue un combat de la mesure en cours, ou sa part que `rendre` interrompt : s'il en `reste`, et s'il s'en est fini un. */
    avancerLaMesure: (rendre?: () => boolean) => { reste: boolean; neuf: boolean };
    jouer: () => Required<Omit<SourceVivante, 'dessins' | 'aLaTable' | 'enScene' | 'rejouer'>>;
    poserSurLeTerrain: (scene: Scene) => void;
    exporter: () => { nom: string; contenu: string };
    /** Le journal du combat gardé de ce rang, ou de tous sans lui. */
    exporterLesJournaux: (rang?: number) => { nom: string; contenu: string };
  };
  /** Les créations laissées en route que le navigateur garde ; `garder` rend faux s'il refuse. */
  laissees: { lire: () => Map<SorteDeCreation, CreationLaissee>; garder: (laissees: ReadonlyMap<SorteDeCreation, CreationLaissee>) => boolean };
  creation: (sorte: SorteDeCreation) => Pick<CreationAMener, 'partie' | 'brouillon'> & { garder: (rendu: CreationAMener['brouillon']) => void };
  exporter: (quoi: 'tout' | 'selection' | 'fiche') => { nom: string; contenu: string };
  /** La fiche ouverte au format de Foundry VTT ; `undefined` si elle comporte des erreurs. */
  exporterPourFoundry: () => Promise<{ nom: string; contenu: string } | undefined>;
  fiches: (selection: boolean) => EncadreDAtelier[];
  options: () => Extract<DialogueDAtelier, { sorte: 'sortie' }>['options'];
}

/** L'étape de l'historique du navigateur où se tient la page : ce que « Retour » quitte. */
export interface Etape { lieu: LieuDAtelier; vue?: Vue; rencontre?: string; membre?: string }

/** La page montée : ses couches, ce qui la dessine et ce qu'elle tient ouvert. */
export interface PageOuverte {
  readonly racine: HTMLElement;
  readonly projet: ProjetDAtelier;
  readonly vue: HTMLElement;
  readonly scene: HTMLElement;
  readonly message: HTMLElement;
  readonly combat: HTMLElement;
  readonly creation: HTMLElement;
  readonly impression: HTMLElement;
  readonly dialogues: HTMLElement;
  readonly poserLaVue: ReturnType<typeof installerLaPage>;
  readonly dessins: ReturnType<typeof dessinsSansPartie>;
  readonly ouvrirLaCreation: ReturnType<typeof creationDAtelier>;
  readonly enScene: ReturnType<typeof monterLaSceneDesRencontres>;
  lieu: LieuDAtelier;
  vueOuverte: Vue;
  vueDessinee?: VueDuPersonnage['sorte'];
  /** Où se tient la fiche montrée : le personnage dont elle est, sa page, la chose pressée. */
  regard: { de?: string; onglet: OngletDeFiche; objet?: string };
  ongletDesReglages: Onglet;
  ficheOuverte?: string;
  rencontreOuverte?: string;
  membreRegarde?: string;
  /** Un combat ou une création tient l'écran par-dessus la page. */
  couverte: boolean;
  readonly reserves: Set<string>;
  dialogueOuvert?: () => DialogueDAtelier;
  /** L'étape de l'historique où se tient la page. */
  posee?: Etape;
  /** Les fiches que l'impression demandée imprime. */
  selection?: readonly FicheDAtelier[];
  /** Les créations laissées en route : le brouillon où elles s'ouvraient, celui où elles en sont et leur étape. */
  readonly laissees: ReturnType<ProjetDAtelier['laissees']['lire']>;
  prochainCombat?: ReturnType<typeof setTimeout>;
}
