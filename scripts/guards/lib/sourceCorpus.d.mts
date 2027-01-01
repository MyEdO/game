import type { PasseDesProjets } from './serrureDesProjets.mjs';
/** Entrée de corpus, GELÉE : le corpus est mémoïsé et partagé entre appelants. */
export interface CorpusFile {
  /** Chemin ABSOLU du fichier. */
  readonly abs: string;
  /** Chemin POSIX relatif à la racine du dépôt. */
  readonly rel: string;
  readonly text: string;
}

export interface ReadCorpusOptions {
  /** Extensions retenues (défaut : `EXTENSIONS_DE_SCRIPT`). Un `*.d.ts` est hors corpus quoi qu'il arrive. */
  exts?: readonly string[];
  /** Garder les instruments Vitest et les kits de test (défaut : non). */
  tests?: boolean;
  /** La passe de la porte des projets qu'exige une base sous `projets/` ou qui le contient. */
  porte?: PasseDesProjets;
}

/** Corpus MÉMOÏSÉ par clé (dossiers + extensions + `tests` + zones exclues par la passe) : même clé = même tableau, gelé. Les
 *  dossiers entrent dans la clé en chemin POSIX depuis la racine — absolu, relatif et séparateur
 *  final désignent le MÊME corpus. Licéité et prix : en-tête de `sourceCorpus.mjs`.
 *  LÈVE dès qu'une BASE rend 0 fichier, en la nommant (REFUS DU VIDE, en-tête de
 *  `sourceCorpus.mjs`) : un corpus vide rendrait toute garde verte par vacuité, et sur un total
 *  agrégé une base vide resterait muette derrière une base peuplée. */
export function readCorpus(dirs: readonly string[], opts?: ReadCorpusOptions): readonly CorpusFile[];

/** L'entrée de `p` (absolu), lue au disque la première fois qu'une clé ou un appelant la demande, puis
 *  partagée : un chemin n'a qu'un texte. Son `rel` est POSIX depuis la racine de CE dépôt (`../` hors de lui). */
export function entreeDe(p: string, options?: { porte?: PasseDesProjets }): Readonly<CorpusFile>;

/** Relâche tous les corpus mémoïsés : la lecture suivante retourne au disque. Le relâchement est
 *  TOTAL (toutes les clés, pas une) et l'IDENTITÉ des tableaux et des entrées est perdue — les mémos
 *  par identité des appelants repartent de zéro. Les tests de `sourceCorpus.mjs` l'appellent. */
export function viderCorpus(): void;

/** Le prédicat de fichier que `readCorpus` applique dans sa marche (mêmes défauts) : une extension de
 *  `exts`, un instrument Vitest ou un kit de test seulement sous `tests`, jamais un `.d.ts`. */
export function estRetenu(nom: string, opts?: ReadCorpusOptions): boolean;

/** Une déclaration gardée s'applique-t-elle à ce fichier ? Vraie hors de son `foyer` (un chemin ou une
 *  liste ; absent : aucun) et dans son `domaine` (absent : tous). Seul lecteur de ces deux champs. */
export function sAppliqueA(
  fichier: Pick<CorpusFile, 'rel'>,
  declaration: { readonly foyer?: string | readonly string[]; readonly domaine?: (rel: string) => boolean },
): boolean;

/** Les sites que `scan` rend dans `fichiers` là où `declaration` s'applique (`fautes`, `rel:ligne`), et ses foyers qui
 *  n'en portent aucun (`foyersMuets`), une exemption qui n'exempte plus rien. */
export function sitesHorsFoyer(
  fichiers: ReadonlyArray<CorpusFile>,
  declaration: { readonly foyer?: string | readonly string[]; readonly domaine?: (rel: string) => boolean },
  scan: (rel: string, text: string) => ReadonlyArray<{ readonly line?: number }>,
): { fautes: string[]; foyersMuets: string[] };
