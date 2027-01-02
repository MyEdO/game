import { auxDes, maladieAuxDes, tickDisease } from './maladie.testkit';
/** LDB 16 l.7, l.115 ; MSRC 55 l.76 */
import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import type { UpkeepDeferTest } from './types';
import { MINUTES_PER_DAY } from './clock';
import { catalogueDeTest, idDeFixtureSousCatalogue, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { desEnSuite } from './dice.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';

const ignore: UpkeepDeferTest = () => {};
const SONDE = 'sonde-double-ko';
const VIDE = catalogueDeTest({});
const ldb = { book: 'livre-de-base', page: 169 };
const msrc = { book: 'mort-sur-le-reik-compagnon', page: 93 };
const inconscient = { id: idDeFixtureSousCatalogue('etat', 'inconscient', undefined, VIDE) };
const sonne = { id: idDeFixtureSousCatalogue('etat', 'sonne', undefined, VIDE) };
const vers = idDeFixtureSousCatalogue('symptome', 'ver-localise-de-test', undefined, VIDE);

const cat = catalogueDeTest({
  'reglesOptionnelles.json': REGLES_DES_FLUX.filter(({ id }) => id === 'combat-aa-avantage-groupe'),
  'etats.json': [
    { type: 'etats', id: inconscient.id, label: 'Inconscient', nonCumulable: true, marqueCouleur: '#6a6a90', source: ldb },
    { type: 'etats', id: sonne.id, label: 'Sonné', marqueCouleur: '#6a6a90', source: ldb },
  ],
  'symptoms.json': [
    { type: 'symptoms', id: SONDE, label: 'Sonde', source: ldb, onTick: { ops: [
      { op: 'condition', id: inconscient }, { op: 'condition', id: inconscient },
    ] } },
    { type: 'symptoms', id: vers, label: 'Vers du Reik', source: msrc, onTick: { afterDays: 7, once: true, ops: [
      { op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true }, { op: 'condition', id: sonne },
    ] } },
  ],
  'maladies.json': [{
    type: 'maladies', id: 'ver-localise-de-test', label: 'Vers du Reik', source: msrc, contractDifficulty: 'intermediaire',
    incubation: { dice: { n: 1, sides: 10, plus: 85 }, unite: 'days' },
    duration: { dice: { n: 0, sides: 1, plus: 7 }, unite: 'days' },
    symptoms: [{ symptom: vers }],
  }],
});

describe('le cycle de maladie pose ses États par la source unique (LDB 16)', () => {
  it('un `onTick.ops` qui pose DEUX fois l’Inconscient ne rend qu’UN pion (l.115)', () => {
    const c = combattantDeTest({
      diseases: [{ id: 'dz-sonde', phase: 'active', symptoms: [{ symptom: SONDE }], minutesLeft: 40 * MINUTES_PER_DAY, durationMinutes: 40 * MINUTES_PER_DAY }],
    });
    tickDisease(c, MINUTES_PER_DAY, auxDes(desEnSuite([]), cat), ignore, undefined, cat);
    expect(c.conditions.filter((e) => e.id === inconscient.id)).toMatchObject([{ value: 1 }]);
  });

  it('l’éclatement du Vers du Reik fait perdre TOUT l’Avantage avec l’État Sonné (l.7)', () => {
    const c = combattantDeTest({ advantage: elanFixe(3), diseases: [maladieAuxDes('ver-localise-de-test', desEnSuite([]), { incubation: 'instant' }, cat)!] });
    for (let d = 0; d < 6; d++) tickDisease(c, MINUTES_PER_DAY, auxDes(desEnSuite([]), cat), ignore, undefined, cat);
    expect(c.advantage, 'l’Avantage a été perdu avant l’État').toBe(3);
    tickDisease(c, MINUTES_PER_DAY, auxDes(desEnSuite([]), cat), ignore, undefined, cat);
    expect(c.conditions.filter((e) => e.id === sonne.id)).toMatchObject([{ value: 1 }]);
    expect(c.advantage, 'l’Avantage a survécu au gain d’État').toBe(0);
  });
});
