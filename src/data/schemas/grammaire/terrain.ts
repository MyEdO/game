/**
 * CE QU'ON TRACE DU TERRAIN d'une scène ou d'un secteur de ville (MyEdO/game#7264) : ses courbes de niveau, ses terrasses, ses
 * montées et ses sols, une liste par genre.
 */
import { z } from 'zod';
import { listeCle } from './collection-cle';
import { contourSimpleSchema } from './decor';
import { nommerChamps } from './meta';
import { ref } from './ref';
import { seCoupent } from '../../../geometry/contour';

const altitudeSchema = z.number().nonnegative();

/** Une courbe de niveau, en cases : le sol monte d'elle à celle qu'elle contient, et reste à zéro hors de toutes. */
const courbeDeNiveauSchema = nommerChamps(z.strictObject({
  id: z.string().min(1),
  altitudeM: altitudeSchema,
  contour: contourSimpleSchema,
}), {
  id: { label: 'identifiant de la courbe', texte: { regime: 'technique' } },
  altitudeM: { label: 'altitude en mètres' },
  contour: { label: 'contour' },
});
/** Une terrasse : un sol à niveau, que tiennent ses murs ; elle couvre celles tracées avant elle. */
const terrasseSchema = nommerChamps(z.strictObject({
  id: z.string().min(1),
  altitudeM: altitudeSchema,
  contour: contourSimpleSchema,
}), {
  id: { label: 'identifiant de la terrasse', texte: { regime: 'technique' } },
  altitudeM: { label: 'altitude en mètres' },
  contour: { label: 'contour' },
});
/** Une montée : un sol en pente, de son premier côté à celui d'en face, au niveau qu'elle touche à chaque bout. */
const monteeSchema = nommerChamps(z.strictObject({
  id: z.string().min(1),
  marches: z.literal(true).optional(),
  contour: contourSimpleSchema.refine((c) => c.length === 4, { message: 'Une montée a quatre points : les deux d’un bout, puis ceux de l’autre.' }),
}), {
  id: { label: 'identifiant de la montée', texte: { regime: 'technique' } },
  marches: { label: 'montée en escalier' },
  contour: { label: 'contour' },
});
/** Un sol tracé, en cases : son terrain, et son usure de 0, neuf, à 1. Il couvre ceux qui le précèdent. */
const solTraceSchema = nommerChamps(z.strictObject({
  id: z.string().min(1),
  terrain: ref('terrain'),
  usure: z.number().min(0).max(1),
  contour: contourSimpleSchema,
}), {
  id: { label: 'identifiant du sol', texte: { regime: 'technique' } },
  terrain: { label: 'terrain' },
  usure: { label: 'usure', neuve: 0.5 },
  contour: { label: 'contour' },
});

/** Le schéma d'un tracé de chaque liste ; les champs qui portent ces listes, et leurs libellés. */
export const TRACES_DU_TERRAIN = { courbesDeNiveau: courbeDeNiveauSchema, terrasses: terrasseSchema, montees: monteeSchema, sols: solTraceSchema };
export const champsDuTerrain = {
  courbesDeNiveau: listeCle(courbeDeNiveauSchema, 'id').optional(),
  terrasses: listeCle(terrasseSchema, 'id').optional(),
  montees: listeCle(monteeSchema, 'id').optional(),
  sols: listeCle(solTraceSchema, 'id').optional(),
};
export const LIBELLES_DU_TERRAIN = {
  courbesDeNiveau: { label: 'courbes de niveau' },
  terrasses: { label: 'terrasses' },
  montees: { label: 'montées' },
  sols: { label: 'sols' },
};
/** Le nom d'un tracé de chaque liste, dont se tirent ses identifiants. */
export const GENRES_DU_TERRAIN = { courbesDeNiveau: 'courbe', terrasses: 'terrasse', montees: 'montee', sols: 'sol' } as const;
export type ListeDuTerrain = keyof typeof GENRES_DU_TERRAIN;
export const LISTES_DU_TERRAIN = Object.keys(GENRES_DU_TERRAIN) as ListeDuTerrain[];

/** Le refus de `courbes` dont deux se croisent ; aucun, sinon. */
export function refusDesCourbes(courbes: readonly z.infer<typeof courbeDeNiveauSchema>[]): string | undefined {
  const cotes = courbes.map(({ contour }) => contour.map((a, i) => [a, contour[(i + 1) % contour.length]] as const));
  for (let i = 1; i < courbes.length; i++) for (let j = 0; j < i; j++) {
    if (cotes[i].some(([a, b]) => cotes[j].some(([c, d]) => seCoupent(a, b, c, d)))) return `Deux courbes de niveau se croisent : ${courbes[j].id} et ${courbes[i].id}.`;
  }
  return undefined;
}
