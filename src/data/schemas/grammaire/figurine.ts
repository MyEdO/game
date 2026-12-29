/**
 * LA COUPE ET LES FLANCS D'UNE FIGURINE (MyEdO/game#6485) : la coupe d'une pièce de la garde-robe au corps d'une allure,
 * la place d'un emblème sur un écu et les flancs du tronc d'un corps de race, au repère de la figurine tournée vers la droite.
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { enumNomme } from './valeurs/enums';
import { etendueMesureeSchema } from './valeurs/plages';
import { pointDuPlanSchema } from './valeurs/plan';

/** Les parties du tronc que couvre le dessin d'une pièce, celles qu'une coupe d'allure redessine. */
export const LIBELLES_DU_TRONC = { dos: 'Dos', torse: 'Torse', jambes: 'Jambes', epaules: 'Épaules' } as const;

/** Une partie du tronc que redessine une coupe d'allure. */
const partieDuTroncSchema = enumNomme(LIBELLES_DU_TRONC);

/** Le nom d'un point qu'une pièce ou une variante offre : le cimier où se pose un plumet, l'emblème du porteur. */
export const nomDePointSchema = enumNomme({ cimier: 'Cimier', embleme: 'Emblème' });

/** Les points qu'offre une pièce, une variante ou une coupe, dans le cadre de leur partie. */
export const pointsSchema = z.partialRecord(nomDePointSchema, pointDuPlanSchema);

/** La coupe d'une pièce au corps d'une allure : ses dessins du tronc, ses points et la taille de l'emblème. */
export const coupeSchema = nommerChamps(
  z.strictObject({ dessins: z.partialRecord(partieDuTroncSchema, z.string()), points: pointsSchema.optional(), tailleDeLEmbleme: z.number().positive().optional() }),
  {
    dessins: { label: 'Dessins', hint: 'Le dessin du dos, du torse, des jambes ou des épaules de la pièce sur le corps de cette allure, dans le cadre de la figurine' },
    points: { label: 'Points', hint: 'Les points que la coupe offre dans le cadre de sa partie' },
    tailleDeLEmbleme: { label: 'Taille de l’emblème', hint: 'Le côté de l’emblème du porteur dessiné au point emblème de la coupe' },
  },
);

/** L'arrière (`min`) puis l'avant (`max`) d'une partie du tronc. */
const flancSchema = nommerChamps(z.strictObject(etendueMesureeSchema.shape), {
  min: { label: 'Arrière', hint: 'Le bord arrière de la partie du tronc, en négatif', neuve: -1 },
  max: { label: 'Avant', hint: 'Le bord avant de la partie du tronc', neuve: 1 },
}).refine(({ min, max }) => min < 0 && min < max, { error: 'l’arrière est négatif et précède l’avant' });

/** Les flancs d'un corps de race : l'arrière et l'avant de son tronc au torse et aux jambes. */
export const flancsSchema = nommerChamps(z.strictObject({ torse: flancSchema, jambes: flancSchema }), {
  torse: { label: 'Torse', hint: 'L’arrière puis l’avant du torse, entre l’épaule et la hanche' },
  jambes: { label: 'Jambes', hint: 'L’arrière puis l’avant des cuisses, sous la hanche' },
});

/** Le carré d'un emblème sur un écu de 100 de large sur 116 de haut. MyEdO/game#5215 */
export const surLEcuSchema = nommerChamps(
  z.strictObject({ x: z.number(), y: z.number(), cote: z.number().positive() }),
  { x: { label: 'gauche' }, y: { label: 'haut' }, cote: { label: 'côté' } },
);
