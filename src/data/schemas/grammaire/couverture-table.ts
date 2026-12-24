import type { z } from 'zod';
import { formatDice, totalDuDe, type DiceSpec } from '../../../engine/dice';
import { facesDuDe } from '../../../engine/tables';
import { deDuParse, ecartsDeCouverture } from './valeurs';

type Rangee = { id?: string; min: number | null; max: number | null };
export type TableTiree = { id: string; die: DiceSpec; entries: readonly Rangee[] };

function ecartsDeBorneHaute(
  rangees: readonly Rangee[],
  borneHaute: number | 'ouverte',
  nom: (r: Rangee) => string,
): string[] {
  const plancher = (r: Rangee) => r.min ?? Number.NEGATIVE_INFINITY;
  const triees = [...rangees].sort((a, b) => plancher(a) - plancher(b));
  const derniere = triees.pop();
  if (!derniere) return ['aucune fourchette'];

  const ecarts = triees.flatMap((r) => {
    if (r.max === null) return [`${nom(r)} n'a pas de borne haute`];
    if (r.max >= plancher(derniere)) {
      return [`${nom(r)} finit à ${r.max} et chevauche ${nom(derniere)}`];
    }
    return [];
  });
  return ecarts.concat(ecartsDeCouverture([derniere], derniere.min ?? 'ouverte', borneHaute, nom));
}

/** Les écarts des rangées de `table` à la couverture de son dé, sa borne haute DÉCLARÉE (`borneHaute`) : du plus petit
 *  total du dé à sa dernière face, ou au-delà quand elle est `'ouverte'` ; depuis plus bas encore quand `borneBasse` l'est.
 *  `portee: 'borne-haute'` ne mesure que la dernière bande et les chevauchements. `nom` nomme une rangée dans un écart.
 *  `debord`, ce qu'un modificateur borné ajoute ou retire au plus au dé, recule d'autant ses deux bornes. */
export function ecartsDeCouvertureDeclaree<R extends Rangee>(
  table: { die: DiceSpec; entries: readonly R[] },
  borneHaute: 'ouverte' | 'fermee',
  nom: (r: R) => string,
  portee: 'de' | 'borne-haute' = 'de',
  borneBasse: 'ouverte' | 'fermee' = 'fermee',
  debord = 0,
): string[] {
  const de = deDuParse(table);
  if (!de) return [];
  const jusqua = borneHaute === 'ouverte' ? 'ouverte' : facesDuDe(de) + debord;
  return portee === 'de'
    ? ecartsDeCouverture(table.entries, borneBasse === 'ouverte' ? 'ouverte' : totalDuDe(de, de.n) - debord, jusqua, nom)
    : ecartsDeBorneHaute(table.entries, jusqua, (r) => nom(r as R));
}

export function couvertureDeclareeDuDe<T extends TableTiree>(
  fichier: string,
  borneHaute: (table: T) => 'ouverte' | 'fermee',
  portee: 'de' | 'borne-haute' = 'de',
  borneBasse: (table: T) => 'ouverte' | 'fermee' = () => 'fermee',
  debord?: (table: T) => number,
): (entree: z.ZodObject<z.ZodRawShape>) => z.ZodType<unknown> {
  return (entree) => entree.superRefine((valeur, ctx) => {
    const table = valeur as T;
    const de = deDuParse(table);
    if (!de) return;
    const nom = (r: Rangee) => r.id === undefined ? `la rangée n° ${table.entries.indexOf(r) + 1}` : `la rangée « ${r.id} »`;
    const ecarts = ecartsDeCouvertureDeclaree(table, borneHaute(table), nom, portee, borneBasse(table), debord?.(table));
    if (ecarts.length) {
      ctx.addIssue({
        code: 'custom',
        path: ['entries'],
        message: `${fichier} › ${table.id} : les rangées ne couvrent pas le ${formatDice(de)} d'un seul tenant — ${ecarts.join(' ; ')}.`,
      });
    }
  });
}
