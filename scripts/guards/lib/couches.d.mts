/** La ligne d'une zone de `COUCHES` : son dossier, ce qu'elle importe librement (`'*'` : toutes), ce qu'elle ne lit
 *  qu'en type, ses portes, et si elle survit à la bascule. */
export interface Couche {
  /** Le dossier de la zone, relatif à la racine du dépôt ; `src/<zone>` sans lui. */
  readonly dossier?: string;
  readonly importe: readonly string[] | '*';
  readonly types?: readonly string[];
  /** Pour une zone importée, les seuls modules qu'elle en lit (chemins relatifs à la racine). */
  readonly portes?: Readonly<Record<string, readonly string[]>>;
  /** La zone survit à la bascule : paquets web fermés par défaut, aucun JSX,
   *  aucun module hors des zones. */
  readonly survit?: true;
  /** Paquets de l'hôte web que les modules de cette zone chargent en production. */
  readonly paquets?: readonly string[];
  /** Pour un outillage de la zone (clé : `couvre`), les seuls modules hors des zones qu'il lit (chemins relatifs à la racine). */
  readonly outillage?: Readonly<Record<string, readonly string[]>>;
  /** Pour un outillage de la zone (clé : `couvre`), les seuls paquets de l'hôte web que ses modules chargent ; aucun module de
   *  la zone hors de lui ne l'importe. */
  readonly paquetsDOutillage?: Readonly<Record<string, readonly string[]>>;
  /** Pour un projet, les affichages qu'il déclare, importés de droit. */
  readonly affichages?: readonly string[];
  /** Pour un projet, les zones qu'il ouvre au-delà des droits d'un projet, chacune nommée par son ticket. */
  readonly ouvertures?: Readonly<Record<string, number>>;
}

/** Les droits d'un projet : ceux des hôtes, sans `scenes`. */
export const DROITS_D_UN_PROJET: Couche;

/** La ligne du projet de dossier `dossier` : les droits d'un projet, ses affichages et ses ouvertures historiques.
 *  `outillage` donne les modules hors des zones que lit chacun de ses outillages. */
export function ligneDeProjet(
  dossier: string,
  declarations?: { readonly affichages?: readonly string[]; readonly outillage?: Readonly<Record<string, readonly string[]>> },
): Couche;

/** La ligne est-elle issue du constructeur de ce module ? */
export function estLigneDeProjet(ligne: unknown): boolean;

/** `z` est-il un projet : une zone dont le dossier est sous `projets/` ? */
export function estProjet(z: unknown): boolean;

/** La zone `vers` est-elle fermée à la zone `de` parce qu'elle est un projet, et `de` une autre zone ? */
export function fermeParLeProjet(de: string, vers: string | null): boolean;

/** Les surfaces du noyau : portes de `noyau`. */
export const SURFACES_DU_NOYAU: readonly ["src/noyau/index.ts", "src/noyau/vocabulaireDesModeles.ts"];

/** Les seuls modules des zones sans réexportation qui réexportent : les surfaces du noyau et le vocabulaire des règles. */
export const MODULES_QUI_REEXPORTENT: readonly string[];

/** Les zones dont la production ne réexporte rien hors de `MODULES_QUI_REEXPORTENT`. */
export const ZONES_SANS_REEXPORTATION: readonly string[];

/** Les paquets de l'hôte web : fermés par défaut aux zones qui survivent. */
export const PAQUETS_DE_L_HOTE_WEB: readonly string[];

/** La clé d'outillage `cle` couvre-t-elle `rel` : finie par `/`, `rel` est sous ce dossier ; sinon, `rel` est ce fichier. */
export function couvre(cle: string, rel: string): boolean;

/** Le module hors des zones `cibleRel` est-il ouvert à `importeurRel` : un outillage de la zone `de` qui le déclare ? */
export function horsZoneOuvert(de: string, importeurRel: string, cibleRel: string): boolean;

/** L'outillage de la zone `de` (clé de `paquetsDOutillage`) que l'arc de `importeurRel` vers `cibleRel` atteint du dehors,
 *  `null` sinon. */
export function outillageAtteint(de: string, importeurRel: string, cibleRel: string): string | null;

/** En clôture, l'outillage est celui de la racine et le droit de production celui du membre. */
export function paquetFerme(de: string, paquet: string | null, importeurRel?: string, membreRel?: string): boolean;

/** Les zones du dépôt et leurs sens d'import (#2882, #2928). */
export const COUCHES: Readonly<Record<string, Couche>>;

/** Le dossier de la zone `z`, relatif à la racine du dépôt. */
export function dossierDe(z: string): string;

/** Les dossiers de premier niveau du dépôt qui portent une zone. */
export const RACINES_DES_ZONES: readonly string[];

/** Les hôtes du noyau : les zones bâties sur les droits d'un hôte ou d'un projet. */
export const HOTES_DU_NOYAU: readonly string[];
/** Les zones de code de jeu hors du moteur et du noyau que jugent les gardes du code aiguillé par un id de catalogue (#6056). */
export const ZONES_HOTES_ET_PROJETS: readonly string[];

/** Les dossiers des zones déclarées d’une garde de corpus. Refuse une zone inconnue ou `racine`. */
export function porteeDeGarde(zones: readonly string[]): readonly string[];

/** La zone d'un chemin relatif à la racine du dépôt, `null` hors des zones ; sous `src/`, un sous-dossier sans ligne
 *  rend son dossier (`src/<segment>`), qui n'est jamais une zone. */
export function zoneDe(rel: string): string | null;

/** Le verdict d'un arc de la zone `de` vers la zone `vers` : `null` s'il est ouvert, sinon ce qui le
 *  ferme — `'execution'` (un type passerait) ou `'type'` (fermé même pour un type) ; un projet est fermé à toute autre zone. */
export function fermeture(de: string, vers: string, typeSeul: boolean): null | 'execution' | 'type';

/** La zone `de` d'un instrument ferme-t-elle la zone `vers` : `de` survit à la bascule et `vers`, zone de la table, n'y
 *  survit pas (#3058) ? */
export function fermeParLaSurvie(de: string, vers: string | null): boolean;

/** `z` est-il une zone de la table ? Clé PROPRE seulement. */
export function estZone(z: unknown): z is string;

/** Les zones que `de` importe librement, et celles qu'elle ne lit qu'en type ; un projet n'en est jamais. */
export function ouvertes(de: string): { libres: string[]; enType: string[] };

/** Les portes que la zone `de` impose vers `vers` et que l'arc vers `cibleRel` manque, `null` sinon. */
export function porteManquee(de: string, vers: string, cibleRel: string): readonly string[] | null;
