/**
 * L'AMÉNAGEMENT DES PONTS d'un navire (#6523, `vehicles.json › amenagement`) : ses pièces, ses sols hors des cases, ses
 * décors à bord, et ce que chaque Amélioration y ajoute. Lu par `noyau/pontsDeLaFiche.ts`.
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { listeCle } from './collection-cle';
import { listeSansCle } from './liste-sans-cle';
import { ref } from './ref';
import { cleDArete, wallSegSchema } from './arete';
import { decorsPosesSchema } from './entiteDeScene';
import { rectDeCasesSchema } from './valeurs/plan';

/** Un sol des ponts hors de leurs cases : le rectangle `rect` de cases du pont `z`, à la
 *  hauteur du glyphe `glyphe` (`ponts`). */
const solDesPontsSchema = nommerChamps(z.strictObject({
  rect: rectDeCasesSchema,
  z: z.number().int(),
  glyphe: z.string(),
}), { rect: { label: 'rectangle de cases' }, z: { label: 'pont' }, glyphe: { label: 'glyphe de la hauteur' } });

/** Une pièce de la légende des cartes de pièces. */
const pieceDesPontsSchema = nommerChamps(z.strictObject({
  id: z.string(),
  label: z.string(),
  presentation: z.enum(['interior', 'exterior']),
}), { id: { label: 'identifiant', texte: { regime: 'technique' } }, label: { label: 'nom', texte: { regime: 'designation' } }, presentation: { label: 'présentation' } });

/** Ce qu'une Amélioration installée ajoute à bord : `releves`, la case d'un glyphe montée à la hauteur d'un autre ;
 *  `aretes` ; ses sols et ses décors. */
const apportAuxPontsSchema = nommerChamps(z.strictObject({
  amelioration: ref('navalTrait'),
  releves: z.record(z.string(), z.string()).optional(),
  aretes: listeCle(wallSegSchema, cleDArete).optional(),
  sols: listeSansCle(z.array(solDesPontsSchema)).optional(),
  decors: decorsPosesSchema.optional(),
}), { amelioration: { label: 'Amélioration' }, releves: { label: 'cases relevées' }, aretes: { label: 'arêtes' }, sols: { label: 'sols' }, decors: { label: 'décors' } });

/** L'AMÉNAGEMENT des `ponts` d'un navire (#6523) : ses pièces (une carte par pont, `z0`…, de `.`, `^` (une trappe, dans la
 *  pièce où elle débouche) et des lettres de sa légende), ses sols hors des cases, ses décors, et ce que chaque
 *  Amélioration y ajoute ; une Amélioration absente n'y ajoute rien. Lu par `noyau/pontsDeLaFiche.ts`. Valeurs
 *  d'adaptation (#3686, #3772, #3815). */
export const amenagementSchema = nommerChamps(z.strictObject({
  /** MDG 56 l.91 */
  pieces: nommerChamps(z.strictObject({
    cartes: z.record(z.string().regex(/^z\d+$/), z.array(z.string())),
    legende: z.record(z.string().regex(/^[A-Z]$/), pieceDesPontsSchema),
  }), { cartes: { label: 'cartes des pièces' }, legende: { label: 'légende' } }).optional(),
  sols: listeSansCle(z.array(solDesPontsSchema)).optional(),
  /** MDG 56 l.91 ; MDG 40 l.33 ; MDG 56 l.21 ; planche du Bérébéli */
  decors: decorsPosesSchema.optional(),
  /** MDG 56 l.101 ; MDG 56 l.73 */
  ameliorations: listeCle(apportAuxPontsSchema, { nom: 'amelioration', de: (a) => a.amelioration.id }).optional(),
}), { pieces: { label: 'pièces' }, sols: { label: 'sols' }, decors: { label: 'décors' }, ameliorations: { label: 'Améliorations' } });

export type Amenagement = z.output<typeof amenagementSchema>;
