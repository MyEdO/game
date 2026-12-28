/** Les pièces qu'une arête porte (`PieceDArete`, `src/noyau/monde/aretes.ts`) : un mur plein, une porte fermée ou
 *  ouverte, une fenêtre aux volets ouverts ou clos, la brèche d'une structure abattue, ou une échelle. Module sans import,
 *  que lisent aussi le schéma des apparences d'arête (`defs/scene/structureAppearance.ts`, les dessins de leurs pièces) et la
 *  chaîne 3D (`scripts/personnage-3d/arete/pieces.mjs`, `positions.mjs`). */
export const PIECES_D_ARETE = ['mur', 'porte-fermee', 'porte-ouverte', 'fenetre', 'fenetre-close', 'breche', 'echelle'] as const;

/** Les pièces qu'un côté de marches porte (`PieceDEscalier`, `src/noyau/monde/cotesDeMarches.ts`) : le limon, la rampe. */
export const PIECES_D_ESCALIER = ['limon', 'rampe'] as const;

/** Les pièces qu'une arête de toit porte (`PieceDeToit`, `src/noyau/monde/piecesDeToit.ts`) : la faîtière d'un faîte, l'arêtier d'une
 *  arête saillante montante, la noue d'une arête rentrante. */
export const PIECES_DE_TOIT = ['faitiere', 'aretier', 'noue'] as const;

/** La demi-largeur (m) d'une pièce de toit posée, de son axe au bord de ses bras, en travers et en plan : aucune pièce
 *  d'un kit de toit ne la passe (`scripts/personnage-3d/test_toit.py`), et une arête recule d'autant à un nœud où sa
 *  pose déborderait sur le pan d'une voisine (`src/noyau/monde/piecesDeToit.ts`). */
export const DEMI_LARGEUR_DE_POSE_M = 0.5;

/** La longueur (m) d'un pan d'arête : chaque pièce d'un kit d'arête court d'un bout à l'autre de cette longueur
 *  (`LONGUEUR` des données de chaque kit, `scripts/personnage-3d/test_arete.py`), que l'hôte étire à la longueur de
 *  l'arête posée ; une arête d'emprise se coupe en travées de cette longueur. */
export const LONGUEUR_DE_PAN_M = 2;

/** Les places d'une arête dans son ouverture (`PositionDansLOuverture`, `src/noyau/monde/aretes.ts`), et d'une rampe dans sa suite de
 *  rampes (`src/noyau/monde/cotesDeMarches.ts`) : seule, ou à son bout -X (`gauche`), entre ses deux bouts (`milieu`), à son bout +X
 *  (`droite`), X le long du `sens` de l'arête (#4471) ; celles des nœuds `<pièce>--<position>` des kits, que lit la chaîne
 *  3D (`scripts/personnage-3d/arete/positions.mjs`). */
export const POSITIONS_DANS_L_OUVERTURE = ['seule', 'gauche', 'milieu', 'droite'] as const;

/** La baie d'une fenêtre de kit posée sur une masse, en fractions de la pièce posée : sa largeur, centrée sur sa
 *  longueur ; son bas et son haut, au-dessus de son pied. */
export interface BaieDeFenetre { readonly largeur: number; readonly bas: number; readonly haut: number }

/** Une pièce de kit posée sur une masse : la demi-étendue de ses surfaces gardées le long de l'arête (fraction de la
 *  demi-longueur, 0 sans surface gardée). */
export interface PieceSurLaMasse { readonly etendue: number }

/** Les FAÇADES DES KITS d'arête posées sur la masse d'une emprise (`src/noyau/monde/volume/emprises.ts`), égales aux
 *  GLB des kits : les emplacements du mur que la masse ne remplace pas (`muraux`), et par pièce son étendue, la baie
 *  d'une fenêtre et son `cadre` (m depuis le parement, négatif vers le dedans : où ses surfaces gardées occupent les
 *  plans de la baie, sans tableau), la porte en largeur (fraction) et en hauteur (m, posée à la hauteur de son modèle),
 *  cintrée depuis `naissanceM` par l'arc segmentaire de sa largeur jusqu'à `hautM`, droite sans elle. Sources :
 *  `FENETRE`, `PORTE` de `moellons/donnees.py` et `enduit/donnees.py`, `FENETRE`, `TRAVERSES`, `SECTIONS` de
 *  `colombage/donnees.py` (`scripts/personnage-3d/arete/`). */
export const FACADES_DES_KITS: Readonly<Record<'moellons' | 'colombage' | 'enduit', {
  readonly muraux: readonly 'bois'[];
  readonly pieces: {
    readonly mur: PieceSurLaMasse;
    readonly fenetre: PieceSurLaMasse & { readonly baie: BaieDeFenetre; readonly cadre: readonly [number, number] };
    readonly 'porte-fermee'?: PieceSurLaMasse & { readonly largeur: number; readonly hautM: number; readonly naissanceM?: number };
  };
}>> = {
  moellons: {
    muraux: [],
    pieces: {
      mur: { etendue: 0 },
      fenetre: { etendue: 0.716, baie: { largeur: 0.36, bas: 0.3, haut: 0.6 }, cadre: [-0.2, -0.125] },
      'porte-fermee': { etendue: 0.522, largeur: 0.5, hautM: 2.1 },
    },
  },
  enduit: {
    muraux: [],
    pieces: {
      mur: { etendue: 0 },
      fenetre: { etendue: 0.716, baie: { largeur: 0.36, bas: 0.3, haut: 0.6 }, cadre: [-0.15, -0.075] },
      'porte-fermee': { etendue: 0.522, largeur: 0.5, hautM: 2.1, naissanceM: 1.8 },
    },
  },
  colombage: {
    muraux: ['bois'],
    pieces: {
      mur: { etendue: 1 },
      fenetre: { etendue: 1, baie: { largeur: 0.45, bas: (4 / 3 + 0.06) / 4, haut: (8 / 3 - 0.06) / 4 }, cadre: [-0.21, 0.03] },
    },
  },
};

/** Les bornes (m) des surfaces gardées d'une pièce de kit posée sur une masse, son parement au plan du contour : au plus
 *  `SAILLIE_DE_POSE_M` au dehors, `RETOUR_DE_POSE_M` au dedans (mesurées sur les GLB des kits de `FACADES_DES_KITS`). */
export const SAILLIE_DE_POSE_M = 0.11;
export const RETOUR_DE_POSE_M = 0.25;
