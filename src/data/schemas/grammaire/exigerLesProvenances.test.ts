/** Le contrat de `exigerLesProvenances` : une valeur posée exige sa provenance, refusée au chemin de la provenance ; une
 *  valeur absente n'en exige aucune. Doctrine #1993 ; MyEdO/game#6550 */
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { exigerLesProvenances } from './document';

const noeud = z.strictObject({
  valeur: z.number().optional(),
  provenanceDeLaValeur: z.strictObject({ maison: z.string() }).optional(),
  autre: z.string().optional(),
  provenanceDeLAutre: z.strictObject({ maison: z.string() }).optional(),
}).superRefine(exigerLesProvenances([
  ['valeur', 'provenanceDeLaValeur', 'de la valeur'],
  ['autre', 'provenanceDeLAutre', 'de l’autre'],
]));
const fautes = (v: object) => {
  const r = noeud.safeParse(v);
  return r.success ? [] : r.error.issues.map((i) => ({ path: i.path, message: i.message }));
};

describe('exigerLesProvenances', () => {
  it('refuse chaque valeur posée sans sa provenance, au chemin de la provenance', () => {
    expect(fautes({ valeur: 0, autre: 'x' })).toEqual([
      { path: ['provenanceDeLaValeur'], message: 'provenance manquante : cite le livre et la page, ou dis la raison maison de la valeur.' },
      { path: ['provenanceDeLAutre'], message: 'provenance manquante : cite le livre et la page, ou dis la raison maison de l’autre.' },
    ]);
  });

  it('admet une valeur avec sa provenance, et une valeur absente sans provenance', () => {
    expect(fautes({ valeur: 0, provenanceDeLaValeur: { maison: 'raison' } })).toEqual([]);
    expect(fautes({})).toEqual([]);
  });
});
