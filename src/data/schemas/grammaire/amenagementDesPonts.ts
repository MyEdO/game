/**
 * L'AMÉNAGEMENT DES PONTS d'un navire (#6523, `vehicles.json › amenagement`) : ses pièces, ses sols hors des cases, ses
 * décors à bord, et ce que chaque Amélioration y ajoute. Lu par `noyau/pontsDeLaFiche.ts`.
 *
 * Structures du domaine (`structureDuDomaine`) : la fiche de véhicule seule les compose.
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { listeCle } from './collection-cle';
import { listeSansCle } from './liste-sans-cle';
import { ref } from './ref';
import { cleDArete, wallSegSchema } from './arete';
import { kindDEntite, META_DE_PLACE, META_DE_POSE, PLACE_D_ENTITE, POSE_DU_DECOR } from './entiteDeScene';
import { structureDuDomaine } from './interne/domaine';

const DES_PONTS = { raison: 'l’aménagement des ponts d’un navire, que seule la fiche de véhicule compose', ticket: 6523 } as const;

/** Un sol des ponts hors de leurs cases : le rectangle [x0, y0, x1, y1] de cases (bornes comprises) du pont `z`, à la
 *  hauteur du glyphe `glyphe` (`ponts`). */
const solDesPontsSchema = structureDuDomaine(nommerChamps(z.strictObject({
  rect: z.tuple([z.number().int(), z.number().int(), z.number().int(), z.number().int()]),
  z: z.number().int(),
  glyphe: z.string(),
}), { rect: { label: 'rectangle de cases' }, z: { label: 'pont' }, glyphe: { label: 'glyphe de la hauteur' } }), DES_PONTS);

/** Un décor posé à bord : la PLACE d'une entité de scène et la POSE d'un décor, sans ce qu'une entité de scène tient de la
 *  scène qui la porte (inventaire, rôle au combat…). */
const decorABordSchema = structureDuDomaine(nommerChamps(z.strictObject({ ...PLACE_D_ENTITE, kind: kindDEntite('prop'), ...POSE_DU_DECOR }),
  { ...META_DE_PLACE, kind: { label: 'type' }, ...META_DE_POSE }), DES_PONTS);

/** Les décors posés à bord, sous leur id ; `sur` nomme un décor de la même liste. */
const decorsDesPontsSchema = listeCle(decorABordSchema, 'id');

/** Une pièce de la légende des cartes de pièces. */
const pieceDesPontsSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string(),
  label: z.string(),
  presentation: z.enum(['interior', 'exterior']),
}), { id: { label: 'identifiant', texte: { regime: 'technique' } }, label: { label: 'nom', texte: { regime: 'designation' } }, presentation: { label: 'présentation' } }), DES_PONTS);

/** Ce qu'une Amélioration installée ajoute à bord : `releves`, la case d'un glyphe montée à la hauteur d'un autre ;
 *  `aretes` ; ses sols et ses décors. */
const apportAuxPontsSchema = structureDuDomaine(nommerChamps(z.strictObject({
  amelioration: ref('navalTrait'),
  releves: z.record(z.string(), z.string()).optional(),
  aretes: listeCle(wallSegSchema, cleDArete).optional(),
  sols: listeSansCle(z.array(solDesPontsSchema)).optional(),
  decors: decorsDesPontsSchema.optional(),
}), { amelioration: { label: 'Amélioration' }, releves: { label: 'cases relevées' }, aretes: { label: 'arêtes' }, sols: { label: 'sols' }, decors: { label: 'décors' } }), DES_PONTS);

/** L'AMÉNAGEMENT des `ponts` d'un navire (#6523) : ses pièces (une carte par pont, `z0`…, de `.`, `^` (une trappe, dans la
 *  pièce où elle débouche) et des lettres de sa légende), ses sols hors des cases, ses décors, et ce que chaque
 *  Amélioration y ajoute ; une Amélioration absente n'y ajoute rien. Lu par `noyau/pontsDeLaFiche.ts`. Valeurs
 *  d'adaptation (#3686, #3772, #3815). */
export const amenagementSchema = structureDuDomaine(nommerChamps(z.strictObject({
  /** MDG 12 l.286 */
  pieces: structureDuDomaine(nommerChamps(z.strictObject({
    cartes: z.record(z.string().regex(/^z\d+$/), z.array(z.string())),
    legende: z.record(z.string().regex(/^[A-Z]$/), pieceDesPontsSchema),
  }), { cartes: { label: 'cartes des pièces' }, legende: { label: 'légende' } }), DES_PONTS).optional(),
  sols: listeSansCle(z.array(solDesPontsSchema)).optional(),
  /** MDG 12 l.286 ; MDG 09 l.87 ; MDG 12 l.213 ; planche du Bérébéli */
  decors: decorsDesPontsSchema.optional(),
  /** MDG 12 l.297 ; MDG 12 l.266 */
  ameliorations: listeCle(apportAuxPontsSchema, { nom: 'amelioration', de: (a) => a.amelioration.id }).optional(),
}), { pieces: { label: 'pièces' }, sols: { label: 'sols' }, decors: { label: 'décors' }, ameliorations: { label: 'Améliorations' } }), DES_PONTS);

export type Amenagement = z.output<typeof amenagementSchema>;
