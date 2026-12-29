import { nommerChamps, nommerNoeud } from '../meta';
import { z } from 'zod';
import { recordDIds } from '../ref';
import { enumNomme } from './enums';

/** `ShipSize` (`src/data/index.ts`) — les sept Tailles de bateau du tableau standard (`MDG 55 l.17-24`),
 *  dérivées de la LONGUEUR par `shipSizeOfLength` (`src/engine/shipBuild.ts`). Déclarées ICI une fois :
 *  `ship-construction` (colonne Taille), `sea-perils` (bornes min/max) et `tables-de-coque` (bandes de la
 *  table « Tomber du gréement ») les lisent, aucun ne les réécrit. */
export const shipSizeSchema = enumNomme({
  minuscule: 'Minuscule',
  'tres-petite': 'Très petite',
  petite: 'Petite',
  moyenne: 'Moyenne',
  grande: 'Grande',
  enorme: 'Énorme',
  monstrueuse: 'Monstrueuse',
});

/** Le bord d'un poste d'artillerie. MDG 54-70 */
export const posteSideSchema = enumNomme({ proue: 'Proue', tribord: 'Tribord', poupe: 'Poupe', babord: 'Bâbord' });

/** Le coffre d'une pièce : chaque munition du catalogue par son id, sa quantité. MDG 57 l.45-59 */
export const coffreDePieceSchema = recordDIds('trapping', nommerNoeud(z.number().int().min(1), { nom: 'quantité' }), 'ammunition');

/** `{x,y}` en CASES de grille — position d'un poste de pont (`vehicles.json`) comme case d'ABORD
 *  d'une place assise (`props.json`). */
export const cell2Schema = nommerChamps(z.strictObject({ x: z.number(), y: z.number() }), { x: { label: "abscisse" }, y: { label: "ordonnée" } });

/** Taille d'une grille, en cases : celle d'une scène et du plan d'une ville. */
export const tailleDeGrilleSchema = nommerChamps(z.strictObject({ w: z.number().int().positive(), h: z.number().int().positive() }), { w: { label: "largeur" }, h: { label: "hauteur" } });

/**
 * AMBIANCE d'une scène — dedans/dehors, ce qui décide si l'éclairage suit l'horloge du monde. Source UNIQUE de la liste :
 * la scène, la semence d'une scène neuve (`schemas/defs/scene/semences-de-scene.ts`) et la ville la lisent ici.
 */
export const ambianceSchema = z.enum(['interieur', 'exterieur']);

/** Rectangle de CASES entières de la grille, coin `x,y` et taille `w × h`. */
export const rectDeCasesSchema = nommerChamps(z.strictObject({ x: z.number(), y: z.number(), w: z.number(), h: z.number() }).superRefine((rect, ctx) => {
  for (const cle of ['x', 'y', 'w', 'h'] as const) {
    const plancher = cle === 'x' || cle === 'y' ? 0 : 1;
    if (!Number.isInteger(rect[cle]) || rect[cle] < plancher) ctx.addIssue({ code: 'custom', path: [cle], message: `${rect[cle]} n'est pas un nombre entier de cases, au moins ${plancher}.` });
  }
}), { x: { label: "abscisse" }, y: { label: "ordonnée" }, w: { label: "largeur", neuve: 1 }, h: { label: "hauteur", neuve: 1 } });
export type RectDeCases = z.infer<typeof rectDeCasesSchema>;

/** `{x,y}` CONTINU du plan, point et non case, dans l'unité que nomme le champ qui le compose : pour cent d'un canevas
 *  (0-100) pour un lieu sur la carte du monde ou un point d'intérêt sur le plan de son lieu (`defs-scenes/worldmap.ts`),
 *  part du jeu libre d'un décor dans son empreinte (-1 à +1) pour son calage (`SceneEntity.calage`, `defs-scenes/scene.ts`). */
export const pointDuPlanSchema = nommerChamps(z.strictObject(cell2Schema.shape), { x: { label: "abscisse" }, y: { label: "ordonnée" } });

/** Les deux axes du sol, est et sud : ceux d'un point du plan relevé, d'une vitesse du vent. */
export const axesDuSol = { x: z.number(), z: z.number() };
