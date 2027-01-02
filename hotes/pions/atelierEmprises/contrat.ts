/** Ce que tient l'Atelier du bâti : la ville, les options de sa page, ses outils, ses gestes. */
import type { Emprise, ModeleDeTrace, PointTrace, RepereTrace, SecteurTrace, SegmentTrace, TourelleDeToit, fondDuPlan } from '../documentEmprises';
import type { FormulaireDuTrace, OperationsDuTrace } from '../../../src/hote/traceDeVille';
import type { EcritureDeLaVille } from '../pageDAtelierDeVille';
import type { OuvrageTenu } from '../../../src/hote/signalement';
import type { OutilDInterieur } from '../atelierInterieur';
import type { ElementDuFormulaire } from '../../../src/hote/formulaire';

/** L'état de l'Atelier, que montre aussi « Voir en 3D » : les secteurs de la ville, l'id de l'emprise choisie et le
 *  secteur ouvert, où naît un tracé neuf. */
export interface Etat { secteurs: SecteurTrace[]; selection?: string; secteurOuvert?: string }

export interface OptionsAtelier {
  trace: OperationsDuTrace;
  formulaire: FormulaireDuTrace;
  catalogue: Parameters<FormulaireDuTrace['formulaireDEmprise']>[1];
  secteurs: SecteurTrace[];
  modeleInitial: ModeleDeTrace;
  dossierEnseignes?: string;
  repere: RepereTrace;
  fond: ReturnType<typeof fondDuPlan>;
  selection?: string;
  /** La file d'écriture de la ville au dépôt servi ; absente, rien ne s'enregistre. */
  ecriture?: EcritureDeLaVille;
  /** Un geste fait passer la ville des emprises `avant` à `apres` ; `dire` l'écrit au bandeau. */
  emprisesChangees?(avant: readonly Emprise[], apres: readonly Emprise[], dire: (texte: string, erreur?: boolean) => void): void;
  voir3d(etat: Etat): void;
  /** Le fichier de la ville telle que l'Atelier la tient. */
  ouvrage(etat: Etat): OuvrageTenu;
}

export type Point = PointTrace;
export type Sommet = Point & { t: number };
/** Ce qui se trace du terrain, point à point, et sa liste au secteur. */
export const LISTES_DU_TERRAIN = { courbe: 'courbesDeNiveau', terrasse: 'terrasses', montee: 'montees', sol: 'sols', ponton: 'pontons' } as const;
export type GenreDeTerrain = keyof typeof LISTES_DU_TERRAIN;
export type TraceDe<G extends GenreDeTerrain> = NonNullable<SecteurTrace[(typeof LISTES_DU_TERRAIN)[G]]>[number];
/** Le volet d'un genre : sa liste, ce que ses champs donnent au tracé, ou rien s'ils sont refusés, et ce qu'un tracé y montre. */
export interface Volet<T> {
  liste: HTMLSelectElement;
  /** Le nom d'un tracé neuf dans la liste, et celui que ferme le bouton. */
  neuf: string;
  nom: string;
  libelle(trace: T): string;
  lire(): Partial<T> | undefined;
  montrer(trace: T): void;
}
/** Vrai du genre qui se trace par son axe, d'un bout à l'autre, et non par son contour. */
export const seTraceParSonAxe = (mode: string) => mode === 'ponton';
export const estDuTerrain = (mode: string): mode is GenreDeTerrain => mode in LISTES_DU_TERRAIN;
export type Outil = 'choisir' | 'murs' | 'rectangle' | 'couper' | GenreDeTerrain | 'pignon' | 'croupes' | 'pans' | 'tourelle' | 'vis' | 'caler' | 'porte' | 'portail' | 'fenetre' | 'enseigne' | 'retrait' | 'facade' | 'decaler' | OutilDInterieur;
export type Ajout = NonNullable<Emprise['ajouts']>[number];
export type Ouverture = Extract<Ajout, { type: 'porteDeFacade' | 'portail' | 'fenetre' }>;
export type Enseigne = Extract<Ajout, { type: 'enseignePeinte' | 'enseigneSuspendue' }>;
export type Habillage = Parameters<OperationsDuTrace['encombrementDHabillage']>[0];
export type Maison = Extract<Emprise['batisseur'], { type: 'maisonMarchande' }>;
type Prise = { id: number; debut: Point } & (
  | { type: 'plan'; centre: Point; clic?: { batiment?: string } }
  | { type: 'image'; coins: Point[] }
  | { type: 'sommet' | 'terrain'; rang: number; contour: Point[] }
  | { type: 'dedans'; rang: number; de: Point }
);

export type Coiffe = NonNullable<TourelleDeToit['coiffe']>;

export type Figure = NonNullable<TourelleDeToit['couronnement']>;
export type VoletsDeFenetre = NonNullable<Extract<Ajout, { type: 'fenetre' }>['volets']>;

export type Volets = { [G in GenreDeTerrain]: Volet<TraceDe<G>> };

/** Ce que les gestes changent : la ville tenue, l'outil, le tracé en cours, la prise du pointeur, la vue et l'image de fond. */
export interface Gestes {
  etat: Etat;
  mode: Outil;
  rang: number;
  points: Sommet[];
  pans: Sommet[][];
  prise?: Prise;
  curseur?: Point;
  reference?: SegmentTrace;
  actif?: Point;
  aimante: boolean;
  diagonaleArmee: boolean;
  centre: Point;
  largeur: number;
  coins: Point[];
  source: string;
  /** Le fond déjà tracé. */
  fondTrace: string;
  chargement: number;
  /** Le formulaire montré : l'emprise, ses valeurs hors des ajouts, l'ajout ouvert et leurs éléments. */
  formulaireMontre?: { emprise: Emprise; valeurs: ElementDuFormulaire[]; ouvert?: number; ajout: ElementDuFormulaire[]; dessine?: { rang: number; objet: Ajout } };
}
export const GENRES = Object.keys(LISTES_DU_TERRAIN) as GenreDeTerrain[];
export const estOuverture = (a: Ajout): a is Ouverture => a.type === 'porteDeFacade' || a.type === 'portail' || a.type === 'fenetre';
export const estEnseigne = (a: Ajout): a is Enseigne => a.type === 'enseignePeinte' || a.type === 'enseigneSuspendue';
