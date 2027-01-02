/** Les événements d'une ville, et qui y prend part. MyEdO/game#7266 */
import { describe, expect, it } from 'vitest';
import type { RefDeTenue } from '../../src/noyau/index';
import { lireLesEvenements, seTient, type EvenementDeVille, type PartDEvenement } from './evenements';

const VILLE = new Set(['four', 'halle', 'estrade']), connu = (ref: RefDeTenue) => ('adresse' in ref ? VILLE.has(ref.adresse) : 'place' in ref && VILLE.has(ref.place));
const BAL: EvenementDeVille = { id: 'bal', nom: 'Le bal', adresse: 'halle', debut: 1200, fin: 60 };
const lire = (e: Partial<EvenementDeVille> = {}, evenements: PartDEvenement[] = []) => lireLesEvenements([{ ...BAL, ...e }], [{ id: 'ada', evenements }, { id: 'odo' }], connu);

describe('Les événements d’une ville', () => {
  it('se tiennent de leur début à leur fin, par-dessus minuit', () => {
    expect([1199, 1200, 30, 60, 1440 + 1300].map((m) => seTient(BAL, m))).toEqual([false, true, true, false, true]);
  });

  it('tiennent de chaque fiche la part qu’elle y prend : sa tournée à elle, ou celle de l’événement', () => {
    const sienne = [{ place: 'estrade' }];
    expect([...lire({}, [{ id: 'bal', tournee: sienne }])[0].gens]).toEqual([['ada', sienne]]);
    expect([...lire({ tournee: [{ adresse: 'four' }] }, [{ id: 'bal' }])[0].gens]).toEqual([['ada', undefined]]);
    expect(lire()[0].gens.size).toBe(0);
  });

  it('refusent une heure impossible, un lieu qui n’est pas de la ville, un événement inconnu et une part vide', () => {
    expect(() => lire({ fin: 1200 })).toThrow('Événement invalide');
    expect(() => lire({ debut: 1440 })).toThrow('Événement invalide');
    expect(() => lire({ adresse: 'nulle-part' })).toThrow('Lieu inconnu pour bal');
    expect(() => lire({}, [{ id: 'bal', tournee: [{ place: 'scene' }] }])).toThrow('Lieu inconnu pour ada');
    expect(() => lire({}, [{ id: 'noce' }])).toThrow('Événement invalide pour ada');
    expect(() => lire({}, [{ id: 'bal', tournee: [] }])).toThrow('Événement invalide pour ada');
    expect(() => lire({}, [{ id: 'bal', repliques: [] }])).toThrow('Événement invalide pour ada');
  });
});
