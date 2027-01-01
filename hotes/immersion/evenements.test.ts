/** Les événements d'une ville et la journée de qui y prend part. MyEdO/game#7266 */
import { describe, expect, it } from 'vitest';
import { lireLesPlacesDeVille } from '../../src/noyau/index';
import { journeeDe, lireLesEvenements, lireLesMoments, seTient, type EvenementDeVille } from './evenements';

const lieu = (x: number) => ({ arrivee: { x, z: 0, lacet: 0, tangage: 0 } });
const ADRESSES = new Map([['four', lieu(0)], ['halle', lieu(30)]]);
const PLACES = lireLesPlacesDeVille([{ id: 'estrade', adresse: 'halle', x: 31, z: 2, lacet: 90 }], ADRESSES);
const BAL: EvenementDeVille = { id: 'bal', nom: 'Le bal', adresse: 'halle', debut: 1200, fin: 60 };
const evenements = (e: Partial<EvenementDeVille> = {}) => lireLesEvenements([{ ...BAL, ...e }], ADRESSES, PLACES);
const journee = (horaires: unknown, e?: Partial<EvenementDeVille>) => journeeDe('ada', lireLesMoments('ada', horaires, ADRESSES, PLACES, evenements(e))).map(({ debut, fin, evenement, repliques }) => [debut, fin, evenement, repliques?.[0]]);
const AU_FOUR = { debut: 300, fin: 1320, tournee: ['four'] }, AU_BAL = { evenement: 'bal', tournee: ['halle'], repliques: ['« On danse ! »'] };

describe('Les événements d’une ville', () => {
  it('se tiennent de leur début à leur fin, par-dessus minuit', () => {
    expect([1199, 1200, 30, 60, 1440 + 1300].map((m) => seTient(BAL, m))).toEqual([false, true, true, false, true]);
  });

  it('prennent la place des occupations ordinaires, qui reprennent autour ; déplacer l’événement déplace qui y va', () => {
    expect(journee([AU_FOUR, AU_BAL])).toEqual([[300, 1200, undefined, undefined], [1200, 60, 'bal', '« On danse ! »']]);
    expect(journee([AU_FOUR, AU_BAL], { debut: 600, fin: 720 })).toEqual([[300, 600, undefined, undefined], [600, 720, 'bal', '« On danse ! »'], [720, 1320, undefined, undefined]]);
    expect(journee([{ debut: 0, fin: 1440, tournee: ['four'] }])).toEqual([[0, 1440, undefined, undefined]]);
    expect(journee([{ debut: 1320, fin: 300, tournee: ['four'] }, { debut: 300, fin: 1320, tournee: ['halle'] }])).toEqual([[300, 1320, undefined, undefined], [1320, 300, undefined, undefined]]);
  });

  it('refusent une heure disputée, un événement inconnu et une heure redite', () => {
    expect(() => journee([AU_FOUR, { debut: 1300, fin: 1400, tournee: ['halle'] }])).toThrow('Créneaux superposés pour ada');
    expect(() => journee([AU_BAL, AU_BAL])).toThrow('Créneaux superposés pour ada');
    expect(() => journee([{ ...AU_BAL, evenement: 'noce' }])).toThrow('Événement invalide pour ada');
    expect(() => journee([{ ...AU_BAL, debut: 1200 }])).toThrow('Événement invalide pour ada');
    expect(() => journee([{ ...AU_BAL, repliques: [] }])).toThrow('Répliques invalides pour ada');
    expect(() => evenements({ adresse: 'nulle-part' })).toThrow('Événement invalide');
    expect(() => evenements({ fin: 1200 })).toThrow('Créneau invalide');
  });

  it('mènent à une place de la ville, prise à son id, telle que la ville la tient', () => {
    const [danse] = lireLesMoments('ada', [{ evenement: 'bal', tournee: [{ place: 'estrade' }, 'four'] }], ADRESSES, PLACES, evenements());
    expect(danse.tournee).toEqual([{ place: 'estrade', adresse: 'halle', x: 31, z: 2, lacet: 90 }, { adresse: 'four', x: 0, z: 0, lacet: 0 }]);
    for (const etape of [{ place: 'scene' }, { place: 'estrade', x: 4 }, { place: 3 }]) {
      expect(() => journee([{ debut: 0, fin: 60, tournee: [etape] }])).toThrow('Place inconnue pour ada');
    }
  });
});
