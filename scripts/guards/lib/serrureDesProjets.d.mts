/** La racine de CE dépôt, dont la serrure garde les zones (`projets/`, et `Source/` armée). */
export const DEPOT: string;
/** La variable d'environnement qui arme la zone `Source/` (`'1'`), lue au chargement et à chaque jugement, collante. */
export const ARMEMENT_DU_SOURCE: 'WFRP_TESTS_ZONE_SOURCE';
/** L'environnement d'un enfant qui rend un générateur ou joue un vérificateur de `scripts/docs/build-all.mjs` : `env` (défaut `process.env`), la zone `Source/` désarmée. */
export function envDeRendu(env?: NodeJS.ProcessEnv): NodeJS.ProcessEnv;
/** Une passe des projets, frappée par un sceau que seuls la porte (`porteDesProjets.mjs`) et la photo de l'arbre (`photoArbre.mjs`) reçoivent. */
export type PasseDesProjets = Readonly<{ lit: 'tous' } | { lit: 'projet'; projet: string }>;
/** Le sceau des passes, remis au seul module de la porte, appelant réel lu sur la pile. */
export function sceauDeLaPorte(): (lecture: { lit: 'tous' } | { lit: 'projet'; projet: string }) => PasseDesProjets;
/** Le sceau des passes de l'arbre entier, projets et Source, remis au seul module de la photo de l'arbre, appelant réel lu sur la pile. */
export function sceauDeLaPhoto(): (lecture: { lit: 'tous' }) => PasseDesProjets;
/** Une passe de la porte du Source, frappée par le sceau que seule sa porte reçoit (`scripts/source/porteDuSource.mjs`), qui ne l'exporte pas ; la passe de la photo de l'arbre (`sceauDeLaPhoto`) admet aussi `Source/`. */
export type PasseDuSource = Readonly<{ lit: 'source' }>;
/** Le sceau des passes du Source, remis au seul module de sa porte, appelant réel lu sur la pile. */
export function sceauDuSource(): (lecture: { lit: 'source' }) => PasseDuSource;
/** La pile au-dessus de l'appel de `fonction` : ses modules hors de node, de `node_modules` et de `exclu`, et si son site le plus proche est d'un chargeur de modules (node, Vite ; `estUnChargeur`). */
export function pileDeLaLecture(fonction: (...args: never[]) => unknown, exclu?: string): { modules: string[]; chargeur: boolean };
/** Une zone gardée couverte par un chemin qui l'est ou qu'elle contient (`dedans`), ou dont il est un ancêtre, `sous` étant alors le chemin POSIX de la zone depuis lui ; `reel` le chemin local qui la couvre. */
export type LieuGarde = { zone: Readonly<{ nom: string; dossier: string }>; reel: string } & ({ dedans: true } | { dedans: false; sous: string });
/** Les zones gardées que couvre `abs` (chemin réel, sans casse sous win32, par identité sous deux séparateurs) : la zone, sous elle, ou, sous `ancetres`, un ancêtre. */
export function zonesCouvertes(abs: string, options?: { ancetres?: boolean }): LieuGarde[];
/** Lève le refus de la lecture `lieu` par `passerelle`. */
export function refuserLaLecture(lieu: LieuGarde, passerelle: string): never;
/** Refuse que `passerelle` lise `abs` sans passe qui l'admette, pour chaque zone gardée qu'il est ou qu'elle contient ; sous `ancetres`, rend les zones dont il est l'ancêtre et que la passe n'admet pas entières, à exclure. */
export function exigerLaPorte(abs: string, porte: PasseDesProjets | PasseDuSource | undefined, passerelle: string, options?: { ancetres?: boolean }): Extract<LieuGarde, { dedans: false }>[];
/** L'erreur est-elle un refus de la serrure (`exigerLaPorte`) ? */
export function estRefusDeLaPorte(erreur: unknown): boolean;
