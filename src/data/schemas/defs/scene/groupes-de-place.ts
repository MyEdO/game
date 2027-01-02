/**
 * Schéma de `groupes-de-place.json` : les décors qui garnissent ensemble une place, et les maisons ou les prés où ils se
 * tiennent. L'ordre des entrées compte : deux groupes aussi rares autour d'une place se départagent par leur rang parmi ceux du
 * genre (`src/noyau/edition/placesDuTrace.ts`). MyEdO/game#7949
 */
import { z } from 'zod';
import { genreDeMaisonSchema } from '../../grammaire/bati';
import { document } from '../../grammaire/document';
import { listeSansCle } from '../../grammaire/liste-sans-cle';
import { nommerChamps } from '../../grammaire/meta';
import { ref } from '../../grammaire/ref';

export const file = 'groupes-de-place.json';
export const famille = 'entite';

/** Un décor du groupe : sa place (m) depuis le milieu, `u` le long du mur voisin et `v` en s'en éloignant. */
const pieceSchema = nommerChamps(z.strictObject({
  decor: ref('prop'),
  u: z.number(),
  v: z.number(),
  cap: z.number().int().min(-360).max(360).optional(),
}), {
  decor: { label: 'Décor' },
  u: { label: 'Le long du mur (m)', hint: 'Depuis le milieu de la place' },
  v: { label: 'Vers le large (m)', hint: 'En s’éloignant du mur voisin' },
  cap: { label: 'Cap (degrés)', hint: 'Vide ou 0 : dos au mur' },
});

const doc = document(
  'groupes-de-place',
  famille,
  {
    genres: z.array(genreDeMaisonSchema).min(1).optional(),
    pre: z.literal(true).optional(),
    pieces: listeSansCle(z.array(pieceSchema).min(1)),
  },
  {
    genres: { label: 'Genres de maison', hint: 'La maison la plus proche de la place est de l’un d’eux' },
    pre: { label: 'Au pré', hint: 'Sur le sol naturel de la ville, sauf devant une villa' },
    pieces: { label: 'Décors', hint: 'Sa pièce maîtresse d’abord' },
  },
  {
    codex: { keys: ['groupesDePlace'] },
    edit: { dataset: 'groupesDePlace' },
  },
  {
    affinerEntree: (entree) => entree.refine((g) => g.genres || g.pre, { path: ['genres'], error: 'Un groupe se tient devant un genre de maison, au pré, ou les deux.' }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
