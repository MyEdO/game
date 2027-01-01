/**
 * L'ARÊTE d'une grille de cases : son côté (`wallSideSchema`) et la cloison qu'elle porte (`wallSegSchema`), que composent
 * la scène (`defs-scenes/scene.ts › walls`) et l'aménagement des ponts d'un navire (`vehicles.json › amenagement`).
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { idDe } from './ref';
import { listeSansCle } from './liste-sans-cle';
import { difficultySchema } from './valeurs/difficulte';
import { enumNomme } from './valeurs/enums';
import { cibleEtendueSchema } from './valeurs/plages';
import { objetDonneSchema } from './valeurs/objets';
import { soliditeSchema } from './valeurs/profil';

/** CANON de l'arête de mur — arête cardinale N/E, diagonales `\` (NO→SE) et `/` (NE→SO). Source
 *  UNIQUE de l'union : `noyau/monde/scene.ts` (`WallSide`) et `engine/types.ts` (`WallEdgeSide`) en
 *  DÉRIVENT, l'éditeur en dérive ses options (`wallSideSchema.options`). Garde : `unions-canon.test.ts`. */
export const wallSideSchema = z.enum(['N', 'E', '\\', '/']);
export type WallSide = z.infer<typeof wallSideSchema>;

/** Nature d'une arête grimpable (`WallSeg.climb`). */
export const wallClimbSchema = nommerChamps(z.strictObject({
  /** LDB 15 l.55/57. */
  kind: z.enum(['ladder', 'surface']),
  /** LDB 15 l.57. */
  difficulty: difficultySchema.optional(),
  /** LDB 15 l.57. */
  requiresGrimpeur: z.boolean().optional(),
}), { kind: { label: "type"  }, difficulty: { label: "difficulté"  }, requiresGrimpeur: { label: "Grimpeur requis" } });

/** Case(s) bordant une arête : la case PORTEUSE `(x,y)`, sa VOISINE à travers `side`, ou LES DEUX
 *  (`parapetTilesAbove`, `structureFaceCells`). */
export const faceDAreteSchema = enumNomme({
  porteuse: 'Case porteuse (x,y)',
  voisine: 'Case voisine (à travers l’arête)',
  'les-deux': 'Les deux faces',
});

/** Porte SECRÈTE (`WallSeg.secret`) — `EDO 58 l.241`, `LDB 09 l.397`. */
export const wallSecretSchema = nommerChamps(z.strictObject({
  /** Difficulté du Test de Perception qui la découvre — `LDB 12 l.137`, fixée par l'auteur (règle 7). */
  difficulty: difficultySchema,
  /** Face(s) depuis laquelle la porte peut être découverte — `EDO 51 l.106`. */
  face: faceDAreteSchema,
}), { difficulty: { label: "difficulté"  }, face: { label: "face"  } });

/** Un système de verrouillage d'une porte ou d'un contenant : `qualite`, sa ligne de la table des serrures (`serrures`,
 *  `regles.json`), que ne porte pas une corde ; `cle`, l'objet qui l'ouvre ; `magique`, hors de la portée d'un Sort qui
 *  n'ouvre que le non magique ; `solidite`, ce que le livre donne à qui l'enfonce, à défaut sa Structure ; `crochetage`, le
 *  Test que le livre donne à qui la crochète, à défaut celui de sa ligne. LDB 09 l.170-176 ; LDB 42 l.179 ; LDB 47 l.265 ; EDO 51 l.25 ;
 *  EDO 80 l.11-17 */
export const verrouSchema = nommerChamps(z.strictObject({
  genre: enumNomme({ serrure: 'Serrure', loquet: 'Loquet', corde: 'Corde' }),
  qualite: enumNomme({ loquet: 'Loquet', classique: 'Porte classique', securisee: 'Porte sécurisée', coffre: 'Coffre au trésor', blindee: 'Porte blindée' }).optional(),
  cle: objetDonneSchema.optional(),
  magique: z.literal(true).optional(),
  solidite: soliditeSchema.optional(),
  crochetage: nommerChamps(z.strictObject({ difficulty: difficultySchema, ...cibleEtendueSchema.shape }), { difficulty: { label: 'difficulté' }, drCible: { label: 'DR à atteindre' } }).optional(),
}).superRefine((v, ctx) => {
  if (v.genre !== 'serrure' && v.cle) ctx.addIssue({ code: 'custom', path: ['cle'], message: `clé sur « ${v.genre} » : seule une serrure a une clé` });
  if (v.genre === 'corde' && v.crochetage) ctx.addIssue({ code: 'custom', path: ['crochetage'], message: 'une corde ne se crochète pas : retirer `crochetage`' });
  if ((v.genre === 'corde') !== (v.qualite === undefined)) ctx.addIssue({ code: 'custom', path: ['qualite'], message: v.genre === 'corde' ? 'une corde ne se crochète pas : retirer `qualite`' : `« ${v.genre} » sans \`qualite\` : elle dit la Difficulté de son crochetage` });
}), { genre: { label: "genre" }, qualite: { label: "qualité de la serrure" }, cle: { label: "clé" }, magique: { label: "magique" }, solidite: { label: "solidité" }, crochetage: { label: "crochetage", hint: "Absent : celui de sa qualité" } });

/** Les systèmes de verrouillage que porte au plus une porte ou un contenant. */
export const VERROUS_AU_PLUS = 4;

/** Ce qui tient fermé une porte ou un contenant, au départ de la scène. */
export const verrousSchema = listeSansCle(z.array(verrouSchema).min(1).max(VERROUS_AU_PLUS));

/** Ce qu'une cloison OBLIQUE (`\\`, `/`) ne porte jamais : elle est purement visuelle — déplacement,
 *  vision et grimpe ne résolvent que les arêtes cardinales (`edgeOf`, `noyau/monde/scene.ts`). `window`,
 *  `shuttered` et `appearance` y restent admis : ils ne sont que du rendu. */
const MUET_SUR_OBLIQUE = ['door', 'secret', 'verrous', 'crossable', 'allege', 'suspendu', 'climb', 'structure'] as const;

/** `WallSeg` — cloison sur ARÊTE. `door` = franchissable (porte) ; `z` = étage. */
export const wallSegSchema = nommerChamps(z.strictObject({
  x: z.number(),
  y: z.number(),
  side: wallSideSchema,
  z: z.number().optional(),
  door: z.boolean().optional(),
  /** Porte FERMÉE par défaut à l'ouverture de la scène (bloque vue+passage tant qu'on ne l'ouvre pas).
   *  Absent = ouverte par défaut (comportement historique : une porte est une ouverture franchissable). */
  closed: z.boolean().optional(),
  /** Structure destructible posée SUR l'arête. Tant
   *  qu'elle tient, l'arête bloque passage+vue comme un mur plein ; une fois ABATTUE (`structureIsDown`),
   *  l'arête devient une BRÈCHE franchissable et transparente. */
  structure: idDe('structure', undefined, { nue: true }).optional(),
  /** Blessures que la Structure a perdues, au départ ou au dernier combat (`structuresDressees`), jusqu'à sa réparation. Exige
   *  `structure`. AA 77 l.38-41 */
  blessuresPerdues: z.number().int().positive().optional(),
  /** Apparence de rendu (`structureAppearance.json`) indépendante de `structure`. N'affecte ni
   *  résistance, ni couvert, ni collision : absent = apparence dérivée de la structure/façade. */
  appearance: z.string().optional(),
  /** L'arête porte une FENÊTRE (croisée) — arbitrage #1712 (2026-09-08). Lecteurs : `areteOcculte`
   *  (vue), `couvertDArete` (couvert, `AA 77 l.30`, maison) ; `wallIsOpen` ne la lit pas (passage). */
  window: z.boolean().optional(),
  /** Croisée aux VOLETS CLOS — arbitrage #1712 (2026-09-08). Exige `window`. */
  shuttered: z.boolean().optional(),
  /** Arête FRANCHISSABLE — #700 ; `LDB 15 l.82`, `LDB 15 l.55` (maison) ; MSRC 39 l.107. Exige `window` ou
   *  `structure`. Geste explicite (`noyau/fallMove.ts`), jamais un pas de pathfinding (arbitrage #1712, 2026-09-08). */
  crossable: z.boolean().optional(),
  /** Hauteur d'ALLÈGE (m) de l'arête franchissable — `LDB 15 l.55` ; arbitrage #700 (2026-10-04). Exigée par
   *  `crossable`, et l'exige. Lue par `noyau/fallMove.ts`. */
  allege: z.number().min(0).optional(),
  /** Hauteur de chute (m) de qui SE SUSPEND d'abord à la croisée — `EDO 09 l.153`. Exige `crossable`.
   *  Offerte par `noyau/fallMove.ts` seulement sous la hauteur géométrique du saut. */
  suspendu: z.number().positive().optional(),
  /** Porte SECRÈTE — `EDO 58 l.241`. Exige `door` ET `closed`. Masquée tant que non révélée
   *  (`porteEnJeu`, `setDoorRevealed`, `noyau/monde/gestesDePorte.ts`). */
  secret: wallSecretSchema.optional(),
  /** Exige `door` ET `closed`. Mis tant qu'aucun drapeau ne les défait (`verrousMis`, `noyau/monde/scene.ts`). */
  verrous: verrousSchema.optional(),
  /** ESCALADABLE (`LDB 15 l.53-57`) : l'arête sépare deux surfaces de hauteurs différentes (une FALAISE au
   *  sens `surfaceLink` — infranchissable à pied) qu'un Personnage peut GRIMPER. Elle barre le passage ; sa vue suit
   *  `areteOcculte`. La grimpe est un geste EXPLICITE, pas un franchissement de pathfinding. Résolu par
   *  `noyau/monde/climbMove`. */
  climb: wallClimbSchema.optional(),
}).superRefine((w, ctx) => {
  if (w.secret && !w.door) ctx.addIssue({ code: 'custom', path: ['secret'], message: 'porte secrète (`secret`) sans `door: true` — seule une porte peut être secrète' });
  if (w.secret && !w.closed) ctx.addIssue({ code: 'custom', path: ['secret'], message: 'porte secrète (`secret`) sans `closed: true` — une porte secrète est fermée au départ' });
  if (w.verrous && !w.door) ctx.addIssue({ code: 'custom', path: ['verrous'], message: 'verrous (`verrous`) sans `door: true` — seule une porte se verrouille' });
  if (w.verrous && !w.closed) ctx.addIssue({ code: 'custom', path: ['verrous'], message: 'verrous (`verrous`) sans `closed: true` — une porte verrouillée est fermée au départ' });
  if (w.shuttered && !w.window) ctx.addIssue({ code: 'custom', path: ['shuttered'], message: 'volets clos (`shuttered`) sans `window: true` — seule une croisée a des volets' });
  if (w.crossable && !w.window && !w.structure) ctx.addIssue({ code: 'custom', path: ['crossable'], message: 'arête franchissable (`crossable`) sans `window: true` ni `structure` — seule une croisée ou une Structure se franchit' });
  if (w.crossable && w.allege === undefined) ctx.addIssue({ code: 'custom', path: ['allege'], message: 'arête franchissable (`crossable`) sans hauteur d’allège (`allege`) — chaque arête franchissable porte la sienne' });
  if (w.allege !== undefined && !w.crossable) ctx.addIssue({ code: 'custom', path: ['allege'], message: 'hauteur d’allège (`allege`) sans `crossable: true` — seule une arête franchissable s’enjambe' });
  if (w.suspendu !== undefined && !w.crossable) ctx.addIssue({ code: 'custom', path: ['suspendu'], message: 'hauteur de suspension (`suspendu`) sans `crossable: true` — on ne se suspend qu’à une arête franchissable' });
  if (w.blessuresPerdues !== undefined && !w.structure) ctx.addIssue({ code: 'custom', path: ['blessuresPerdues'], message: 'Blessures perdues (`blessuresPerdues`) sans `structure` : seule une Structure en compte' });
  if (w.window && w.door) ctx.addIssue({ code: 'custom', path: ['window'], message: 'fenêtre (`window`) sur une porte (`door: true`) — une arête est porte OU croisée' });
  if (w.side === '\\' || w.side === '/') {
    for (const k of MUET_SUR_OBLIQUE) {
      if (w[k]) ctx.addIssue({ code: 'custom', path: [k], message: `cloison oblique (\`${w.side}\`) avec \`${k}\` — une arête oblique est purement visuelle, déplacement, vision et grimpe restent cardinaux` });
    }
  }
}), { x: { label: "abscisse" }, y: { label: "ordonnée" }, side: { label: "côté"  }, z: { label: "étage" }, door: { label: "porte" }, closed: { label: "fermé" }, structure: { label: "structure" , texte: { regime: "technique"} }, blessuresPerdues: { label: "Blessures perdues" }, appearance: { label: "apparence" , texte: { regime: "technique"} }, window: { label: "créneau horaire" }, shuttered: { label: "volets fermés" }, crossable: { label: "franchissable" }, allege: { label: "hauteur de l’allège" }, suspendu: { label: "suspendu" }, secret: { label: "secret" }, verrous: { label: "verrous" }, climb: { label: "escalade" } });

/**
 * UNE arête, UN segment — verrou AU PARSE (#1624). L'index d'arêtes (`noyau/monde/wallIndex.ts`) est la
 * seule lecture de « quels segments tiennent cette arête ? », et ses consommateurs prennent le
 * PREMIER (`aretesA(...)[0]`, composé par `noyau/monde/volume/toits.ts`) : un second segment sur la
 * même clé `x,y,side,z` serait une donnée MUETTE, jamais rendue ni lue. `setEdgeWall`
 * (`noyau/sceneEdit/murs.ts`) dédoublonne à la pose, mais l'authoring littéral, `asciiMap` et les
 * documents relus par la porte (`parseProject`, `parseSceneDeProjet`, `noyau/documentDeProjet.ts`) ne passent
 * pas par lui : le verrou est ICI. La clé est la MÊME graphie que l'index d'arêtes.
 */
export const cleDArete = { nom: 'x,y,side,z', de: (w: z.infer<typeof wallSegSchema>): string => `${w.x},${w.y},${w.side},${w.z ?? 0}` };
